import "server-only";
import StartProjectButton from "./StartProjectButton";
import StagingDeliveryControls from "./StagingDeliveryControls";
import LiveDeliveryControls from "./LiveDeliveryControls";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { formatInNJ } from "@/lib/datetime";
import { quoteClearance, testPaymentsEnabled, websiteQuote } from "@/lib/quoteClearance";
import { offerTable } from "@/lib/privateQuote";
import { sessionEnabled } from "@/lib/stagingAdminSession";

type Lead = {
  id: string;
  type: string;
  name: string | null;
  email: string;
  company: string | null;
  project_type: string | null;
  budget: string | null;
  timeline: string | null;
  message: string | null;
  source_page: string | null;
  created_at: string;
};
type TestPayment = { payment_intent: string; amount_cents: number; currency: string; confirmed_at: string };

function TestPaymentDetails({ payment }: { payment: TestPayment }) {
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: payment.currency }).format(payment.amount_cents / 100);
  return (
    <dl className="space-y-1 text-sm text-slate-300">
      <div><dt className="inline">Stripe test amount </dt><dd className="inline">{amount}</dd></div>
      <div><dt className="inline">Confirmed </dt><dd className="inline">{formatInNJ(payment.confirmed_at)}</dd></div>
      <div><dt className="inline">Payment reference </dt><dd className="inline break-all">{payment.payment_intent}</dd></div>
    </dl>
  );
}

export const dynamic = "force-dynamic";

async function fetchLeads(): Promise<Lead[]> {
  if (!supabaseAdmin) {
    console.error("[admin/leads] Database configuration unavailable.");
    return [];
  }
  const leads: Lead[] = [];
  const batchSize = 250;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabaseAdmin.from("leads")
      .select("id,type,name,email,company,project_type,budget,timeline,message,source_page,created_at")
      .order("created_at", { ascending: false }).order("id")
      .range(offset, offset + batchSize - 1);
    if (error) throw new Error("Could not load the Admin inbox.");
    leads.push(...(data ?? []));
    if (!data || data.length < batchSize) return leads;
  }
}

function IntakeForm({ leadId, brief }: { leadId: string; brief: string }) {
  const id = leadId;
  const field = "block w-full min-w-0 rounded-lg border border-slate-500/70 bg-slate-950 px-3 py-2 text-slate-100";
  return (
    <form action="/api/admin/intake-approve" method="post" className="space-y-4">
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="returnToLeads" value="1" />
      <div>
        <label htmlFor={`service-${id}`} className="mb-1 block font-medium">Website service</label>
        <select id={`service-${id}`} name="service" required defaultValue="business-website" className={field}>
          <option value="business-website">Business website</option>
          <option value="ecommerce-website">Ecommerce website</option>
          <option value="website-redesign">Website redesign</option>
          <option value="landing-page">Landing page</option>
        </select>
      </div>
      <div>
        <label htmlFor={`brief-${id}`} className="mb-1 block font-medium">Project brief</label>
        <textarea
          id={`brief-${id}`} name="brief" defaultValue={brief} required minLength={3} maxLength={500} rows={3}
          aria-describedby={`hint-${id}`} className={field}
        />
        <p id={`hint-${id}`} className="mt-1 text-xs text-slate-300">Summarize the agreed pages and features in 3–500 characters. Leave out passwords and contact details.</p>
      </div>
      <StartProjectButton />
      <details className="border-t border-slate-700 pt-3">
        <summary className="cursor-pointer font-medium text-sky-300">More actions</summary>
        <p className="mt-2 text-slate-300">Download this order for local intake.</p>
        <button type="submit" name="confirm" value="approve" formAction="/api/admin/intake-export" className="mt-2 rounded-lg border border-slate-500 px-3 py-2 font-semibold">Download order file</button>
      </details>
    </form>
  );
}

function ClearanceForm({ leadId }: { leadId: string }) {
  const field = "block w-full min-w-0 rounded-lg border border-slate-500/70 bg-slate-950 px-3 py-2 text-slate-100";
  return (
    <form action="/api/admin/quote-clearance" method="post" className="space-y-3">
      <input type="hidden" name="leadId" value={leadId} />
      <p className="text-slate-300">Customer acceptance recorded. Confirm the required payment before approving project creation.</p>
      <label className="block font-medium">
        Payment reference
        <input name="paymentReference" className={field} required minLength={3} maxLength={120} placeholder="Receipt or transaction ID only" />
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="confirm" value="record-clearance" required className="mt-1 shrink-0" />
        <span>I verified that the required payment cleared.</span>
      </label>
      <button type="submit" className="nf-button w-full justify-center sm:w-auto">Record payment</button>
    </form>
  );
}

