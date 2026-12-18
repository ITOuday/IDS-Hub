-- Collaboration rows are private and carry no table privileges for browser roles.
-- The authenticated server binds the actor. RPCs independently check active team and request- or project-specific visibility.
-- One commercial request remains the source of truth. Discussion, files and notifications are private side records.
alter table public.ids_commercial_requests
 add column priority text not null default 'normal' check(priority in ('low','normal','high','urgent'));
grant insert(priority) on public.ids_commercial_requests to authenticated;
grant update(priority,due_on) on public.ids_commercial_requests to authenticated;

create function ids_private.is_assigned_commercial_delivery(request_uuid uuid) returns boolean
language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.ids_delivery_runs d
 join public.ids_team_memberships m on m.team_id=d.team_id and m.user_id=d.assignee_id
 where d.request_id=request_uuid and d.assignee_id=(select auth.uid()) and m.is_active); $$;
revoke all on function ids_private.is_assigned_commercial_delivery(uuid) from public,anon,authenticated;
grant execute on function ids_private.is_assigned_commercial_delivery(uuid) to authenticated;
alter policy ids_commercial_requests_read on public.ids_commercial_requests using (
 ids_private.is_active_team_member(team_id) and (
   requester_id=(select auth.uid()) or ids_private.is_team_lead(team_id)
   or (kind='quote' and (ids_private.can_handle_commercial_quotes(team_id) or ids_private.is_quote_supervisor(team_id)))
   or (kind='delivery' and ids_private.is_assigned_commercial_delivery(id))
 ));

