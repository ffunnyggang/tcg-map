create table metamon_lounge_internal.trade_chat_messages(id uuid primary key default gen_random_uuid(),author_id uuid not null,actor_id uuid not null,scope text not null check(scope in ('nearby','trade')),author_name text not null check(char_length(author_name)<=40),body text not null check(char_length(body) between 1 and 60),x integer not null,y integer not null,sent_at timestamptz not null default now());
create index trade_chat_scope_recent on metamon_lounge_internal.trade_chat_messages(scope,sent_at desc);
create index trade_chat_recent on metamon_lounge_internal.trade_chat_messages(sent_at);
create table metamon_lounge_internal.trade_chat_reports(id uuid primary key default gen_random_uuid(),message_id uuid not null,reporter_id uuid not null,author_id uuid not null,author_name text not null,scope text not null,body text not null,reason text not null check(reason in ('abuse','spam','privacy','other')),message_at timestamptz not null,created_at timestamptz not null default now(),handled_at timestamptz,unique(message_id,reporter_id));
create index trade_chat_reports_created on metamon_lounge_internal.trade_chat_reports(created_at desc);
create index trade_chat_reports_reporter on metamon_lounge_internal.trade_chat_reports(reporter_id,created_at);
create table metamon_lounge_internal.trade_chat_notice(singleton boolean primary key default true check(singleton),body text not null check(char_length(body)<=120),updated_at timestamptz not null default now(),expires_at timestamptz not null);
alter table metamon_lounge_internal.trade_chat_messages enable row level security;
alter table metamon_lounge_internal.trade_chat_reports enable row level security;
alter table metamon_lounge_internal.trade_chat_notice enable row level security;
revoke all on metamon_lounge_internal.trade_chat_messages,metamon_lounge_internal.trade_chat_reports,metamon_lounge_internal.trade_chat_notice from public,anon,authenticated;
alter table metamon_lounge_internal.players add column chat_scope text not null default 'nearby' check(chat_scope in ('nearby','trade'));
do $m$
declare
 f text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
 old_send text := $$    update metamon_lounge_internal.players set chat_body=msg,chat_at=at_time,chat_x=m.x,chat_y=m.y
      where room=p_room and account_id=me returning * into m;$$;
 new_send text := $$    if p_room='trade-realtime-beta' then
      if coalesce(p_payload->>'scope','nearby') not in ('nearby','trade') then raise exception 'BAD_REQUEST'; end if;
      if coalesce(p_payload->>'scope','nearby')='trade' and not metamon_lounge_internal.at_table(m.x,m.y) then raise exception 'TABLE_REQUIRED'; end if;
      insert into metamon_lounge_internal.trade_chat_messages(author_id,actor_id,scope,author_name,body,x,y,sent_at)
      values(me,m.actor_id,coalesce(p_payload->>'scope','nearby'),coalesce((select left(coalesce(nullif(btrim(pr.nickname),''),'참가자'),40) from public.profiles pr where pr.user_id=me),'참가자'),msg,m.x,m.y,at_time);
    end if;
    update metamon_lounge_internal.players set chat_body=msg,chat_at=at_time,chat_x=m.x,chat_y=m.y,
      chat_scope=case when p_room='trade-realtime-beta' then coalesce(p_payload->>'scope','nearby') else 'nearby' end
      where room=p_room and account_id=me returning * into m;$$;
 old_bubble text := $$  and ((p.chat_x-m.x)^2+(p.chat_y-m.y)^2)<=180^2
  and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2$$;
 new_bubble text := $$  and ((p_room='trade-realtime-beta' and p.chat_scope='trade' and metamon_lounge_internal.at_table(m.x,m.y) and metamon_lounge_internal.at_table(p.chat_x,p.chat_y) and metamon_lounge_internal.at_table(p.x,p.y)) or ((p_room<>'trade-realtime-beta' or p.chat_scope='nearby') and ((p.chat_x-m.x)^2+(p.chat_y-m.y)^2)<=180^2 and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2))$$;
begin
 if (length(f)-length(replace(f,old_send,'')))/length(old_send)<>1 then raise exception 'CHAT_SEND_SOURCE_CHANGED'; end if;
 if (length(f)-length(replace(f,old_bubble,'')))/length(old_bubble)<>1 then raise exception 'CHAT_BUBBLE_SOURCE_CHANGED'; end if;
 execute replace(replace(f,old_send,new_send),old_bubble,new_bubble);
