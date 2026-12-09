-- Run only in NextForge Pro Staging after its initial schema is installed.
begin;
create table public.nextforge_quote_clearance (
  lead_id uuid primary key references public.leads(id) on delete restrict,
  acceptance_reference text not null check (char_length(btrim(acceptance_reference)) between 3 and 120),
  payment_reference text not null check (char_length(btrim(payment_reference)) between 3 and 120),
  recorded_at timestamptz not null default now()
);
alter table public.nextforge_quote_clearance enable row level security;
revoke all on public.nextforge_quote_clearance from public, anon, authenticated;
grant select, insert on public.nextforge_quote_clearance to service_role;
commit;
