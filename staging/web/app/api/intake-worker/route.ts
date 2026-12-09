import { timingSafeEqual, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { quoteClearance, testPaymentsEnabled } from '@/lib/quoteClearance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };
function result(status: number, obj: object) { return NextResponse.json(obj, { status, headers: NO_STORE }); }
function authorized(req: NextRequest) {
  const expected = process.env.NEXTFORGE_INTAKE_WORKER_TOKEN;
  if (!expected || expected.length < 32) return false;
  const given = req.headers.get('authorization') || '';
  if (!given.startsWith('Bearer ')) return false;
  const a = Buffer.from(given.slice(7), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
const MAX_ATTEMPTS = 5;
const stages = ["Requirements", "Design", "Implementation", "Verification", "Delivery"];
const statuses = ["ready", "running", "awaiting-review", "approved", "failed", "cancelled"];

// This reports existing workflow state. The staging RPC only updates imported
// orders and ignores snapshots older than the last one it received.
export async function PATCH(req: NextRequest) {
  if (!authorized(req)) return result(401, { error: "Unauthorized" });
  if (process.env.NEXTFORGE_STAGING_PROGRESS_SYNC !== "1" || process.env.VERCEL_ENV === "production") {
    return result(404, { error: "Progress reporting is unavailable" });
  }
  if (!supabaseAdmin) return result(503, { error: "Database unavailable" });
  if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) {
    return result(415, { error: "Expected JSON" });
  }
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > 1024) return result(413, { error: "Too large" });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return result(400, { error: "Invalid workflow snapshot" });
  }
  if (!body || typeof body.orderId !== "string" || !/^nf_[a-f0-9]{32}$/.test(body.orderId) ||
      typeof body.stage !== "string" || !stages.includes(body.stage) ||
      typeof body.status !== "string" || !statuses.includes(body.status) ||
      typeof body.updatedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(body.updatedAt) ||
      !Number.isFinite(Date.parse(body.updatedAt)) || Date.parse(body.updatedAt) > Date.now() + 60_000) {
    return result(400, { error: "Invalid workflow snapshot" });
  }
  const { data, error } = await supabaseAdmin.rpc("nextforge_sync_workflow_progress", {
    p_order_id: body.orderId,
    p_updated_at: body.updatedAt,
    p_stage: body.stage,
    p_status: body.status,
  });
  if (error) return result(503, { error: "Could not sync workflow progress" });
  return result(200, { ok: true, updated: data === true });
}

// Authenticated local worker only. Claims one order for a bounded lease.
export async function GET(req: NextRequest) {
  if (!authorized(req)) return result(401, { error: 'Unauthorized' });
  if (!supabaseAdmin) return result(503, { error: 'Database unavailable' });
  const now = new Date();
  const nowIso = now.toISOString();
  const { error: expiryError } = await supabaseAdmin.from('nextforge_intake_outbox')
    .update({ state: 'pending', lease_token: null, lease_until: null, updated_at: nowIso })
    .eq('state', 'leased').lt('lease_until', nowIso).lt('attempts', MAX_ATTEMPTS);
  if (expiryError) return result(503, { error: 'Lease maintenance unavailable' });
  const { error: exhaustedError } = await supabaseAdmin.from('nextforge_intake_outbox')
    .update({ state: 'failed', lease_token: null, lease_until: null, updated_at: nowIso, last_error: 'Retry limit reached' })
    .eq('state', 'leased').lt('lease_until', nowIso).gte('attempts', MAX_ATTEMPTS);
  if (exhaustedError) return result(503, { error: 'Retry maintenance unavailable' });
  // Optimistic compare-and-set claim: concurrent workers cannot both claim the same row.
  const { data: pending, error: queryError } = await supabaseAdmin.from('nextforge_intake_outbox')
    .select('order_id,attempts').eq('state', 'pending').order('approved_at', { ascending: true }).limit(10);
  if (queryError) return result(503, { error: 'Queue unavailable' });
  for (const item of pending ?? []) {
    if (testPaymentsEnabled) {
      const lead = /^nf_([a-f0-9]{8})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{12})$/.exec(item.order_id);
      if (!lead) continue;
      const clearance = await quoteClearance(supabaseAdmin, lead.slice(1).join("-"));
      if (clearance === "unavailable") return result(503, { error: "Payment verification unavailable" });
      if (clearance !== "cleared") continue;
    }
    const token = randomUUID();
    const leaseUntil = new Date(now.getTime() + 120_000).toISOString();
    const { data, error } = await supabaseAdmin.from('nextforge_intake_outbox')
      .update({ state: 'leased', lease_token: token, lease_until: leaseUntil, attempts: item.attempts + 1, updated_at: nowIso })
      .eq('order_id', item.order_id).eq('state', 'pending').eq('attempts', item.attempts)
      .select('order_id,order_json,lease_token,lease_until').maybeSingle();
    if (error) return result(503, { error: 'Order claim failed' });
    if (data) return result(200, { orderId: data.order_id, order: data.order_json, leaseToken: data.lease_token, leaseUntil: data.lease_until });
  }
  return result(200, { empty: true });
}

// ACK only after successful idempotent local intake import; token is lease-specific.
export async function POST(req: NextRequest) {
  if (!authorized(req)) return result(401, { error: 'Unauthorized' });
  if (!supabaseAdmin) return result(503, { error: 'Database unavailable' });
  if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers.get('content-type') || '')) return result(415, { error: 'Expected JSON' });
  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > 1024) return result(413, { error: 'Too large' });
  let body: { orderId?: unknown; leaseToken?: unknown };
  try { body = JSON.parse(raw); } catch { return result(400, { error: 'Invalid JSON' }); }
  if (typeof body.orderId !== 'string' || !/^nf_[a-f0-9]{32}$/.test(body.orderId) ||
      typeof body.leaseToken !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.leaseToken)) return result(400, { error: 'Invalid acknowledgment' });
  const { data, error } = await supabaseAdmin.from('nextforge_intake_outbox')
    .update({ state: 'imported', imported_at: new Date().toISOString(), updated_at: new Date().toISOString(), lease_until: null, lease_token: null, last_error: null })
    .eq('order_id', body.orderId).eq('state', 'leased').eq('lease_token', body.leaseToken)
    .gt('lease_until', new Date().toISOString())
    .select('order_id').maybeSingle();
  if (error) return result(503, { error: 'Acknowledgment unavailable' });
  if (!data) return result(409, { error: 'Unknown, expired, or previously acknowledged lease' });
  return result(200, { ok: true, orderId: data.order_id, state: 'imported' });
}
