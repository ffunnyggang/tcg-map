-- 0..767 legacy; 768..771 map presets; 772..2211 modular combinations.
-- No room, membership, chat or permission changes.
begin;
alter table metamon_lounge_internal.players
  drop constraint players_avatar_check,
  add constraint players_avatar_check check (avatar between 0 and 2211);
do $migration$
declare
  definition text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  old_check text := $old$if coalesce(p_payload->>'avatar','') !~ '^(0|[1-9][0-9]{0,2})$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    if a > 767 then raise exception 'BAD_AVATAR'; end if;$old$;
  new_check text := $new$if coalesce(p_payload->>'avatar','') !~ '^(0|[1-9][0-9]{0,3})$' then raise exception 'BAD_AVATAR'; end if;
    a := (p_payload->>'avatar')::int;
    if a > 2211 then raise exception 'BAD_AVATAR'; end if;$new$;
begin
  if length(definition)-length(replace(definition,old_check,'')) <> length(old_check) then
    raise exception 'Previous avatar validator missing or ambiguous; no change applied';
  end if;
  execute replace(definition,old_check,new_check);
end
$migration$;
commit;
