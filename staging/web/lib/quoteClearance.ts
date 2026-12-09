import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const leadUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const testPaymentsEnabled = process.env.NF_STRIPE_TEST_PAYMENTS === "1";

export function websiteQuote(lead: { type: string; project_type: string | null }) {
  return lead.type === "quote" && (lead.project_type === "website" || lead.project_type === "brand-and-site");
}

export async function quoteClearance(database: SupabaseClient, leadId: string) {
  if (testPaymentsEnabled) {
    const { data, error } = await database.rpc("nextforge_test_payment_cleared", { p_lead_id: leadId });
    return error ? "unavailable" : data === true ? "cleared" : "missing";
  }
  const { data, error } = await database.from("nextforge_quote_clearance")
    .select("lead_id").eq("lead_id", leadId).maybeSingle();
  return error ? "unavailable" : data ? "cleared" : "missing";
}