function OfferForm({ leadId, issued }: { leadId: string; issued: boolean }) {
  const field = "block w-full min-w-0 rounded-lg border border-slate-500/70 bg-slate-950 px-3 py-2 text-slate-100";
  return (
    <form action="/api/admin/quote-offer" method="post" className="space-y-3">
      <input type="hidden" name="leadId" value={leadId} />
      <p className="text-slate-300">{issued ? "Issue a new version if the price, scope, or terms change. The customer must use the new link to accept it." : "Prepare the offer the customer will see on their private quote page."}</p>
      <label className="block font-medium">Total price (USD)
        <span className="block text-sm font-normal text-slate-300">Enter the total offer amount, such as 500.00.</span>
        <input name="price" type="number" min="1" max="1000000" step="0.01" required className={field} />
      </label>
      <label className="block font-medium">Project scope
        <span className="block text-sm font-normal text-slate-300">List the pages, features, and files included in the price.</span>
        <textarea name="scope" required minLength={3} maxLength={3000} rows={3} className={field} />
      </label>
      <label className="block font-medium">Quote terms and payment requirements
        <span className="block text-sm font-normal text-slate-300">Explain when payment is due, the timeline, and how revisions work.</span>
        <textarea name="terms" required minLength={3} maxLength={3000} rows={3} className={field} />
      </label>
      <button className="nf-button w-full justify-center sm:w-auto" type="submit">{issued ? "Replace private quote link" : "Create private quote link"}</button>
    </form>
  );
}

type QuoteRecord = {
  price_cents: number;
  scope: string;
  terms: string;
  expires_at: string;
  accepted_at: string | null;
  rejected_at: string | null;
  requote_requested_at: string | null;
  requote_message: string | null;
};

function SavedQuote({ offer, cleared }: { offer: QuoteRecord; cleared: boolean }) {
  const total = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(offer.price_cents / 100);
  return (
    <details className="mt-4 border-t border-slate-700 pt-3 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer font-medium text-sky-300">Saved quote and email preview</summary>
      <dl className="mt-3 space-y-2">
        <div><dt className="font-semibold">Total</dt><dd>{total} USD</dd></div>
        <div><dt className="font-semibold">Scope</dt><dd className="whitespace-pre-wrap">{offer.scope}</dd></div>
        <div><dt className="font-semibold">Terms</dt><dd className="whitespace-pre-wrap">{offer.terms}</dd></div>
        <div><dt className="font-semibold">{offer.accepted_at ? "Accepted" : "Link expires"}</dt>
          <dd>{formatInNJ(offer.accepted_at ?? offer.expires_at)}</dd></div>
      </dl>
      <h4 className="mt-4 font-semibold">Customer email preview</h4>
      <p className="mt-1 text-slate-300">Preview only. Staging email delivery is disabled.</p>
      {offer.accepted_at ? (
        <>
          <p className="mt-2 font-medium">Your NextForge Pro quote acceptance</p>
          <p>Thank you for accepting your {total} USD website quote. The scope and terms above are your accepted quote.{testPaymentsEnabled ? (cleared ? " Payment received. Your project is ready for intake." : " Open your private quote to pay. Work begins after we confirm payment.") : " Payment is arranged separately."}</p>
        </>
      ) : (
        <>
          <p className="mt-2 font-medium">Your NextForge Pro website quote</p>
          <p>Your {total} USD website quote is ready. Open your private quote link to review the scope and terms and accept the quote.</p>
        </>
      )}
    </details>
  );
}

const projectStatus: Record<string, string> = {
  pending: "Project queued. Waiting for intake.",
  leased: "Project intake is in progress.",
  imported: "Project created.",
  failed: "Project intake failed. The order needs attention.",
};

const orderIdFor = (leadId: string) => "nf_" + leadId.replaceAll("-", "").toLowerCase();

