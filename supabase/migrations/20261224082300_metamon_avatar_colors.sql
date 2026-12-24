-- Store only validated RGB values alongside the existing studio ID.
begin;
alter table metamon_lounge_internal.avatar_preferences
  add column avatar_colors jsonb not null default '{}'::jsonb;
alter table metamon_lounge_internal.players
  add column avatar_colors jsonb not null default '{}'::jsonb;

do $migration$
declare
  def text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  save_old text := $old$      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar)
      values (p_room,me,a)
      on conflict (room,account_id) do update set avatar=excluded.avatar;
      return jsonb_build_object('avatar',a);$old$;
  save_new text := $new$      avatar_colors_input := coalesce(p_payload->'colors','{}'::jsonb);
      if jsonb_typeof(avatar_colors_input) is distinct from 'object' then raise exception 'BAD_AVATAR_COLORS'; end if;
      if exists (select 1 from jsonb_each(avatar_colors_input) as c(k,v)
        where k not in ('hair','face','outfit') or jsonb_typeof(v)<>'string' or v#>>'{}' !~ '^#[0-9A-Fa-f]{6}$'
      ) then raise exception 'BAD_AVATAR_COLORS'; end if;
      insert into metamon_lounge_internal.avatar_preferences(room,account_id,avatar,avatar_colors)
      values (p_room,me,a,avatar_colors_input)
      on conflict (room,account_id) do update set avatar=excluded.avatar,avatar_colors=excluded.avatar_colors;
      return jsonb_build_object('avatar',a,'colors',avatar_colors_input);$new$;
  join_old text := $old$    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen)
      values (p_room,me,a,at_time)
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen$old$;
  join_new text := $new$    select avatar_colors into avatar_colors_input from metamon_lounge_internal.avatar_preferences
      where room=p_room and account_id=me and avatar=a;
    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb))
      on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors$new$;
  entry_old text := $old$'count',case when r.enabled and at_time>=r.opens_at and at_time<r.closes_at then$old$;
  entry_new text := $new$'colors',coalesce((select avatar_colors from metamon_lounge_internal.avatar_preferences
        where room=p_room and account_id=me),'{}'::jsonb),
      'count',case when r.enabled and at_time>=r.opens_at and at_time<r.closes_at then$new$;
  peer_old text := $old$'avatar',p.avatar,'x',p.x,'y',p.y,$old$;
begin
  if strpos(def,save_old)=0 or strpos(def,join_old)=0 or strpos(def,entry_old)=0 or strpos(def,peer_old)=0
    or strpos(def,'  items jsonb;')=0 then raise exception 'Unexpected lounge function; no change applied'; end if;
  def := replace(def,'  items jsonb;', '  items jsonb;'||chr(10)||'  avatar_colors_input jsonb;');
  def := replace(def,save_old,save_new);
  def := replace(def,join_old,join_new);
  def := replace(def,entry_old,entry_new);
  def := replace(def,peer_old,$new$'avatar',p.avatar,'colors',p.avatar_colors,'x',p.x,'y',p.y,$new$);
  execute def;
end
$migration$;
commit;
