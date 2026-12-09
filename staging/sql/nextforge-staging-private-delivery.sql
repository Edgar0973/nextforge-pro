begin;

insert into storage.buckets (id, name, public)
values ('nextforge-private-deliveries', 'nextforge-private-deliveries', false)
on conflict (id) do nothing;

create table if not exists public.nextforge_private_deliveries (
  token_sha256 text primary key check (token_sha256 ~ '^[a-f0-9]{64}$'),
  order_id text not null references public.nextforge_workflow_progress(order_id)
    check (order_id ~ '^nf_[a-f0-9]{32}$'),
  package_sha256 text not null check (package_sha256 ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null
);
alter table public.nextforge_private_deliveries add column if not exists revoked_at timestamptz;
alter table public.nextforge_private_deliveries enable row level security;
revoke all on public.nextforge_private_deliveries from public, anon, authenticated;
grant select, insert, delete on public.nextforge_private_deliveries to service_role;

create table if not exists public.nextforge_staging_delivery_email_attempts (
  order_id text not null,
  package_sha256 text not null,
  outcome text not null default 'claimed' check (outcome in ('claimed', 'accepted', 'unconfirmed')),
  primary key (order_id, package_sha256)
);
alter table public.nextforge_staging_delivery_email_attempts enable row level security;
revoke all on public.nextforge_staging_delivery_email_attempts from public, anon, authenticated;
grant select, insert, update on public.nextforge_staging_delivery_email_attempts to service_role;

create or replace function public.nextforge_claim_staging_delivery_email(p_token_sha256 text)
returns boolean language sql security invoker set search_path = '' as $$
  with claim as (
    insert into public.nextforge_staging_delivery_email_attempts (order_id, package_sha256)
    select d.order_id, d.package_sha256
    from public.nextforge_private_deliveries d
    join public.nextforge_workflow_progress w using (order_id)
    where d.token_sha256 = p_token_sha256 and d.expires_at > statement_timestamp() and d.revoked_at is null
      and w.stage = 'Delivery' and w.status = 'approved'
      and d.order_id = 'nf_79bf97be28f94541a315dfc08c263f95'
      and d.package_sha256 = '7ac3d163405964b2de79a9f99cff0be825f82223391c1eb39719b6fade366d69'
      and public.nextforge_test_payment_cleared('79bf97be-28f9-4541-a315-dfc08c263f95')
    on conflict do nothing
    returning 1
  )
  select exists(select 1 from claim);
$$;
revoke all on function public.nextforge_claim_staging_delivery_email(text) from public, anon, authenticated;
grant execute on function public.nextforge_claim_staging_delivery_email(text) to service_role;

commit;
