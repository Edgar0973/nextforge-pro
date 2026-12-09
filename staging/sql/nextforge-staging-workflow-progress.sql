-- Run in NextForge Pro Staging.
begin;

create table public.nextforge_workflow_progress (
  order_id text primary key references public.nextforge_intake_outbox(order_id),
  workflow_updated_at timestamptz not null,
  stage text not null check (stage in ('Requirements', 'Design', 'Implementation', 'Verification', 'Delivery')),
  status text not null check (status in ('ready', 'running', 'awaiting-review', 'approved', 'failed', 'cancelled'))
);

alter table public.nextforge_workflow_progress enable row level security;
revoke all on public.nextforge_workflow_progress from public, anon, authenticated;
grant select, insert, update on public.nextforge_workflow_progress to service_role;

create function public.nextforge_sync_workflow_progress(
  p_order_id text, p_updated_at timestamptz, p_stage text, p_status text
) returns boolean language sql security invoker set search_path = '' as $$
  with saved as (
    insert into public.nextforge_workflow_progress (order_id, workflow_updated_at, stage, status)
    select order_id, p_updated_at, p_stage, p_status
    from public.nextforge_intake_outbox
    where order_id = p_order_id and state = 'imported'
    on conflict (order_id) do update set workflow_updated_at = excluded.workflow_updated_at,
      stage = excluded.stage, status = excluded.status
    where public.nextforge_workflow_progress.workflow_updated_at < excluded.workflow_updated_at
    returning order_id
  ) select exists (select 1 from saved);
$$;

revoke all on function public.nextforge_sync_workflow_progress(text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.nextforge_sync_workflow_progress(text, timestamptz, text, text) to service_role;
commit;
