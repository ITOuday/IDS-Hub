alter table public.ids_team_memberships add column is_active boolean not null default true;

grant select on public.ids_teams, public.ids_team_memberships to service_role;

create or replace function ids_private.is_team_lead(target_team uuid) returns boolean
  language sql stable security definer set search_path = ''
  as $$
    select exists (
      select 1 from public.ids_team_memberships
      where team_id = target_team and user_id = (select auth.uid())
        and membership_role = 'lead' and is_active
    );
  $$;

alter policy ids_read_own_teams on public.ids_teams
  using (exists (
    select 1 from public.ids_team_memberships
    where team_id = ids_teams.id and user_id = (select auth.uid()) and is_active
  ));

alter policy ids_read_team_memberships on public.ids_team_memberships
  using ((is_active and user_id = (select auth.uid())) or ids_private.is_team_lead(team_id));

alter policy ids_read_visible_tasks on public.ids_team_tasks
  using (
    ids_private.is_team_lead(team_id) or (
      (assignee_id = (select auth.uid()) or shared_with_id = (select auth.uid()))
      and exists (
        select 1 from public.ids_team_memberships m
        where m.team_id = ids_team_tasks.team_id and m.user_id = (select auth.uid()) and m.is_active
      )
    )
  );

alter policy ids_leads_create_tasks on public.ids_team_tasks
  with check (
    created_by = (select auth.uid()) and ids_private.is_team_lead(team_id)
    and exists (
      select 1 from public.ids_team_memberships m
      where m.team_id = ids_team_tasks.team_id and m.user_id = ids_team_tasks.assignee_id and m.is_active
    )
    and (shared_with_id is null or exists (
      select 1 from public.ids_team_memberships m
      where m.team_id = ids_team_tasks.team_id and m.user_id = ids_team_tasks.shared_with_id and m.is_active
    ))
  );

alter policy ids_assignees_update_status on public.ids_team_tasks
  using (
    assignee_id = (select auth.uid()) and exists (
      select 1 from public.ids_team_memberships m
      where m.team_id = ids_team_tasks.team_id and m.user_id = (select auth.uid()) and m.is_active
    )
  )
  with check (
    assignee_id = (select auth.uid()) and exists (
      select 1 from public.ids_team_memberships m
      where m.team_id = ids_team_tasks.team_id and m.user_id = (select auth.uid()) and m.is_active
    )
  );

create or replace function ids_private.attach_employee_to_team() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
  declare
    team_ids jsonb := new.raw_app_meta_data->'ids_team_ids';
    legacy_team text := new.raw_app_meta_data->>'ids_team_id';
    employee_name text := new.raw_app_meta_data->>'ids_name';
  begin
    if tg_op = 'UPDATE'
      and team_ids is not distinct from (old.raw_app_meta_data->'ids_team_ids')
      and legacy_team is not distinct from (old.raw_app_meta_data->>'ids_team_id')
      and employee_name is not distinct from (old.raw_app_meta_data->>'ids_name') then
      return new;
    end if;

    if employee_name is not null then
      update public.ids_team_memberships
      set display_name = employee_name where user_id = new.id and display_name is distinct from employee_name;
    end if;

    if jsonb_typeof(team_ids) = 'array' then
      update public.ids_team_memberships m
      set is_active = false
      where m.user_id = new.id and m.is_active
        and not (team_ids ? m.team_id::text);

      insert into public.ids_team_memberships (team_id, user_id, display_name, membership_role, is_active)
      select value::uuid, new.id, employee_name, 'member', true
      from jsonb_array_elements_text(team_ids)
      on conflict (team_id, user_id) do update
        set display_name = excluded.display_name, is_active = true;
    elsif legacy_team is not null then
      insert into public.ids_team_memberships (team_id, user_id, display_name, membership_role)
      values (legacy_team::uuid, new.id, employee_name, 'member')
      on conflict (team_id, user_id) do nothing;
    end if;
    return new;
  end;
  $$;
