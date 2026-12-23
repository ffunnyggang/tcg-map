-- Apply through the project migration workflow, first on staging.
-- No room is seeded or activated by this migration.
begin;
create schema if not exists metamon_lounge_internal;
revoke all on schema metamon_lounge_internal from public, anon, authenticated;

create table metamon_lounge_internal.rooms (
  slug text primary key,
  title text not null,
  code_hash bytea not null check (octet_length(code_hash)=32),
  opens_at timestamptz not null,
  closes_at timestamptz not null check (closes_at > opens_at),
  enabled boolean not null default false,
  capacity smallint not null default 12 check (capacity between 2 and 20)
);

create table metamon_lounge_internal.players (
  room text not null references metamon_lounge_internal.rooms(slug) on delete cascade,
  account_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null default gen_random_uuid(),
  avatar smallint not null check (avatar between 0 and 3),
  x integer not null default 130 check (x between 18 and 982),
  y integer not null default 150 check (y between 22 and 578),
  last_seen timestamptz not null,
  shared_binder uuid references public.binders(id) on delete set null,
  chat_body text,
  chat_at timestamptz,
  chat_x integer,
  chat_y integer,
  primary key (room, account_id),
  unique (room, actor_id)
);

create table metamon_lounge_internal.bans (
  room text not null references metamon_lounge_internal.rooms(slug) on delete cascade,
  account_id uuid not null references auth.users(id) on delete cascade,
  primary key (room, account_id)
);

alter table metamon_lounge_internal.rooms enable row level security;
alter table metamon_lounge_internal.players enable row level security;
alter table metamon_lounge_internal.bans enable row level security;
revoke all on all tables in schema metamon_lounge_internal from public, anon, authenticated;

create function metamon_lounge_internal.at_table(x int,y int)
returns boolean language sql immutable strict set search_path = '' as
$$ select x between 380 and 760 and y between 290 and 530 $$;

create function metamon_lounge_internal.blocked(a uuid, b uuid)
returns boolean language sql stable strict set search_path = '' as
$$ select exists (
  select 1 from public.community_user_blocks
  where (blocker_user_id=a and blocked_user_id=b)
     or (blocker_user_id=b and blocked_user_id=a)
) $$;