type WorkflowProgress = { stage: string; status: string; workflow_updated_at: string };
type DeliveryDecision = { evidence_sha256: string; review_expires_at: string; requested_at: string | null };
const workflowStatus: Record<string, string> = {
  ready: "Ready to begin",
  running: "In progress",
  "awaiting-review": "Awaiting review",
  approved: "Approved",
  failed: "Needs attention",
  cancelled: "Cancelled",
};

function LeadCard({ lead, cleared, clearanceAvailable, offer, orderState, progress, delivery }: {
  lead: Lead; cleared: boolean; clearanceAvailable: boolean; offer?: QuoteRecord; orderState?: string; progress?: WorkflowProgress;
  delivery?: DeliveryDecision;
}) {
  const details = [
    ["Name", lead.name], ["Company", lead.company], ["Project", lead.project_type],
    ["Budget", lead.budget], ["Timeline", lead.timeline], ["Source", lead.source_page],
  ].filter(([, value]) => value);
  const isWebsite = websiteQuote(lead);
  return (
    <article id={`lead-${lead.id}`} className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-700 bg-slate-900/80 p-4 text-sm text-slate-100 sm:p-6">
      <header className="mb-5 min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded bg-slate-800 px-2 py-1 text-xs font-semibold capitalize text-slate-100">{lead.type}</span>
          <time dateTime={lead.created_at} className="text-xs text-slate-300">{formatInNJ(lead.created_at)}</time>
        </div>
        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
          <a href={`mailto:${lead.email}`} className="text-sky-300 underline underline-offset-4">{lead.email}</a>
        </h2>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {details.length > 0 && (
            <dl className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-slate-300">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {lead.message && <>
            <h3 className="mb-1 font-semibold">Project details</h3>
            <p className="whitespace-pre-wrap text-slate-200">{lead.message}</p>
          </>}
        </div>
        {isWebsite && (
          <section className="min-w-0 rounded-xl border border-slate-700 p-4">
            <h3 className="mb-3 font-semibold">{orderState === "imported" ? "Project progress" : "Intake approval"}</h3>
            {offer?.rejected_at && !offer.accepted_at && (
              <div className="mb-3 [overflow-wrap:anywhere]">
                <p>{offer.requote_message ? "Customer requested a new quote." : "Customer rejected the quote."}</p>
                {offer.requote_message && <p className="whitespace-pre-wrap">{offer.requote_message}</p>}
              </div>
            )}
            {orderState ? (
              <>
                <p role="status">{projectStatus[orderState] ?? "Project order recorded."}</p>
                <p className="mt-2 text-xs text-slate-300 [overflow-wrap:anywhere]">Order {orderIdFor(lead.id)}</p>
                {orderState === "imported" && (progress ? (
                  <div className="mt-3">
                    <p className="font-medium">{progress.stage} · {workflowStatus[progress.status] ?? "Status unavailable"}</p>
                    {progress.stage === "Delivery" && progress.status === "awaiting-review" && (
                      delivery?.requested_at ? <p className="mt-1 text-sm">Your decision was saved. Waiting for local signing.</p> :
                        delivery && Date.parse(delivery.review_expires_at) > Date.now() ? (
                          <form action="/api/admin/offline-delivery" method="post" className="mt-2 space-y-2">
                            <input type="hidden" name="leadId" value={lead.id} />
                            <input type="hidden" name="evidenceSha256" value={delivery.evidence_sha256} />
                            <p className="text-sm">Approve the reviewed package for offline delivery.</p>
                            <button className="nf-button w-full justify-center" name="confirm" value="approve-offline-delivery">
                              Approve offline delivery
                            </button>
                          </form>
                        ) : <p className="mt-1 text-sm">Waiting for a current signed delivery review.</p>
                    )}
                    <p className="mt-1 text-xs text-slate-300">Workflow updated {formatInNJ(progress.workflow_updated_at)}</p>
                  </div>
                ) : <p className="mt-3 text-sm text-slate-300">Waiting for the first workflow update.</p>)}
              </>
            ) : !clearanceAvailable ? (
              <p className="text-slate-300">Acceptance and payment records are unavailable. Intake is paused for this quote.</p>
            ) : cleared ? (
              <>
                <p className="mb-3 text-emerald-300">Ready to start · {testPaymentsEnabled ? "Test payment verified" : "Payment recorded"}</p>
                <IntakeForm leadId={lead.id} brief={offer && offer.scope.length <= 500 ? offer.scope : ""} />
              </>
            ) : offer?.accepted_at ? (
              testPaymentsEnabled ? <p>Waiting for Stripe to verify the customer’s test payment.</p> : <ClearanceForm leadId={lead.id} />
            ) : <OfferForm leadId={lead.id} issued={!!offer} />}
            {offer && <SavedQuote offer={offer} cleared={cleared} />}
          </section>
        )}
      </div>
    </article>
  );
}

const views = {
  quotes: "Quotes", attention: "Needs attention", rejected: "Rejected quotes",
  active: "In progress", completed: "Completed", finance: "Payments",
} as const;

export default async function AdminLeadsPage({ searchParams }: { searchParams: Promise<{ view?: string; q?: string; page?: string; lead?: string }> }) {
  const params = await searchParams;
  const view = Object.keys(views).find(key => key === params.view) as keyof typeof views | undefined ?? "quotes";
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const search = query.toLowerCase();
  const detailsId = typeof params.lead === "string" ? params.lead : "";
  const leads = await fetchLeads();
  const eligibleIds = leads.filter(websiteQuote).map(lead => lead.id);
  const cleared = new Set<string>();
  const offers = new Map<string, QuoteRecord>();
  const quoteVersions = new Map<string, string>();
  const payments = new Map<string, TestPayment>();
  const heldIntents = new Set<string>();
  let paymentDetailsAvailable = true;
  const orders = new Map<string, string>();
  const progress = new Map<string, WorkflowProgress>();
  const deliveries = new Map<string, DeliveryDecision>();
  let clearanceAvailable = true;
  const database = supabaseAdmin;
  if (database) {
    for (let offset = 0; offset < eligibleIds.length; offset += 50) {
      const batch = eligibleIds.slice(offset, offset + 50);
      if (testPaymentsEnabled) {
        const states = await Promise.all(batch.map(async id => ({ id, state: await quoteClearance(database, id) })));
        if (states.some(row => row.state === "unavailable")) { clearanceAvailable = false; break; }
        for (const row of states) if (row.state === "cleared") cleared.add(row.id);
      } else {
        const { data, error } = await database.from("nextforge_quote_clearance").select("lead_id").in("lead_id", batch);
        if (error) { clearanceAvailable = false; break; }
        for (const row of data ?? []) cleared.add(row.lead_id);
      }
      const result = await database.from(offerTable).select("lead_id,token_hash,price_cents,scope,terms,expires_at,accepted_at,rejected_at,requote_requested_at,requote_message")
        .in("lead_id", eligibleIds.slice(offset, offset + 50));
      if (result.error) { clearanceAvailable = false; break; }
      for (const row of result.data ?? []) {
        offers.set(row.lead_id, row);
        if (row.accepted_at) quoteVersions.set(row.lead_id, row.token_hash);
      }
      const outbox = await database.from("nextforge_intake_outbox").select("order_id,state")
        .in("order_id", eligibleIds.slice(offset, offset + 50).map(orderIdFor));
      if (outbox.error) { clearanceAvailable = false; break; }
      for (const row of outbox.data ?? []) orders.set(row.order_id, row.state);
      const imported = (outbox.data ?? []).filter(row => row.state === "imported").map(row => row.order_id);
      if (imported.length) {
        const snapshots = await database.from("nextforge_workflow_progress")
          .select("order_id,stage,status,workflow_updated_at").in("order_id", imported);
        for (const row of snapshots.data ?? []) progress.set(row.order_id, row);
        if (sessionEnabled) {
          const waiting = (snapshots.data ?? []).filter(row => row.stage === "Delivery" && row.status === "awaiting-review");
          if (waiting.length) {
            const decisions = await database.from("nextforge_delivery_decisions")
              .select("order_id,evidence_sha256,review_expires_at,requested_at").in("order_id", waiting.map(row => row.order_id));
            for (const row of decisions.data ?? []) deliveries.set(row.order_id, row);
          }
        }
      }
    }
  }
  const filtered = leads.filter(lead => {
    if (detailsId) return lead.id === detailsId;
    const orderId = orderIdFor(lead.id);
    if (search && ![lead.name, lead.email, lead.company, lead.id, orderId].some(value => value?.toLowerCase().includes(search))) return false;
    const order = orders.get(orderId);
    const offer = offers.get(lead.id);
    const workflow = progress.get(orderId);
    const completed = order === "imported" && workflow?.stage === "Delivery" && workflow.status === "approved";
    const declined = !!offer?.rejected_at && !offer.accepted_at && !offer.requote_requested_at;
    if (view === "quotes") return !order && !declined;
    if (view === "rejected") return !order && declined;
    if (view === "active") return !!order && !completed;
    if (view === "completed") return completed;
    if (view === "finance") return !!offer?.accepted_at;
    if (!websiteQuote(lead)) return false;
    if (!order) return clearanceAvailable && (cleared.has(lead.id) || (!offer?.accepted_at && !!offer?.requote_requested_at) || !offer);
    const decision = deliveries.get(orderId);
    return order === "failed" || workflow?.status === "failed" ||
      (workflow?.stage === "Delivery" && workflow.status === "awaiting-review" &&
        !!decision && !decision.requested_at && Date.parse(decision.review_expires_at) > Date.now());
  });
  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(params.page ?? "", 10) || 1));
  const visibleLeads = filtered.slice((page - 1) * pageSize, page * pageSize);
  if (database && (view === "finance" || detailsId) && testPaymentsEnabled) {
    const versions = visibleLeads.map(lead => quoteVersions.get(lead.id)).filter((value): value is string => !!value);
    if (versions.length) {
      const result = await database.from("nextforge_test_payments")
        .select("quote_version,payment_intent,amount_cents,currency,confirmed_at").in("quote_version", versions);
      paymentDetailsAvailable = !result.error;
      for (const row of result.data ?? []) payments.set(row.quote_version, row);
      const intents = [...payments.values()].map(payment => payment.payment_intent);
      if (intents.length) {
        const holds = await database.from("nextforge_test_payment_holds")
          .select("payment_intent").in("payment_intent", intents);
        paymentDetailsAvailable &&= !holds.error;
        for (const hold of holds.data ?? []) heldIntents.add(hold.payment_intent);
      }
    }
  }
  const detailPayment = detailsId && paymentDetailsAvailable ? payments.get(quoteVersions.get(detailsId) ?? "") : undefined;
  const listLink = (pageNumber: number) => "/admin/leads?" + new URLSearchParams({ view, q: query, page: String(pageNumber) });
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <header className="mb-6">
        {sessionEnabled && (
          <form action="/api/admin/session" method="post" className="mb-4">
            <button name="action" value="sign-out" type="submit" className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm">Sign out</button>
          </form>
        )}
        <h1 className="text-3xl font-semibold tracking-tight">{detailsId ? "Request details" : views[view]}</h1>
        <p className="mt-2 text-sm text-slate-300">Open a request to review the brief, quote, payment, or project.</p>
      </header>
      <nav aria-label="Admin views" className="mb-4 flex flex-wrap gap-4 text-sm">
        {Object.entries(views).map(([key, label]) => (
          <a key={key} href={`/admin/leads?view=${key}`} aria-current={key === view ? "page" : undefined} className={key === view ? "font-semibold text-slate-100 underline underline-offset-4" : "text-sky-300 underline"}>{label}</a>
        ))}
      </nav>
      {view === "finance" && !detailsId && testPaymentsEnabled && process.env.VERCEL_ENV !== "production" && (
        <a href="/api/admin/payment-reconciliation" className="mb-4 inline-block text-sm text-sky-300 underline">
          Download test payment reconciliation CSV
        </a>
      )}
      {!detailsId && <form action="/admin/leads" className="mb-5 flex flex-wrap items-end gap-2" role="search">
        <input name="view" type="hidden" value={view} />
        <label className="grid grow gap-1 text-sm">Search by name, email, company or reference
          <input name="q" type="search" defaultValue={query} maxLength={120} className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2" />
        </label>
        <button className="rounded-lg border border-slate-500 px-4 py-2">Search</button>
      </form>}
      {!clearanceAvailable && <p role="status" className="mb-4 text-amber-200">Some quote or payment information could not be loaded. Refresh before taking action.</p>}
      {!paymentDetailsAvailable && <p role="status" className="mb-4 text-amber-200">Stripe test payment details could not be loaded.</p>}
      {visibleLeads.length === 0 ? (
        <p className="text-sm text-slate-300">No matching records.</p>
      ) : detailsId ? (
        <>
          {detailPayment && <section className="mb-4 rounded-xl border border-slate-700 bg-slate-900/80 p-4">
            <h2 className="mb-2 font-semibold">{heldIntents.has(detailPayment.payment_intent) ? "Test payment on hold" : "Stripe test payment"}</h2>
            <TestPaymentDetails payment={detailPayment} />
          </section>}
          <StagingDeliveryControls leadId={detailsId} orderId={orderIdFor(detailsId)} paid={cleared.has(detailsId)} />
          {progress.get(orderIdFor(detailsId))?.stage === "Delivery" && progress.get(orderIdFor(detailsId))?.status === "approved" &&
            <LiveDeliveryControls leadId={detailsId} orderId={orderIdFor(detailsId)} />}
          <LeadCard lead={visibleLeads[0]} cleared={cleared.has(detailsId)} clearanceAvailable={clearanceAvailable} offer={offers.get(detailsId)} orderState={orders.get(orderIdFor(detailsId))} progress={progress.get(orderIdFor(detailsId))} delivery={deliveries.get(orderIdFor(detailsId))} />
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-300">{filtered.length} {filtered.length === 1 ? "record" : "records"} · Page {page} of {totalPages}</p>
          <ul className="divide-y divide-slate-700 rounded-xl border border-slate-700 bg-slate-900/80">
            {visibleLeads.map(lead => {
              const offer = offers.get(lead.id);
              const id = orderIdFor(lead.id);
              const order = orders.get(id);
              const stage = progress.get(id);
              const payment = paymentDetailsAvailable ? payments.get(quoteVersions.get(lead.id) ?? "") : undefined;
              let status = "New request";
              if (order) status = stage ? `${stage.stage} · ${workflowStatus[stage.status] ?? "Status unavailable"}` : projectStatus[order] ?? "Order recorded";
              else if (!clearanceAvailable) status = "Status unavailable";
              else if (cleared.has(lead.id)) status = "Paid · Ready to start";
              else if (offer?.accepted_at) status = "Awaiting payment";
              else if (offer?.rejected_at) status = offer.requote_message ? "Requote requested" : "Rejected";
              else if (offer) status = "Awaiting customer";
              if (view === "finance") {
                if (!clearanceAvailable || !paymentDetailsAvailable) status = "Payment status unavailable";
                else if (payment && heldIntents.has(payment.payment_intent)) status = "Test payment on hold";
                else if (cleared.has(lead.id)) status = testPaymentsEnabled ? "Test payment verified" : "Payment clearance recorded";
                else status = testPaymentsEnabled ? "No verified test payment" : "No payment clearance recorded";
              }
              return <li key={lead.id} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-medium">{lead.name?.trim() || "Name missing"}</p>
                  <p className="text-sm text-slate-300">{lead.email}</p>
                  <p className="text-xs text-slate-400">{lead.project_type || lead.type} · {formatInNJ(lead.created_at)}</p>
                </div>
                <div className="text-sm">
                  <p>{status}</p>
                  {offer && <p className="text-slate-300">{view === "finance" && "Quote total: "}{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(offer.price_cents / 100)}</p>}
                  {view === "finance" && payment && <TestPaymentDetails payment={payment} />}
                  {view === "rejected" && offer?.rejected_at && <>
                    <p className="text-slate-300">Rejected {formatInNJ(offer.rejected_at)}</p>
                    <p className="text-slate-300">Customer link closes {formatInNJ(Date.parse(offer.rejected_at) + 30 * 86400000)}</p>
                  </>}
                </div>
                <a className="text-sm text-sky-300 underline" href={`/admin/leads?view=${view}&lead=${lead.id}`} aria-label={`Open request for ${lead.name || lead.email}`}>Open request</a>
              </li>;
            })}
          </ul>
          <nav aria-label="Page navigation" className="mt-4 flex gap-5 text-sm text-sky-300">
            {page > 1 && <a href={listLink(page - 1)} className="underline">Previous page</a>}
            {page < totalPages && <a href={listLink(page + 1)} className="underline">Next page</a>}
          </nav>
        </>
      )}
    </main>
  );
}
