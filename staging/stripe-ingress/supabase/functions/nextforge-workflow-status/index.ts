import { timingSafeEqual } from "node:crypto";
import { createHandler } from "./handler.mjs";

const staging = "https://hwipimjpxvkmetbzosvy.supabase.co";
const origin = Deno.env.get("SUPABASE_URL");
const token = Deno.env.get("NF_STAGING_STATUS_TOKEN");
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const encoder = new TextEncoder();
const expected = token && /^[a-f0-9]{64}$/.test(token) ? encoder.encode("Bearer " + token) : null;

Deno.serve(createHandler({
  authorize(value: string | null) {
    if (origin !== staging || !service || !expected || !value) return false;
    const actual = encoder.encode(value);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  },
  async update(snapshot: { orderId: string; updatedAt: string; stage: string; status: string }) {
    const response = await fetch(staging + "/rest/v1/rpc/nextforge_sync_workflow_progress", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: { apikey: service!, Authorization: "Bearer " + service, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_order_id: snapshot.orderId, p_updated_at: snapshot.updatedAt,
        p_stage: snapshot.stage, p_status: snapshot.status,
      }),
    });
    if (!response.ok) throw new Error("Progress RPC failed");
    const result = await response.json();
    if (typeof result !== "boolean") throw new Error("Unexpected progress RPC response");
    return result;
  },
}));
