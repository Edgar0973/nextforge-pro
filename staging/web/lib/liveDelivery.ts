import "server-only";
import { testPaymentsEnabled } from "@/lib/quoteClearance";

export const liveDeliveryOrigin = "https://www.nextforgepro.com";

export function liveDeliveryEnabled(origin: string) {
  return origin === liveDeliveryOrigin && process.env.NF_LIVE_PRIVATE_DELIVERY === "1" &&
    process.env.VERCEL_ENV === "production" && !testPaymentsEnabled &&
    process.env.SUPABASE_URL === "https://cgsqilfklcjxcvpnjorw.supabase.co";
}
