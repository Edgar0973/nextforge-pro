import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { makeIntakeOrder } from '@/lib/nextforgeIntakeExport.mjs';
import { quoteClearance } from '@/lib/quoteClearance';

export const runtime = 'nodejs';

function reject(status: number, message: string) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

// This endpoint MUST be covered by the authenticated /api/admin/:path* proxy matcher.
// No webhook, provider invocation, payment or deployment occurs in this handler.
export async function POST(req: NextRequest) {
  // Browser-sourced POST with Basic authentication: enforce same-origin against CSRF.
  const origin = req.headers.get('origin');
  if (!origin || origin !== req.nextUrl.origin) return reject(403, 'Invalid request origin.');
  if (req.headers.get('sec-fetch-site') === 'cross-site') return reject(403, 'Cross-site request rejected.');
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get('content-type') ?? '')) {
    return reject(415, 'Expected an administrator form submission.');
  }
  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > 4096) return reject(413, 'Request too large.');
  const fields = new URLSearchParams(raw);
  if (fields.getAll('leadId').length !== 1 || fields.getAll('service').length !== 1 || fields.getAll('confirm').length !== 1 || fields.getAll('brief').length !== 1) {
    return reject(400, 'Invalid approval form.');
  }
  const leadId = fields.get('leadId') ?? '';
  const service = fields.get('service') ?? '';
  const brief = fields.get('brief') ?? '';
  if (fields.get('confirm') !== 'approve') return reject(400, 'Explicit approval required.');
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(leadId)) return reject(400, 'Invalid lead identifier.');
  if (!supabaseAdmin) return reject(503, 'Database is unavailable.');
  const { data, error } = await supabaseAdmin
    .from('leads')
    .select('id,type,project_type,message')
    .eq('id', leadId)
    .maybeSingle();
  if (error) return reject(500, 'Unable to retrieve the quote.');
  if (!data) return reject(404, 'Quote not found.');
  const clearance = await quoteClearance(supabaseAdmin, leadId);
  if (clearance === 'unavailable') return reject(503, 'Confirmation lookup unavailable.');
  if (clearance === 'missing') return reject(409, 'Record customer acceptance and the required payment first.');
  let order;
  try { order = makeIntakeOrder(data, service, brief); }
  catch (e) {
    const code = e instanceof Error ? e.message : 'INVALID_QUOTE';
    return reject(422, `Quote cannot be exported: ${code}`);
  }
  return new NextResponse(JSON.stringify(order, null, 2) + '\n', {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${order.orderId}.json"`,
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
