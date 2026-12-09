begin;
create table public.nextforge_test_payments (
  quote_version text primary key references public.nextforge_quote_offers(token_hash),
  checkout_session text not null unique check (checkout_session like 'cs_test_%'),
  payment_intent text not null unique check (payment_intent like 'pi_%'),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null check (currency = 'usd'),
  confirmed_at timestamptz not null default statement_timestamp()
);
alter table public.nextforge_test_payments enable row level security;
revoke all on public.nextforge_test_payments from public, anon, authenticated;
grant select, insert on public.nextforge_test_payments to service_role;

create table public.nextforge_test_payment_holds (
  payment_intent text primary key check (payment_intent like 'pi_%'),
  recorded_at timestamptz not null default statement_timestamp()
);
alter table public.nextforge_test_payment_holds enable row level security;
revoke all on public.nextforge_test_payment_holds from public, anon, authenticated;
grant select, insert on public.nextforge_test_payment_holds to service_role;

create function public.nextforge_confirm_test_payment(
  p_version text, p_session text, p_intent text, p_amount integer, p_currency text
) returns boolean language sql security invoker set search_path = '' as $$
  with saved as (
    insert into public.nextforge_test_payments (quote_version, checkout_session, payment_intent, amount_cents, currency)
    select token_hash, p_session, p_intent, p_amount, p_currency
    from public.nextforge_quote_offers
    where token_hash = p_version and accepted_at is not null and price_cents = p_amount and p_currency = 'usd'
    on conflict do nothing
    returning quote_version
  )
  select exists(select 1 from saved) or exists(
    select 1 from public.nextforge_test_payments
    where quote_version = p_version and checkout_session = p_session and payment_intent = p_intent
      and amount_cents = p_amount and currency = p_currency
  );
$$;
revoke all on function public.nextforge_confirm_test_payment(text,text,text,integer,text) from public, anon, authenticated;
grant execute on function public.nextforge_confirm_test_payment(text,text,text,integer,text) to service_role;

create function public.nextforge_test_payment_cleared(p_lead_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select exists(
    select 1 from public.nextforge_quote_offers q
    join public.nextforge_test_payments p on p.quote_version = q.token_hash
    where q.lead_id = p_lead_id and q.accepted_at is not null and q.price_cents = p.amount_cents
      and not exists(select 1 from public.nextforge_test_payment_holds h where h.payment_intent = p.payment_intent)
  );
$$;
revoke all on function public.nextforge_test_payment_cleared(uuid) from public, anon, authenticated;
grant execute on function public.nextforge_test_payment_cleared(uuid) to service_role;
commit;
