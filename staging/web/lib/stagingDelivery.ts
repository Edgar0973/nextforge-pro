import "server-only";
import { testPaymentsEnabled } from "@/lib/quoteClearance";

const stagingDatabase = "https://hwipimjpxvkmetbzosvy.supabase.co";
const stagingHost = "nextforge-pro-staging.vercel.app";
const stagingBranch = "staging/workflow-payments-delivery";

export function stagingDeliveryOrigin() {
  if (process.env.NF_STAGING_PRIVATE_DELIVERY !== "1" || !testPaymentsEnabled ||
      process.env.SUPABASE_URL !== stagingDatabase ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NF_LIVE_PRIVATE_DELIVERY === "1" ||
      process.env.NF_LIVE_DELIVERY_EMAIL === "1") return null;

  if (process.env.VERCEL_ENV === "production" &&
      process.env.VERCEL_PROJECT_PRODUCTION_URL === stagingHost &&
      process.env.VERCEL_GIT_COMMIT_REF === stagingBranch) {
    return `https://${stagingHost}`;
  }

  // Preserve the previously authorized isolated preview workflow.
  const host = process.env.VERCEL_URL ?? "";
  if (process.env.VERCEL_ENV !== "preview" ||
      !/^nextforge-pro-staging-[a-z0-9]+-edgardo-sotos-projects\.vercel\.app$/.test(host)) return null;
  return `https://${host}`;
}
