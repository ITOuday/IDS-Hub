-- Quote threads and documents stay in the unexposed ids_private schema with no authenticated table grants.
-- Only the application server can call the bundle and mutation RPCs. Both independently verify the actor and team; peers are denied.
alter table public.ids_personal_work drop constraint ids_personal_work_category_check;
alter table public.ids_personal_work add constraint ids_personal_work_category_check check (category in
 ('digital','it','marketing','tracking','content','social','events','campaign','coordination','clients','documents',
  'deliveries','prospecting','import_export','sales','visits','quotations','collections','samples','vehicles','purchases','operations',
  'orders','customer_requests','followups'));

alter table public.ids_commercial_requests
  add column quote_waiting boolean not null default false,
  add column quote_follow_up_on date,
  add column quote_order_ref text not null default '' check (char_length(quote_order_ref)<=120),
  add column quote_order_state text check (quote_order_state in ('confirmed','preparing','shipped','delivered')),
  add column quote_document_link text not null default '' check (char_length(quote_document_link)<=1000),
  add constraint ids_quote_verified_link check (quote_document_link='' or (kind='quote' and status='done' and quote_document_link ~ '^https://')),
  add constraint ids_quote_order_reference check (quote_order_state is null or btrim(quote_order_ref)<>'');
grant select,update on public.ids_commercial_requests to service_role;
grant select on public.ids_team_memberships,public.ids_teams to service_role;

create function ids_private.is_quote_supervisor(target_team uuid) returns boolean
language sql stable security definer set search_path=''
as $$
 select exists (select 1 from public.ids_team_memberships m join auth.users u on u.id=m.user_id
   join public.ids_teams t on t.id=m.team_id where m.team_id=target_team and m.user_id=(select auth.uid()) and m.is_active
    and t.slug='commercial-coordination' and u.raw_app_meta_data->>'ids_journey'='operations');
$$;
revoke all on function ids_private.is_quote_supervisor(uuid) from public,anon,authenticated;
grant execute on function ids_private.is_quote_supervisor(uuid) to authenticated;

alter policy ids_commercial_requests_read on public.ids_commercial_requests
 using (ids_private.is_active_team_member(team_id) and (
  requester_id=(select auth.uid()) or ids_private.is_team_lead(team_id)
  or (kind='quote' and (ids_private.can_handle_commercial_quotes(team_id) or ids_private.is_quote_supervisor(team_id)))
 ));

create table ids_private.ids_quote_messages (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.ids_commercial_requests(id),
 actor_id uuid not null references auth.users(id),
 actor_name text not null,
 kind text not null check (kind in ('question','answer','comment')),
 body text not null check (char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index ids_quote_messages_request on ids_private.ids_quote_messages(request_id,created_at);
create table ids_private.ids_quote_documents (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.ids_commercial_requests(id),
 uploader_id uuid not null references auth.users(id),
 file_name text not null check (char_length(btrim(file_name)) between 1 and 160),
 byte_size integer not null check (byte_size between 1 and 6291456),
 is_ready boolean not null default false,
 created_at timestamptz not null default now()
);
create index ids_quote_documents_request on ids_private.ids_quote_documents(request_id,created_at);
alter table ids_private.ids_quote_messages enable row level security;
alter table ids_private.ids_quote_documents enable row level security;
revoke all on ids_private.ids_quote_messages,ids_private.ids_quote_documents from public,anon,authenticated;
revoke all on ids_private.ids_quote_messages,ids_private.ids_quote_documents from service_role;

create function public.ids_quote_bundle(target_team uuid, actor uuid, target_quote uuid default null)
returns jsonb language sql stable security definer set search_path=''
as $$
 with person as (
   select m.user_id,m.membership_role,u.raw_app_meta_data->>'ids_journey' as journey
   from public.ids_team_memberships m join auth.users u on u.id=m.user_id join public.ids_teams t on t.id=m.team_id
   where m.team_id=target_team and m.user_id=actor and m.is_active and t.slug='commercial-coordination'
 ), visible as (
   select r.id,r.status,p.journey from public.ids_commercial_requests r cross join person p
   where r.team_id=target_team and r.kind='quote' and (target_quote is null or r.id=target_quote)
     and (r.requester_id=p.user_id or p.membership_role='lead' or p.journey in ('front_office','operations'))
 )
 select jsonb_build_object(
   'messages',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'request_id',x.request_id,
     'actor_name',x.actor_name,'kind',x.kind,'body',x.body,'created_at',x.created_at) order by x.created_at)
     from ids_private.ids_quote_messages x join visible v on v.id=x.request_id),'[]'::jsonb),
   'files',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'request_id',f.request_id,
     'file_name',f.file_name,'byte_size',f.byte_size) order by f.created_at)
     from ids_private.ids_quote_documents f join visible v on v.id=f.request_id
     where f.is_ready and (v.status='done' or v.journey='front_office')),'[]'::jsonb)
 );
