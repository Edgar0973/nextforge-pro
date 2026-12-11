import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { findOffer, findReplacedRejectedOffer, offerTable, quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { quoteClearance } from "@/lib/quoteClearance";
import { stripeCheckoutConfig } from "@/lib/stripeCheckout";
import { liveDeliveryEnabled } from "@/lib/liveDelivery";

export const runtime = "nodejs";
type Route = { params: Promise<{ token: string }> };
const reconsiderMs = 30 * 86400000;
const text = (body: string, status: number) => new NextResponse(body, { status, headers: quoteHeaders });
const escapeHtml = (value: string) => value.replace(/[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

export async function GET(_req: NextRequest, { params }: Route) {
  const { token } = await params;
  if (!supabaseAdmin) return text("Quote unavailable.", 503);
  const now = Date.now();
  let offer, replaced = false;
  try {
    offer = await findOffer(supabaseAdmin, token);
    if (!offer) {
      offer = await findReplacedRejectedOffer(supabaseAdmin, token, new Date(now - reconsiderMs).toISOString());
      replaced = Boolean(offer);
    }
  } catch { return text("Quote unavailable.", 503); }
  const expires = offer ? Date.parse(offer.expires_at) : 0;
  const reconsiderUntil = offer?.rejected_at ? Date.parse(offer.rejected_at) + reconsiderMs : 0;
  if (!offer || (!offer.accepted_at && (offer.rejected_at ? reconsiderUntil <= now : expires <= now))) {
    return text("This quote link is invalid or expired.", 404);
  }
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(offer.price_cents / 100);
  const date = (value: number) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/New_York" }).format(value);
  const acceptForm = `<form method="post" action="/offers/${token}"><label><input name="confirm" value="accept" type="checkbox" required> I accept this quote and its terms.</label><button type="submit">${offer.rejected_at ? "Accept original quote" : "Accept quote"}</button></form>`;
  let action = `<p>Review the scope, price, and terms. This offer expires ${date(expires)} (Eastern time).</p>${acceptForm}
    <form method="post" action="/offers/${token}"><button name="confirm" value="reject">Reject quote</button></form>`;
  if (offer.rejected_at) {
    action = `<p role="status">You rejected this quote. You can return until ${date(reconsiderUntil)} (Eastern time).</p>
      ${expires > now ? acceptForm : "<p>The original price and terms have expired.</p>"}
      ${offer.requote_requested_at ? "<p>Your request for a new quote was saved.</p>" :
        `<form method="post" action="/offers/${token}"><label for="changes">What would you like to change?</label>
        <p id="changes-help">Tell us which pages, budget, or timing you want to change.</p>
        <textarea id="changes" name="changes" maxlength="1000" required aria-describedby="changes-help"></textarea>
        <button name="confirm" value="requote">Request a new quote</button></form>`}`;
  }
  const checkoutEnabled = stripeCheckoutConfig(_req.nextUrl.origin);
  if (offer.accepted_at) {
    action = "<p role='status'>Your acceptance is recorded. Work will begin after we confirm your payment.</p>";
    if (checkoutEnabled) {
      const live = checkoutEnabled.live;
      const payment = live ? await supabaseAdmin.rpc("nextforge_live_payment_cleared", { p_lead_id: offer.lead_id }) : null;
      const state = payment ? (payment.error ? "unavailable" : payment.data === true ? "cleared" : "missing") :
        await quoteClearance(supabaseAdmin, offer.lead_id);
      action = state === "cleared" ? `<p role="status">${live ? "Payment" : "Test payment"} received. Your project is ready for NextForge to review and start.</p>` :
        state === "unavailable" ? "<p>Payment status is unavailable. Please try again later.</p>" :
        live && expires <= now ? "<p>Checkout has expired. Contact NextForge for help.</p>" :
          `<p role="status">Your quote is accepted. Work begins after we confirm your payment.</p><form method="post" action="/offers/${token}/checkout"><button>${live ? "Pay now" : "Pay now (test)"}</button></form>`;
      if (live && state === "cleared" && liveDeliveryEnabled(_req.nextUrl.origin)) {
        action += `<form method="post" action="/offers/${token}/verify-email"><button>Verify delivery email</button></form>`;
      }
    } else action += "<p>Payment is arranged separately.</p>";
  }
  if (replaced) action = "<p role='status'>This rejected quote was replaced. Review the new quote using the latest private link.</p>";
  return new NextResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private website quote | NextForge Pro</title>
  <style>body{margin:0;padding:2rem 1rem;background:#080d1c;color:#eff5ff;font:1rem/1.6 system-ui}main{max-width:42rem;margin:auto}header{border-bottom:1px solid #455675;margin-bottom:1.5rem}h1,h2{line-height:1.2}section{background:#111b2e;padding:1rem 1.25rem;border-radius:.75rem;margin:1rem 0}p{white-space:pre-wrap;overflow-wrap:anywhere}button{display:block;margin-top:1rem;padding:.75rem 1rem;background:#7dd3fc;color:#08101d;border:0;border-radius:.5rem;font-weight:700}button:focus-visible,input:focus-visible{outline:3px solid white;outline-offset:3px}body{background:#0a111e;color:#f5f4ef;padding:clamp(1rem,5vw,4rem) 1.25rem}header{padding-bottom:1rem}h1{font-size:clamp(2.4rem,7vw,4rem);letter-spacing:-.055em}section{padding:clamp(1.25rem,4vw,2rem);border:1px solid #344253;background:#111e2d}button{min-height:46px;cursor:pointer;border-radius:.6rem;background:#9be5d5}button[value=reject]{background:transparent;color:#dae1e9;border:1px solid #6a7585}textarea{box-sizing:border-box;width:100%;min-height:7rem;border-radius:.5rem;padding:.75rem;font:inherit}label{display:block;padding:.5rem 0}a{color:#9be5d5}</style>
  <main><header><p>NextForge Pro</p><h1>Your website quote</h1><p>Total: <strong>${amount} USD</strong></p></header><section><h2>Project scope</h2><p>${escapeHtml(offer.scope)}</p></section><section><h2>Terms</h2><p>${escapeHtml(offer.terms)}</p></section>${action}</main></html>`, {
    // Send the origin on the same-origin form POST without exposing the quote path.
    headers: { ...quoteHeaders, "Referrer-Policy": "strict-origin", "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" +
        (checkoutEnabled ? " https://checkout.stripe.com" : "") + "; frame-ancestors 'none'; base-uri 'none'" },
  });
}

export async function POST(req: NextRequest, { params }: Route) {
  const { token } = await params;
  if (!quoteToken.test(token)) return text("This quote link is invalid or expired.", 404);
  if (req.headers.get("origin") !== req.nextUrl.origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return text("Invalid origin.", 403);
  }
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) return text("Expected quote confirmation.", 415);
  const body = await req.text();
  if (Buffer.byteLength(body, "utf8") > 16000) return text("Form too large.", 413);
  const fields = new URLSearchParams(body);
  const confirms = fields.getAll("confirm");
  if (confirms.length !== 1 || !["accept", "reject", "requote"].includes(confirms[0])) return text("Select a quote decision.", 400);
  if (!supabaseAdmin) return text("Quote unavailable.", 503);
  const now = new Date().toISOString();
  const cutoff = new Date(Date.parse(now) - reconsiderMs).toISOString();
  const redirect = () => new NextResponse(null, { status: 303, headers: { ...quoteHeaders, Location: "/offers/" + token } });
  const decision = confirms[0];
  const changes = fields.get("changes")?.trim() ?? "";
  if (decision === "requote" && (fields.getAll("changes").length !== 1 || !changes || changes.length > 1000)) {
    return text("Enter the changes you want in 1 to 1,000 characters.", 400);
  }
  let update = supabaseAdmin.from(offerTable).update(decision === "accept" ? { accepted_at: now } :
    decision === "reject" ? { rejected_at: now } : { requote_requested_at: now, requote_message: changes })
    .eq("token_hash", tokenHash(token)).is("accepted_at", null);
  if (decision === "accept") {
    let offer;
    try { offer = await findOffer(supabaseAdmin, token); }
    catch { return text("Quote unavailable.", 503); }
    if (offer?.accepted_at) return redirect();
    if (!offer || (offer.rejected_at && Date.parse(offer.rejected_at) <= Date.parse(cutoff))) {
      return text("This quote decision is no longer available.", 409);
    }
    update = update.gt("expires_at", now);
    update = offer.rejected_at ? update.eq("rejected_at", offer.rejected_at) : update.is("rejected_at", null);
  }
  if (decision === "reject") update = update.is("rejected_at", null).gt("expires_at", now);
  if (decision === "requote") update = update.is("requote_requested_at", null).gt("rejected_at", cutoff);
  const { data, error } = await update.select("token_hash").maybeSingle();
  if (error) return text("Could not record your quote decision.", 503);
  if (data) return redirect();
  try {
    const offer = await findOffer(supabaseAdmin, token);
    if (offer && ((decision === "accept" && offer.accepted_at) ||
        (!offer.accepted_at && Date.parse(offer.rejected_at ?? "") > Date.parse(cutoff) &&
          (decision === "reject" || (decision === "requote" && offer.requote_requested_at))))) return redirect();
  } catch { return text("Quote unavailable.", 503); }
  return text("This quote decision is no longer available.", 409);
}
