-- Run only in NextForge Pro Staging.
begin;
create table public.nextforge_quote_offers (
  lead_id uuid primary key references public.leads(id) on delete restrict,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  price_cents integer not null check (price_cents between 100 and 100000000),
  scope text not null check (char_length(btrim(scope)) between 3 and 3000),
  terms text not null check (char_length(btrim(terms)) between 3 and 3000),
  expires_at timestamptz not null,
  accepted_at timestamptz
);
alter table public.nextforge_quote_offers enable row level security;
revoke all on public.nextforge_quote_offers from public, anon, authenticated;
grant select, insert, update on public.nextforge_quote_offers to service_role;
commit;
