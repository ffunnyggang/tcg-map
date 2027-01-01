-- After trade_vendor_thumbnails.sql. Keep one sale slot and the legacy
-- photo/thumbnail pair per product. Additional images are ordered, not sold separately.
set local lock_timeout='4s';
alter table metamon_lounge_internal.trade_vendor_photos
  add column extra_photos bytea[] not null default '{}'::bytea[],
  add constraint trade_vendor_photo_gallery_bounds check (
    cardinality(extra_photos) <= 4 and (removed_at is null or cardinality(extra_photos)=0)
    and coalesce(array_ndims(extra_photos),1)=1
    and (cardinality(extra_photos)=0 or array_lower(extra_photos,1)=1)
    and array_position(extra_photos,null::bytea) is null
    and coalesce(octet_length(extra_photos[1]),0)<=491520
    and coalesce(octet_length(extra_photos[2]),0)<=491520
    and coalesce(octet_length(extra_photos[3]),0)<=491520
    and coalesce(octet_length(extra_photos[4]),0)<=491520
  );
-- Patch only the existing locked handler; preserve its permissions, room, session,
-- booth admin checks, ten-item count, and the linked catalog & binder paths.
do $patch$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure
   and md5(prosrc)='8eb9f62c68c6f907f129c753523d775d';
 src:=replace(src,'  prod jsonb;', $new$  extras bytea[]; extra bytea; item jsonb;
  prod jsonb;$new$);
 src:=replace(src,'pg_column_size(p_payload)>900000',
   $new$pg_column_size(p_payload)>(case when p_action in ('upload','product-set') and p_payload ? 'extra_photos' then 3400000 else 900000 end)$new$);
 -- The full gallery is opt-in on photo reads. Neither booth detail nor polling
 -- transfers the other images. A legacy photo request still works unchanged.
 src:=replace(src,$old$'revision',p.product_revision,'photo',$old$,
 $new$'revision',p.product_revision,
        'extra_photos',case when p_payload->'gallery'='true'::jsonb then
          coalesce((select jsonb_agg('data:image/jpeg;base64,'||replace(encode(img,'base64'),chr(10),'') order by pos)
            from unnest(p.extra_photos) with ordinality as a(img,pos)),'[]'::jsonb)
          else '[]'::jsonb end,
        'photo',$new$);
 -- Decode the cover and the ordered remainder together, before any update.
 src:=replace(src,$old$        raw_thumb:=coalesce(p_payload->>'thumb','');raw_photo:=coalesce(p_payload->>'photo','');
        if length(raw_thumb)>61440 or length(raw_photo)>655360 or raw_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or raw_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTO'; end if;
        begin
          bt:=decode(substr(raw_thumb,24),'base64');bp:=decode(substr(raw_photo,24),'base64');
        exception when others then raise exception 'BAD_PHOTO'; end;
        if octet_length(bt)<10 or octet_length(bp)<10 or substring(bt from 1 for 3)<>decode('ffd8ff','hex') or substring(bp from 1 for 3)<>decode('ffd8ff','hex') or substring(bt from octet_length(bt)-1 for 2)<>decode('ffd9','hex') or substring(bp from octet_length(bp)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTO'; end if;
$old$,'');
 src:=replace(src,$old$    if p_action='photo' then$old$,
 $new$    if p_action='upload' or (p_action='product-set' and p_payload ? 'extra_photos') then
      if jsonb_typeof(coalesce(p_payload->'extra_photos','[]'::jsonb)) is distinct from 'array' then raise exception 'BAD_PHOTO'; end if;
      if jsonb_array_length(p_payload->'extra_photos')>4 then raise exception 'PRODUCT_PHOTO_LIMIT'; end if;
      raw_thumb:=coalesce(p_payload->>'thumb','');
      if length(raw_thumb)>61440 or raw_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTO'; end if;
      begin
        bt:=decode(substr(raw_thumb,24),'base64');
      exception when others then raise exception 'BAD_PHOTO'; end;
      if octet_length(bt) not between 10 and 46080 or substring(bt from 1 for 3)<>decode('ffd8ff','hex') or substring(bt from octet_length(bt)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTO'; end if;
      extras:='{}'::bytea[];
      for item in select value from jsonb_array_elements(jsonb_build_array(p_payload->'photo')||coalesce(p_payload->'extra_photos','[]'::jsonb)) with ordinality as a(value,pos) order by pos loop
        if jsonb_typeof(item) is distinct from 'string' then raise exception 'BAD_PHOTO'; end if;
        raw_photo:=item#>>'{}';
        if length(raw_photo)>655360 or raw_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTO'; end if;
        begin
          extra:=decode(substr(raw_photo,24),'base64');
        exception when others then raise exception 'BAD_PHOTO'; end;
        if octet_length(extra) not between 10 and 491520 or substring(extra from 1 for 3)<>decode('ffd8ff','hex') or substring(extra from octet_length(extra)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTO'; end if;
        if bp is null then bp:=extra;else extras:=array_append(extras,extra);end if;
      end loop;
    end if;
    if p_action='photo' then$new$);
 src:=replace(src,'set product_name=prod_title,product_details=prod_details,product_price=prod_price,',
 'set thumb=coalesce(bt,thumb),photo=coalesce(bp,photo),extra_photos=coalesce(extras,extra_photos),
             product_name=prod_title,product_details=prod_details,product_price=prod_price,');
 src:=replace(src,'trade_vendor_photos(id,booth,thumb,photo,product_name,','trade_vendor_photos(id,booth,thumb,photo,extra_photos,product_name,');
 src:=replace(src,'values(photo_id,p_booth,bt,bp,prod_title,','values(photo_id,p_booth,bt,bp,extras,prod_title,');
 src:=replace(src,'removed_at=now(),thumb=null,photo=null,', 'removed_at=now(),thumb=null,photo=null,extra_photos=array[]::bytea[],');
 if position('PRODUCT_PHOTO_LIMIT' in src)=0 or position('unnest(p.extra_photos)' in src)=0
    or position('bt,bp,extras,prod_title' in src)=0 or position('extra_photos=coalesce(extras' in src)=0
    or position('extra_photos=array[]' in src)=0 or position('3400000' in src)=0
    or position('bp:=decode' in src)>0 then raise exception 'GALLERY_PATCH_FAILED'; end if;
 execute src;
end
$patch$;
