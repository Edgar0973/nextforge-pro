import "server-only";
import { testPaymentsEnabled } from "@/lib/quoteClearance";

export function stagingDeliveryOrigin() {
  const host = process.env.VERCEL_URL ?? "";
  if (process.env.NF_STAGING_PRIVATE_DELIVERY !== "1" || !testPaymentsEnabled ||
      process.env.VERCEL_ENV !== "preview" ||
      !/^nextforge-pro-staging-[a-z0-9]+-edgardo-sotos-projects\.vercel\.app$/.test(host)) return null;
  return `https://${host}`;
}
