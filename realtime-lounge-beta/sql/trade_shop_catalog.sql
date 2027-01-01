-- FUNY Card Show: shop display is only a set of references, not a second price list.
-- Run transactionally. No permissions, prices, seller registrations or product rows are changed.
set local lock_timeout='4s';
create table metamon_lounge_internal.trade_shop_catalog (
 booth text primary key references metamon_lounge_internal.trade_vendor_booths(booth),
 shop_id text not null references public.shops(id),
 enabled boolean not null default false,
 chosen text[] not null default '{}',
 revision integer not null default 0,
 updated_at timestamptz not null default now(),
 constraint booth_shop_mapping check (booth='07' and shop_id='KR-SEO-046')
);
alter table metamon_lounge_internal.trade_shop_catalog enable row level security;
revoke all on metamon_lounge_internal.trade_shop_catalog from public,anon,authenticated;
insert into metamon_lounge_internal.trade_shop_catalog(booth,shop_id) values ('07','KR-SEO-046');

-- First pick the newest quote for each product, then apply the public store's
-- freshness and visibility rules. Never revive an older price if it is unavailable.
create function metamon_lounge_internal.trade_shop_items(shop text)
returns table(item_key text, item jsonb, listed_at timestamptz)
language sql stable security invoker set search_path='' as $items$
 with current_shop as (
   select s.id from public.shops s where s.id=shop and s.is_active
     and coalesce(s.status,'') !~* '(폐업|영업종료|closed)'
 ), latest as (
   select distinct on (d.product_id) d.product_id,d.seller_name,d.price_date,d.updated_at,d.price_krw
   from current_shop s join public.box_price_sellers seller on seller.shop_id=s.id
   join public.box_price_daily d on d.seller_name=seller.seller_name
   where seller.online_shop_id is null
   order by d.product_id,d.price_date desc,d.updated_at desc
 )
 select 'box:'||b.product_id,jsonb_build_object(
    'kind','box','id',b.product_id,'title',coalesce(nullif(b.product_name_short_ko,''),b.product_name_ko,b.product_id),
    'image',b.image_path,'price',d.price_krw,'price_date',d.price_date,
    'expires_at',d.updated_at+interval '120 hours'),d.updated_at
 from latest d join public.box_products b on b.product_id=d.product_id
 where b.is_active and b.price_enabled and d.price_krw>0 and d.updated_at>=now()-interval '120 hours'
   and not exists(select 1 from public.box_seller_product_visibility v
       where v.seller_name=d.seller_name and v.product_id=d.product_id and v.is_visible=false)
 union all
 select 'graded:'||g.id::text,jsonb_build_object(
    'kind','graded','id',g.id,'title',concat_ws(' ',nullif(g.issue_year,''),nullif(g.set_name,''),
        '#'||nullif(g.card_number,''),g.card_name),
    'grade',concat_ws(' ',g.grading_company,g.grade),'reserved',g.status='reserved',
    'image',g.image_urls->>0,'ask',coalesce(g.price_on_request,false),
    'price',case when g.price_on_request then null else g.price_krw end),g.created_at
 from current_shop s join public.graded_products g on g.shop_id=s.id
 where g.online_shop_id is null and g.deleted_at is null and g.status in ('active','reserved') and g.is_sample is not true
$items$;
revoke all on function metamon_lounge_internal.trade_shop_items(text) from public,anon,authenticated;

