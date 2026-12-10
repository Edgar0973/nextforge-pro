import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function reserveLiveCheckout(db: SupabaseClient, quoteVersion: string, stripeSecret: string) {
  const requestReservation = () => db.rpc("nextforge_reserve_live_checkout", { p_version: quoteVersion });
  const reservation = await requestReservation();
  if (reservation.error || reservation.data !== null) return reservation;

  const prior = await db.from("nextforge_live_checkout_reservations")
    .select("checkout_session,expires_epoch").eq("quote_version", quoteVersion).maybeSingle();
  if (prior.error) return prior;
  const sessionId = prior.data?.checkout_session;
  const expires = prior.data?.expires_epoch;
  if (typeof sessionId !== "string" || !/^cs_live_[A-Za-z0-9]+$/.test(sessionId) ||
      typeof expires !== "number" || !Number.isSafeInteger(expires) ||
      expires > Math.floor(Date.now() / 1000)) return reservation;

  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + stripeSecret, "Stripe-Version": "2026-11-18.endive" },
  });
  if (!response.ok) throw new Error("Could not verify the previous Checkout session.");
  const session = await response.json();
  if (session.id !== sessionId || session.livemode !== true || session.client_reference_id !== quoteVersion ||
      session.status !== "expired" || session.payment_status !== "unpaid") return reservation;

  const retired = await db.from("nextforge_live_checkout_reservations").delete()
    .eq("quote_version", quoteVersion).eq("checkout_session", sessionId).eq("expires_epoch", expires);
  if (retired.error) return retired;
  return requestReservation();
}
