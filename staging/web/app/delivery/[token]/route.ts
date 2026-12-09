import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { quoteClearance } from "@/lib/quoteClearance";
import { stagingDeliveryOrigin } from "@/lib/stagingDelivery";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

const responseHeaders = { ...quoteHeaders, "X-Content-Type-Options": "nosniff" };
const empty = (status: number) => new Response(null, { status, headers: responseHeaders });

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  if (request.nextUrl.origin !== stagingDeliveryOrigin()) return empty(404);

  const { token } = await context.params;
  if (!quoteToken.test(token)) return empty(404);
  if (!supabaseAdmin) return empty(503);
  const hash = tokenHash(token);
  const { data: delivery, error } = await supabaseAdmin.from("nextforge_private_deliveries")
    .select("order_id,package_sha256,expires_at,nextforge_workflow_progress!inner(stage,status)")
    .eq("token_sha256", hash)
    .is("revoked_at", null)
    .eq("nextforge_workflow_progress.stage", "Delivery")
    .eq("nextforge_workflow_progress.status", "approved")
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) return empty(503);
  if (!delivery) return empty(404);

  const order = delivery.order_id;
  const leadId = order.replace(/^nf_(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const payment = await quoteClearance(supabaseAdmin, leadId);
  if (payment === "unavailable") return empty(503);
  if (payment !== "cleared") return empty(404);

  const archive = await supabaseAdmin.storage.from("nextforge-private-deliveries")
    .download(`${order}/${delivery.package_sha256}.zip`);
  if (archive.error || !archive.data || archive.data.size > 20 * 1024 * 1024) return empty(503);

  const body = await archive.data.arrayBuffer();
  if (createHash("sha256").update(new Uint8Array(body)).digest("hex") !== delivery.package_sha256) return empty(503);
  const latest = await supabaseAdmin.from("nextforge_private_deliveries")
    .select("token_sha256,nextforge_workflow_progress!inner(stage,status)")
    .eq("token_sha256", hash)
    .is("revoked_at", null)
    .eq("nextforge_workflow_progress.stage", "Delivery")
    .eq("nextforge_workflow_progress.status", "approved")
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (latest.error) return empty(503);
  if (!latest.data) return empty(404);
  return new Response(body, {
    headers: {
      ...responseHeaders,
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="NextForge-Delivery.zip"',
    },
  });
}
