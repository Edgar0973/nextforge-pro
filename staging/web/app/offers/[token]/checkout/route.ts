import { NextRequest, NextResponse } from "next/server";
import { findOffer, quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { quoteClearance } from "@/lib/quoteClearance";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { stripeCheckoutConfig } from "@/lib/stripeCheckout";
import { reserveLiveCheckout } from "@/lib/liveCheckoutReservation";

export const runtime = "nodejs";
const reply = (message: string, status: number) => new NextResponse(message, { status, headers: quoteHeaders });

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const config = stripeCheckoutConfig(req.nextUrl.origin);
  if (!config) return reply("Checkout is unavailable.", 404);
  const { live, secret } = config;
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
    const digest = tokenHash(token);
    let expiry: number | undefined;
    if (live) {
      const { data, error } = await reserveLiveCheckout(supabaseAdmin, digest, secret);
      if (error) return reply("Payment status unavailable.", 503);
      if (!Number.isSafeInteger(data)) return reply("Checkout is unavailable for this quote. Contact NextForge for help.", 409);
      expiry = data;
    } else {
      const clearance = await quoteClearance(supabaseAdmin, offer.lead_id);
      if (clearance === "unavailable") return reply("Payment status unavailable.", 503);
      if (clearance === "cleared") return reply("Payment is already recorded.", 409);
    }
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
    if (live) {
      payload.set("expires_at", String(expiry));
      payload.set("metadata[nextforge_flow]", "website_quote_live");
    }
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + secret, "Idempotency-Key": live ? `nf-live-${digest}-${expiry}` : "nf-test-" + digest,
        "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2026-11-18.endive" },
      body: payload,
    });
    if (!response.ok) return reply("Checkout could not be opened.", 503);
    const session = await response.json();
    if (session.livemode !== live || session.status !== "open" || session.payment_status !== "unpaid" ||
        session.currency !== "usd" || session.amount_total !== offer.price_cents ||
        (live && (!/^cs_live_[A-Za-z0-9]+$/.test(session.id ?? "") || session.client_reference_id !== digest || session.expires_at !== expiry)) ||
        typeof session.url !== "string" || new URL(session.url).origin !== "https://checkout.stripe.com") {
      return reply("Checkout could not be verified.", 503);
    }
    if (live) {
      const saved = await supabaseAdmin.from("nextforge_live_checkout_reservations")
        .update({ checkout_session: session.id }).eq("quote_version", digest).eq("expires_epoch", expiry)
        .or(`checkout_session.is.null,checkout_session.eq.${session.id}`).select("checkout_session").maybeSingle();
      if (saved.error || !saved.data) return reply("Checkout could not be recorded.", 503);
    }
    return new NextResponse(null, { status: 303, headers: { ...quoteHeaders, Location: session.url } });
  } catch {
    return reply("Checkout could not be opened.", 503);
  }
}
