-- Apply after trade_vendor_product_info.sql. A booth icon is not a sale item.
set local lock_timeout='4s';
alter table metamon_lounge_internal.trade_vendor_booths
  add column booth_thumbnail bytea check(octet_length(booth_thumbnail) between 10 and 18432),
  add column thumbnail_revision bigint not null default 0;
-- Keep existing participant, admin, shop, binder and listing checks. Fail closed
-- if another release has changed the locked handler.
do $patch$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure
   and md5(prosrc)='a83adc4b3301e960d8a3ada006b22c22';
 src:=replace(src,$old$    return jsonb_build_object('names',(select jsonb_object_agg(booth,name) from metamon_lounge_internal.trade_vendor_booths));$old$,
 $new$    -- Poll only changed icons. No image bytes on old clients or for booth 07.
    return jsonb_build_object('names',(select jsonb_object_agg(booth,name) from metamon_lounge_internal.trade_vendor_booths),
      'walls',coalesce((select jsonb_object_agg(v.booth,jsonb_build_object(
          'revision',v.thumbnail_revision,
          'thumbnail','data:image/jpeg;base64,'||replace(encode(v.booth_thumbnail,'base64'),chr(10),'')))
        from metamon_lounge_internal.trade_vendor_booths v
        where v.booth in ('01','02','03','04','05','06')
          and jsonb_typeof(p_payload->'wall_versions')='object'
          and (p_payload->'wall_versions'->>v.booth) is distinct from v.thumbnail_revision::text),'{}'::jsonb));$new$);
 src:=replace(src,$old$    if p_payload ? 'photo_names' then$old$,
 $new$    if p_payload ? 'thumbnail' then
      if (p_payload->>'thumbnail_revision') is distinct from b.thumbnail_revision::text then raise exception 'THUMBNAIL_CHANGED'; end if;
      bt:=null;
      if jsonb_typeof(p_payload->'thumbnail')<>'null' then
        raw_thumb:=p_payload->>'thumbnail';
        if length(raw_thumb)>24600 or raw_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_THUMBNAIL'; end if;
        begin
          bt:=decode(substr(raw_thumb,24),'base64');
        exception when others then raise exception 'BAD_THUMBNAIL'; end;
        if octet_length(bt) not between 10 and 18432 or substring(bt from 1 for 3)<>decode('ffd8ff','hex')
           or substring(bt from octet_length(bt)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_THUMBNAIL'; end if;
      end if;
      update metamon_lounge_internal.trade_vendor_booths
      set booth_thumbnail=bt,thumbnail_revision=thumbnail_revision+1 where booth=p_booth;
    end if;
    if p_payload ? 'photo_names' then$new$);
 src:=replace(src,$old$'booth',b.booth,'name',b.name,'description',b.description$old$,
 $new$'booth',b.booth,'name',b.name,
    'thumbnail','data:image/jpeg;base64,'||replace(encode(b.booth_thumbnail,'base64'),chr(10),''),
    'thumbnail_revision',b.thumbnail_revision,'description',b.description$new$);
 if position('THUMBNAIL_CHANGED' in src)=0 or position('wall_versions' in src)=0
    or position('encode(b.booth_thumbnail' in src)=0 then raise exception 'THUMBNAIL_PATCH_FAILED'; end if;
 execute src;
end
$patch$;