create function metamon_lounge_internal.run(p_room text,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $func$
declare
  me uuid := auth.uid();
  at_time timestamptz := statement_timestamp();
  r metamon_lounge_internal.rooms%rowtype;
  m metamon_lounge_internal.players%rowtype;
  peer metamon_lounge_internal.players%rowtype;
  active_from timestamptz := at_time - interval '18 seconds';
  binder public.binder_publications%rowtype;
  picked uuid;
  msg text;
  code text;
  a int;
  people jsonb;
  bubbles jsonb;
  items jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'LOGIN_REQUIRED' using errcode='28000';
  end if;
  if p_room is null or length(p_room)>80 or p_action is null or
     p_action not in ('join','sync','chat','mine','share','view','leave') or
     jsonb_typeof(p_payload) is distinct from 'object' or
     pg_column_size(p_payload)>4096 then raise exception 'BAD_REQUEST'; end if;
  if p_action = 'leave' then
    delete from metamon_lounge_internal.players where room=p_room and account_id=me;
    return '{}'::jsonb;
  end if;
  select * into r from metamon_lounge_internal.rooms where slug=p_room;
  if not found or not r.enabled or at_time < r.opens_at or at_time >= r.closes_at then
    raise exception 'ROOM_CLOSED';
  end if;
  if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
    raise exception 'ACCESS_DENIED';
  end if;

  if p_action='join' then
    code := trim(p_payload->>'code');
    if code is null or code !~ '^[A-Za-z0-9_-]{16,80}$' or
       sha256(convert_to(code,'UTF8')) <> r.code_hash then raise exception 'BAD_CODE'; end if;
    if coalesce(p_payload->>'avatar','') !~ '^[0-3]$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    -- Serialize the per-room capacity check; sync only locks the caller's player row.
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not r.enabled or at_time < r.opens_at or at_time >= r.closes_at or sha256(convert_to(code,'UTF8')) <> r.code_hash then raise exception 'ROOM_CLOSED'; end if;
    delete from metamon_lounge_internal.players where room=p_room and last_seen<active_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me)
       and (select count(*) from metamon_lounge_internal.players where room=p_room)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen)
      values (p_room,me,a,at_time)
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen
      returning * into m;
  else
    select * into m from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=active_from for update;
    if not found then raise exception 'REJOIN_REQUIRED'; end if;
  end if;

  if p_action='sync' and at_time - m.last_seen >= interval '0.32 seconds' then
    if coalesce(p_payload->>'x','') !~ '^[0-9]{1,4}$' or coalesce(p_payload->>'y','') !~ '^[0-9]{1,4}$' then
      raise exception 'BAD_POSITION';
    end if;
    update metamon_lounge_internal.players set x=greatest(18,least(982,(p_payload->>'x')::int)),y=greatest(22,least(578,(p_payload->>'y')::int)),last_seen=at_time
      where room=p_room and account_id=me returning * into m;
  elsif p_action='chat' then
    msg := trim(regexp_replace(p_payload->>'text','[[:cntrl:]]',' ','g'));
    if msg is null or char_length(msg) not between 1 and 60 or
       msg ~* '(https?://|www\.|[[:alnum:]_.+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,})' or
       msg ~ '0[0-9][0-9]?[ -]?[0-9]{3,4}[ -]?[0-9]{4}' then raise exception 'BAD_MESSAGE'; end if;
    if m.chat_at > at_time-interval '2 seconds' then raise exception 'CHAT_SLOW_DOWN'; end if;
    update metamon_lounge_internal.players set chat_body=msg,chat_at=at_time,chat_x=m.x,chat_y=m.y
      where room=p_room and account_id=me returning * into m;
  elsif p_action='mine' then
    select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb) into items from (
      select id,title from public.binder_publications where user_id=me and is_public and not hidden
      and jsonb_array_length(pages)>0 order by published_at desc,id limit 30
    ) b;
    return jsonb_build_object('binders',items,'shared_binder',m.shared_binder);
  elsif p_action='share' then
    if p_payload->>'binder_id' is not null then
      picked := (p_payload->>'binder_id')::uuid;
      if not exists(select 1 from public.binder_publications b where b.id=picked
        and b.user_id=me and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0) then
        raise exception 'BINDER_NOT_ELIGIBLE';
      end if;
    end if;
    update metamon_lounge_internal.players set shared_binder=picked
      where room=p_room and account_id=me returning * into m;
  elsif p_action='view' then
    if not metamon_lounge_internal.at_table(m.x,m.y) then raise exception 'TABLE_REQUIRED'; end if;
    select * into peer from metamon_lounge_internal.players
      where room=p_room and actor_id=(p_payload->>'user_id')::uuid and last_seen>=active_from
      and metamon_lounge_internal.at_table(x,y);
    if not found or peer.shared_binder is null or metamon_lounge_internal.blocked(me,peer.account_id)
      or exists(select 1 from metamon_lounge_internal.bans where room=p_room and account_id=peer.account_id) then
      raise exception 'BINDER_UNAVAILABLE';
    end if;
    select * into binder from public.binder_publications where id=peer.shared_binder
      and user_id=peer.account_id and is_public and not hidden;
    if not found then raise exception 'BINDER_UNAVAILABLE'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',p.v->>'id','path',p.v->>'path') order by p.ord),'[]'::jsonb)
      into items from jsonb_array_elements(binder.pages) with ordinality p(v,ord)
      where left(p.v->>'path',length(peer.account_id::text||'/'||binder.id::text||'/'))=peer.account_id::text||'/'||binder.id::text||'/';
    return jsonb_build_object('title',binder.title,'pages',items,'binder_id',binder.id,'revision',binder.updated_at);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id',p.actor_id,'name',left(coalesce(nullif(pr.nickname,''),'수집가'),20),
    'avatar',p.avatar,'x',p.x,'y',p.y,
    'shared',case when metamon_lounge_internal.at_table(m.x,m.y) and metamon_lounge_internal.at_table(p.x,p.y)
      then (bp.id is not null) else false end,
    'binder_revision',case when metamon_lounge_internal.at_table(m.x,m.y) and metamon_lounge_internal.at_table(p.x,p.y)
      then bp.id::text || ':' || bp.updated_at::text else null end) order by p.actor_id),'[]'::jsonb)
  into people from metamon_lounge_internal.players p
  left join public.profiles pr on pr.user_id=p.account_id
  left join public.binder_publications bp on bp.id=p.shared_binder and bp.user_id=p.account_id and bp.is_public and not bp.hidden
  where p.room=p_room and p.last_seen>=active_from and not metamon_lounge_internal.blocked(me,p.account_id)
  and not exists(select 1 from metamon_lounge_internal.bans where room=p_room and account_id=p.account_id);

  select coalesce(jsonb_agg(jsonb_build_object('id',p.actor_id,'body',p.chat_body) order by p.chat_at),'[]'::jsonb)
  into bubbles from metamon_lounge_internal.players p
  where p.room=p_room and p.last_seen>=active_from and p.chat_at >= at_time-interval '6 seconds'
  and ((p.chat_x-m.x)^2+(p.chat_y-m.y)^2)<=180^2
  and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2
  and not metamon_lounge_internal.blocked(me,p.account_id)
  and not exists(select 1 from metamon_lounge_internal.bans where room=p_room and account_id=p.account_id);
  return jsonb_build_object('self',m.actor_id,'room_title',r.title,'people',people,'bubbles',bubbles,'shared_binder',m.shared_binder);
end;
$func$;

revoke all on all functions in schema metamon_lounge_internal from public, anon, authenticated;
grant usage on schema metamon_lounge_internal to authenticated;
grant execute on function metamon_lounge_internal.run(text,text,jsonb) to authenticated;
create function public.metamon_lounge(p_room text,p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as
$$ select metamon_lounge_internal.run(p_room,p_action,p_payload) $$;
revoke all on function public.metamon_lounge(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.metamon_lounge(text,text,jsonb) to authenticated;
commit;
