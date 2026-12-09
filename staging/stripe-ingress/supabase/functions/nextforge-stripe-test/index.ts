import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { Buffer } from "node:buffer";
import { verifyStripeSignature } from "./stripeTestSignature.mjs";

const stagingUrl = "https://hwipimjpxvkmetbzosvy.supabase.co";
const reply = (status: number, reason: string | null = null) => new Response(reason, {
  status,
  headers: { "Cache-Control": "no-store" },
});

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405);
  if (Deno.env.get("SUPABASE_URL") !== stagingUrl) return reply(503);
  const secret = Deno.env.get("NF_STRIPE_TEST_WEBHOOK_SECRET");
  const dbKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret?.startsWith("whsec_") || !dbKey) return reply(503);
  const signature = req.headers.get("stripe-signature");
  if (!signature) return reply(400, "missing_stripe_signature");
  const raw = new Uint8Array(await req.arrayBuffer());
  if (raw.byteLength > 262144) return reply(413);
  if (!verifyStripeSignature(raw, signature, secret)) return reply(400, "invalid_stripe_signature");
  const supabaseAdmin = createClient(stagingUrl, dbKey, { auth: { persistSession: false } });
  let event;
  try { event = JSON.parse(Buffer.from(raw).toString("utf8")); }
  catch { return reply(400, "invalid_event_json"); }
  if (event?.livemode !== false) return reply(400, "expected_test_event");
  const item = event.data?.object;
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    if (!/^pi_[A-Za-z0-9]+$/.test(item?.payment_intent ?? "")) return reply(400);
    const { error } = await supabaseAdmin.from("nextforge_test_payment_holds").insert({ payment_intent: item.payment_intent });
    return reply(error && error.code !== "23505" ? 503 : 200);
  }
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) return reply(200);
  if (item?.payment_status !== "paid") return reply(200);
  const version = item.metadata?.quote_version;
  if (item.livemode !== false || item.mode !== "payment" || item.status !== "complete" ||
      item.client_reference_id !== version || !/^[a-f0-9]{64}$/.test(version ?? "") ||
      !/^cs_test_[A-Za-z0-9]+$/.test(item.id ?? "") || !/^pi_[A-Za-z0-9]+$/.test(item.payment_intent ?? "") ||
      !Number.isSafeInteger(item.amount_total) || item.amount_total < 100 || item.amount_total > 100000000 ||
      item.currency !== "usd") return reply(400, "invalid_checkout_details");
  const { data, error } = await supabaseAdmin.rpc("nextforge_confirm_test_payment", {
    p_version: version, p_session: item.id, p_intent: item.payment_intent,
    p_amount: item.amount_total, p_currency: item.currency,
  });
  if (error) return reply(503, "payment_record_unavailable");
  if (data !== true) return reply(409, "payment_quote_mismatch");

  const testLead = Deno.env.get("NF_STAGING_PAYMENT_EMAIL_LEAD");
  const mailKey = Deno.env.get("NF_STAGING_PAYMENT_BREVO_API_KEY");
  if (!testLead || !mailKey) return reply(200);
  const { data: claimed, error: claimError } = await supabaseAdmin.rpc("nextforge_claim_test_payment_email", {
    p_intent: item.payment_intent, p_lead: testLead,
  });
  if (claimError) return reply(503, "payment_email_claim_unavailable");
  if (claimed !== true) return reply(200);

  const total = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(item.amount_total / 100);
  let accepted = false;
  try {
    const mail = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": mailKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { name: "NextForge Pro", email: "contact@nextforgepro.com" },
        to: [{ email: "billing@nextforgepro.com" }],
        replyTo: { email: "billing@nextforgepro.com" },
        subject: "[Staging test] Your NextForge Pro payment confirmation",
        textContent: `NextForge Pro recorded your ${total} USD Stripe Sandbox payment. No real payment was collected.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    accepted = mail.status === 201;
    await mail.body?.cancel();
  } catch {
    // An interrupted response can follow an accepted send. Keep the claim to prevent a duplicate.
  }
  const { error: outcomeError } = await supabaseAdmin.from("nextforge_test_payment_email_attempts")
    .update({ outcome: accepted ? "accepted" : "unconfirmed" }).eq("payment_intent", item.payment_intent);
  if (!accepted || outcomeError) console.error("Staging payment email requires review", { accepted, outcomeRecorded: !outcomeError });
  return reply(200);
});
