create schema if not exists ids_private;

create table public.ids_teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 100)
);

create table public.ids_team_memberships (
  team_id uuid not null references public.ids_teams(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  membership_role text not null check (membership_role in ('lead', 'member')),
  primary key (team_id, user_id)
);

create index ids_team_memberships_by_user on public.ids_team_memberships (user_id, team_id);

create table public.ids_team_tasks (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.ids_teams(id),
  created_by uuid not null default auth.uid(),
  assignee_id uuid not null,
  shared_with_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1600),
  due_on date,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  created_at timestamptz not null default now(),
  foreign key (team_id, created_by) references public.ids_team_memberships(team_id, user_id),
  foreign key (team_id, assignee_id) references public.ids_team_memberships(team_id, user_id),
  foreign key (team_id, shared_with_id) references public.ids_team_memberships(team_id, user_id),
  check (shared_with_id is null or shared_with_id <> assignee_id)
);

create index ids_team_tasks_by_team_date on public.ids_team_tasks (team_id, created_at desc);
create index ids_team_tasks_by_assignee on public.ids_team_tasks (assignee_id, team_id);
create index ids_team_tasks_by_share on public.ids_team_tasks (shared_with_id, team_id) where shared_with_id is not null;

alter table public.ids_teams enable row level security;
alter table public.ids_team_memberships enable row level security;
alter table public.ids_team_tasks enable row level security;

revoke all on public.ids_teams, public.ids_team_memberships, public.ids_team_tasks from public, anon, authenticated;
grant select on public.ids_teams, public.ids_team_memberships, public.ids_team_tasks to authenticated;
grant insert (team_id, assignee_id, shared_with_id, title, description, due_on) on public.ids_team_tasks to authenticated;
grant update (status) on public.ids_team_tasks to authenticated;

create function ids_private.is_team_lead(target_team uuid) returns boolean
  language sql stable security definer set search_path = ''
  as $$
    select exists (
      select 1 from public.ids_team_memberships
      where team_id = target_team and user_id = (select auth.uid()) and membership_role = 'lead'
    );
  $$;

revoke all on schema ids_private from public, anon, authenticated;
revoke all on function ids_private.is_team_lead(uuid) from public, anon, authenticated;
grant usage on schema ids_private to authenticated;
grant execute on function ids_private.is_team_lead(uuid) to authenticated;

create policy ids_read_own_teams on public.ids_teams for select to authenticated
  using (exists (
    select 1 from public.ids_team_memberships
    where team_id = ids_teams.id and user_id = (select auth.uid())
  ));

create policy ids_read_team_memberships on public.ids_team_memberships for select to authenticated
  using (user_id = (select auth.uid()) or ids_private.is_team_lead(team_id));

create policy ids_read_visible_tasks on public.ids_team_tasks for select to authenticated
  using (
    assignee_id = (select auth.uid()) or shared_with_id = (select auth.uid())
    or ids_private.is_team_lead(team_id)
  );

create policy ids_leads_create_tasks on public.ids_team_tasks for insert to authenticated
  with check (created_by = (select auth.uid()) and ids_private.is_team_lead(team_id));

create policy ids_assignees_update_status on public.ids_team_tasks for update to authenticated
  using (assignee_id = (select auth.uid()))
  with check (assignee_id = (select auth.uid()));

create function ids_private.attach_employee_to_team() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
  declare
    target_team text := new.raw_app_meta_data->>'ids_team_id';
  begin
    if target_team is null then
      return new;
    end if;
    if tg_op = 'UPDATE' and target_team is not distinct from (old.raw_app_meta_data->>'ids_team_id') then
      return new;
    end if;

    insert into public.ids_team_memberships (team_id, user_id, display_name, membership_role)
    values (target_team::uuid, new.id, new.raw_app_meta_data->>'ids_name', 'member')
    on conflict (team_id, user_id) do nothing;
    return new;
  end;
  $$;

revoke all on function ids_private.attach_employee_to_team() from public, anon, authenticated;

create trigger ids_attach_employee_to_team
  after insert or update of raw_app_meta_data on auth.users
  for each row execute function ids_private.attach_employee_to_team();
