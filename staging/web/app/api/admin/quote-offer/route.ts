import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { leadUuid, quoteClearance, websiteQuote } from "@/lib/quoteClearance";
import { offerTable, quoteHeaders, tokenHash } from "@/lib/privateQuote";
import { sendTransactionalEmail } from "@/lib/communications/brevo";
import { deliverQuoteEmail, deliverStagingQuoteEmail, isStagingQuoteEmailTest } from "@/lib/communications/quote-email";
import { formatInNJ } from "@/lib/datetime";

export const runtime = "nodejs";
const reply = (status: number, text: string) => new NextResponse(text, {
  status, headers: { ...quoteHeaders, "Content-Type": "text/plain; charset=utf-8" },
});

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return reply(403, "Invalid origin.");
  }
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) {
    return reply(415, "Expected an administrator form.");
  }
  if (!supabaseAdmin) return reply(503, "Database unavailable.");
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > 40000) return reply(413, "Form too large.");
  const fields = new URLSearchParams(raw);
  const names = ["leadId", "price", "scope", "terms"];
  if (names.some(name => fields.getAll(name).length !== 1)) return reply(400, "Provide each quote field once.");
  const leadId = fields.get("leadId") ?? "";
  const price = fields.get("price") ?? "";
  const scope = (fields.get("scope") ?? "").trim();
  const terms = (fields.get("terms") ?? "").trim();
  const cents = Math.round(Number(price) * 100);
  if (!leadUuid.test(leadId) || !/^\d{1,7}(?:\.\d{1,2})?$/.test(price) || cents < 100 || cents > 100000000 ||
      scope.length < 3 || scope.length > 3000 || terms.length < 3 || terms.length > 3000) {
    return reply(400, "Provide a valid USD price, project scope, and quote terms.");
  }
  const { data: lead, error: leadError } = await supabaseAdmin.from("leads")
    .select("type,project_type,email").eq("id", leadId).maybeSingle();
  if (leadError) return reply(503, "Quote lookup unavailable.");
  if (!lead || !websiteQuote(lead)) return reply(404, "Website request not found.");
  const clearance = await quoteClearance(supabaseAdmin, leadId);
  if (clearance === "unavailable") return reply(503, "Confirmation lookup unavailable.");
  if (clearance === "cleared") return reply(409, "Acceptance and payment are already recorded.");
  const stagingEmailTest = isStagingQuoteEmailTest(leadId, lead.email, req.nextUrl.origin, process.env);

  const token = randomBytes(32).toString("base64url");
  const offer = { token_hash: tokenHash(token), price_cents: cents, scope, terms,
    expires_at: new Date(Date.now() + 7 * 86400000).toISOString() };
  const { error } = await supabaseAdmin.from(offerTable).insert({ lead_id: leadId, ...offer });
  if (error?.code === "23505") {
    if (stagingEmailTest) return reply(409, "The staging email test quote has already been issued.");
    const { data, error: updateError } = await supabaseAdmin.from(offerTable)
      .update(offer).eq("lead_id", leadId).is("accepted_at", null).select("lead_id").maybeSingle();
    if (updateError) return reply(503, "Could not update this quote.");
    if (!data) return reply(409, "An accepted quote cannot be changed.");
  } else if (error) return reply(503, "Could not issue this quote.");

  const link = `${req.nextUrl.origin}/offers/${token}`;
  const mail = {
    recipient: lead.email,
    link,
    totalCents: cents,
    expiresLabel: formatInNJ(offer.expires_at),
  };
  const delivery = stagingEmailTest
    ? await deliverStagingQuoteEmail(mail, message => sendTransactionalEmail(message, {
        NODE_ENV: process.env.NODE_ENV,
        BREVO_API_KEY: process.env.NEXTFORGE_STAGING_BREVO_API_KEY,
        BREVO_SENDER_EMAIL: "contact@nextforgepro.com",
        BREVO_SENDER_NAME: "NextForge Pro",
      }))
    : await deliverQuoteEmail(mail, process.env, sendTransactionalEmail);
  return reply(201, `Private quote link (expires in 7 days)\n${link}\n\n${delivery} Issuing a replacement invalidates the earlier unaccepted link.\n`);
}
