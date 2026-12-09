-- Install in NextForge Pro Staging for verification before scheduling.
begin;
alter table public.nextforge_quote_offers
  add column retention_hold boolean not null default false;

create index nextforge_rejected_quote_retention_idx
  on public.nextforge_quote_offers (rejected_at)
  where accepted_at is null and requote_requested_at is null and not retention_hold;

create function public.nextforge_clean_rejected_quotes(p_preview boolean default true)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  candidate record;
  affected integer := 0;
begin
  if p_preview is null then
    raise exception 'Select preview or deletion explicitly';
  end if;

  for candidate in
    select q.lead_id, q.token_hash
    from public.nextforge_quote_offers q
    join public.leads l on l.id = q.lead_id
    where l.type = 'quote'
      and q.rejected_at <= statement_timestamp() - interval '720 hours'
      and q.accepted_at is null
      and q.requote_requested_at is null
      and not q.retention_hold
      and not exists (select 1 from public.nextforge_quote_history h where h.lead_id = q.lead_id)
      and not exists (select 1 from public.nextforge_quote_clearance c where c.lead_id = q.lead_id)
      and not exists (select 1 from public.nextforge_test_payments p where p.quote_version = q.token_hash)
      and not exists (
        select 1 from public.nextforge_intake_outbox o
        where o.order_id = 'nf_' || replace(q.lead_id::text, '-', '')
      )
    order by q.rejected_at, q.lead_id
    limit 100
    for update of q, l skip locked
  loop
    if not p_preview then
      -- Locking these rows makes customer acceptance and requote updates serialize with deletion.
      delete from public.nextforge_quote_offers where token_hash = candidate.token_hash;
      delete from public.leads where id = candidate.lead_id;
    end if;
    affected := affected + 1;
  end loop;
  return affected;
end;
$$;

revoke all on function public.nextforge_clean_rejected_quotes(boolean) from public, anon, authenticated, service_role;
commit;
