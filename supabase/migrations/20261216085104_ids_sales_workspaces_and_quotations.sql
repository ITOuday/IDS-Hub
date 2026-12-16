alter table public.ids_personal_work drop constraint ids_personal_work_kind_check;
alter table public.ids_personal_work add constraint ids_personal_work_kind_check check (kind in ('task','activity','project','objective','appointment'));
alter table public.ids_personal_work drop constraint ids_personal_work_category_check;
alter table public.ids_personal_work add constraint ids_personal_work_category_check check (category in
  ('digital','it','marketing','tracking','content','social','events','campaign','coordination','clients','documents',
   'deliveries','prospecting','import_export','sales','visits','quotations','collections','samples'));
alter table public.ids_personal_work
  add column event_on date,
  add column event_time time,
  add column objective_target integer check (objective_target between 1 and 1000000),
  add column objective_progress integer check (objective_progress between 0 and 1000000),
  add constraint ids_personal_event_kind check (event_on is null or kind in ('activity','appointment')),
  add constraint ids_personal_event_time check (event_time is null or event_on is not null),
  add constraint ids_personal_appointment_day check (kind <> 'appointment' or event_on is not null),
  add constraint ids_personal_objective_kind check (
    (objective_target is null and objective_progress is null)
    or (kind = 'objective' and objective_target is not null and objective_progress is not null)
  );
grant insert (event_on,event_time,objective_target,objective_progress,status),
  update (event_on,event_time,objective_target,objective_progress) on public.ids_personal_work to authenticated;

alter table public.ids_commercial_requests drop constraint ids_commercial_requests_kind_check;
alter table public.ids_commercial_requests add constraint ids_commercial_requests_kind_check
  check (kind in ('quote','delivery_note','invoice','delivery'));
alter table public.ids_commercial_requests drop constraint ids_commercial_requests_check;
alter table public.ids_commercial_requests add constraint ids_commercial_requests_complete_check
  check (status <> 'done' or (kind = 'delivery' and scheduled_on is not null)
    or (kind in ('quote','delivery_note','invoice') and btrim(odoo_reference) <> ''));

create function ids_private.can_handle_commercial_quotes(target_team uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ids_team_memberships m
    join public.ids_teams t on t.id=m.team_id
    join auth.users u on u.id=m.user_id
    where m.team_id=target_team and m.user_id=(select auth.uid()) and m.is_active
      and t.slug='commercial-coordination' and u.raw_app_meta_data->>'ids_journey'='front_office'
  );
$$;
revoke all on function ids_private.can_handle_commercial_quotes(uuid) from public,anon,authenticated;
grant execute on function ids_private.can_handle_commercial_quotes(uuid) to authenticated;

alter policy ids_commercial_requests_read on public.ids_commercial_requests
  using (ids_private.is_active_team_member(team_id) and (
    requester_id=(select auth.uid()) or ids_private.is_team_lead(team_id)
    or (kind='quote' and ids_private.can_handle_commercial_quotes(team_id))
  ));
alter policy ids_commercial_requests_process on public.ids_commercial_requests
  using ((kind='quote' and ids_private.can_handle_commercial_quotes(team_id)) or (kind<>'quote' and ids_private.is_team_lead(team_id)))
  with check ((kind='quote' and ids_private.can_handle_commercial_quotes(team_id)) or (kind<>'quote' and ids_private.is_team_lead(team_id)));
