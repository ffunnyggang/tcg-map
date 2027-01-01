-- Only the card show's explicit shelf reads need cover metadata. Preserve
-- existing room/session and visibility checks and the original page viewer.
set local lock_timeout='4s';
do $patch$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure
   and md5(prosrc)='fe9d5cb868f1c533f4287d2ae9ac6500';
 src:=replace(src,$old$  elsif p_action='mine' then$old$,$new$  elsif p_action='mine' then
    if p_room='trade-realtime-beta' and p_payload->>'shelf'='true' then
      select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,
          'count',jsonb_array_length(b.pages),'color',b.cover_color,'cover',
          case when starts_with(b.cover,b.user_id::text||'/'||b.id::text||'/')
                 and strpos(b.cover,'..')=0 then b.cover end)
          order by b.enabled desc,b.published_at desc,b.id),'[]'::jsonb) into items
      from (
        select pub.*,coalesce(pub.id=any(m.moa_share_binders),false) as enabled
        from public.binder_publications pub
        where pub.user_id=me and pub.is_public and not pub.hidden and jsonb_array_length(pub.pages)>0
        order by enabled desc,pub.published_at desc,pub.id limit 30
      ) b;
      return jsonb_build_object('binders',items,'share_ids',to_jsonb(m.moa_share_binders));
    end if;$new$);
 src:=replace(src,$old$      select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title) order by a.ord),'[]'::jsonb) into moalist$old$,$new$      -- This is after the existing membership, same-table, block and ban checks.
      if p_room='trade-realtime-beta' and p_payload->>'shelf'='true' then
        select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,
          'count',jsonb_array_length(b.pages),'color',b.cover_color,'cover',
          case when starts_with(b.cover,b.user_id::text||'/'||b.id::text||'/')
                 and strpos(b.cover,'..')=0 then b.cover end)
          order by a.ord),'[]'::jsonb) into moalist
        from unnest(peer.moa_share_binders) with ordinality a(id,ord)
        join public.binder_publications b on b.id=a.id and b.user_id=peer.account_id
          and b.is_public and not b.hidden and jsonb_array_length(b.pages)>0;
        if jsonb_array_length(moalist)=0 then raise exception 'BINDER_UNAVAILABLE'; end if;
        return jsonb_build_object('binders',moalist);
      end if;
      select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title) order by a.ord),'[]'::jsonb) into moalist$new$);
 execute src;
 if (select md5(prosrc) from pg_proc where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure)
    is distinct from 'f6268097c6cffd832872363ec58a3180' then raise exception 'Unexpected lounge revision'; end if;
end
$patch$;
