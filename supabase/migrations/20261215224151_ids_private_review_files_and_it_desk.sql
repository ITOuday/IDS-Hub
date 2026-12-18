create table public.ids_it_operators (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.ids_it_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references auth.users(id),
  requester_name text not null default '',
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text not null check (char_length(btrim(details)) between 1 and 3000),
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  reply text not null default '' check (char_length(reply) <= 1500),
  created_at timestamptz not null default now()
);
create index ids_it_requests_requester_date on public.ids_it_requests(requester_id, created_at desc);
create index ids_it_requests_created on public.ids_it_requests(created_at desc);

alter table public.ids_it_operators enable row level security;
alter table public.ids_it_requests enable row level security;
revoke all on public.ids_it_operators, public.ids_it_requests from public, anon, authenticated;
grant select on public.ids_it_operators, public.ids_it_requests to authenticated;
grant insert (title, details), update (status, reply) on public.ids_it_requests to authenticated;

create policy ids_it_operator_self on public.ids_it_operators for select to authenticated
  using (user_id = (select auth.uid()));
create policy ids_it_request_read on public.ids_it_requests for select to authenticated
  using (requester_id = (select auth.uid()) or exists (
    select 1 from public.ids_it_operators o where o.user_id = (select auth.uid())
  ));
create policy ids_it_request_submit on public.ids_it_requests for insert to authenticated
  with check (requester_id = (select auth.uid()) and status = 'open');
create policy ids_it_request_manage on public.ids_it_requests for update to authenticated
  using (exists (select 1 from public.ids_it_operators o where o.user_id = (select auth.uid())))
  with check (exists (select 1 from public.ids_it_operators o where o.user_id = (select auth.uid())));

create function ids_private.label_it_request() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
  begin
    select coalesce(nullif(btrim(u.raw_app_meta_data->>'ids_name'), ''), split_part(u.email,'@',1), 'Salarié')
    into new.requester_name from auth.users u where u.id = new.requester_id;
    return new;
  end;
  $$;
revoke all on function ids_private.label_it_request() from public, anon, authenticated;
create trigger ids_label_it_request before insert on public.ids_it_requests
  for each row execute function ids_private.label_it_request();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ids-content-private', 'ids-content-private', false, 6291456,
  array['image/jpeg','image/png','image/webp','application/pdf','video/mp4']);

create table public.ids_content_files (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.ids_collaboration_items(id) on delete restrict,
  uploader_id uuid not null references auth.users(id),
  file_name text not null check (char_length(btrim(file_name)) between 1 and 160),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf','video/mp4')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  is_ready boolean not null default false,
  created_at timestamptz not null default now()
);
create index ids_content_files_item on public.ids_content_files(item_id, created_at);
alter table public.ids_content_files enable row level security;
revoke all on public.ids_content_files from public, anon, authenticated;
grant select on public.ids_content_files to authenticated;
grant select, insert, update on public.ids_content_files to service_role;
grant select on storage.objects to service_role;

create policy ids_content_files_read on public.ids_content_files for select to authenticated
  using (is_ready and exists (select 1 from public.ids_collaboration_items i where i.id = item_id));

create function public.ids_prepare_content_file(work_id uuid, actor uuid, filename text, mime text, bytes integer)
returns public.ids_content_files
language plpgsql security invoker set search_path = ''
as $$
declare
  item public.ids_collaboration_items;
  attachment public.ids_content_files;
begin
  select i.* into item from public.ids_collaboration_items i where i.id = work_id for update;
  if not found or item.kind <> 'content' or item.status not in ('draft','changes_requested') or not exists (
    select 1 from public.ids_team_memberships m where m.team_id = item.team_id and m.user_id = actor
      and m.is_active and (item.creator_id = actor or m.membership_role = 'lead')
  ) then raise exception 'Content attachment unavailable' using errcode = '42501'; end if;

  if (select count(*) from public.ids_content_files f where f.item_id = work_id and f.is_ready) >= 10 then
    raise exception 'Content attachment limit reached' using errcode = '22023';
  end if;

  insert into public.ids_content_files(item_id,uploader_id,file_name,mime_type,byte_size)
  values (work_id,actor,filename,mime,bytes) returning * into attachment;
  return attachment;
end;
$$;
revoke all on function public.ids_prepare_content_file(uuid,uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.ids_prepare_content_file(uuid,uuid,text,text,integer) to service_role;

create function public.ids_finish_content_file(attachment_id uuid, actor uuid)
returns public.ids_content_files
language plpgsql security invoker set search_path = ''
as $$
declare
  item public.ids_collaboration_items;
  attachment public.ids_content_files;
begin
  select f.* into attachment from public.ids_content_files f where f.id = attachment_id and f.uploader_id = actor;
  if not found then raise exception 'Content attachment unavailable' using errcode = '42501'; end if;

  select i.* into item from public.ids_collaboration_items i where i.id = attachment.item_id for update;
  if not found or not exists (
    select 1 from public.ids_team_memberships m where m.team_id = item.team_id and m.user_id = actor and m.is_active
  ) then raise exception 'Content attachment unavailable' using errcode = '42501'; end if;
  if attachment.is_ready then return attachment; end if;
  if item.status not in ('draft','changes_requested') then
    raise exception 'Content attachment unavailable' using errcode = '42501';
  end if;
  if (select count(*) from public.ids_content_files f where f.item_id = item.id and f.is_ready) >= 10 then
    raise exception 'Content attachment limit reached' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'ids-content-private'
      and o.name = item.id::text || '/' || attachment.id::text
      and o.metadata->>'size' = attachment.byte_size::text
      and o.metadata->>'mimetype' = attachment.mime_type
  ) then raise exception 'Uploaded object unavailable' using errcode = '22023'; end if;

  update public.ids_content_files set is_ready = true where id = attachment_id returning * into attachment;
  return attachment;
end;
$$;
revoke all on function public.ids_finish_content_file(uuid,uuid) from public, anon, authenticated;
grant execute on function public.ids_finish_content_file(uuid,uuid) to service_role;

create or replace function public.ids_advance_collaboration_item(work_id uuid, actor uuid, operation text, feedback text default '')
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
        and item.status in ('draft','changes_requested') and (char_length(btrim(item.details)) > 0 or exists (
          select 1 from public.ids_content_files f where f.item_id = item.id and f.is_ready
        )) then 'submitted'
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
