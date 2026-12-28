-- Per-binder MOA settings live only on the resumable player session.
alter table metamon_lounge_internal.players add column moa_share_binders uuid[] not null default '{}'::uuid[]
  check(cardinality(moa_share_binders)<=30);
update metamon_lounge_internal.players set moa_share_binders=array[moa_share_binder]
  where room='moa-wangsimni' and moa_share_binder is not null and last_seen>=statement_timestamp()-interval '30 minutes';

do $migration$
declare
  body text:=pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  from_text text;
  to_text text;
begin
  from_text:=$old$  picked uuid;$old$;
  to_text:=$new$  picked uuid;
  picked_binders uuid[];
  moalist jsonb := '[]'::jsonb;$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$        moa_share_binder=case when p_room='moa-wangsimni' then null else players.moa_share_binder end,$old$;
  to_text:=$new$        moa_share_binder=case when p_room='moa-wangsimni' then null else players.moa_share_binder end,
        moa_share_binders=case when p_room='moa-wangsimni' then '{}'::uuid[] else players.moa_share_binders end,$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$    return jsonb_build_object('binders',items,'shared_binder',m.shared_binder);$old$;
  to_text:=$new$    return jsonb_build_object('binders',items,'shared_binder',m.shared_binder)
      || case when p_room='moa-wangsimni' then jsonb_build_object('share_ids',to_jsonb(m.moa_share_binders)) else '{}'::jsonb end;$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$  elsif p_action='share' then
    if p_payload->>'binder_id' is not null then
      if p_room='moa-wangsimni' and metamon_lounge_internal.moa_trade_table(m.x,m.y) is null then
        raise exception 'TABLE_REQUIRED';
      end if;
      picked := (p_payload->>'binder_id')::uuid;
      if not exists(select 1 from public.binder_publications b where b.id=picked
        and b.user_id=me and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0) then
        raise exception 'BINDER_NOT_ELIGIBLE';
      end if;
    end if;
    update metamon_lounge_internal.players set shared_binder=picked,
      moa_share_binder=case when p_room='moa-wangsimni' then picked else moa_share_binder end
      where room=p_room and account_id=me returning * into m;
$old$;
  to_text:=$new$  elsif p_action='share' then
    if p_room='moa-wangsimni' and p_payload ? 'enabled' then
      if jsonb_typeof(p_payload->'enabled') is distinct from 'boolean' or p_payload->>'binder_id' is null then
        raise exception 'BAD_REQUEST';
      end if;
      picked := (p_payload->>'binder_id')::uuid;
      picked_binders:=array_remove(m.moa_share_binders,picked);
      if (p_payload->>'enabled')::boolean then
        if metamon_lounge_internal.moa_trade_table(m.x,m.y) is null then raise exception 'TABLE_REQUIRED'; end if;
        if not exists(select 1 from public.binder_publications b where b.id=picked and b.user_id=me
          and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0) then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
        if cardinality(picked_binders)>=30 then raise exception 'BINDER_SHARE_LIMIT'; end if;
        picked_binders:=case when picked=any(m.moa_share_binders) then m.moa_share_binders else array_append(picked_binders,picked) end;
      end if;
      update metamon_lounge_internal.players set moa_share_binders=picked_binders
        where room=p_room and account_id=me returning * into m;
    else
      -- Keep older clients working when they select a single binder or turn sharing off.
      if p_payload->>'binder_id' is not null then
        if p_room='moa-wangsimni' and metamon_lounge_internal.moa_trade_table(m.x,m.y) is null then raise exception 'TABLE_REQUIRED'; end if;
        picked := (p_payload->>'binder_id')::uuid;
        if not exists(select 1 from public.binder_publications b where b.id=picked and b.user_id=me
          and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0) then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
      end if;
      update metamon_lounge_internal.players set shared_binder=picked,
        moa_share_binders=case when p_room='moa-wangsimni' then case when picked is null then '{}'::uuid[] else array[picked] end else moa_share_binders end
        where room=p_room and account_id=me returning * into m;
    end if;
