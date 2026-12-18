alter table public.ids_personal_work drop constraint ids_personal_work_category_check;
alter table public.ids_personal_work add constraint ids_personal_work_category_check check (category in
 ('digital','it','marketing','tracking','content','social','events','campaign','coordination','clients','documents',
  'deliveries','prospecting','import_export','sales','visits','quotations','collections','samples','vehicles','purchases','operations'));

create table public.ids_delivery_runs (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  assignee_id uuid not null,
  request_id uuid unique references public.ids_commercial_requests(id),
  customer text not null check (char_length(btrim(customer)) between 1 and 160),
  address text not null check (char_length(btrim(address)) between 1 and 400),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 35),
  bl_reference text not null default '' check (char_length(bl_reference) <= 120),
  instructions text not null default '' check (char_length(instructions) <= 2500),
  vehicle text not null default '' check (char_length(vehicle) <= 120),
  scheduled_on date not null,
  scheduled_time time,
  status text not null default 'planned' check (status in ('planned','en_route','delivered','partial','issue')),
  created_at timestamptz not null default now(),
  foreign key(team_id,assignee_id) references public.ids_team_memberships(team_id,user_id)
);
create index ids_delivery_runs_team_day on public.ids_delivery_runs(team_id,scheduled_on,scheduled_time);
create index ids_delivery_runs_assignee on public.ids_delivery_runs(assignee_id,team_id);
create table public.ids_delivery_updates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ids_delivery_runs(id),
  actor_id uuid not null references auth.users(id),
  status text not null check (status in ('en_route','delivered','partial','issue')),
  note text not null default '' check (char_length(note) <= 1500),
  delivered_items text not null default '' check (char_length(delivered_items) <= 1500),
  remaining_items text not null default '' check (char_length(remaining_items) <= 1500),
  created_at timestamptz not null default now()
);
create index ids_delivery_updates_run on public.ids_delivery_updates(run_id,created_at desc);
alter table public.ids_delivery_runs enable row level security;
alter table public.ids_delivery_updates enable row level security;
revoke all on public.ids_delivery_runs,public.ids_delivery_updates from public,anon,authenticated;
grant select on public.ids_delivery_runs,public.ids_delivery_updates to authenticated;
grant select,insert,update on public.ids_delivery_runs to service_role;
grant insert on public.ids_delivery_updates to service_role;
grant select,update on public.ids_commercial_requests to service_role;
grant select on public.ids_teams,public.ids_team_memberships to service_role;
create policy ids_delivery_runs_read on public.ids_delivery_runs for select to authenticated
  using (ids_private.is_active_team_member(team_id) and
    (assignee_id=(select auth.uid()) or ids_private.is_team_lead(team_id)));
create policy ids_delivery_updates_read on public.ids_delivery_updates for select to authenticated
  using (exists (select 1 from public.ids_delivery_runs d where d.id=run_id));

create function public.ids_delivery_driver_list(target_team uuid, actor uuid)
returns table(user_id uuid,display_name text)
language sql stable security definer set search_path = ''
as $$
  select m.user_id,m.display_name from public.ids_team_memberships m
  join auth.users u on u.id=m.user_id
  join public.ids_teams t on t.id=m.team_id
  where m.team_id=target_team and m.is_active and t.slug='commercial-coordination'
    and u.raw_app_meta_data->>'ids_journey'='logistics'
    and exists (select 1 from public.ids_team_memberships lead where lead.team_id=m.team_id
      and lead.user_id=actor and lead.is_active and lead.membership_role='lead')
  order by m.display_name;
