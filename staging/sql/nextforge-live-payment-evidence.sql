-- Apply only after the live Stripe checkout and signed webhook integration are ready.
begin;

create table public.nextforge_live_checkout_reservations (
  quote_version text primary key references public.nextforge_quote_offers(token_hash),
  expires_epoch bigint not null,
  checkout_session text unique check (checkout_session ~ '^cs_live_[A-Za-z0-9]+$')
);
alter table public.nextforge_live_checkout_reservations enable row level security;
revoke all on public.nextforge_live_checkout_reservations from public, anon, authenticated;
grant select, insert on public.nextforge_live_checkout_reservations to service_role;
grant update (checkout_session), delete on public.nextforge_live_checkout_reservations to service_role;

create table public.nextforge_live_payments (
  quote_version text primary key references public.nextforge_quote_offers(token_hash),
  checkout_session text not null unique check (checkout_session ~ '^cs_live_[A-Za-z0-9]+$'),
  payment_intent text not null unique check (payment_intent ~ '^pi_[A-Za-z0-9]+$'),
  amount_cents integer not null check (amount_cents between 100 and 100000000),
  currency text not null check (currency = 'usd'),
  confirmed_at timestamptz not null default statement_timestamp()
);

create table public.nextforge_live_payment_holds (
  payment_intent text primary key check (payment_intent ~ '^pi_[A-Za-z0-9]+$'),
  recorded_at timestamptz not null default statement_timestamp()
);

alter table public.nextforge_live_payments enable row level security;
alter table public.nextforge_live_payment_holds enable row level security;
revoke all on public.nextforge_live_payments, public.nextforge_live_payment_holds from public, anon, authenticated;
grant select, insert on public.nextforge_live_payments, public.nextforge_live_payment_holds to service_role;

create function public.nextforge_reserve_live_checkout(p_version text)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  expiry bigint;
begin
  insert into public.nextforge_live_checkout_reservations (quote_version, expires_epoch)
  select q.token_hash, floor(extract(epoch from least(q.expires_at, statement_timestamp() + interval '23 hours')))::bigint
  from public.nextforge_quote_offers q
  where q.token_hash = p_version and q.accepted_at is not null and q.rejected_at is null
    and q.expires_at > statement_timestamp() + interval '31 minutes'
    and not exists (select 1 from public.nextforge_live_payments p where p.quote_version = p_version)
    and not exists (select 1 from public.nextforge_quote_clearance c where c.lead_id = q.lead_id)
  on conflict do nothing;
  select r.expires_epoch into expiry from public.nextforge_live_checkout_reservations r
    join public.nextforge_quote_offers q on q.token_hash = r.quote_version
    where r.quote_version = p_version and q.accepted_at is not null and q.rejected_at is null
      and r.expires_epoch > extract(epoch from statement_timestamp() + interval '31 minutes')
      and not exists (select 1 from public.nextforge_live_payments p where p.quote_version = p_version)
      and not exists (select 1 from public.nextforge_quote_clearance c where c.lead_id = q.lead_id);
  return expiry;
end;
$$;
revoke all on function public.nextforge_reserve_live_checkout(text) from public, anon, authenticated;
grant execute on function public.nextforge_reserve_live_checkout(text) to service_role;

create function public.nextforge_confirm_live_payment(
  p_version text, p_session text, p_intent text, p_amount integer, p_currency text
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_session is null or p_session !~ '^cs_live_[A-Za-z0-9]+$' then return false; end if;
  insert into public.nextforge_live_payments (quote_version, checkout_session, payment_intent, amount_cents, currency)
    select q.token_hash, p_session, p_intent, p_amount, p_currency
    from public.nextforge_quote_offers q
    where q.token_hash = p_version and q.accepted_at is not null and q.rejected_at is null
      and q.price_cents = p_amount and p_currency = 'usd'
      and exists (
        select 1 from public.nextforge_live_checkout_reservations r
        where r.quote_version = p_version and r.checkout_session = p_session
      )
    on conflict do nothing;
  return exists (
    select 1 from public.nextforge_live_payments
    where quote_version = p_version and checkout_session = p_session and payment_intent = p_intent
      and amount_cents = p_amount and currency = p_currency
  );
end;
$$;

create function public.nextforge_live_payment_cleared(p_lead_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select exists (
    select 1 from public.nextforge_quote_offers q
    join public.nextforge_live_payments p on p.quote_version = q.token_hash and p.amount_cents = q.price_cents
    where q.lead_id = p_lead_id and q.accepted_at is not null and q.rejected_at is null
      and not exists (
        select 1 from public.nextforge_live_payment_holds h where h.payment_intent = p.payment_intent
      )
  );
$$;

revoke all on function public.nextforge_confirm_live_payment(text,text,text,integer,text) from public, anon, authenticated;
revoke all on function public.nextforge_live_payment_cleared(uuid) from public, anon, authenticated;
grant execute on function public.nextforge_confirm_live_payment(text,text,text,integer,text) to service_role;
grant execute on function public.nextforge_live_payment_cleared(uuid) to service_role;
commit;
