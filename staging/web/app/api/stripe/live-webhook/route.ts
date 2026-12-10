import type { NextRequest } from "next/server";
import { verifyStripeSignature } from "@/lib/stripeTestSignature.mjs";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  const secret = process.env.NF_STRIPE_LIVE_WEBHOOK_SECRET;
  if (process.env.NF_STRIPE_LIVE_WEBHOOK !== "1" || process.env.VERCEL_ENV !== "production" ||
      process.env.SUPABASE_URL !== "https://cgsqilfklcjxcvpnjorw.supabase.co" ||
      req.nextUrl.origin !== "https://www.nextforgepro.com" || !secret?.startsWith("whsec_")) return reply(404);
  if (!supabaseAdmin) return reply(503);

  const raw = new Uint8Array(await req.arrayBuffer());
  if (raw.byteLength > 262144) return reply(413);
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) return reply(400);
  let event;
  try { event = JSON.parse(Buffer.from(raw).toString("utf8")); }
  catch { return reply(400); }
  if (event?.livemode !== true) return reply(400);

  const item = event.data?.object;
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    if (typeof item?.payment_intent !== "string" || !/^pi_[A-Za-z0-9]+$/.test(item.payment_intent)) return reply(400);
    const { error } = await supabaseAdmin.from("nextforge_live_payment_holds").insert({ payment_intent: item.payment_intent });
    return reply(error && error.code !== "23505" ? 503 : 200);
  }
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) return reply(200);
  if (item?.metadata?.nextforge_flow !== "website_quote_live" || item.payment_status !== "paid") return reply(200);

  const version = item.metadata.quote_version;
  if (item.livemode !== true || item.mode !== "payment" || item.status !== "complete" ||
      typeof version !== "string" || item.client_reference_id !== version || !/^[a-f0-9]{64}$/.test(version) ||
      typeof item.id !== "string" || !/^cs_live_[A-Za-z0-9]+$/.test(item.id) ||
      typeof item.payment_intent !== "string" || !/^pi_[A-Za-z0-9]+$/.test(item.payment_intent) ||
      !Number.isSafeInteger(item.amount_total) || item.amount_total < 100 || item.amount_total > 100000000 ||
      item.currency !== "usd") return reply(400);

  const { data, error } = await supabaseAdmin.rpc("nextforge_confirm_live_payment", {
    p_version: version, p_session: item.id, p_intent: item.payment_intent,
    p_amount: item.amount_total, p_currency: item.currency,
  });
  return reply(error ? 503 : data === true ? 200 : 409);
}