$$;
revoke all on function public.ids_delivery_driver_list(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ids_delivery_driver_list(uuid,uuid) to service_role;

create function public.ids_plan_delivery(target_team uuid, actor uuid, delivery_id uuid, linked_request uuid, payload jsonb)
returns public.ids_delivery_runs
language plpgsql security invoker set search_path = ''
as $$
declare
  run public.ids_delivery_runs;
  driver uuid := (payload->>'assignee_id')::uuid;
  planned_day date := (payload->>'scheduled_on')::date;
begin
  if not exists (select 1 from public.ids_delivery_driver_list(target_team,actor) d where d.user_id=driver)
    then raise exception 'Driver or coordinator unavailable' using errcode='42501'; end if;
  if delivery_id is not null then
    select d.* into run from public.ids_delivery_runs d where d.id=delivery_id and d.team_id=target_team for update;
    if not found or run.status='delivered' then raise exception 'Delivery unavailable' using errcode='42501'; end if;
    linked_request := run.request_id;
  end if;
  if linked_request is not null then
    perform 1 from public.ids_commercial_requests r where r.id=linked_request and r.team_id=target_team and r.kind='delivery';
    if not found then raise exception 'Delivery request unavailable' using errcode='42501'; end if;
  end if;
  if delivery_id is null then
    insert into public.ids_delivery_runs(team_id,request_id,assignee_id,customer,address,contact_name,phone,bl_reference,instructions,vehicle,scheduled_on,scheduled_time)
    values(target_team,linked_request,driver,payload->>'customer',payload->>'address',payload->>'contact_name',payload->>'phone',
      payload->>'bl_reference',payload->>'instructions',payload->>'vehicle',planned_day,(payload->>'scheduled_time')::time)
    returning * into run;
  else
    update public.ids_delivery_runs set assignee_id=driver,customer=payload->>'customer',address=payload->>'address',
      contact_name=payload->>'contact_name',phone=payload->>'phone',bl_reference=payload->>'bl_reference',
      instructions=payload->>'instructions',vehicle=payload->>'vehicle',scheduled_on=planned_day,
      scheduled_time=(payload->>'scheduled_time')::time
    where id=delivery_id returning * into run;
  end if;
  if linked_request is not null then
    update public.ids_commercial_requests set scheduled_on=planned_day,status='in_progress' where id=linked_request;
  end if;
  return run;
end;
$$;
revoke all on function public.ids_plan_delivery(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ids_plan_delivery(uuid,uuid,uuid,uuid,jsonb) to service_role;

create function public.ids_log_delivery_update(delivery_id uuid, actor uuid, new_status text, note_text text,
  given_items text, outstanding_items text)
returns public.ids_delivery_runs
language plpgsql security invoker set search_path = ''
as $$
declare run public.ids_delivery_runs;
begin
  select d.* into run from public.ids_delivery_runs d where d.id=delivery_id for update;
  if not found or run.assignee_id<>actor or run.status='delivered'
    or not exists (select 1 from public.ids_team_memberships m where m.team_id=run.team_id and m.user_id=actor and m.is_active)
  then raise exception 'Delivery unavailable' using errcode='42501'; end if;
  if new_status not in ('en_route','delivered','partial','issue')
    or (new_status='issue' and btrim(note_text)='')
    or (new_status='partial' and (btrim(given_items)='' or btrim(outstanding_items)=''))
  then raise exception 'Delivery details incomplete' using errcode='22023'; end if;
  update public.ids_delivery_runs set status=new_status where id=delivery_id returning * into run;
  insert into public.ids_delivery_updates(run_id,actor_id,status,note,delivered_items,remaining_items)
  values(run.id,actor,new_status,note_text,given_items,outstanding_items);
  if run.request_id is not null then
    update public.ids_commercial_requests
    set status=case when new_status='delivered' then 'done' else 'in_progress' end, scheduled_on=run.scheduled_on
    where id=run.request_id;
  end if;
  return run;
end;
$$;
revoke all on function public.ids_log_delivery_update(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.ids_log_delivery_update(uuid,uuid,text,text,text,text) to service_role;

create function ids_private.guard_dispatched_request() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user='authenticated' and old.kind='delivery' and exists (
    select 1 from public.ids_delivery_runs d where d.request_id=old.id
  ) then raise exception 'Use the delivery planner for dispatched requests' using errcode='42501'; end if;
  return new;
end;
$$;
revoke all on function ids_private.guard_dispatched_request() from public,anon,authenticated;
create trigger ids_guard_dispatched_request before update on public.ids_commercial_requests
for each row execute function ids_private.guard_dispatched_request();
