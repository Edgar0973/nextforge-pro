begin;

grant update (revoked_at) on public.nextforge_private_deliveries to service_role;

create or replace function public.nextforge_replace_staging_delivery_link(
  p_order_id text, p_token_sha256 text, p_package_sha256 text
) returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare
  issued_expiry timestamptz;
  lead_id uuid;
begin
  if p_order_id is null or p_order_id !~ '^nf_[a-f0-9]{32}$'
     or p_token_sha256 is null or p_token_sha256 !~ '^[a-f0-9]{64}$'
     or p_package_sha256 is null or p_package_sha256 !~ '^[a-f0-9]{64}$' then
    return null;
  end if;
  perform 1 from public.nextforge_workflow_progress
    where order_id = p_order_id and stage = 'Delivery' and status = 'approved'
    for update;
  if not found then return null; end if;
  lead_id := substring(p_order_id from 4)::uuid;
  if public.nextforge_test_payment_cleared(lead_id) is distinct from true then return null; end if;

  -- Reissue access to an already registered artifact. Keep the email attempt history.
  if not exists (
    select 1 from public.nextforge_private_deliveries
    where order_id = p_order_id and package_sha256 = p_package_sha256
  ) then return null; end if;

  update public.nextforge_private_deliveries set revoked_at = statement_timestamp()
    where order_id = p_order_id and revoked_at is null;
  insert into public.nextforge_private_deliveries (token_sha256, order_id, package_sha256, expires_at)
    values (p_token_sha256, p_order_id, p_package_sha256, statement_timestamp() + interval '24 hours')
    returning expires_at into issued_expiry;
  return issued_expiry;
end;
$$;
revoke all on function public.nextforge_replace_staging_delivery_link(text,text,text) from public, anon, authenticated;
grant execute on function public.nextforge_replace_staging_delivery_link(text,text,text) to service_role;

create or replace function public.nextforge_revoke_staging_delivery_links(p_order_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.nextforge_workflow_progress where order_id = p_order_id for update;
  if not found then return false; end if;
  update public.nextforge_private_deliveries set revoked_at = statement_timestamp()
    where order_id = p_order_id and revoked_at is null;
  return found;
end;
$$;
revoke all on function public.nextforge_revoke_staging_delivery_links(text) from public, anon, authenticated;
grant execute on function public.nextforge_revoke_staging_delivery_links(text) to service_role;

commit;
