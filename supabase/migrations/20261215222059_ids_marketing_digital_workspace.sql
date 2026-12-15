create table public.ids_personal_work (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('task', 'activity')),
  category text not null check (category in ('digital','it','marketing','tracking','content','social','events','campaign')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text not null default '' check (char_length(details) <= 3000),
  due_on date,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);
create index ids_personal_work_owner_date on public.ids_personal_work (owner_id, created_at desc);

create table public.ids_collaboration_items (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.ids_teams(id),
  creator_id uuid not null default auth.uid(),
  kind text not null check (kind in ('project','campaign','idea','content')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text not null default '' check (char_length(details) <= 3000),
  due_on date,
  status text not null default 'open',
  project_id uuid,
  created_at timestamptz not null default now(),
  unique (team_id, id),
  foreign key (team_id, creator_id) references public.ids_team_memberships (team_id, user_id),
  foreign key (team_id, project_id) references public.ids_collaboration_items (team_id, id),
  check ((kind = 'content' and status in ('draft','submitted','changes_requested','approved','published'))
    or (kind <> 'content' and status in ('open','done'))),
  check (project_id is null or (kind = 'content' and project_id <> id))
);
create index ids_collaboration_items_team_date on public.ids_collaboration_items (team_id, created_at desc);

create table public.ids_collaboration_events (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.ids_collaboration_items(id),
  actor_id uuid not null references auth.users(id),
  status text not null check (status in ('submitted','changes_requested','approved','published')),
  note text not null default '' check (char_length(note) <= 1500),
  created_at timestamptz not null default now()
);
create index ids_collaboration_events_item_date on public.ids_collaboration_events (item_id, created_at desc);

alter table public.ids_personal_work enable row level security;
alter table public.ids_collaboration_items enable row level security;
alter table public.ids_collaboration_events enable row level security;

revoke all on public.ids_personal_work, public.ids_collaboration_items, public.ids_collaboration_events
  from public, anon, authenticated;
grant select on public.ids_personal_work, public.ids_collaboration_items, public.ids_collaboration_events to authenticated;
grant insert (kind, category, title, details, due_on), update (status) on public.ids_personal_work to authenticated;
grant insert (team_id, kind, title, details, due_on, status, project_id) on public.ids_collaboration_items to authenticated;
grant select, update on public.ids_collaboration_items to service_role;
grant select on public.ids_team_memberships to service_role;
grant insert on public.ids_collaboration_events to service_role;

create policy ids_personal_read on public.ids_personal_work for select to authenticated using (owner_id = (select auth.uid()));
create policy ids_personal_create on public.ids_personal_work for insert to authenticated with check (owner_id = (select auth.uid()));
create policy ids_personal_change_status on public.ids_personal_work for update to authenticated
  using (owner_id = (select auth.uid()) and kind = 'task')
  with check (owner_id = (select auth.uid()) and kind = 'task');

create policy ids_collaboration_read on public.ids_collaboration_items for select to authenticated
  using (exists (select 1 from public.ids_team_memberships m where m.team_id = ids_collaboration_items.team_id
    and m.user_id = (select auth.uid()) and m.is_active));
create policy ids_collaboration_create on public.ids_collaboration_items for insert to authenticated
  with check (
    creator_id = (select auth.uid())
    and exists (select 1 from public.ids_team_memberships m where m.team_id = ids_collaboration_items.team_id
      and m.user_id = (select auth.uid()) and m.is_active and (kind <> 'campaign' or m.membership_role = 'lead'))
    and status = case when kind = 'content' then 'draft' else 'open' end
  );
create policy ids_collaboration_events_read on public.ids_collaboration_events for select to authenticated
  using (exists (select 1 from public.ids_collaboration_items item where item.id = item_id));

create function public.ids_advance_collaboration_item(work_id uuid, actor uuid, operation text, feedback text default '')
returns public.ids_collaboration_items
language plpgsql security invoker set search_path = ''
as $$
declare
  item public.ids_collaboration_items;
  role text;
  next_status text;
begin
  select i.* into item from public.ids_collaboration_items i where i.id = work_id for update;
  if not found then raise exception 'Work item unavailable' using errcode = '42501'; end if;

  select m.membership_role into role
  from public.ids_team_memberships m where m.team_id = item.team_id and m.user_id = actor and m.is_active;
  if role is null then raise exception 'No team access' using errcode = '42501'; end if;

  if item.kind = 'content' then
    next_status := case
      when operation = 'submit' and role = 'member' and item.creator_id = actor
        and item.status in ('draft','changes_requested') and char_length(btrim(item.details)) > 0 then 'submitted'
      when operation = 'request_changes' and role = 'lead' and item.creator_id <> actor
        and item.status = 'submitted' and char_length(btrim(feedback)) > 0 then 'changes_requested'
      when operation = 'approve' and role = 'lead' and item.creator_id <> actor and item.status = 'submitted' then 'approved'
      when operation = 'publish' and role = 'member' and item.creator_id = actor and item.status = 'approved' then 'published'
      else null
    end;
  else
    next_status := case
      when (item.creator_id = actor or role = 'lead') and operation = 'complete' and item.status = 'open' then 'done'
      when (item.creator_id = actor or role = 'lead') and operation = 'reopen' and item.status = 'done' then 'open'
      else null
    end;
  end if;
  if next_status is null then raise exception 'Transition unavailable' using errcode = '42501'; end if;

  update public.ids_collaboration_items set status = next_status where id = work_id returning * into item;
  if item.kind = 'content' then
    insert into public.ids_collaboration_events(item_id,actor_id,status,note)
    values (item.id, actor, next_status, coalesce(feedback,''));
  end if;
  return item;
end;
$$;
revoke all on function public.ids_advance_collaboration_item(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ids_advance_collaboration_item(uuid,uuid,text,text) to service_role;

create function public.ids_edit_collaboration_item(work_id uuid, actor uuid, new_title text, new_details text, new_due date)
returns public.ids_collaboration_items
language plpgsql security invoker set search_path = ''
as $$
declare
  item public.ids_collaboration_items;
  role text;
begin
  select i.* into item from public.ids_collaboration_items i where i.id = work_id for update;
  if not found then raise exception 'Work item unavailable' using errcode = '42501'; end if;
  select m.membership_role into role
  from public.ids_team_memberships m where m.team_id = item.team_id and m.user_id = actor and m.is_active;
  if role is null or (
    item.kind = 'content' and (item.creator_id <> actor or item.status not in ('draft','changes_requested'))
  ) or (
    item.kind <> 'content' and item.creator_id <> actor and role <> 'lead'
  ) then raise exception 'Edition unavailable' using errcode = '42501'; end if;
  update public.ids_collaboration_items set title = new_title, details = new_details, due_on = new_due
  where id = work_id returning * into item;
  return item;
end;
$$;
revoke all on function public.ids_edit_collaboration_item(uuid,uuid,text,text,date) from public,anon,authenticated;
grant execute on function public.ids_edit_collaboration_item(uuid,uuid,text,text,date) to service_role;
