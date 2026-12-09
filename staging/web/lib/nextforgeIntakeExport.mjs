// Pure, side-effect-free representation of a reviewed website quote.
// Deliberately excludes email, name, company and any payment or secret data.
export const WEBSITE_SERVICES = Object.freeze([
  'business-website', 'ecommerce-website', 'website-redesign', 'landing-page',
]);
const SERVICE_SET = new Set(WEBSITE_SERVICES);
const ELIGIBLE_QUOTE_TYPES = new Set(['website', 'brand-and-site']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function makeIntakeOrder(lead, service, approvedBrief) {
  if (!lead || typeof lead !== 'object' || lead.type !== 'quote') throw new Error('NOT_A_QUOTE');
  if (!UUID.test(lead.id || '')) throw new Error('INVALID_LEAD_ID');
  if (!ELIGIBLE_QUOTE_TYPES.has(lead.project_type)) throw new Error('REQUIRES_WEBSITE_QUOTE');
  if (!SERVICE_SET.has(service)) throw new Error('INVALID_WEBSITE_SERVICE');
  if (typeof lead.message !== 'string') throw new Error('MISSING_PROJECT_DETAILS');
  if (typeof approvedBrief !== 'string') throw new Error('OWNER_BRIEF_REQUIRED');
  const clean = approvedBrief.replace(/[\r\n\t]+/g, ' ').replace(/[<>\0-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim();
  // Do not silently truncate customer instructions; the owner must review a <=500-char brief.
  if (clean.length < 3 || clean.length > 500) throw new Error('BRIEF_MUST_BE_3_TO_500_CHARACTERS');
  // Stable per-order opaque refs; never expose contact data in the orchestration registry.
  return {
    orderId: `nf_${lead.id.replaceAll('-', '').toLowerCase()}`,
    customerRef: `cust_${lead.id.replaceAll('-', '').toLowerCase()}`,
    service,
    brief: clean,
  };
}
