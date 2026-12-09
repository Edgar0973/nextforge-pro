begin;

create table if not exists public.nextforge_test_payment_email_attempts (
  payment_intent text primary key references public.nextforge_test_payments(payment_intent),
  claimed_at timestamptz not null default statement_timestamp(),
  outcome text not null default 'claimed'
    check (outcome in ('claimed', 'accepted', 'unconfirmed'))
);
alter table public.nextforge_test_payment_email_attempts enable row level security;
revoke all on public.nextforge_test_payment_email_attempts from public, anon, authenticated;
grant select, insert, update on public.nextforge_test_payment_email_attempts to service_role;

create or replace function public.nextforge_claim_test_payment_email(p_intent text, p_lead uuid)
returns boolean language sql security invoker set search_path = '' as $$
  with claim as (
    insert into public.nextforge_test_payment_email_attempts (payment_intent)
    select p.payment_intent
    from public.nextforge_test_payments p
    join public.nextforge_quote_offers q on q.token_hash = p.quote_version
    join public.leads l on l.id = q.lead_id
    where p.payment_intent = p_intent and q.lead_id = p_lead
      and l.email = 'billing@nextforgepro.com'
      and not exists (
        select 1 from public.nextforge_test_payment_holds h where h.payment_intent = p.payment_intent
      )
    on conflict do nothing
    returning payment_intent
  )
  select exists(select 1 from claim);
$$;
revoke all on function public.nextforge_claim_test_payment_email(text,uuid) from public, anon, authenticated;
grant execute on function public.nextforge_claim_test_payment_email(text,uuid) to service_role;

commit;
