import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { brevoCredentials, sendTransactionalEmail } from "@/lib/communications/brevo";
import { liveDeliveryEnabled, liveDeliveryOrigin } from "@/lib/liveDelivery";
import { quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const reply = (status: number, text: string) => new Response(text, {
  status, headers: { ...quoteHeaders, "Content-Type": "text/plain; charset=utf-8" },
});

export async function POST(req: NextRequest, context: { params: Promise<{ token: string }> }) {
  if (!liveDeliveryEnabled(req.nextUrl.origin)) return reply(404, "Unavailable.");
  if (req.headers.get("origin") !== liveDeliveryOrigin || req.headers.get("sec-fetch-site") === "cross-site") return reply(403, "Invalid origin.");
  const { token } = await context.params;
  if (!quoteToken.test(token)) return reply(404, "Unavailable.");
  if (!supabaseAdmin || !brevoCredentials(process.env)) return reply(503, "Email verification is temporarily unavailable.");

  const challenge = randomBytes(32).toString("base64url");
  const { data: email, error } = await supabaseAdmin.rpc("nextforge_start_delivery_email_verification", {
    p_version: tokenHash(token), p_hash: tokenHash(challenge),
  });
  if (error) return reply(503, "Email verification is temporarily unavailable.");
  if (typeof email !== "string") return reply(409, "Verification is already pending, complete, or unavailable for this quote.");

  const result = await sendTransactionalEmail({
    to: [email],
    subject: "Confirm your email for NextForge Pro delivery",
    text: `Confirm this email address for your paid project: ${liveDeliveryOrigin}/delivery/verify/${challenge}\n\nThis link expires in one hour.`,
    replyTo: "support@nextforgepro.com",
  });
  return result.ok && result.transport === "brevo" ?
    reply(202, "Check the email address on your quote for a confirmation link.") :
    reply(503, "Email verification could not be confirmed. Check your inbox or try again in one hour.");
}
