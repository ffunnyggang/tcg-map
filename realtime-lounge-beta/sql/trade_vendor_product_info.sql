-- Apply after trade_vendor_market_labels.sql. Private sale tiles only, no new grants.
set local lock_timeout='4s';
do $check$
begin
  if (select md5(prosrc) from pg_proc where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure)
       is distinct from '42349bc86624ae0c77e445dba678c323' then
    raise exception 'VENDOR_FUNCTION_CHANGED';
  end if;
end
$check$;
alter table metamon_lounge_internal.trade_vendor_photos
  add column product_details text not null default '' check (char_length(product_details)<=2000),
  add column product_price bigint check (product_price between 0 and 999999999999),
  add column product_url text not null default '' check (char_length(product_url)<=2048),
  add column product_revision bigint not null default 0;

CREATE OR REPLACE FUNCTION metamon_lounge_internal.trade_vendor_run(p_action text, p_booth text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  room_key constant text := 'trade-realtime-beta';
  b metamon_lounge_internal.trade_vendor_booths%rowtype;
  p metamon_lounge_internal.trade_vendor_photos%rowtype;
  staff boolean:=false;
  new_name text; new_description text; new_website text; new_kakao text;
  photo_id uuid; raw_thumb text; raw_photo text; bt bytea; bp bytea;
  prod jsonb; prod_title text; prod_details text; prod_url text; prod_price bigint;
  items jsonb; binder_items jsonb; selected_id text;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'LOGIN_REQUIRED'; end if;
  if not exists(select 1 from metamon_lounge_internal.rooms r where r.slug=room_key and r.enabled and now()>=r.opens_at and now()<r.closes_at) then raise exception 'ROOM_CLOSED'; end if;
  if exists(select 1 from metamon_lounge_internal.bans where room=room_key and account_id=me) then raise exception 'ACCESS_DENIED'; end if;
  if not exists(select 1 from metamon_lounge_internal.players where room=room_key and account_id=me and last_seen>=now()-interval '60 seconds') then raise exception 'REJOIN_REQUIRED'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>900000 then raise exception 'BAD_REQUEST'; end if;
  if p_action='names' then
    return jsonb_build_object('names',(select jsonb_object_agg(booth,name) from metamon_lounge_internal.trade_vendor_booths));
  end if;
  if p_booth is null or p_booth not in ('01','02','03','04','05','06','07') then raise exception 'BAD_BOOTH'; end if;
  if p_action is null or p_action not in ('detail','photo','set','upload','product-set','remove','binder-mine','binder-link','binder-unlink','binder-view','binder-list','catalog-options','catalog-save','market-mine','market-link','market-unlink') then raise exception 'BAD_REQUEST'; end if;
  staff:=public.is_funypin_admin() or exists(select 1 from metamon_lounge_internal.trade_vendor_admins where booth=p_booth and account_id=me);
  if p_action in ('catalog-options','catalog-save') then
    return metamon_lounge_internal.trade_catalog(p_action,p_booth,staff,p_payload);
  end if;
  if p_action in ('set','upload','product-set','remove','binder-mine','binder-link','binder-unlink','market-mine','market-link','market-unlink') and staff is not true then raise exception 'ADMIN_REQUIRED'; end if;
  if p_action in ('set','upload','product-set','remove','binder-link','binder-unlink','market-link','market-unlink') then
    select * into b from metamon_lounge_internal.trade_vendor_booths where booth=p_booth for update;
  else
    select * into b from metamon_lounge_internal.trade_vendor_booths where booth=p_booth;
  end if;
  if not found then raise exception 'BAD_BOOTH'; end if;
  if p_action='market-mine' then
    return metamon_lounge_internal.trade_market_manage(p_action,p_booth,p_payload);
  elsif p_action in ('market-link','market-unlink') then
    perform metamon_lounge_internal.trade_market_manage(p_action,p_booth,p_payload);
  elsif p_action='set' then
    -- All metadata edits stay inside the existing booth permission and row lock.
    if p_payload ? 'photo_names' then
      if jsonb_typeof(p_payload->'photo_names') is distinct from 'object' then raise exception 'BAD_PHOTO_NAME'; end if;
      if (select count(*) from jsonb_each(p_payload->'photo_names'))>10 then raise exception 'BAD_PHOTO_NAME'; end if;
      if exists(
        select 1 from jsonb_each(p_payload->'photo_names') e
        where jsonb_typeof(e.value)<>'string' or char_length(btrim(e.value#>>'{}'))>50 or (e.value#>>'{}') ~ '[[:cntrl:]]'
          or not exists(select 1 from metamon_lounge_internal.trade_vendor_photos q where q.booth=p_booth and q.removed_at is null and q.id::text=e.key)
      ) then raise exception 'BAD_PHOTO_NAME'; end if;
      update metamon_lounge_internal.trade_vendor_photos q set product_name=btrim(e.value#>>'{}'),product_revision=q.product_revision+1
      from jsonb_each(p_payload->'photo_names') e where q.booth=p_booth and q.removed_at is null and q.id::text=e.key;
    end if;
    new_name:=btrim(coalesce(p_payload->>'name',''));
    new_description:=btrim(coalesce(p_payload->>'description',''));
    new_website:=btrim(coalesce(p_payload->>'website',''));
    new_kakao:=btrim(coalesce(p_payload->>'kakao',''));
    if char_length(new_name) not between 1 and 10 or new_name ~ '[[:cntrl:]]' or char_length(new_description)>600 then raise exception 'BAD_DETAILS'; end if;
    if char_length(new_website)>500 or (new_website<>'' and (new_website !~ $url$^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([:/?#][^[:space:][:cntrl:]<>"']*)?$$url$ or new_website ~ '^https://[^/?#]*@')) then raise exception 'BAD_WEBSITE'; end if;
    if char_length(new_kakao)>500 or (new_kakao<>'' and new_kakao !~ '^https://open[.]kakao[.]com/o/[A-Za-z0-9_-]+/?$') then raise exception 'BAD_KAKAO'; end if;
    update metamon_lounge_internal.trade_vendor_booths set name=new_name,description=new_description,website=new_website,kakao=new_kakao,updated_at=now() where booth=p_booth returning * into b;
  elsif p_action in ('upload','product-set','remove','photo') then
    if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'BAD_PHOTO'; end if;
    photo_id:=(p_payload->>'id')::uuid;
    -- Upload is atomic: do not publish the photo until metadata is valid.
    if p_action in ('upload','product-set') then
      prod:=coalesce(p_payload->'product','{}'::jsonb);
      if jsonb_typeof(prod) is distinct from 'object' or (p_action='product-set' and not (prod ?& array['title','details','price','url'])) then
        raise exception 'BAD_PRODUCT';
      end if;
      prod_title:=btrim(coalesce(prod->>'title',''));
      prod_details:=btrim(coalesce(prod->>'details',''));
      prod_url:=btrim(coalesce(prod->>'url',''));
      if (prod ? 'title' and jsonb_typeof(prod->'title')<>'string') or char_length(prod_title)>50 or prod_title ~ '[[:cntrl:]]' then raise exception 'BAD_PHOTO_NAME'; end if;
      if (prod ? 'details' and jsonb_typeof(prod->'details')<>'string') or char_length(prod_details)>2000 then raise exception 'BAD_PRODUCT'; end if;
      if prod->>'price' is not null then
        if jsonb_typeof(prod->'price')<>'number' or (prod->>'price') !~ '^[0-9]{1,12}$' then raise exception 'BAD_PRICE'; end if;
        prod_price:=(prod->>'price')::bigint;
      end if;
      if (prod ? 'url' and jsonb_typeof(prod->'url')<>'string') or char_length(prod_url)>2048 or
         (prod_url<>'' and prod_url !~ $uri$^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]<>"]*)?$$uri$)
        then raise exception 'BAD_PRODUCT_URL'; end if;
    end if;
    if p_action='photo' then
      select * into p from metamon_lounge_internal.trade_vendor_photos where id=photo_id and booth=p_booth and removed_at is null;
      if not found then raise exception 'PHOTO_NOT_FOUND'; end if;
      return jsonb_build_object('name',p.product_name,'details',p.product_details,'price',p.product_price,'url',p.product_url,
        'revision',p.product_revision,'photo','data:image/jpeg;base64,'||replace(encode(p.photo,'base64'),chr(10),''));
    elsif p_action='product-set' then
      update metamon_lounge_internal.trade_vendor_photos
         set product_name=prod_title,product_details=prod_details,product_price=prod_price,
             product_url=prod_url,product_revision=product_revision+1
       where id=photo_id and booth=p_booth and removed_at is null and product_revision::text=p_payload->>'revision';
      if not found then raise exception 'PRODUCT_CHANGED'; end if;
    elsif p_action='upload' then
      if exists(select 1 from metamon_lounge_internal.trade_vendor_photos where id=photo_id and booth=p_booth and removed_at is null) then
        null; -- retried delivery of the same upload is idempotent
      else
        perform metamon_lounge_internal.trade_market_manage('upload',p_booth,p_payload);
        if metamon_lounge_internal.trade_sale_count(p_booth)>=10 then raise exception 'PHOTO_LIMIT'; end if;
        raw_thumb:=coalesce(p_payload->>'thumb','');raw_photo:=coalesce(p_payload->>'photo','');
        if length(raw_thumb)>61440 or length(raw_photo)>655360 or raw_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or raw_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTO'; end if;
        begin
          bt:=decode(substr(raw_thumb,24),'base64');bp:=decode(substr(raw_photo,24),'base64');
        exception when others then raise exception 'BAD_PHOTO'; end;
        if octet_length(bt)<10 or octet_length(bp)<10 or substring(bt from 1 for 3)<>decode('ffd8ff','hex') or substring(bp from 1 for 3)<>decode('ffd8ff','hex') or substring(bt from octet_length(bt)-1 for 2)<>decode('ffd9','hex') or substring(bp from octet_length(bp)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTO'; end if;
        insert into metamon_lounge_internal.trade_vendor_photos(id,booth,thumb,photo,product_name,product_details,product_price,product_url)
        values(photo_id,p_booth,bt,bp,prod_title,prod_details,prod_price,prod_url);
      end if;
    elsif p_action='remove' then
      -- Purge the image bytes and tombstone only the requested booth's image.
      update metamon_lounge_internal.trade_vendor_photos set removed_at=now(),thumb=null,photo=null,product_name='',product_price=null,product_url='',product_details='' where id=photo_id and booth=p_booth and removed_at is null;
      if not found then raise exception 'PHOTO_NOT_FOUND'; end if;
    end if;
  end if;

  if p_action='binder-mine' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',q.id,'title',q.title,'color',q.cover_color,'count',jsonb_array_length(q.pages),
      'listed',q.is_listed,'linked',exists(select 1 from metamon_lounge_internal.trade_vendor_binders l
                       where l.booth=p_booth and l.binder_id=q.id)
      ) order by q.published_at desc,q.id),'[]'::jsonb)
    into binder_items from metamon_lounge_internal.trade_vendor_publications q where q.user_id=me;
    return jsonb_build_object('booth',p_booth,'binders',binder_items);
  elsif p_action='binder-link' then
    if jsonb_typeof(p_payload->'ids') is distinct from 'array' or pg_column_size(p_payload)>4096 then
      raise exception 'BAD_REQUEST';
    end if;
    if jsonb_array_length(p_payload->'ids') not between 1 and 30 then raise exception 'BAD_REQUEST'; end if;
    -- One invalid or unowned ID rejects the entire selection. Repeated submissions are idempotent.
    for selected_id in select jsonb_array_elements_text(p_payload->'ids') loop
      if selected_id is null or selected_id !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
        then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
      if not exists(select 1 from metamon_lounge_internal.trade_vendor_publications q
                    where q.id=selected_id::uuid and q.user_id=me)
        then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
      insert into metamon_lounge_internal.trade_vendor_binders(booth,binder_id,added_by)
        values(p_booth,selected_id::uuid,me) on conflict (booth,binder_id) do nothing;
    end loop;
  elsif p_action='binder-unlink' then
    delete from metamon_lounge_internal.trade_vendor_binders l
    where l.booth=p_booth and l.binder_id::text=p_payload->>'id';
    if not found then raise exception 'BINDER_UNAVAILABLE'; end if;
  end if;

  -- Never include image paths or page bodies in the booth's list response.
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,'title',q.title,'color',q.cover_color,'count',jsonb_array_length(q.pages),
    'revision',q.updated_at) order by q.added_at,q.id),'[]'::jsonb)
  into binder_items from metamon_lounge_internal.trade_vendor_showcase q where q.booth=p_booth;
  if p_action='binder-view' then
    select jsonb_build_object('binder_id',q.id,'title',q.title,'pages',q.pages,'cover',q.cover,
      'description',q.description,'pockets',q.pockets,'cover_color',q.cover_color,
      'revision',q.updated_at,'binders',binder_items)
    into items from metamon_lounge_internal.trade_vendor_showcase q
    where q.booth=p_booth and q.id::text=p_payload->>'id';
    if not found then raise exception 'BINDER_UNAVAILABLE'; end if;
    return items;
  elsif p_action in ('binder-list','binder-link','binder-unlink') then
    return jsonb_build_object('booth',p_booth,'binders',binder_items);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',product_name,'price',product_price,'thumb','data:image/jpeg;base64,'||replace(encode(thumb,'base64'),chr(10),'')) order by created_at,id),'[]'::jsonb) into items from metamon_lounge_internal.trade_vendor_photos where booth=p_booth and removed_at is null;
  return jsonb_build_object('booth',b.booth,'name',b.name,'description',b.description,'website',b.website,'kakao',b.kakao,'admin',staff,'limit',10,'market',metamon_lounge_internal.trade_market_display(p_booth,me),'photos',items,'binders',binder_items) ||
   case when p_booth='07' then jsonb_build_object('catalog',metamon_lounge_internal.trade_catalog('catalog-view',p_booth,staff,'{}'))
        else '{}'::jsonb end;
end
$function$;
