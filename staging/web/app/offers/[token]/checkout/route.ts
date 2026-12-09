import { NextRequest, NextResponse } from "next/server";
import { findOffer, quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { quoteClearance } from "@/lib/quoteClearance";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
const reply = (message: string, status: number) => new NextResponse(message, { status, headers: quoteHeaders });

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const secret = process.env.NF_STRIPE_TEST_SECRET_KEY;
  if (process.env.NF_STRIPE_TEST_CHECKOUT !== "1" || !secret?.startsWith("sk_test_")) {
    return reply("Test checkout is unavailable.", 404);
  }
  const { token } = await params;
  if (!quoteToken.test(token)) return reply("Quote unavailable.", 404);
  if (req.headers.get("origin") !== req.nextUrl.origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return reply("Open the quote page and try again.", 403);
  }
  if (!supabaseAdmin) return reply("Quote unavailable.", 503);
  try {
    const offer = await findOffer(supabaseAdmin, token);
    if (!offer) return reply("Quote unavailable.", 404);
    if (!offer.accepted_at) return reply("Accept the quote before paying.", 409);
    const clearance = await quoteClearance(supabaseAdmin, offer.lead_id);
    if (clearance === "unavailable") return reply("Payment status unavailable.", 503);
    if (clearance === "cleared") return reply("Payment is already recorded.", 409);
    const digest = tokenHash(token);
    // Use a token-free return page so the private quote link stays out of Stripe metadata and URLs.
    const returnUrl = new URL("/quote/checkout-return", req.nextUrl.origin).toString();
    const payload = new URLSearchParams({
      mode: "payment", success_url: returnUrl, cancel_url: returnUrl,
      client_reference_id: digest,
      "allowed_payment_method_types[0]": "card",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(offer.price_cents),
      "line_items[0][price_data][product_data][name]": "NextForge Pro website quote",
      "metadata[quote_version]": digest,
    });
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + secret, "Idempotency-Key": "nf-test-" + digest,
        "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2026-11-18.endive" },
      body: payload,
    });
    if (!response.ok) return reply("Test checkout could not be opened.", 503);
    const session = await response.json();
    if (session.livemode !== false || session.status !== "open" || session.payment_status !== "unpaid" ||
        session.currency !== "usd" || session.amount_total !== offer.price_cents ||
        typeof session.url !== "string" || new URL(session.url).origin !== "https://checkout.stripe.com") {
      return reply("Test checkout could not be verified.", 503);
    }
    return new NextResponse(null, { status: 303, headers: { ...quoteHeaders, Location: session.url } });
  } catch {
    return reply("Test checkout could not be opened.", 503);
  }
}
