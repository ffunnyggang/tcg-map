create table if not exists metamon_lounge_internal.short_code_attempts (
  room text not null references metamon_lounge_internal.rooms(slug) on delete cascade,
  account_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  attempts integer not null check (attempts between 1 and 8),
  primary key (room,account_id)
);
alter table metamon_lounge_internal.short_code_attempts enable row level security;
revoke all on metamon_lounge_internal.short_code_attempts from public, anon, authenticated;

CREATE OR REPLACE FUNCTION metamon_lounge_internal.run(p_room text, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  at_time timestamptz := statement_timestamp();
  r metamon_lounge_internal.rooms%rowtype;
  m metamon_lounge_internal.players%rowtype;
  peer metamon_lounge_internal.players%rowtype;
  active_from timestamptz := at_time - interval '18 seconds';
  resume_from timestamptz := at_time - interval '30 minutes';
  binder public.binder_publications%rowtype;
  picked uuid;
  msg text;
  code text;
  a int;
  people jsonb;
  bubbles jsonb;
  items jsonb;
  avatar_colors_input jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'LOGIN_REQUIRED' using errcode='28000';
  end if;
  if p_room is null or length(p_room)>80 or p_action is null or
     p_action not in ('join','sync','chat','mine','share','view','leave','entry','save_avatar','resume') or
     jsonb_typeof(p_payload) is distinct from 'object' or
     pg_column_size(p_payload)>4096 then raise exception 'BAD_REQUEST'; end if;

  if p_action in ('entry','save_avatar') then
    select * into r from metamon_lounge_internal.rooms where slug=p_room;
    if not found then raise exception 'ROOM_CLOSED'; end if;
    if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
      raise exception 'ACCESS_DENIED';
    end if;
    if p_action='save_avatar' then
      if coalesce(p_payload->>'avatar','') !~ '^[0-9]{3,5}$' then raise exception 'BAD_AVATAR'; end if;
      a := (p_payload->>'avatar')::int;
      if a not between 768 and 18211 then raise exception 'BAD_AVATAR'; end if;
      avatar_colors_input := coalesce(p_payload->'colors','{}'::jsonb);
      if jsonb_typeof(avatar_colors_input) is distinct from 'object' then raise exception 'BAD_AVATAR_COLORS'; end if;
      if exists (select 1 from jsonb_each(avatar_colors_input) as c(k,v)
        where k not in ('hair','face','outfit') or jsonb_typeof(v)<>'string' or v#>>'{}' !~ '^#[0-9A-Fa-f]{6}$'
      ) then raise exception 'BAD_AVATAR_COLORS'; end if;
      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar,avatar_colors)
      values (p_room,me,a,avatar_colors_input)
      on conflict (room,account_id) do update set avatar=excluded.avatar,avatar_colors=excluded.avatar_colors;
      return jsonb_build_object('avatar',a,'colors',avatar_colors_input);
    end if;
    select avatar into a from metamon_lounge_internal.avatar_preferences where room=p_room and account_id=me;
    if not found then
      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar)
      values (p_room,me,2212+floor(random()*16000)::int)
      on conflict (room,account_id) do nothing;
      select avatar into a from metamon_lounge_internal.avatar_preferences where room=p_room and account_id=me;
    end if;
    return jsonb_build_object('capacity',r.capacity,'avatar',a,
      'colors',coalesce((select avatar_colors from metamon_lounge_internal.avatar_preferences
        where room=p_room and account_id=me),'{}'::jsonb),
      'count',case when r.enabled and at_time>=r.opens_at and at_time<r.closes_at then
        (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)
        else 0 end,
      'profile',(select jsonb_build_object('nickname',nullif(btrim(pr.nickname),''),'avatar_url',pr.avatar_url)
        from public.profiles pr where pr.user_id=me));
  end if;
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
    if p_room='metamon-20261227' and code ~ '^[0-9]{6}
    if coalesce(p_payload->>'avatar','') !~ '^(0|[1-9][0-9]{0,4})$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    if a > 18211 then raise exception 'BAD_AVATAR'; end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    -- Serialize the per-room capacity check; sync only locks the caller's player row.
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not r.enabled or at_time < r.opens_at or at_time >= r.closes_at or sha256(convert_to(code,'UTF8')) <> r.code_hash then raise exception 'ROOM_CLOSED'; end if;
    delete from metamon_lounge_internal.players where room=p_room and last_seen<resume_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me and last_seen>=active_from)
       and (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    select avatar_colors into avatar_colors_input from metamon_lounge_internal.avatar_preferences
      where room=p_room and account_id=me and avatar=a;
    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors,x,y)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb),
        case when p_room='metamon-20261227' then 225 else 130 end,
        case when p_room='metamon-20261227' then 475 else 150 end)
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors
      returning * into m;
  elsif p_action='resume' then
    if not exists (select 1 from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from) then
      raise exception 'REJOIN_REQUIRED';
    end if;
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not found or not r.enabled or at_time < r.opens_at or at_time >= r.closes_at then
      raise exception 'ROOM_CLOSED';
    end if;
    if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
      raise exception 'ACCESS_DENIED';
    end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    select * into m from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from for update;
    if not found then raise exception 'REJOIN_REQUIRED'; end if;
    if m.last_seen<active_from and
       (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    update metamon_lounge_internal.players set last_seen=greatest(last_seen,at_time)
      where room=p_room and account_id=me returning * into m;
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
       msg ~ '0[0-9][0-9]?[ -]?[0-9]{3,5}[ -]?[0-9]{4}' then raise exception 'BAD_MESSAGE'; end if;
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
    'avatar',p.avatar,'colors',p.avatar_colors,'x',p.x,'y',p.y,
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
$function$
 then
      insert into metamon_lounge_internal.short_code_attempts as quota (room,account_id,started_at,attempts)
      values (p_room,me,at_time,1)
      on conflict (room,account_id) do update
        set started_at=case when quota.started_at<=at_time-interval '5 minutes' then at_time else quota.started_at end,
            attempts=case when quota.started_at<=at_time-interval '5 minutes' then 1 else quota.attempts+1 end
        where quota.started_at<=at_time-interval '5 minutes' or quota.attempts<8;
      if not found then return jsonb_build_object('join_error','JOIN_RATE_LIMITED'); end if;
      -- Return the failure without throwing so the attempt counter commits.
      if r.code_hash is distinct from sha256(convert_to(code,'UTF8')) then
        return jsonb_build_object('join_error','BAD_CODE');
      end if;
    elsif code is null or code !~ '^[A-Za-z0-9_-]{16,80}
    if coalesce(p_payload->>'avatar','') !~ '^(0|[1-9][0-9]{0,4})$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    if a > 18211 then raise exception 'BAD_AVATAR'; end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    -- Serialize the per-room capacity check; sync only locks the caller's player row.
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not r.enabled or at_time < r.opens_at or at_time >= r.closes_at or sha256(convert_to(code,'UTF8')) <> r.code_hash then raise exception 'ROOM_CLOSED'; end if;
    delete from metamon_lounge_internal.players where room=p_room and last_seen<resume_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me and last_seen>=active_from)
       and (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    select avatar_colors into avatar_colors_input from metamon_lounge_internal.avatar_preferences
      where room=p_room and account_id=me and avatar=a;
    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors,x,y)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb),
        case when p_room='metamon-20261227' then 225 else 130 end,
        case when p_room='metamon-20261227' then 475 else 150 end)
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors
      returning * into m;
  elsif p_action='resume' then
    if not exists (select 1 from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from) then
      raise exception 'REJOIN_REQUIRED';
    end if;
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not found or not r.enabled or at_time < r.opens_at or at_time >= r.closes_at then
      raise exception 'ROOM_CLOSED';
    end if;
    if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
      raise exception 'ACCESS_DENIED';
    end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    select * into m from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from for update;
    if not found then raise exception 'REJOIN_REQUIRED'; end if;
    if m.last_seen<active_from and
       (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    update metamon_lounge_internal.players set last_seen=greatest(last_seen,at_time)
      where room=p_room and account_id=me returning * into m;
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
       msg ~ '0[0-9][0-9]?[ -]?[0-9]{3,5}[ -]?[0-9]{4}' then raise exception 'BAD_MESSAGE'; end if;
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
    'avatar',p.avatar,'colors',p.avatar_colors,'x',p.x,'y',p.y,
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
$function$
 or
       r.code_hash is distinct from sha256(convert_to(code,'UTF8')) then
      raise exception 'BAD_CODE';
    end if;
    if coalesce(p_payload->>'avatar','') !~ '^(0|[1-9][0-9]{0,4})$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    if a > 18211 then raise exception 'BAD_AVATAR'; end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    -- Serialize the per-room capacity check; sync only locks the caller's player row.
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not r.enabled or at_time < r.opens_at or at_time >= r.closes_at or sha256(convert_to(code,'UTF8')) <> r.code_hash then raise exception 'ROOM_CLOSED'; end if;
    delete from metamon_lounge_internal.players where room=p_room and last_seen<resume_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me and last_seen>=active_from)
       and (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    select avatar_colors into avatar_colors_input from metamon_lounge_internal.avatar_preferences
      where room=p_room and account_id=me and avatar=a;
    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors,x,y)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb),
        case when p_room='metamon-20261227' then 225 else 130 end,
        case when p_room='metamon-20261227' then 475 else 150 end)
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors
      returning * into m;
  elsif p_action='resume' then
    if not exists (select 1 from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from) then
      raise exception 'REJOIN_REQUIRED';
    end if;
    select * into r from metamon_lounge_internal.rooms where slug=p_room for update;
    if not found or not r.enabled or at_time < r.opens_at or at_time >= r.closes_at then
      raise exception 'ROOM_CLOSED';
    end if;
    if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
      raise exception 'ACCESS_DENIED';
    end if;
    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
    select * into m from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=resume_from for update;
    if not found then raise exception 'REJOIN_REQUIRED'; end if;
    if m.last_seen<active_from and
       (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then
      raise exception 'ROOM_FULL';
    end if;
    update metamon_lounge_internal.players set last_seen=greatest(last_seen,at_time)
      where room=p_room and account_id=me returning * into m;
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
       msg ~ '0[0-9][0-9]?[ -]?[0-9]{3,5}[ -]?[0-9]{4}' then raise exception 'BAD_MESSAGE'; end if;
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
    'avatar',p.avatar,'colors',p.avatar_colors,'x',p.x,'y',p.y,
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
$function$
;