end $m$;
create or replace function metamon_lounge_internal.trade_chat_run(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare me uuid:=auth.uid(); m metamon_lounge_internal.players%rowtype; report_msg metamon_lounge_internal.trade_chat_messages%rowtype; admin boolean; scope_key text; note text; report_id uuid; items jsonb; room_key constant text:='trade-realtime-beta';
begin
 if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'LOGIN_REQUIRED';end if;
 if not exists(select 1 from metamon_lounge_internal.rooms where slug=room_key and enabled and now()>=opens_at and now()<closes_at) then raise exception 'ROOM_CLOSED';end if;
 if exists(select 1 from metamon_lounge_internal.bans where room=room_key and account_id=me) then raise exception 'ACCESS_DENIED';end if;
 select * into m from metamon_lounge_internal.players where room=room_key and account_id=me and last_seen>=now()-interval '30 seconds';
 if not found then raise exception 'REJOIN_REQUIRED';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>4096 then raise exception 'BAD_REQUEST';end if;
 admin:=public.is_funypin_admin();
 if p_action='status' then
  return jsonb_build_object('admin',admin,'notice',(select jsonb_build_object('body',body,'updated_at',updated_at,'expires_at',expires_at) from metamon_lounge_internal.trade_chat_notice where singleton and expires_at>now() and body<>''));
 elsif p_action='history' then
  scope_key:=coalesce(p_payload->>'scope','nearby');
  if scope_key not in ('nearby','trade') then raise exception 'BAD_REQUEST';end if;
  if scope_key='trade' and not metamon_lounge_internal.at_table(m.x,m.y) then raise exception 'TABLE_REQUIRED';end if;
  select coalesce(jsonb_agg(to_jsonb(h) order by h.sent_at,h.id),'[]'::jsonb) into items from (
   select c.id,c.actor_id,c.author_name,c.body,c.sent_at,(c.author_id=me) as own
   from metamon_lounge_internal.trade_chat_messages c join metamon_lounge_internal.players p on p.room=room_key and p.account_id=c.author_id and p.actor_id=c.actor_id and p.last_seen>=now()-interval '30 seconds'
   where c.scope=scope_key and c.sent_at>=now()-interval '3 minutes' and not metamon_lounge_internal.blocked(me,c.author_id)
   and not exists(select 1 from metamon_lounge_internal.bans b where b.room=room_key and b.account_id=c.author_id)
   and ((scope_key='nearby' and ((c.x-m.x)^2+(c.y-m.y)^2)<=180^2 and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2) or (scope_key='trade' and metamon_lounge_internal.at_table(c.x,c.y) and metamon_lounge_internal.at_table(p.x,p.y)))
   order by c.sent_at desc,c.id desc limit 25
  ) h;
  return jsonb_build_object('messages',items);
 elsif p_action='report' then
  if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' or coalesce(p_payload->>'reason','') not in ('abuse','spam','privacy','other') then raise exception 'BAD_REQUEST';end if;
  report_id:=(p_payload->>'id')::uuid;
  select * into report_msg from metamon_lounge_internal.trade_chat_messages where id=report_id and sent_at>=now()-interval '3 minutes';
  if not found or report_msg.author_id=me or metamon_lounge_internal.blocked(me,report_msg.author_id) or not ((report_msg.scope='nearby' and ((report_msg.x-m.x)^2+(report_msg.y-m.y)^2)<=180^2) or (report_msg.scope='trade' and metamon_lounge_internal.at_table(m.x,m.y) and metamon_lounge_internal.at_table(report_msg.x,report_msg.y))) then raise exception 'CHAT_UNAVAILABLE';end if;
  if exists(select 1 from metamon_lounge_internal.trade_chat_reports where message_id=report_id and reporter_id=me) then return jsonb_build_object('ok',true,'duplicate',true);end if;
  perform pg_advisory_xact_lock(hashtextextended('trade-chat-report:'||me::text,0));
  if (select count(*) from metamon_lounge_internal.trade_chat_reports where reporter_id=me and created_at>=now()-interval '1 minute')>=5 then raise exception 'CHAT_SLOW_DOWN';end if;
  insert into metamon_lounge_internal.trade_chat_reports(message_id,reporter_id,author_id,author_name,scope,body,reason,message_at) values(report_msg.id,me,report_msg.author_id,report_msg.author_name,report_msg.scope,report_msg.body,p_payload->>'reason',report_msg.sent_at) on conflict(message_id,reporter_id) do nothing;
  return jsonb_build_object('ok',true);
 elsif p_action in ('notice-set','notice-clear','reports','report-handled') then
  if not admin then raise exception 'ADMIN_REQUIRED';end if;
  if p_action in ('notice-set','notice-clear') then
   note:=case when p_action='notice-clear' then '' else trim(regexp_replace(coalesce(p_payload->>'text',''),'[[:cntrl:]]',' ','g')) end;
   if p_action='notice-set' and (char_length(note) not between 1 and 120 or note ~* '(https?://|www\.|[[:alnum:]_.+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,})' or note ~ '0[0-9][0-9]?[ -]?[0-9]{3,5}[ -]?[0-9]{4}') then raise exception 'BAD_MESSAGE';end if;
   perform pg_advisory_xact_lock(hashtextextended('trade-chat-notice',0));
   if exists(select 1 from metamon_lounge_internal.trade_chat_notice where singleton and updated_at>now()-interval '2 seconds') then raise exception 'CHAT_SLOW_DOWN';end if;
   insert into metamon_lounge_internal.trade_chat_notice(singleton,body,updated_at,expires_at) values(true,note,now(),case when note='' then now() else now()+interval '20 minutes' end) on conflict(singleton) do update set body=excluded.body,updated_at=excluded.updated_at,expires_at=excluded.expires_at;
   return jsonb_build_object('ok',true);
  elsif p_action='report-handled' then
   if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'BAD_REQUEST';end if;
   update metamon_lounge_internal.trade_chat_reports set handled_at=now() where id=(p_payload->>'id')::uuid and handled_at is null;return jsonb_build_object('ok',true);
  else
   select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb) into items from (select id,author_name,body,scope,reason,message_at,created_at from metamon_lounge_internal.trade_chat_reports where handled_at is null and created_at>=now()-interval '30 days' order by created_at desc limit 30) t;
   return jsonb_build_object('reports',items);
  end if;
 end if;
 raise exception 'BAD_REQUEST';
end $f$;
create or replace function public.trade_lounge_chat(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select metamon_lounge_internal.trade_chat_run(p_action,p_payload)$$;
revoke all on function metamon_lounge_internal.trade_chat_run(text,jsonb),public.trade_lounge_chat(text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.trade_chat_run(text,jsonb),public.trade_lounge_chat(text,jsonb) to authenticated;