import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { makeIntakeOrder } from '@/lib/nextforgeIntakeExport.mjs';
import { quoteClearance } from '@/lib/quoteClearance';

export const runtime = 'nodejs';
function json(status: number, data: object) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

// Access protected by proxy.ts /api/admin/:path*; never called by a public quote form.
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || origin !== req.nextUrl.origin || req.headers.get('sec-fetch-site') === 'cross-site') {
    return json(403, { error: 'Invalid origin.' });
  }
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get('content-type') ?? '')) {
    return json(415, { error: 'Expected an administrator form.' });
  }
  if (!supabaseAdmin) return json(503, { error: 'Database unavailable.' });
  const body = await req.text();
  if (Buffer.byteLength(body, 'utf8') > 4096) return json(413, { error: 'Form too large.' });
  const fields = new URLSearchParams(body);
  if (['leadId','service','brief','confirm'].some(k => fields.getAll(k).length !== 1)) {
    return json(400, { error: 'Missing or duplicate approval fields.' });
  }
  if (fields.get('confirm') !== 'approve-live-intake') return json(400, { error: 'Owner approval required.' });
  const leadId = fields.get('leadId') || '';
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(leadId)) return json(400, { error: 'Invalid quote ID.' });
  const success = (status: number, data: object) => fields.get('returnToLeads') === '1'
    ? new NextResponse(null, { status: 303, headers: {
        'Cache-Control': 'private, no-store', Location: '/admin/leads?lead=' + leadId
      } })
    : json(status, data);
  const { data: lead, error: queryError } = await supabaseAdmin.from('leads')
    .select('id,type,project_type,message').eq('id', leadId).maybeSingle();
  if (queryError) return json(500, { error: 'Could not read quote.' });
  if (!lead) return json(404, { error: 'Quote not found.' });
  const clearance = await quoteClearance(supabaseAdmin, leadId);
  if (clearance === 'unavailable') return json(503, { error: 'Confirmation lookup unavailable.' });
  if (clearance === 'missing') return json(409, { error: 'Record customer acceptance and the required payment first.' });
  let order;
  try { order = makeIntakeOrder(lead, fields.get('service') ?? '', fields.get('brief') ?? ''); }
  catch (e) { return json(422, { error: e instanceof Error ? e.message : 'Invalid order' }); }
  const { error: insertError } = await supabaseAdmin.from('nextforge_intake_outbox')
    .insert({ order_id: order.orderId, order_json: order, state: 'pending' });
  if (insertError) {
    // An existing order must NEVER be silently reapproved with different instructions.
    if (insertError.code === '23505') {
      const { data: existing, error: readError } = await supabaseAdmin.from('nextforge_intake_outbox')
        .select('order_json,state').eq('order_id', order.orderId).maybeSingle();
      if (readError || !existing) return json(500, { error: 'Existing order lookup failed.' });
      const previous = existing.order_json as typeof order;
      if (previous.orderId !== order.orderId || previous.customerRef !== order.customerRef || previous.service !== order.service || previous.brief !== order.brief) {
        return json(409, { error: 'Order already approved with different details; manual review required.' });
      }
      return success(200, { ok: true, orderId: order.orderId, state: existing.state, duplicate: true });
    }
    console.error('[intake-approve] Supabase queue insert failed', insertError.code);
    return json(503, { error: 'Intake queue not ready. Check database migration.' });
  }
  return success(201, { ok: true, orderId: order.orderId, state: 'pending' });
}
