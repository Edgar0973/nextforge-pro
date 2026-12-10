-- Production migration. Requires workflow progress and live payment evidence.
begin;

insert into storage.buckets (id, name, public)
values ('nextforge-live-deliveries', 'nextforge-live-deliveries', false)
on conflict (id) do nothing;

create table public.nextforge_live_delivery_links (
  token_sha256 text primary key check (token_sha256 ~ '^[a-f0-9]{64}$'),
  order_id text not null references public.nextforge_workflow_progress(order_id)
    check (order_id ~ '^nf_[a-f0-9]{32}$'),
  package_sha256 text not null check (package_sha256 ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
alter table public.nextforge_live_delivery_links enable row level security;
revoke all on public.nextforge_live_delivery_links from public, anon, authenticated;
grant select, insert on public.nextforge_live_delivery_links to service_role;
grant update (revoked_at) on public.nextforge_live_delivery_links to service_role;

create function public.nextforge_find_live_delivery(p_token_sha256 text)
returns table (order_id text, package_sha256 text)
language sql stable security invoker set search_path = '' as $$
  select d.order_id, d.package_sha256
  from public.nextforge_live_delivery_links d
  join public.nextforge_workflow_progress w using (order_id)
  join storage.buckets b on b.id = 'nextforge-live-deliveries' and not b.public
  where d.token_sha256 = p_token_sha256 and d.revoked_at is null
    and d.expires_at > statement_timestamp()
    and w.stage = 'Delivery' and w.status = 'approved'
    and public.nextforge_live_payment_cleared(substring(d.order_id from 4)::uuid);
$$;
revoke all on function public.nextforge_find_live_delivery(text) from public, anon, authenticated;
grant execute on function public.nextforge_find_live_delivery(text) to service_role;

commit;
