-- Presence is still 18 seconds. An authenticated participant can resume for 30 minutes.
begin;
do $migration$
declare
  def text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  actions text := $old$'join','sync','chat','mine','share','view','leave','entry','save_avatar'$old$;
  active_decl text := $old$  active_from timestamptz := at_time - interval '18 seconds';$old$;
  cap_old text := $old$    delete from metamon_lounge_internal.players where room=p_room and last_seen<active_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me)
       and (select count(*) from metamon_lounge_internal.players where room=p_room)>=r.capacity then$old$;
  cap_new text := $new$    delete from metamon_lounge_internal.players where room=p_room and last_seen<resume_from;
    if not exists(select 1 from metamon_lounge_internal.players where room=p_room and account_id=me and last_seen>=active_from)
       and (select count(*) from metamon_lounge_internal.players where room=p_room and last_seen>=active_from)>=r.capacity then$new$;
  branch_old text := $old$  else
    select * into m from metamon_lounge_internal.players
      where room=p_room and account_id=me and last_seen>=active_from for update;$old$;
  branch_resume text := $new$  elsif p_action='resume' then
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
$new$;
begin
  if strpos(def,actions)=0 or strpos(def,active_decl)=0 or strpos(def,cap_old)=0 or strpos(def,branch_old)=0 then
    raise exception 'Unexpected lounge definition; no change applied';
  end if;
  def:=replace(def,actions,actions||',''resume''');
  def:=replace(def,active_decl,active_decl||chr(10)||$new$  resume_from timestamptz := at_time - interval '30 minutes';$new$);
  def:=replace(def,cap_old,cap_new);
  def:=replace(def,branch_old,branch_resume||branch_old);
  execute def;
end
$migration$;
commit;