$$;
revoke all on function public.ids_quote_bundle(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ids_quote_bundle(uuid,uuid,uuid) to service_role;

create function public.ids_quote_command(quote_id uuid, actor uuid, action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 q public.ids_commercial_requests;
 staff_role text;
 staff_name text;
 is_lead boolean;
 doc ids_private.ids_quote_documents;
begin
 select r.* into q from public.ids_commercial_requests r where r.id=quote_id and r.kind='quote' for update;
 if not found then raise exception 'Quote unavailable' using errcode='42501'; end if;
 select u.raw_app_meta_data->>'ids_journey',m.display_name,m.membership_role='lead'
 into staff_role,staff_name,is_lead
 from public.ids_team_memberships m join auth.users u on u.id=m.user_id
 join public.ids_teams t on t.id=m.team_id
 where m.user_id=actor and m.team_id=q.team_id and m.is_active and t.slug='commercial-coordination';
 if not found or not (actor=q.requester_id or is_lead or coalesce(staff_role,'') in ('front_office','operations')) then
   raise exception 'Quote unavailable' using errcode='42501';
 end if;
 if action in ('save','question','reserve','finish') and coalesce(staff_role,'')<>'front_office' then
   raise exception 'Processing unavailable' using errcode='42501';
 end if;
 if action='answer' and (actor<>q.requester_id or not q.quote_waiting or q.status='done') then
   raise exception 'No response requested' using errcode='42501';
 end if;

 if action in ('question','answer','comment') then
   if action='question' then
     if q.status='done' or actor=q.requester_id then raise exception 'Question unavailable' using errcode='42501'; end if;
     update public.ids_commercial_requests set quote_waiting=true,status='in_progress' where id=q.id;
   elsif action='answer' then update public.ids_commercial_requests set quote_waiting=false where id=q.id;
   end if;
   insert into ids_private.ids_quote_messages(request_id,actor_id,actor_name,kind,body)
   values(q.id,actor,staff_name,action,payload->>'body');
   return jsonb_build_object('id',q.id);
 elsif action='reserve' then
   if (select count(*) from ids_private.ids_quote_documents f where f.request_id=q.id and f.is_ready)>=10 then
     raise exception 'Attachment limit' using errcode='22023';
   end if;
   insert into ids_private.ids_quote_documents(request_id,uploader_id,file_name,byte_size)
   values(q.id,actor,payload->>'filename',(payload->>'bytes')::integer) returning * into doc;
   return to_jsonb(doc);
 elsif action='finish' then
   select f.* into doc from ids_private.ids_quote_documents f where f.id=(payload->>'documentId')::uuid and f.request_id=q.id and f.uploader_id=actor;
   if not found then raise exception 'Attachment unavailable' using errcode='42501'; end if;
   if not doc.is_ready then
     if (select count(*) from ids_private.ids_quote_documents f where f.request_id=q.id and f.is_ready)>=10 or not exists (
       select 1 from storage.objects o where o.bucket_id='ids-content-private' and o.name='quotes/'||q.id::text||'/'||doc.id::text
        and o.metadata->>'size'=doc.byte_size::text and o.metadata->>'mimetype'='application/pdf'
     ) then raise exception 'Attachment unavailable' using errcode='22023'; end if;
     update ids_private.ids_quote_documents set is_ready=true where id=doc.id returning * into doc;
   end if;
   return to_jsonb(doc);
 elsif action='save' then
   if payload->>'status'='done' and (
     btrim(coalesce(payload->>'reference',''))='' or (
       btrim(coalesce(payload->>'documentLink',''))='' and not exists(
         select 1 from ids_private.ids_quote_documents f where f.request_id=q.id and f.is_ready
       )
     )
   ) then raise exception 'Document or reference missing' using errcode='22023'; end if;
   update public.ids_commercial_requests set status=payload->>'status',
     quote_waiting=case when payload->>'status'='done' then false else q.quote_waiting end,
     odoo_reference=coalesce(payload->>'reference',''),reply=coalesce(payload->>'reply',''),
     quote_follow_up_on=(payload->>'followUp')::date,quote_order_ref=coalesce(payload->>'orderRef',''),
     quote_order_state=payload->>'orderState',quote_document_link=coalesce(payload->>'documentLink','')
   where id=q.id returning * into q;
   return jsonb_build_object('id',q.id);
 end if;
 raise exception 'Unknown quote action' using errcode='22023';
end;
$$;
revoke all on function public.ids_quote_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ids_quote_command(uuid,uuid,text,jsonb) to service_role;

create function ids_private.guard_quote_updates() returns trigger
language plpgsql security invoker set search_path=''
as $$
begin
 if current_user='authenticated' and old.kind='quote' then
   raise exception 'Use the quotation workspace to process a quote' using errcode='42501';
 end if;
 return new;
end;
$$;
revoke all on function ids_private.guard_quote_updates() from public,anon,authenticated;
create trigger ids_guard_quote_updates before update on public.ids_commercial_requests
for each row execute function ids_private.guard_quote_updates();