$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$if not found or peer.shared_binder is null or metamon_lounge_internal.blocked(me,peer.account_id)$old$;
  to_text:=$new$if not found or (case when p_room='moa-wangsimni' then cardinality(peer.moa_share_binders)=0 else peer.shared_binder is null end)
      or metamon_lounge_internal.blocked(me,peer.account_id)$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$    select * into binder from public.binder_publications where id=peer.shared_binder
      and user_id=peer.account_id and is_public and not hidden;$old$;
  to_text:=$new$    if p_room='moa-wangsimni' then
      select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title) order by a.ord),'[]'::jsonb) into moalist
        from unnest(peer.moa_share_binders) with ordinality a(id,ord)
        join public.binder_publications b on b.id=a.id and b.user_id=peer.account_id and b.is_public and not b.hidden
          and jsonb_array_length(b.pages)>0;
      picked:=coalesce((p_payload->>'binder_id')::uuid,(moalist->0->>'id')::uuid);
      select * into binder from public.binder_publications where id=picked and id=any(peer.moa_share_binders)
        and user_id=peer.account_id and is_public and not hidden and jsonb_array_length(pages)>0;
    else
    select * into binder from public.binder_publications where id=peer.shared_binder
      and user_id=peer.account_id and is_public and not hidden;
    end if;$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$    return jsonb_build_object('title',binder.title,'pages',items,'binder_id',binder.id,'revision',binder.updated_at);$old$;
  to_text:=$new$    return jsonb_build_object('title',binder.title,'pages',items,'binder_id',binder.id,'revision',binder.updated_at)
      || case when p_room='moa-wangsimni' then jsonb_build_object('binders',moalist) else '{}'::jsonb end;$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$  -- MOA session preference is private; only the actual table share is exposed to peers.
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

$old$;
  to_text:=$new$  -- Persist the selection on the resumable session, but publish it only at a table.
  if p_room='moa-wangsimni' and p_action in ('sync','resume','join','share') then
    select coalesce(array_agg(b.id order by a.ord),'{}'::uuid[]) into picked_binders
      from unnest(m.moa_share_binders) with ordinality a(id,ord)
      join public.binder_publications b on b.id=a.id and b.user_id=me and b.is_public and not b.hidden
        and jsonb_array_length(b.pages)>0;
    picked:=case when metamon_lounge_internal.moa_trade_table(m.x,m.y) is not null then picked_binders[1] end;
    update metamon_lounge_internal.players set moa_share_binders=picked_binders,
      moa_share_binder=picked_binders[1],shared_binder=picked
      where room=p_room and account_id=me and (moa_share_binders is distinct from picked_binders or shared_binder is distinct from picked);
    if found then select * into m from metamon_lounge_internal.players where room=p_room and account_id=me; end if;
  end if;

$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$      then (bp.id is not null) else false end,
    'binder_revision',case when metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,p.x,p.y)
      then bp.id::text || ':' || bp.updated_at::text else null end)$old$;
  to_text:=$new$      then (case when p_room='moa-wangsimni' then coalesce(ms.binder_count,0)>0 else bp.id is not null end) else false end,
    'binder_revision',case when metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,p.x,p.y)
      then (case when p_room='moa-wangsimni' then ms.revision else bp.id::text || ':' || bp.updated_at::text end) else null end) || case when p_room='moa-wangsimni' then jsonb_build_object('binder_count',coalesce(ms.binder_count,0)) else '{}'::jsonb end$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$  left join public.binder_publications bp on bp.id=p.shared_binder and bp.user_id=p.account_id and bp.is_public and not bp.hidden$old$;
  to_text:=$new$  left join public.binder_publications bp on bp.id=p.shared_binder and bp.user_id=p.account_id and bp.is_public and not bp.hidden
  left join lateral (
    select count(*) as binder_count,md5(string_agg(b.id::text||':'||b.updated_at::text,',' order by a.ord)) as revision
      from unnest(p.moa_share_binders) with ordinality a(id,ord)
      join public.binder_publications b on b.id=a.id and b.user_id=p.account_id and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0
      where p_room='moa-wangsimni' and metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,p.x,p.y)
  ) ms on p_room='moa-wangsimni'$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  from_text:=$old$|| case when p_room='moa-wangsimni' then jsonb_build_object('share_enabled',m.moa_share_binder is not null) else '{}'::jsonb end;$old$;
  to_text:=$new$|| case when p_room='moa-wangsimni' then jsonb_build_object('share_enabled',cardinality(m.moa_share_binders)>0,
      'share_ids',to_jsonb(m.moa_share_binders),
      'fixture_names',(select coalesce(jsonb_object_agg(fixture,name),'{}'::jsonb) from metamon_lounge_internal.moa_fixture_details))
      else '{}'::jsonb end;$new$;
  if array_length(string_to_array(body,from_text),1) is distinct from 2 then
    raise exception 'Unexpected lounge function source for MOA multi-binder';
  end if;
  body:=replace(body,from_text,to_text);
  execute body;
end
$migration$;
