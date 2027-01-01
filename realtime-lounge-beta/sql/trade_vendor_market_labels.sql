-- Apply after trade_vendor_market.sql. Both booth and picker consume item;
-- keep the view private, with exactly the same eligibility and privileges.
set local lock_timeout = '4s';
create or replace view metamon_lounge_internal.trade_market_eligible with (security_invoker=true) as
select m.id,m.seller_user_id,m.published_at,
 jsonb_build_object('id',m.id,'title',left(m.title,300),'price',m.price,
   'provider',m.provider,'tcg_category',m.tcg_category,'item_type',m.item_type,
   'currency',m.currency,'reserved',m.listing_status='reserved','expires_at',m.expires_at,
   'image',coalesce(nullif(m.thumbnail_url,''),m.image_urls->>0)) as item
from public.market_listings m
where m.listing_side='sell' and m.listing_status in ('active','reserved') and m.expires_at>now()
 and m.hidden_at is null and coalesce(m.source_status,'unknown') not in ('sold','deleted','unavailable');
revoke all on metamon_lounge_internal.trade_market_eligible from public,anon,authenticated;
