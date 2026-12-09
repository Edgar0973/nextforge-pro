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
alter table public.nextforge_private_deliveries enable row level security;
revoke all on public.nextforge_private_deliveries from public, anon, authenticated;
grant select, insert, delete on public.nextforge_private_deliveries to service_role;

commit;