-- Called only inside the existing guarded vendor RPC, after checking room,
-- current membership, ban state, booth id and the server-derived staff role.
create function metamon_lounge_internal.trade_catalog(p_action text,p_booth text,staff boolean,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $catalog$
declare
 cfg metamon_lounge_internal.trade_shop_catalog%rowtype;
 requested text[];
 result jsonb;
begin
 if p_action not in ('catalog-view','catalog-options','catalog-save') or p_action is null then raise exception 'BAD_REQUEST'; end if;
 if p_action<>'catalog-view' and staff is not true then raise exception 'ADMIN_REQUIRED'; end if;
 if p_action='catalog-save' then
   select * into cfg from metamon_lounge_internal.trade_shop_catalog where booth=p_booth for update;
 else
   select * into cfg from metamon_lounge_internal.trade_shop_catalog where booth=p_booth;
 end if;
 if not found then raise exception 'BAD_BOOTH'; end if;
 if p_action='catalog-save' then
   if jsonb_typeof(p_payload->'enabled') is distinct from 'boolean'
     or jsonb_typeof(p_payload->'chosen') is distinct from 'array'
     or jsonb_typeof(p_payload->'revision') is distinct from 'number'
     or (p_payload - 'chosen' - 'revision' - 'enabled') <> '{}'::jsonb then raise exception 'BAD_SELECTION'; end if;
   if p_payload->'revision'<>to_jsonb(cfg.revision) then raise exception 'CATALOG_CONFLICT'; end if;
   if exists(select from jsonb_array_elements(p_payload->'chosen') k where jsonb_typeof(k)<>'string') then raise exception 'BAD_SELECTION'; end if;
   select coalesce(array_agg(distinct x order by x),'{}'::text[]) into requested
     from jsonb_array_elements_text(p_payload->'chosen') x;
   if cardinality(requested)<>jsonb_array_length(p_payload->'chosen') then raise exception 'BAD_SELECTION'; end if;
   if exists(select unnest(requested) except select i.item_key from metamon_lounge_internal.trade_shop_items(cfg.shop_id) i)
     then raise exception 'CATALOG_CHANGED'; end if;
   update metamon_lounge_internal.trade_shop_catalog
     set enabled=(p_payload->>'enabled')::boolean,chosen=requested,
         revision=revision+1,updated_at=clock_timestamp()
     where booth=p_booth returning * into cfg;
 end if;
 if p_action<>'catalog-options' and not cfg.enabled then
    return jsonb_build_object('enabled',false,'items','[]'::jsonb);
 end if;
 select coalesce(jsonb_agg(
   case when p_action='catalog-options' then i.item||jsonb_build_object('selected',i.item_key=any(cfg.chosen))
        else i.item end order by i.item_key like 'box:%' desc,i.listed_at desc,i.item_key),'[]'::jsonb)
 into result from metamon_lounge_internal.trade_shop_items(cfg.shop_id) i
 where p_action='catalog-options' or i.item_key=any(cfg.chosen);
 return jsonb_build_object('enabled',cfg.enabled,'items',result) ||
   case when p_action='catalog-options' then jsonb_build_object('revision',cfg.revision) else '{}'::jsonb end;
end
$catalog$;
revoke all on function metamon_lounge_internal.trade_catalog(text,text,boolean,jsonb) from public,anon,authenticated;

-- Guard the deployed source version rather than replacing concurrent edits.
do $patch$
declare
 src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
  where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure
    and md5(prosrc)='39a879a4d967236766d6551137e5757e';
 src:=replace(src,$before$'binder-view','binder-list') then raise exception 'BAD_REQUEST'$before$,
    $after$'binder-view','binder-list','catalog-options','catalog-save') then raise exception 'BAD_REQUEST'$after$);
 src:=replace(src,$before$  if p_action in ('set','upload','remove','binder-mine'$before$,
    $after$  if p_action in ('catalog-options','catalog-save') then
    return metamon_lounge_internal.trade_catalog(p_action,p_booth,staff,p_payload);
  end if;
  if p_action in ('set','upload','remove','binder-mine'$after$);
 src:=replace(src,$before$'photos',items,'binders',binder_items);$before$,
    $after$'photos',items,'binders',binder_items) ||
   case when p_booth='07' then jsonb_build_object('catalog',metamon_lounge_internal.trade_catalog('catalog-view',p_booth,staff,'{}'))
        else '{}'::jsonb end;$after$);
 if position($marker$'binder-list','catalog-options','catalog-save'$marker$ in src)=0
    or position('trade_catalog(p_action' in src)=0 or position('catalog-view' in src)=0 then raise exception 'VENDOR_PATCH_FAILED'; end if;
 execute src;
end
$patch$;
