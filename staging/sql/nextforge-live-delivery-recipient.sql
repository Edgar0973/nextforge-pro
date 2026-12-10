-- Run after the live payment evidence and private delivery migrations.
begin;

create table public.nextforge_delivery_email_verifications (
  quote_version text primary key references public.nextforge_live_payments(quote_version),
  email text not null,
  token_sha256 text not null unique check (token_sha256 ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  verified_at timestamptz
);
alter table public.nextforge_delivery_email_verifications enable row level security;
revoke all on public.nextforge_delivery_email_verifications from public, anon, authenticated;
grant select, insert, update on public.nextforge_delivery_email_verifications to service_role;

create function public.nextforge_start_delivery_email_verification(p_version text, p_hash text)
returns text language sql security invoker set search_path = '' as $$
  insert into public.nextforge_delivery_email_verifications (quote_version, email, token_sha256, expires_at)
  select q.token_hash, l.email, p_hash, statement_timestamp() + interval '1 hour'
  from public.nextforge_quote_offers q
  join public.leads l on l.id = q.lead_id
  where q.token_hash = p_version and public.nextforge_live_payment_cleared(q.lead_id)
    and length(l.email) <= 120 and l.email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  on conflict (quote_version) do update set email = excluded.email, token_sha256 = excluded.token_sha256,
    expires_at = excluded.expires_at, verified_at = null
  where nextforge_delivery_email_verifications.expires_at <= statement_timestamp()
    and (nextforge_delivery_email_verifications.verified_at is null
      or nextforge_delivery_email_verifications.email is distinct from excluded.email)
  returning email;
$$;

create function public.nextforge_verify_delivery_email(p_hash text)
returns boolean language sql security invoker set search_path = '' as $$
  with verified as (
    update public.nextforge_delivery_email_verifications v set verified_at = statement_timestamp()
    from public.nextforge_quote_offers q join public.leads l on l.id = q.lead_id
    where v.token_sha256 = p_hash and v.quote_version = q.token_hash
      and v.email = l.email and v.expires_at > statement_timestamp() and v.verified_at is null
      and public.nextforge_live_payment_cleared(q.lead_id)
    returning v.quote_version
  )
  select exists (select 1 from verified);
$$;

revoke all on function public.nextforge_start_delivery_email_verification(text,text) from public, anon, authenticated;
revoke all on function public.nextforge_verify_delivery_email(text) from public, anon, authenticated;
grant execute on function public.nextforge_start_delivery_email_verification(text,text) to service_role;
grant execute on function public.nextforge_verify_delivery_email(text) to service_role;
commit;
