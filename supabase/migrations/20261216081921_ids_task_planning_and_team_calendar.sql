alter table public.ids_team_tasks
  add column priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  add column starts_on date,
  add column steps text[] not null default '{}' check (cardinality(steps) <= 12),
  add constraint ids_team_task_date_order check (starts_on is null or due_on is null or starts_on <= due_on);
alter table public.ids_personal_work
  add column priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  add column starts_on date,
  add column steps text[] not null default '{}' check (cardinality(steps) <= 12),
  add constraint ids_personal_date_order check (starts_on is null or due_on is null or starts_on <= due_on);
alter table public.ids_collaboration_items
  add column priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  add column starts_on date,
  add column steps text[] not null default '{}' check (cardinality(steps) <= 12),
  add constraint ids_collaboration_date_order check (starts_on is null or due_on is null or starts_on <= due_on);

grant insert (priority, starts_on, steps) on public.ids_team_tasks, public.ids_personal_work, public.ids_collaboration_items to authenticated;

create function public.ids_edit_collaboration_plan(work_id uuid, actor uuid, new_title text, new_details text,
  new_due date, new_start date, new_priority text, new_steps text[])
returns public.ids_collaboration_items
language plpgsql security invoker set search_path = ''
as $$
declare item public.ids_collaboration_items;
begin
  select * into item from public.ids_edit_collaboration_item(work_id, actor, new_title, new_details, null);
  update public.ids_collaboration_items set due_on = new_due, starts_on = new_start, priority = new_priority, steps = new_steps
  where id = work_id returning * into item;
  return item;
end;
$$;
revoke all on function public.ids_edit_collaboration_plan(uuid,uuid,text,text,date,date,text,text[]) from public, anon, authenticated;
grant execute on function public.ids_edit_collaboration_plan(uuid,uuid,text,text,date,date,text,text[]) to service_role;

create function ids_private.is_active_team_member(target_team uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.ids_team_memberships
    where team_id = target_team and user_id = (select auth.uid()) and is_active);
$$;
revoke all on function ids_private.is_active_team_member(uuid) from public, anon, authenticated;
grant execute on function ids_private.is_active_team_member(uuid) to authenticated;

alter policy ids_read_team_memberships on public.ids_team_memberships using (
  (is_active and ids_private.is_active_team_member(team_id)) or ids_private.is_team_lead(team_id)
);

create table public.ids_team_availability (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  member_id uuid not null default auth.uid(),
  day date not null,
  starts_min smallint not null,
  ends_min smallint not null,
  availability text not null check (availability in ('available','busy','away')),
  foreign key (team_id, member_id) references public.ids_team_memberships(team_id,user_id),
  check (starts_min >= 0 and ends_min <= 1440 and starts_min < ends_min),
  unique (team_id, member_id, day, starts_min, ends_min, availability)
);
create index ids_team_availability_by_week on public.ids_team_availability(team_id, day);
alter table public.ids_team_availability enable row level security;
revoke all on public.ids_team_availability from public, anon, authenticated;
grant select, delete on public.ids_team_availability to authenticated;
grant insert (team_id, day, starts_min, ends_min, availability) on public.ids_team_availability to authenticated;
create policy ids_availability_view on public.ids_team_availability for select to authenticated
  using (ids_private.is_active_team_member(team_id) and exists (
    select 1 from public.ids_team_memberships m
    where m.team_id = ids_team_availability.team_id and m.user_id = member_id and m.is_active
  ));
create policy ids_availability_create on public.ids_team_availability for insert to authenticated
  with check (member_id = (select auth.uid()) and ids_private.is_active_team_member(team_id));
create policy ids_availability_remove on public.ids_team_availability for delete to authenticated
  using (member_id = (select auth.uid()) and ids_private.is_active_team_member(team_id));
