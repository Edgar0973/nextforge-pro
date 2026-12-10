import type { NextRequest } from "next/server";
import { brevoCredentials } from "@/lib/communications/brevo";
import { liveDeliveryEnabled, liveDeliveryOrigin } from "@/lib/liveDelivery";
import { quoteHeaders } from "@/lib/privateQuote";
import { leadUuid } from "@/lib/quoteClearance";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { dispatchLiveDelivery } from "@/lib/dispatchLiveDelivery";

const reply = (status: number, text: string) => new Response(text, {
  status, headers: { ...quoteHeaders, "Content-Type": "text/plain; charset=utf-8" },
});

export async function POST(req: NextRequest) {
  if (!liveDeliveryEnabled(req.nextUrl.origin) || process.env.NF_LIVE_DELIVERY_EMAIL !== "1") return reply(404, "Unavailable.");
  if (req.headers.get("origin") !== liveDeliveryOrigin || req.headers.get("sec-fetch-site") === "cross-site") return reply(403, "Invalid origin.");
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) {
    return reply(415, "Expected an Admin form.");
  }
  const body = await req.text();
  if (Buffer.byteLength(body) > 512) return reply(413, "Form too large.");
  const form = new URLSearchParams(body);
  const lead = form.get("leadId") ?? "";
  if (!leadUuid.test(lead)) return reply(400, "Invalid order.");
  if (!supabaseAdmin || !brevoCredentials(process.env)) return reply(503, "Delivery email is temporarily unavailable.");
  const order = "nf_" + lead.replaceAll("-", "").toLowerCase();
  const pkg = await supabaseAdmin.from("nextforge_live_delivery_packages")
    .select("package_sha256").eq("order_id", order).maybeSingle();
  if (pkg.error) return reply(503, "Package lookup failed.");
  if (!pkg.data) return reply(409, "No approved package has been registered.");
  const digest = pkg.data.package_sha256;
  const result = await dispatchLiveDelivery(supabaseAdmin, order, digest);
  return reply(result.status, result.message);
}
