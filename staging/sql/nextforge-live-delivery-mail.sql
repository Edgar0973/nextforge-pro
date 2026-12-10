-- Requires the live delivery link and recipient verification migrations.
begin;

create table public.nextforge_live_delivery_packages (
  order_id text primary key references public.nextforge_workflow_progress(order_id),
  package_sha256 text not null check (package_sha256 ~ '^[a-f0-9]{64}$')
);
create table public.nextforge_live_delivery_mail (
  order_id text not null references public.nextforge_live_delivery_packages(order_id),
  package_sha256 text not null check (package_sha256 ~ '^[a-f0-9]{64}$'),
  token_sha256 text not null unique references public.nextforge_live_delivery_links(token_sha256),
  outcome text not null default 'claimed' check (outcome in ('claimed', 'accepted', 'unconfirmed')),
  claimed_at timestamptz not null default statement_timestamp(),
  primary key (order_id, package_sha256)
);
alter table public.nextforge_live_delivery_packages enable row level security;
alter table public.nextforge_live_delivery_mail enable row level security;
revoke all on public.nextforge_live_delivery_packages, public.nextforge_live_delivery_mail from public, anon, authenticated;
grant select, insert on public.nextforge_live_delivery_packages, public.nextforge_live_delivery_mail to service_role;
grant update (outcome) on public.nextforge_live_delivery_mail to service_role;

create function public.nextforge_register_live_delivery_package(p_order_id text, p_digest text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_order_id is null or p_order_id !~ '^nf_[a-f0-9]{32}$' then return false; end if;
  perform 1 from public.nextforge_workflow_progress
    where order_id = p_order_id and stage = 'Delivery' and status = 'approved' for update;
  if not found then return false; end if;
  if not public.nextforge_live_payment_cleared(substring(p_order_id from 4)::uuid)
     or not exists (select 1 from storage.buckets where id = 'nextforge-live-deliveries' and not public)
  then return false; end if;

  insert into public.nextforge_live_delivery_packages (order_id, package_sha256)
    values (p_order_id, p_digest) on conflict do nothing;
  return exists (
    select 1 from public.nextforge_live_delivery_packages where order_id = p_order_id and package_sha256 = p_digest
  );
end;
$$;
revoke all on function public.nextforge_register_live_delivery_package(text,text) from public, anon, authenticated;
grant execute on function public.nextforge_register_live_delivery_package(text,text) to service_role;

create function public.nextforge_claim_live_delivery_mail(p_order_id text, p_digest text, p_token_hash text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  recipient text;
begin
  if p_order_id is null or p_order_id !~ '^nf_[a-f0-9]{32}$' then return null; end if;
  perform 1 from public.nextforge_workflow_progress
    where order_id = p_order_id and stage = 'Delivery' and status = 'approved' for update;
  if not found then return null; end if;
  if not exists (select 1 from storage.buckets where id = 'nextforge-live-deliveries' and not public)
     or not exists (select 1 from public.nextforge_live_delivery_packages where order_id = p_order_id and package_sha256 = p_digest)
     or exists (select 1 from public.nextforge_live_delivery_mail where order_id = p_order_id and package_sha256 = p_digest) then
    return null;
  end if;
  select v.email into recipient
    from public.nextforge_quote_offers q
    join public.leads l on l.id = q.lead_id
    join public.nextforge_delivery_email_verifications v on v.quote_version = q.token_hash
    where q.lead_id = substring(p_order_id from 4)::uuid
      and v.verified_at is not null and v.email = l.email
      and public.nextforge_live_payment_cleared(q.lead_id);
  if recipient is null then return null; end if;

  insert into public.nextforge_live_delivery_links (token_sha256, order_id, package_sha256, expires_at)
    values (p_token_hash, p_order_id, p_digest, statement_timestamp() + interval '24 hours');
  insert into public.nextforge_live_delivery_mail (order_id, package_sha256, token_sha256)
    values (p_order_id, p_digest, p_token_hash);
  return recipient;
end;
$$;
revoke all on function public.nextforge_claim_live_delivery_mail(text,text,text) from public, anon, authenticated;
grant execute on function public.nextforge_claim_live_delivery_mail(text,text,text) to service_role;
commit;
