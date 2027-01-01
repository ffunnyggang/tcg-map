-- Reference the seller's public FUNY PIN listings; never copy or edit marketplace records.
-- This is a private join table. Only trade_lounge_vendor may access it via the existing
-- authenticated, active-room and booth-scoped checks. Apply in a transaction.
set local lock_timeout = '4s';
create table metamon_lounge_internal.trade_vendor_market (
 booth text not null references metamon_lounge_internal.trade_vendor_booths(booth),
 listing_id uuid not null references public.market_listings(id) on delete cascade,
 added_by uuid not null references auth.users(id) on delete cascade,
 added_at timestamptz not null default clock_timestamp(),
 primary key(booth,listing_id)
);
create index trade_vendor_market_by_listing on metamon_lounge_internal.trade_vendor_market(listing_id);
create index trade_vendor_market_by_seller on metamon_lounge_internal.trade_vendor_market(added_by);
alter table metamon_lounge_internal.trade_vendor_market enable row level security;
revoke all on metamon_lounge_internal.trade_vendor_market from public,anon,authenticated;

-- Use one eligibility rule for the picker, writes, and every booth read.
-- The caller requests a specific seller or a linked listing. No profile, private
-- contact details, coordinates, external URL or seller id go in the payload.
create view metamon_lounge_internal.trade_market_eligible with (security_invoker=true) as
select m.id,m.seller_user_id,m.published_at,
 jsonb_build_object('id',m.id,'title',left(m.title,300),'price',m.price,
   'currency',m.currency,'reserved',m.listing_status='reserved','expires_at',m.expires_at,
   'image',coalesce(nullif(m.thumbnail_url,''),m.image_urls->>0)) as item
from public.market_listings m
where m.listing_side='sell' and m.listing_status in ('active','reserved') and m.expires_at>now()
 and m.hidden_at is null and coalesce(m.source_status,'unknown') not in ('sold','deleted','unavailable');

-- Removing the lister's authority over this booth stops their display.
create view metamon_lounge_internal.trade_market_live with (security_invoker=true) as
select l.booth,l.listing_id,l.added_by,l.added_at,m.item
from metamon_lounge_internal.trade_vendor_market l
join metamon_lounge_internal.trade_market_eligible m on m.id=l.listing_id and m.seller_user_id=l.added_by
where exists(select 1 from metamon_lounge_internal.trade_vendor_admins a
              where a.booth=l.booth and a.account_id=l.added_by)
   or exists(select 1 from auth.users u join public.admin_accounts a on a.email=lower(u.email)
              where u.id=l.added_by and a.is_active);
revoke all on metamon_lounge_internal.trade_market_eligible,metamon_lounge_internal.trade_market_live from public,anon,authenticated;

create function metamon_lounge_internal.trade_market_display(booth_id text,viewer uuid)
returns jsonb language sql stable security invoker set search_path='' as $display$
 select coalesce(jsonb_agg(l.item order by l.added_at,l.listing_id),'[]'::jsonb)
 from metamon_lounge_internal.trade_market_live l where l.booth=booth_id
 and not exists(select from public.market_user_blocks b
  where (b.blocker_user_id=viewer and b.blocked_user_id=l.added_by)
     or (b.blocker_user_id=l.added_by and b.blocked_user_id=viewer))
 and not exists(select from public.community_user_blocks b
  where (b.blocker_user_id=viewer and b.blocked_user_id=l.added_by)
     or (b.blocker_user_id=l.added_by and b.blocked_user_id=viewer))
$display$;
revoke all on function metamon_lounge_internal.trade_market_display(text,uuid) from public,anon,authenticated;

-- Count all active slots, even if one is hidden from this viewer by a block.
create function metamon_lounge_internal.trade_sale_count(booth_id text)
returns integer language sql stable security invoker set search_path='' as $count$
 select ((select count(*) from metamon_lounge_internal.trade_vendor_photos where booth=booth_id and removed_at is null)
       + (select count(*) from metamon_lounge_internal.trade_market_live where booth=booth_id))::int
$count$;
revoke all on function metamon_lounge_internal.trade_sale_count(text) from public,anon,authenticated;

