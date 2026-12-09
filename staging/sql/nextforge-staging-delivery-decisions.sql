-- Run in NextForge Pro Staging.
begin;

create table public.nextforge_delivery_decisions (
  order_id text primary key references public.nextforge_workflow_progress(order_id),
  evidence_sha256 text not null check (evidence_sha256 ~ '^[a-f0-9]{64}$'),
  review_expires_at timestamptz not null,
  requested_at timestamptz,
  request_stamp text,
  request_proof text,
  check ((requested_at is null and request_stamp is null and request_proof is null)
    or (requested_at is not null and request_stamp is not null and request_proof ~ '^[a-f0-9]{64}$' and request_proof is not null))
);

alter table public.nextforge_delivery_decisions enable row level security;
revoke all on public.nextforge_delivery_decisions from public, anon, authenticated;
grant select, insert, update on public.nextforge_delivery_decisions to service_role;

create function public.nextforge_request_offline_delivery(
  p_order_id text, p_evidence_sha256 text, p_request_stamp text, p_request_proof text
)
returns boolean language sql security invoker set search_path = '' as $$
  with recorded as (
    update public.nextforge_delivery_decisions d
    set requested_at = statement_timestamp(), request_stamp = p_request_stamp, request_proof = p_request_proof
    from public.nextforge_workflow_progress w
    where d.order_id = p_order_id and d.evidence_sha256 = p_evidence_sha256
      and d.requested_at is null and d.review_expires_at > statement_timestamp()
      and w.order_id = d.order_id and w.stage = 'Delivery' and w.status = 'awaiting-review'
    returning d.order_id
  ) select exists (select 1 from recorded);
$$;

revoke all on function public.nextforge_request_offline_delivery(text, text, text, text) from public, anon, authenticated;
grant execute on function public.nextforge_request_offline_delivery(text, text, text, text) to service_role;
commit;
