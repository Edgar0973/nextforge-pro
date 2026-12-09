begin;
alter table public.nextforge_quote_offers
  add column rejected_at timestamptz,
  add column requote_requested_at timestamptz,
  add column requote_message text,
  add constraint quote_requote_fields check (
    (requote_requested_at is null and requote_message is null) or
    (requote_requested_at is not null and rejected_at is not null and requote_message is not null
      and char_length(btrim(requote_message)) between 1 and 1000)
  );

create table public.nextforge_quote_history (
  token_hash text primary key,
  lead_id uuid not null references public.leads(id) on delete restrict,
  price_cents integer not null,
  scope text not null,
  terms text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  rejected_at timestamptz,
  requote_requested_at timestamptz,
  requote_message text,
  replaced_at timestamptz not null default statement_timestamp()
);
alter table public.nextforge_quote_history enable row level security;
revoke all on public.nextforge_quote_history from public, anon, authenticated;
grant select, insert on public.nextforge_quote_history to service_role;

create function public.nextforge_archive_quote_version() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.accepted_at is not null then
    raise exception 'Accepted quotes cannot be replaced';
  end if;
  insert into public.nextforge_quote_history (
    token_hash, lead_id, price_cents, scope, terms, expires_at, accepted_at,
    rejected_at, requote_requested_at, requote_message
  ) values (
    old.token_hash, old.lead_id, old.price_cents, old.scope, old.terms, old.expires_at,
    old.accepted_at, old.rejected_at, old.requote_requested_at, old.requote_message
  );
  new.rejected_at := null;
  new.requote_requested_at := null;
  new.requote_message := null;
  return new;
end;
$$;
revoke all on function public.nextforge_archive_quote_version() from public, anon, authenticated;
grant execute on function public.nextforge_archive_quote_version() to service_role;
create trigger nextforge_archive_quote_version
before update of token_hash on public.nextforge_quote_offers
for each row when (old.token_hash is distinct from new.token_hash)
execute function public.nextforge_archive_quote_version();
commit;
