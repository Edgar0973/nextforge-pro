import "server-only";
import { testPaymentsEnabled } from "@/lib/quoteClearance";

export function stripeCheckoutConfig(origin: string) {
  const testSecret = process.env.NF_STRIPE_TEST_SECRET_KEY;
  if (testPaymentsEnabled && process.env.NF_STRIPE_TEST_CHECKOUT === "1" && testSecret?.startsWith("sk_test_")) {
    return { live: false, secret: testSecret };
  }

  const liveSecret = process.env.NF_STRIPE_LIVE_SECRET_KEY;
  if (!testPaymentsEnabled && process.env.VERCEL_ENV === "production" &&
      process.env.SUPABASE_URL === "https://cgsqilfklcjxcvpnjorw.supabase.co" &&
      origin === "https://www.nextforgepro.com" && process.env.NF_STRIPE_LIVE_CHECKOUT === "1" &&
      process.env.NF_STRIPE_LIVE_WEBHOOK === "1" && process.env.NF_STRIPE_LIVE_WEBHOOK_SECRET?.startsWith("whsec_") &&
      liveSecret?.startsWith("sk_live_")) return { live: true, secret: liveSecret };
  return null;
}
