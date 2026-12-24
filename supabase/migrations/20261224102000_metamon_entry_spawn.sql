-- Spawn new attendees at the front door; do not move existing/resuming participants.
begin;
do $migration$
declare
  def text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  old_values text := $old$    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb))$old$;
  new_values text := $new$    insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen,avatar_colors,x,y)
      values (p_room,me,a,at_time,coalesce(avatar_colors_input,'{}'::jsonb),
        case when p_room='metamon-20261227' then 225 else 130 end,
        case when p_room='metamon-20261227' then 475 else 150 end)$new$;
begin
  if strpos(def,old_values)=0 then raise exception 'Expected lounge spawn insert not found'; end if;
  execute replace(def,old_values,new_values);
end
$migration$;
commit;
