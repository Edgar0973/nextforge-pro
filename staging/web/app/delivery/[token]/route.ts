import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { quoteClearance } from "@/lib/quoteClearance";
import { liveDeliveryEnabled } from "@/lib/liveDelivery";
import { stagingDeliveryOrigin } from "@/lib/stagingDelivery";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

const responseHeaders = { ...quoteHeaders, "X-Content-Type-Options": "nosniff" };
const empty = (status: number) => new Response(null, { status, headers: responseHeaders });

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const live = liveDeliveryEnabled(request.nextUrl.origin);
  if (!live && request.nextUrl.origin !== stagingDeliveryOrigin()) return empty(404);

  const { token } = await context.params;
  if (!quoteToken.test(token)) return empty(404);
  const db = supabaseAdmin;
  if (!db) return empty(503);
  const hash = tokenHash(token);
  const lookup = () => live
    ? db.rpc("nextforge_find_live_delivery", { p_token_sha256: hash }).maybeSingle<{ order_id: string; package_sha256: string }>()
    : db.from("nextforge_private_deliveries")
      .select("order_id,package_sha256,nextforge_workflow_progress!inner(stage,status)")
      .eq("token_sha256", hash)
      .is("revoked_at", null)
      .eq("nextforge_workflow_progress.stage", "Delivery")
      .eq("nextforge_workflow_progress.status", "approved")
      .gt("expires_at", new Date().toISOString()).maybeSingle();
  const { data: delivery, error } = await lookup();
  if (error) return empty(503);
  if (!delivery) return empty(404);

  const order = delivery.order_id;
  if (!live) {
    const leadId = order.replace(/^nf_(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    const payment = await quoteClearance(db, leadId);
    if (payment === "unavailable") return empty(503);
    if (payment !== "cleared") return empty(404);
  }

  const archive = await db.storage.from(live ? "nextforge-live-deliveries" : "nextforge-private-deliveries")
    .download(`${order}/${delivery.package_sha256}.zip`);
  if (archive.error || !archive.data || archive.data.size > 20 * 1024 * 1024) return empty(503);

  const body = await archive.data.arrayBuffer();
  if (createHash("sha256").update(new Uint8Array(body)).digest("hex") !== delivery.package_sha256) return empty(503);
  const latest = await lookup();
  if (latest.error) return empty(503);
  if (latest.data?.order_id !== order || latest.data?.package_sha256 !== delivery.package_sha256) return empty(404);
  return new Response(body, {
    headers: {
      ...responseHeaders,
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="NextForge-Delivery.zip"',
    },
  });
}
