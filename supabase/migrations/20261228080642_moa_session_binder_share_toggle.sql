-- Preserve MOA share opt-in only on the resumable player session row.
alter table metamon_lounge_internal.players add column moa_share_binder uuid;
update metamon_lounge_internal.players
set moa_share_binder=shared_binder
where room='moa-wangsimni' and last_seen>=statement_timestamp()-interval '30 minutes' and shared_binder is not null;

do $migration$
declare
  body text:=pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  from_text text;
  to_text text;
begin
  from_text:=$needle$on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors
      returning * into m;$needle$;
  to_text:=$replacement$on conflict (room,account_id) do update set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors,
        moa_share_binder=case when p_room='moa-wangsimni' then null else players.moa_share_binder end,
        shared_binder=case when p_room='moa-wangsimni' then null else players.shared_binder end
      returning * into m;$replacement$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA share preference';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$needle$,last_seen=at_time,
      shared_binder=case when p_room='moa-wangsimni' and not metamon_lounge_internal.in_same_trade_area(
        p_room,m.x,m.y,greatest(18,least(982,(p_payload->>'x')::int)),greatest(22,least(578,(p_payload->>'y')::int)))
        then null else m.shared_binder end$needle$;
  to_text:=$replacement$,last_seen=at_time$replacement$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA share preference';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$needle$update metamon_lounge_internal.players set shared_binder=picked
      where room=p_room and account_id=me returning * into m;$needle$;
  to_text:=$replacement$update metamon_lounge_internal.players set shared_binder=picked,
      moa_share_binder=case when p_room='moa-wangsimni' then picked else moa_share_binder end
      where room=p_room and account_id=me returning * into m;$replacement$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA share preference';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$needle$  select coalesce(jsonb_agg(jsonb_build_object('id',p.actor_id,'name',$needle$;
  to_text:=$replacement$  -- MOA session preference is private; only the actual table share is exposed to peers.
  if p_room='moa-wangsimni' and p_action in ('sync','resume','join','share') then
    picked:=m.moa_share_binder;
    if picked is not null and not exists (
      select 1 from public.binder_publications b where b.id=picked and b.user_id=me
        and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0
    ) then picked:=null; end if;
    update metamon_lounge_internal.players
      set moa_share_binder=picked,
          shared_binder=case when metamon_lounge_internal.moa_trade_table(m.x,m.y) is not null then picked end
      where room=p_room and account_id=me and (
        moa_share_binder is distinct from picked or
        shared_binder is distinct from case when metamon_lounge_internal.moa_trade_table(m.x,m.y) is not null then picked end
      );
    if found then
      select * into m from metamon_lounge_internal.players where room=p_room and account_id=me;
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id',p.actor_id,'name',$replacement$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA share preference';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$needle$return jsonb_build_object('self',m.actor_id,'room_title',r.title,'people',people,'bubbles',bubbles,'shared_binder',m.shared_binder);$needle$;
  to_text:=$replacement$return jsonb_build_object('self',m.actor_id,'room_title',r.title,'people',people,'bubbles',bubbles,'shared_binder',m.shared_binder)
    || case when p_room='moa-wangsimni' then jsonb_build_object('share_enabled',m.moa_share_binder is not null) else '{}'::jsonb end;$replacement$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA share preference';
  end if;
  body:=replace(body,from_text,to_text);
  execute body;
end
$migration$;
