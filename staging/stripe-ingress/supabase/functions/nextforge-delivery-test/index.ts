import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";

const staging = "https://hwipimjpxvkmetbzosvy.supabase.co";
const preview = "https://nextforge-pro-staging-i9zekww7a-edgardo-sotos-projects.vercel.app";
const order = "nf_79bf97be28f94541a315dfc08c263f95";
const digest = "7ac3d163405964b2de79a9f99cff0be825f82223391c1eb39719b6fade366d69";
const reply = (status: number, message: string) => new Response(message, {
  status, headers: { "Cache-Control": "no-store" },
});

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, "method_not_allowed");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (Deno.env.get("SUPABASE_URL") !== staging || !service) return reply(503, "unavailable");
  const statusToken = Deno.env.get("NF_STAGING_STATUS_TOKEN");
  if (!statusToken || !/^[a-f0-9]{64}$/.test(statusToken)) return reply(503, "authorization_unavailable");
  const expected = Buffer.from(statusToken);
  const auth = Buffer.from(req.headers.get("x-nextforge-staging-token") ?? "");
  if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) return reply(401, "unauthorized");
  const token = await req.text();
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return reply(400, "invalid_token");
  const key = Deno.env.get("NF_STAGING_PAYMENT_BREVO_API_KEY");
  if (!key) return reply(503, "email_unavailable");

  const db = createClient(staging, service, { auth: { persistSession: false } });
  const archive = await db.storage.from("nextforge-private-deliveries").download(`${order}/${digest}.zip`);
  if (archive.error || !archive.data || archive.data.size > 20 * 1024 * 1024 ||
      createHash("sha256").update(new Uint8Array(await archive.data.arrayBuffer())).digest("hex") !== digest) {
    return reply(503, "package_unverified");
  }
  const { data, error } = await db.rpc("nextforge_claim_staging_delivery_email", {
    p_token_sha256: createHash("sha256").update(token).digest("hex"),
  });
  if (error) return reply(503, "claim_unavailable");
  if (data !== true) return reply(409, "not_eligible_or_already_claimed");

  let accepted = false;
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        sender: { name: "NextForge Pro", email: "contact@nextforgepro.com" },
        to: [{ email: "support@nextforgepro.com" }],
        replyTo: { email: "support@nextforgepro.com" },
        subject: "[Staging test] Your NextForge Pro delivery is ready",
        textContent: `Download your approved test package: ${preview}/delivery/${token}\n\nThis link expires within 24 hours of issue.`,
      }),
    });
    accepted = response.status === 201;
    await response.body?.cancel();
  } catch {
    // A lost response can follow an accepted send. Keep the claim to prevent duplicates.
  }
  const outcome = await db.from("nextforge_staging_delivery_email_attempts")
    .update({ outcome: accepted ? "accepted" : "unconfirmed" }).eq("order_id", order).eq("package_sha256", digest);
  if (outcome.error) console.error("Delivery email outcome could not be recorded");
  return reply(accepted ? 201 : 502, accepted ? "accepted" : "send_unconfirmed");
});