create table ids_private.commercial_collaboration_notes (
 id uuid primary key default gen_random_uuid(), subject_id uuid not null,
 scope text not null check(scope in ('request','project')), author_id uuid not null references auth.users(id),
 author_name text not null, body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create table ids_private.commercial_collaboration_files (
 id uuid primary key default gen_random_uuid(), subject_id uuid not null,
 scope text not null check(scope in ('request','project')), uploader_id uuid not null references auth.users(id),
 file_name text not null check(char_length(btrim(file_name)) between 1 and 160),
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
 byte_size integer not null check(byte_size between 1 and 6291456), returned boolean not null default false,
 ready boolean not null default false, created_at timestamptz not null default now()
);
create table ids_private.commercial_notifications (
 id uuid primary key default gen_random_uuid(), request_id uuid not null references public.ids_commercial_requests(id),
 recipient_id uuid not null references auth.users(id), event text not null,
 created_at timestamptz not null default now(), read_at timestamptz
);
create index ids_commercial_notes_idx on ids_private.commercial_collaboration_notes(scope,subject_id,created_at);
create index ids_commercial_files_idx on ids_private.commercial_collaboration_files(scope,subject_id,created_at);
create index ids_commercial_notice_idx on ids_private.commercial_notifications(recipient_id,created_at desc);
alter table ids_private.commercial_collaboration_notes enable row level security;
alter table ids_private.commercial_collaboration_files enable row level security;
alter table ids_private.commercial_notifications enable row level security;
revoke all on ids_private.commercial_collaboration_notes,ids_private.commercial_collaboration_files,ids_private.commercial_notifications
 from public,anon,authenticated,service_role;

create function ids_private.commercial_people(target_team uuid)
returns table(person uuid, display_name text, lead boolean, journey text)
language sql stable security invoker set search_path=''
as $$
 select m.user_id,m.display_name,m.membership_role='lead',u.raw_app_meta_data->>'ids_journey'
 from public.ids_team_memberships m join auth.users u on u.id=m.user_id
 join public.ids_teams t on t.id=m.team_id
 where m.team_id=target_team and m.is_active and t.slug='commercial-coordination';
$$;
revoke all on function ids_private.commercial_people(uuid) from public,anon,authenticated,service_role;

create function ids_private.commercial_can_read(r public.ids_commercial_requests, who uuid)
returns boolean language sql stable security invoker set search_path=''
as $$
 select exists(select 1 from ids_private.commercial_people(r.team_id) p where p.person=who and (
   r.requester_id=who or p.lead
   or (r.kind='quote' and p.journey in ('front_office','operations'))
   or (r.kind='delivery' and exists(select 1 from public.ids_delivery_runs d where d.request_id=r.id and d.assignee_id=who))
 ));
$$;
revoke all on function ids_private.commercial_can_read(public.ids_commercial_requests,uuid) from public,anon,authenticated,service_role;

create function ids_private.notify_commercial(request_uuid uuid, event_name text, sender uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare r public.ids_commercial_requests;
begin
 select * into r from public.ids_commercial_requests where id=request_uuid;
 if not found then return; end if;
 insert into ids_private.commercial_notifications(request_id,recipient_id,event)
 select r.id,p.person,event_name from ids_private.commercial_people(r.team_id) p
 where p.person is distinct from sender and (
   (event_name<>'new' and p.person=r.requester_id)
   or (r.kind='quote' and p.journey='front_office')
   or (r.kind<>'quote' and p.lead)
   or (r.kind='delivery' and exists(select 1 from public.ids_delivery_runs d where d.request_id=r.id and d.assignee_id=p.person))
 );
end;
$$;
revoke all on function ids_private.notify_commercial(uuid,text,uuid) from public,anon,authenticated,service_role;

create function ids_private.commercial_request_signal() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if tg_op='INSERT' then perform ids_private.notify_commercial(new.id,'new',new.requester_id);
 elsif (old.status,old.scheduled_on,old.odoo_reference,old.priority,old.due_on) is distinct from (new.status,new.scheduled_on,new.odoo_reference,new.priority,new.due_on) then
   perform ids_private.notify_commercial(new.id,case when new.status='done' then 'done' else 'status' end,(select auth.uid()));
 end if;
 return new;
end; $$;
revoke all on function ids_private.commercial_request_signal() from public,anon,authenticated,service_role;
create trigger ids_commercial_request_signal after insert or update on public.ids_commercial_requests
for each row execute function ids_private.commercial_request_signal();

create function ids_private.commercial_quote_signal() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 perform ids_private.notify_commercial(new.request_id,new.kind,new.actor_id);
 return new;
end; $$;
revoke all on function ids_private.commercial_quote_signal() from public,anon,authenticated,service_role;
create trigger ids_commercial_quote_signal after insert on ids_private.ids_quote_messages
for each row execute function ids_private.commercial_quote_signal();

alter table public.ids_personal_work add column calendar_team_id uuid references public.ids_teams(id),
 add constraint ids_personal_team_calendar_event check(calendar_team_id is null or
   (kind in ('appointment','activity') and event_on is not null));
grant insert(calendar_team_id),update(calendar_team_id) on public.ids_personal_work to authenticated;
alter policy ids_personal_create on public.ids_personal_work with check (
 owner_id=(select auth.uid()) and (calendar_team_id is null or ids_private.is_active_team_member(calendar_team_id)));
alter policy ids_personal_change_status on public.ids_personal_work with check (
 owner_id=(select auth.uid()) and (calendar_team_id is null or ids_private.is_active_team_member(calendar_team_id)));
create index ids_shared_personal_calendar_idx on public.ids_personal_work(calendar_team_id,event_on) where calendar_team_id is not null;

create function public.ids_commercial_calendar(target_team uuid, actor uuid, week_start date)
returns jsonb language sql stable security definer set search_path=''
as $$
 with people as (select * from ids_private.commercial_people(target_team)),
 gate as (select person from people where person=actor),
 items as (
   select w.id,w.title,w.event_on as day,w.event_time as at_time,
     case when w.kind='activity' then 'Visite / activité' else 'Rendez-vous' end as label,p.display_name as member
   from public.ids_personal_work w join people p on p.person=w.owner_id cross join gate
   where w.calendar_team_id=target_team and w.event_on between week_start and week_start+6
   union all
   select d.id,'Livraison planifiée',d.scheduled_on,d.scheduled_time,'Livraison',p.display_name
   from public.ids_delivery_runs d join people p on p.person=d.assignee_id cross join gate
   where d.team_id=target_team and d.scheduled_on between week_start and week_start+6
 )
 select coalesce(jsonb_agg(to_jsonb(i) order by i.day,i.at_time),'[]'::jsonb) from items i;
$$;
revoke all on function public.ids_commercial_calendar(uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.ids_commercial_calendar(uuid,uuid,date) to service_role;

create function public.ids_commercial_collaboration(target_team uuid, actor uuid, action text, subject uuid, body jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 p record;
 r public.ids_commercial_requests;
 f ids_private.commercial_collaboration_files;
 target_scope text:=coalesce(body->>'scope','request');
 handler boolean:=false;
begin
 select * into p from ids_private.commercial_people(target_team) c where c.person=actor;
 if not found then raise exception 'Inactive team membership' using errcode='42501'; end if;
 if action='read_notices' then
   update ids_private.commercial_notifications n set read_at=now()
   where n.recipient_id=actor and n.read_at is null
     and exists(select 1 from public.ids_commercial_requests q where q.id=n.request_id and q.team_id=target_team
       and ids_private.commercial_can_read(q,actor));
   return '{}'::jsonb;
 end if;
 if action='bundle' then
   return (
     with visible as (
       select 'request'::text as scope,q.id,q.status,
        (case when q.kind='quote' then coalesce(p.journey='front_office',false) else p.lead end) as handler
       from public.ids_commercial_requests q where q.team_id=target_team and ids_private.commercial_can_read(q,actor)
       union all
       select 'project',i.id,i.status,false from public.ids_collaboration_items i where i.team_id=target_team and i.kind='project'
     )
     select jsonb_build_object(
       'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'subject_id',n.subject_id,'scope',n.scope,'author_name',n.author_name,
          'body',n.body,'created_at',n.created_at) order by n.created_at)
          from ids_private.commercial_collaboration_notes n join visible v on v.id=n.subject_id and v.scope=n.scope),'[]'::jsonb),
       'files',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'subject_id',x.subject_id,'scope',x.scope,'file_name',x.file_name,
          'mime_type',x.mime_type,'returned',x.returned) order by x.created_at)
          from ids_private.commercial_collaboration_files x join visible v on v.id=x.subject_id and v.scope=x.scope
          where x.ready and (not x.returned or v.status='done' or v.handler)),'[]'::jsonb),
       'notices',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (
          select n.id,n.request_id,n.event,n.created_at,n.read_at,q.customer,q.kind
          from ids_private.commercial_notifications n join public.ids_commercial_requests q on q.id=n.request_id
          join visible v on v.id=q.id and v.scope='request' where n.recipient_id=actor
          order by n.created_at desc limit 100
        ) a),'[]'::jsonb)
     )
   );
 end if;
 if target_scope='request' then
   select q.* into r from public.ids_commercial_requests q
    where q.id=subject and q.team_id=target_team and ids_private.commercial_can_read(q,actor);
   if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
   handler:=case when r.kind='quote' then coalesce(p.journey='front_office',false) else p.lead end;
 elsif target_scope='project' then
   perform 1 from public.ids_collaboration_items i where i.id=subject and i.team_id=target_team and i.kind='project';
   if not found then raise exception 'Project unavailable' using errcode='42501'; end if;
 else raise exception 'Scope unavailable' using errcode='42501';
 end if;
 if action='planning' then
   if target_scope<>'request' or not handler then raise exception 'Planning unavailable' using errcode='42501'; end if;
   update public.ids_commercial_requests set priority=body->>'priority',due_on=(body->>'dueOn')::date where id=subject;
 elsif action='comment' then
   if target_scope='request' and r.kind='quote' then
     -- Quote comments are kept in the existing Front Office conversation.
     return public.ids_quote_command(r.id,actor,'comment',jsonb_build_object('body',body->>'text'));
   end if;
   insert into ids_private.commercial_collaboration_notes(subject_id,scope,author_id,author_name,body)
   values(subject,target_scope,actor,p.display_name,body->>'text');
   if target_scope='request' then perform ids_private.notify_commercial(subject,'comment',actor); end if;
 elsif action='reserve' then
   if (body->>'returned')::boolean and (target_scope<>'request' or not handler or r.kind='quote') then
     raise exception 'Only the request handler may return a document' using errcode='42501';
   end if;
   insert into ids_private.commercial_collaboration_files(subject_id,scope,uploader_id,file_name,mime_type,byte_size,returned)
   values(subject,target_scope,actor,body->>'fileName',body->>'mime',(body->>'bytes')::integer,coalesce((body->>'returned')::boolean,false))
   returning * into f;
   return jsonb_build_object('id',f.id);
 elsif action in ('finish','file') then
   select * into f from ids_private.commercial_collaboration_files x where x.id=(body->>'fileId')::uuid
     and x.subject_id=subject and x.scope=target_scope for update;
   if not found then raise exception 'File unavailable' using errcode='42501'; end if;
   if action='finish' then
     if f.uploader_id<>actor or (f.returned and not handler) then raise exception 'File unavailable' using errcode='42501'; end if;
     if not f.ready then
       if not exists(select 1 from storage.objects o where o.bucket_id='ids-content-private'
        and o.name='commercial/'||target_scope||'/'||subject::text||'/'||f.id::text
        and o.metadata->>'size'=f.byte_size::text and o.metadata->>'mimetype'=f.mime_type)
       then raise exception 'Upload unavailable' using errcode='22023'; end if;
       update ids_private.commercial_collaboration_files set ready=true where id=f.id;
       if target_scope='request' and (not f.returned or r.status='done') then
         perform ids_private.notify_commercial(subject,'attachment',actor);
       end if;
     end if;
   elsif not f.ready or (f.returned and not handler and r.status<>'done') then
     raise exception 'File unavailable' using errcode='42501';
   end if;
   return jsonb_build_object('id',f.id,'file_name',f.file_name);
 else raise exception 'Invalid action' using errcode='22023';
 end if;
 return '{}'::jsonb;