create function metamon_lounge_internal.trade_market_manage(action text,booth_id text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $manage$
declare
 me uuid:=auth.uid();
 requested uuid[];
 items jsonb;
begin
 if action='market-mine' then
  select coalesce(jsonb_agg(m.item||jsonb_build_object('linked',l.listing_id is not null)
             order by m.published_at desc,m.id),'[]'::jsonb) into items
  from metamon_lounge_internal.trade_market_eligible m
  left join metamon_lounge_internal.trade_market_live l on l.listing_id=m.id and l.booth=booth_id
  where m.seller_user_id=me;
  return jsonb_build_object('booth',booth_id,'items',items,'remaining',greatest(0,10-metamon_lounge_internal.trade_sale_count(booth_id)));
 elsif action='market-unlink' then
  delete from metamon_lounge_internal.trade_vendor_market
   where booth=booth_id and listing_id::text=payload->>'id';
  if not found then raise exception 'MARKET_CHANGED'; end if;
 elsif action in ('market-link','upload') then
  -- The RPC holds the booth row lock. Retire unavailable references before
  -- reusing their slots so a future relisting cannot exceed ten items.
  delete from metamon_lounge_internal.trade_vendor_market l where l.booth=booth_id
   and not exists(select 1 from metamon_lounge_internal.trade_market_live v
                    where v.booth=booth_id and v.listing_id=l.listing_id);
  if action='market-link' then
   if jsonb_typeof(payload->'ids') is distinct from 'array' then raise exception 'BAD_SELECTION'; end if;
   if jsonb_array_length(payload->'ids') not between 1 and 10 then raise exception 'BAD_SELECTION'; end if;
   select array_agg(m.id order by k.ord) into requested
    from jsonb_array_elements_text(payload->'ids') with ordinality k(id,ord)
    join metamon_lounge_internal.trade_market_eligible m on m.id::text=k.id and m.seller_user_id=me;
   if coalesce(cardinality(requested),0)<>jsonb_array_length(payload->'ids') or
      (select count(distinct x) from unnest(requested) x)<>cardinality(requested)
     then raise exception 'MARKET_CHANGED'; end if;
   insert into metamon_lounge_internal.trade_vendor_market(booth,listing_id,added_by)
    select booth_id,x,me from unnest(requested) x on conflict (booth,listing_id) do nothing;
   if metamon_lounge_internal.trade_sale_count(booth_id)>10 then raise exception 'PHOTO_LIMIT'; end if;
  end if;
 else raise exception 'BAD_REQUEST';
 end if;
 return null;
end
$manage$;
revoke all on function metamon_lounge_internal.trade_market_manage(text,text,jsonb) from public,anon,authenticated;

-- Keep all gates and legacy responses; fail closed if the deployed RPC diverged.
do $patch$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc
 where oid='metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure
   and md5(prosrc)='3935a2ba06e57867d3e436299b16313d';
 src:=replace(src,$a$'binder-list','catalog-options','catalog-save')$a$,
    $b$'binder-list','catalog-options','catalog-save','market-mine','market-link','market-unlink')$b$);
 src:=replace(src,$a$'binder-unlink') and staff is not true$a$,
    $b$'binder-unlink','market-mine','market-link','market-unlink') and staff is not true$b$);
 src:=replace(src,$a$'binder-link','binder-unlink') then
    select * into b$a$,$b$'binder-link','binder-unlink','market-link','market-unlink') then
    select * into b$b$);
 src:=replace(src,$a$  if p_action='set' then$a$,$b$  if p_action='market-mine' then
    return metamon_lounge_internal.trade_market_manage(p_action,p_booth,p_payload);
  elsif p_action in ('market-link','market-unlink') then
    perform metamon_lounge_internal.trade_market_manage(p_action,p_booth,p_payload);
  elsif p_action='set' then$b$);
 src:=replace(src,$a$if (select count(*) from metamon_lounge_internal.trade_vendor_photos where booth=p_booth and removed_at is null)>=10$a$,
    $b$perform metamon_lounge_internal.trade_market_manage('upload',p_booth,p_payload);
        if metamon_lounge_internal.trade_sale_count(p_booth)>=10$b$);
 src:=replace(src,$a$'limit',10,'photos',items,$a$,
    $b$'limit',10,'market',metamon_lounge_internal.trade_market_display(p_booth,me),'photos',items,$b$);
 if position($t$'catalog-save','market-mine'$t$ in src)=0
  or position($t$'market-unlink') and staff is not true$t$ in src)=0
  or position($t$'binder-link','binder-unlink','market-link'$t$ in src)=0
  or position('trade_market_display(p_booth,me)' in src)=0
  or position('trade_sale_count(p_booth)>=10' in src)=0
  or position('return metamon_lounge_internal.trade_market_manage' in src)=0
  then raise exception 'VENDOR_PATCH_FAILED'; end if;
 execute src;
end
$patch$;
