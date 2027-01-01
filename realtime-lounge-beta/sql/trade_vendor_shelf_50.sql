-- After trade_vendor_product_gallery. Both sources still share the booth row lock.
-- Leave the separate shop catalog, the five-photo limit and binder permissions intact.
set local lock_timeout='4s';
do $patch$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure
   and md5(prosrc)='bf1da1be1af306a2fa24c2b32fffd625';
 src:=replace(src,$old$'binder-view','binder-list','catalog-options'$old$,$new$'binder-view','binder-list','binder-covers','catalog-options'$new$);
 src:=replace(src,$old$  if p_action='market-mine' then$old$,$new$  -- Same room, booth, moderation and publication scope as binder-view.
  -- This lazy read returns just the requested eligible covers, never page bodies.
  if p_action='binder-covers' then
    if jsonb_typeof(p_payload->'ids') is distinct from 'array' or pg_column_size(p_payload)>4096 then
      raise exception 'BAD_REQUEST';
    end if;
    if jsonb_array_length(p_payload->'ids') not between 1 and 30 then raise exception 'BAD_REQUEST'; end if;
    select coalesce(jsonb_object_agg(q.id::text,q.cover),'{}'::jsonb) into items
    from metamon_lounge_internal.trade_vendor_showcase q
    where q.booth=p_booth and q.cover is not null and q.id::text in
      (select jsonb_array_elements_text(p_payload->'ids'));
    return jsonb_build_object('booth',p_booth,'covers',items);
  end if;
  if p_action='market-mine' then$new$);
 src:=replace(src,$old$jsonb_each(p_payload->'photo_names'))>10$old$,$new$jsonb_each(p_payload->'photo_names'))>50$new$);
 src:=replace(src,$old$trade_sale_count(p_booth)>=10$old$,$new$trade_sale_count(p_booth)>=50$new$);
 src:=replace(src,$old$'admin',staff,'limit',10,'market'$old$,$new$'admin',staff,'limit',50,'market'$new$);
 execute src;
 if (select md5(prosrc) from pg_proc where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure)
    is distinct from 'f961caf761d97647021d657559518500' then raise exception 'Unexpected trade_vendor_run revision'; end if;
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.trade_market_manage(text,text,jsonb)'::regprocedure
   and md5(prosrc)='2afeba4c3c80307ab61df5d264f928b9';
 src:=replace(src,$old$greatest(0,10-metamon_lounge_internal.trade_sale_count$old$,$new$greatest(0,50-metamon_lounge_internal.trade_sale_count$new$);
 src:=replace(src,$old$exceed ten items$old$,$new$exceed fifty items$new$);
 src:=replace(src,$old$jsonb_array_length(payload->'ids') not between 1 and 10$old$,$new$jsonb_array_length(payload->'ids') not between 1 and 50$new$);
 src:=replace(src,$old$trade_sale_count(booth_id)>10$old$,$new$trade_sale_count(booth_id)>50$new$);
 execute src;
 if (select md5(prosrc) from pg_proc where oid='metamon_lounge_internal.trade_market_manage(text,text,jsonb)'::regprocedure)
    is distinct from '18ba29a31eb350c1e8872ff92a6ef35c' then raise exception 'Unexpected trade_market_manage revision'; end if;
end
$patch$;