end;
$$;
revoke all on function public.ids_commercial_collaboration(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ids_commercial_collaboration(uuid,uuid,text,uuid,jsonb) to service_role;

alter table public.ids_commercial_requests drop constraint ids_commercial_requests_complete_check;
alter table public.ids_commercial_requests add constraint ids_commercial_requests_complete_check
 check (status<>'done' or (kind='delivery' and scheduled_on is not null)
   or (kind='quote' and btrim(odoo_reference)<>'') or kind in ('delivery_note','invoice'));
create function ids_private.commercial_document_required() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if new.kind in ('delivery_note','invoice') and new.status='done' and btrim(new.odoo_reference)=''
   and not exists(select 1 from ids_private.commercial_collaboration_files f where f.subject_id=new.id
      and f.scope='request' and f.returned and f.ready)
 then raise exception 'Odoo reference or final file required' using errcode='22023'; end if;
 return new;
end; $$;
revoke all on function ids_private.commercial_document_required() from public,anon,authenticated,service_role;
create trigger ids_commercial_document_required before insert or update on public.ids_commercial_requests
for each row execute function ids_private.commercial_document_required();

create function ids_private.commercial_assignment_signal() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if new.request_id is not null and (tg_op='INSERT' or new.assignee_id is distinct from old.assignee_id) then
  insert into ids_private.commercial_notifications(request_id,recipient_id,event) values(new.request_id,new.assignee_id,'assigned');
 end if;
 return new;
end; $$;
revoke all on function ids_private.commercial_assignment_signal() from public,anon,authenticated,service_role;
create trigger ids_commercial_assignment_signal after insert or update on public.ids_delivery_runs
for each row execute function ids_private.commercial_assignment_signal();

create function ids_private.commercial_delivery_progress_signal() returns trigger
language plpgsql security definer set search_path=''
as $$
declare request_uuid uuid;
begin
 if new.status in ('partial','issue','en_route') then
   select d.request_id into request_uuid from public.ids_delivery_runs d where d.id=new.run_id;
   if request_uuid is not null then perform ids_private.notify_commercial(request_uuid,new.status,new.actor_id); end if;
 end if;
 return new;
end; $$;
revoke all on function ids_private.commercial_delivery_progress_signal() from public,anon,authenticated,service_role;
create trigger ids_commercial_delivery_progress_signal after insert on public.ids_delivery_updates
for each row execute function ids_private.commercial_delivery_progress_signal();
