insert into public.ids_teams(slug,name) values ('commercial-coordination','Coordination commerciale') on conflict (slug) do nothing;

alter table public.ids_personal_work drop constraint ids_personal_work_kind_check;
alter table public.ids_personal_work add constraint ids_personal_work_kind_check check (kind in ('task','activity','project'));
alter table public.ids_personal_work drop constraint ids_personal_work_category_check;
alter table public.ids_personal_work add constraint ids_personal_work_category_check check (category in
  ('digital','it','marketing','tracking','content','social','events','campaign',
   'coordination','clients','documents','deliveries','prospecting','import_export'));
grant update (title, details, due_on, starts_on, priority, steps, category) on public.ids_personal_work to authenticated;
alter policy ids_personal_change_status on public.ids_personal_work
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create function ids_private.set_commercial_lead() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.ids_team_memberships m set membership_role =
    case when new.raw_app_meta_data->>'ids_journey' = 'sales_coordination' then 'lead' else 'member' end
  from public.ids_teams t
  where t.id = m.team_id and t.slug = 'commercial-coordination' and m.user_id = new.id and m.is_active;
  return new;
end;
$$;
revoke all on function ids_private.set_commercial_lead() from public, anon, authenticated;
create trigger ids_set_commercial_lead after insert or update of raw_app_meta_data on auth.users
for each row execute function ids_private.set_commercial_lead();

create table public.ids_commercial_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  requester_id uuid not null default auth.uid(),
  requester_name text not null default '',
  kind text not null check (kind in ('delivery_note', 'invoice', 'delivery')),
  customer text not null check (char_length(btrim(customer)) between 1 and 160),
  details text not null check (char_length(btrim(details)) between 1 and 2000),
  order_reference text not null default '' check (char_length(order_reference) <= 120),
  due_on date,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  odoo_reference text not null default '' check (char_length(odoo_reference) <= 120),
  scheduled_on date,
  reply text not null default '' check (char_length(reply) <= 1500),
  created_at timestamptz not null default now(),
  foreign key (team_id, requester_id) references public.ids_team_memberships(team_id,user_id),
  check (status <> 'done' or (kind = 'delivery' and scheduled_on is not null)
    or (kind in ('delivery_note','invoice') and btrim(odoo_reference) <> ''))
);
create index ids_commercial_requests_team_created on public.ids_commercial_requests(team_id,created_at desc);
create index ids_commercial_requests_requester on public.ids_commercial_requests(requester_id,team_id);
alter table public.ids_commercial_requests enable row level security;
revoke all on public.ids_commercial_requests from public, anon, authenticated;
grant select on public.ids_commercial_requests to authenticated;
grant insert (team_id,kind,customer,details,order_reference,due_on) on public.ids_commercial_requests to authenticated;
grant update (status,odoo_reference,scheduled_on,reply) on public.ids_commercial_requests to authenticated;
create trigger ids_commercial_request_name before insert on public.ids_commercial_requests
for each row execute function ids_private.label_it_request();
create policy ids_commercial_requests_read on public.ids_commercial_requests for select to authenticated
  using (ids_private.is_active_team_member(team_id)
    and (requester_id = (select auth.uid()) or ids_private.is_team_lead(team_id)));
create policy ids_commercial_requests_create on public.ids_commercial_requests for insert to authenticated
  with check (requester_id = (select auth.uid()) and ids_private.is_active_team_member(team_id)
    and exists (select 1 from public.ids_teams t where t.id = team_id and t.slug = 'commercial-coordination'));
create policy ids_commercial_requests_process on public.ids_commercial_requests for update to authenticated
  using (ids_private.is_team_lead(team_id)) with check (ids_private.is_team_lead(team_id));
