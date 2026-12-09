-- Run in the SQL Editor of a new, empty NextForge staging database.
-- The script stops if either application table already exists.
begin;

do $guard$
begin
  if to_regclass('public.leads') is not null
    or to_regclass('public.nextforge_intake_outbox') is not null then
    raise exception 'Expected a fresh staging database. No tables were changed.';
  end if;
end
$guard$;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  name text,
  email text not null,
  company text,
  project_type text,
  budget text,
  timeline text,
  message text not null,
  source_page text not null,
  user_agent text,
  ip text,
  created_at timestamptz not null default now()
);

create table public.nextforge_intake_outbox (
  order_id text primary key,
  order_json jsonb not null,
  state text not null check (state in ('pending', 'leased', 'failed', 'imported')),
  lease_token uuid,
  lease_until timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  approved_at timestamptz not null default now(),
  imported_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.nextforge_intake_outbox enable row level security;

revoke all on public.leads, public.nextforge_intake_outbox from public, anon, authenticated;
grant select, insert on public.leads to service_role;
grant select, insert, update on public.nextforge_intake_outbox to service_role;

commit;
