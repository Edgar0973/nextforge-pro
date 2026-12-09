import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { leadUuid, websiteQuote } from "@/lib/quoteClearance";
import { offerTable } from "@/lib/privateQuote";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin ||
      request.headers.get("sec-fetch-site") === "cross-site") return fail(403, "Invalid origin.");
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")) {
    return fail(415, "Expected an administrator form.");
  }
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > 4096) return fail(413, "Form too large.");
  const fields = new URLSearchParams(body);
  const names = ["leadId", "paymentReference", "confirm"];
  if (names.some(name => fields.getAll(name).length !== 1) || fields.get("confirm") !== "record-clearance") {
    return fail(400, "Confirm that the customer accepted and the required payment cleared.");
  }
  const leadId = fields.get("leadId") ?? "";
  const payment = (fields.get("paymentReference") ?? "").trim();
  const reference = /^[^\u0000-\u001f\u007f]{3,120}$/;
  if (!leadUuid.test(leadId) || !reference.test(payment)) {
    return fail(400, "Supply a quote ID and a short payment reference.");
  }
  if (!supabaseAdmin) return fail(503, "Database unavailable.");
  const { data: lead, error: lookupError } = await supabaseAdmin.from("leads")
    .select("type,project_type").eq("id", leadId).maybeSingle();
  if (lookupError) return fail(503, "Quote lookup unavailable.");
  if (!lead) return fail(404, "Quote not found.");
  if (!websiteQuote(lead)) return fail(422, "Only website quotes can enter intake.");
  const { data: offer, error: offerError } = await supabaseAdmin.from(offerTable)
    .select("accepted_at").eq("lead_id", leadId).maybeSingle();
  if (offerError) return fail(503, "Quote acceptance lookup unavailable.");
  if (!offer?.accepted_at) return fail(409, "The customer must accept the private quote first.");
  const acceptance = "private-quote:" + offer.accepted_at;
  const { error } = await supabaseAdmin.from("nextforge_quote_clearance").insert({
    lead_id: leadId, acceptance_reference: acceptance, payment_reference: payment,
  });
  if (error?.code === "23505") {
    const { data: previous, error: readError } = await supabaseAdmin.from("nextforge_quote_clearance")
      .select("acceptance_reference,payment_reference").eq("lead_id", leadId).maybeSingle();
    if (readError || !previous) return fail(503, "Confirmation lookup unavailable.");
    if (previous.acceptance_reference !== acceptance || previous.payment_reference !== payment) {
      return fail(409, "Acceptance and payment were already recorded with different references.");
    }
  } else if (error) return fail(503, "Could not record acceptance and payment.");
  return new NextResponse(null, { status: 303, headers: { ...headers, Location: "/admin/leads?lead=" + leadId } });
}
