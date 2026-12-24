-- Existing event only. Retains the invite, time window and access policies.
begin;
alter table metamon_lounge_internal.rooms
  drop constraint rooms_capacity_check,
  add constraint rooms_capacity_check check (capacity between 2 and 100);

update metamon_lounge_internal.rooms
set capacity=100, title='메타몽천재 첫 번째 팬미팅 - 솔크메크 2026'
where slug='metamon-20261227';

create table metamon_lounge_internal.avatar_preferences (
  room text not null references metamon_lounge_internal.rooms(slug) on delete cascade,
  account_id uuid not null references auth.users(id) on delete cascade,
  avatar smallint not null check (avatar between 768 and 2211),
  primary key (room,account_id)
);
alter table metamon_lounge_internal.avatar_preferences enable row level security;
revoke all on metamon_lounge_internal.avatar_preferences from public, anon, authenticated;

do $migration$
declare
  def text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  actions text := $old$'join','sync','chat','mine','share','view','leave'$old$;
  marker text := $old$  if p_action = 'leave' then$old$;
  join_marker text := $old$    -- Serialize the per-room capacity check; sync only locks the caller's player row.$old$;
  lobby text := $patch$
  if p_action in ('entry','save_avatar') then
    select * into r from metamon_lounge_internal.rooms where slug=p_room;
    if not found then raise exception 'ROOM_CLOSED'; end if;
    if exists (select 1 from metamon_lounge_internal.bans where room=p_room and account_id=me) then
      raise exception 'ACCESS_DENIED';
    end if;
    if p_action='save_avatar' then
      if coalesce(p_payload->>'avatar','') !~ '^[0-9]{3,4}$' then raise exception 'BAD_AVATAR'; end if;
      a := (p_payload->>'avatar')::int;
      if a not between 768 and 2211 then raise exception 'BAD_AVATAR'; end if;
      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar)
      values (p_room,me,a)
      on conflict (room,account_id) do update set avatar=excluded.avatar;
      return jsonb_build_object('avatar',a);
    end if;
    select avatar into a from metamon_lounge_internal.avatar_preferences where room=p_room and account_id=me;
    if not found then
      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar)
      values (p_room,me,772+floor(random()*1440)::int)
      on conflict (room,account_id) do nothing;
      select avatar into a from metamon_lounge_internal.avatar_preferences where room=p_room and account_id=me;
    end if;
    return jsonb_build_object('capacity',r.capacity,'avatar',a,
      'count',case when r.enabled and at_time>=r.opens_at and at_time<r.closes_at then
        (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)
        else 0 end,
      'profile',(select jsonb_build_object('nickname',nullif(btrim(pr.nickname),''),'avatar_url',pr.avatar_url)
        from public.profiles pr where pr.user_id=me));
  end if;
$patch$;
  name_gate text := $patch$    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
$patch$;
begin
  if strpos(def,actions)=0 or strpos(def,marker)=0 or strpos(def,join_marker)=0 then
    raise exception 'Unexpected lounge function; no change applied';
  end if;
  def := replace(def,actions,actions||',''entry'',''save_avatar''');
  def := replace(def,marker,lobby||marker);
  def := replace(def,join_marker,name_gate||join_marker);
  execute def;
end
$migration$;
commit;
