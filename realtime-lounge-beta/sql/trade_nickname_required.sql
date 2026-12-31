-- Require a profile nickname only at the two trade entrances. Keep the
-- existing entry, leave, movement, code limits and shop-room behavior.
-- Patch the reviewed function in place so its grants and owner are retained.
do $migration$
declare
  body text;
  definition text;
  check_join constant text := $needle$    select avatar_colors into avatar_colors_input from metamon_lounge_internal.avatar_preferences$needle$;
  check_resume constant text := $needle$  elsif p_action='resume' then$needle$;
begin
  select prosrc, pg_get_functiondef(oid) into strict body, definition
    from pg_proc where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure;
  if md5(body)<>'5a6c497b26fb2ff0bb79f13543b50a85'
     or array_length(string_to_array(body,check_join),1)<>2
     or array_length(string_to_array(body,check_resume),1)<>2 then
    raise exception 'Unexpected lounge version; review entry points before applying';
  end if;
  definition := replace(definition,check_join,$patch$    -- Only after the invite, avatar, capacity, ban and time checks pass.
    -- Register once, in the same transaction as the player. Never rename
    -- an existing profile or change its image, including concurrent joins.
    if p_room in ('trade-realtime-beta','metamon-20261227') and not exists (
      select 1 from public.profiles pr where pr.user_id=me and nullif(btrim(pr.nickname),'') is not null
    ) then
      if nullif(btrim(p_payload->>'initial_nickname'),'') is null then
        raise exception 'NICKNAME_REQUIRED';
      end if;
      if jsonb_typeof(p_payload->'initial_nickname') is distinct from 'string'
        or btrim(p_payload->>'initial_nickname') !~ '^[가-힣A-Za-z0-9]{2,12}$' then
        raise exception 'NICKNAME_INVALID';
      end if;
      if p_payload->>'nickname_for' is distinct from me::text then
        raise exception 'LOGIN_REQUIRED';
      end if;
      begin
        insert into public.profiles as pr (user_id,nickname,nickname_changed_at,updated_at)
        values (me,btrim(p_payload->>'initial_nickname'),at_time,at_time)
        on conflict (user_id) do update set nickname=excluded.nickname,updated_at=excluded.updated_at
        where nullif(btrim(pr.nickname),'') is null;
      exception when unique_violation then
        raise exception 'NICKNAME_TAKEN';
      end;
    end if;
$patch$ || check_join);
  definition := replace(definition,check_resume,check_resume || $patch$
    if p_room in ('trade-realtime-beta','metamon-20261227') and not exists (
      select 1 from public.profiles pr where pr.user_id=me and nullif(btrim(pr.nickname),'') is not null
    ) then
      raise exception 'NICKNAME_REQUIRED';
    end if;$patch$);
  execute definition;
end
$migration$;
