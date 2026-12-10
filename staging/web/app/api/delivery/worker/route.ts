import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { dispatchLiveDelivery } from "@/lib/dispatchLiveDelivery";
import { liveDeliveryEnabled } from "@/lib/liveDelivery";
import { quoteHeaders } from "@/lib/privateQuote";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const reply = (status: number, result: object) => Response.json(result, { status, headers: quoteHeaders });

export async function POST(req: NextRequest) {
  if (!liveDeliveryEnabled(req.nextUrl.origin) || process.env.NF_LIVE_DELIVERY_EMAIL !== "1") return reply(404, {});
  const secret = process.env.NF_LIVE_DELIVERY_WORKER_TOKEN ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(auth);
  if (!/^[a-f0-9]{64}$/.test(secret) || expected.length !== supplied.length || !timingSafeEqual(supplied, expected)) {
    return reply(401, {});
  }
  if (!supabaseAdmin) return reply(503, {});
  const text = await req.text();
  if (Buffer.byteLength(text) > 512) return reply(413, {});
  let body;
  try { body = JSON.parse(text); } catch { return reply(400, {}); }
  const { order, digest, phase, updatedAt } = body ?? {};
  if (typeof order !== "string" || !/^nf_[a-f0-9]{32}$/.test(order) ||
      typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest) || !["prepare", "commit"].includes(phase) ||
      typeof updatedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(updatedAt) ||
      !Number.isFinite(Date.parse(updatedAt)) || Date.parse(updatedAt) > Date.now() + 60000) {
    return reply(400, {});
  }

  const db = supabaseAdmin;
  const previous = await db.from("nextforge_live_delivery_mail").select("outcome")
    .eq("order_id", order).eq("package_sha256", digest).maybeSingle();
  if (previous.error) return reply(503, {});
  if (previous.data) return reply(200, { outcome: previous.data.outcome });

  if (phase === "commit") {
    const result = await dispatchLiveDelivery(db, order, digest, true);
    return reply(result.status, { message: result.message });
  }
  const progress = await db.rpc("nextforge_sync_workflow_progress", {
    p_order_id: order, p_updated_at: updatedAt, p_stage: "Delivery", p_status: "approved",
  });
  if (progress.error) return reply(503, {});
  const workflow = await db.from("nextforge_workflow_progress").select("order_id")
    .eq("order_id", order).eq("stage", "Delivery").eq("status", "approved").maybeSingle();
  if (workflow.error) return reply(503, {});
  if (!workflow.data) return reply(409, {});
  const payment = await db.rpc("nextforge_live_payment_cleared", { p_lead_id: order.slice(3) });
  if (payment.error) return reply(503, {});
  if (payment.data !== true) return reply(409, {});

  const registered = await db.from("nextforge_live_delivery_packages").select("package_sha256")
    .eq("order_id", order).maybeSingle();
  if (registered.error) return reply(503, {});
  if (registered.data) return registered.data.package_sha256 === digest ?
    reply(200, { outcome: "registered" }) : reply(409, {});

  const signed = await db.storage.from("nextforge-live-deliveries")
    .createSignedUploadUrl(`${order}/${digest}.zip`, { upsert: false });
  if (signed.error || !signed.data) return reply(503, {});
  return reply(200, { uploadUrl: signed.data.signedUrl });
}
