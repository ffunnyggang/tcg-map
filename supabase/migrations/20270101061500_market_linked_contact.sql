-- Optional secondary contact for a pre-approved TCG seller only.
-- No changes to Auth, account verification, OTPs, login or recovery. No grants are seeded here.
set local lock_timeout='4s';
create schema market_contact_internal;
revoke all on schema market_contact_internal from public,anon,authenticated;
grant usage on schema market_contact_internal to authenticated;

create table market_contact_internal.seller_contacts (
 seller_id uuid primary key references auth.users(id) on delete cascade,
 owner_id uuid not null unique references auth.users(id) on delete cascade,
 owner_phone_fingerprint bytea not null check (octet_length(owner_phone_fingerprint)=32),
 owner_verified_at timestamptz not null,
 seller_verified_at timestamptz not null,
 granted_at timestamptz not null default clock_timestamp(),
 revoked_at timestamptz,
 check (seller_id<>owner_id)
);
alter table market_contact_internal.seller_contacts enable row level security;
revoke all on market_contact_internal.seller_contacts from public,anon,authenticated;

-- The approval is bound to both immutable account IDs, a particular already
-- verified phone and the two original verification events. Changing or
-- revoking either proof disables the grant; there is no client write path.
create function market_contact_internal.current_seller_contact()
returns timestamptz language sql stable security definer set search_path='' as $status$
 select v.verified_at
 from market_contact_internal.seller_contacts c
 join auth.users own on own.id=c.owner_id
 join auth.users seller on seller.id=c.seller_id
 join public.market_seller_allowlist a on a.user_id=c.seller_id and a.is_active
 join public.market_seller_verifications v on v.user_id=c.seller_id
 join public.user_verifications av on av.user_id=c.seller_id
 where c.seller_id=(select auth.uid())
  and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
  and c.revoked_at is null and c.granted_at<=now()
  and own.deleted_at is null and seller.deleted_at is null
  and not own.is_anonymous and not seller.is_anonymous
  and (own.banned_until is null or own.banned_until<=now())
  and (seller.banned_until is null or seller.banned_until<=now())
  and av.account_verified_at is not null
  and nullif(seller.phone,'') is null and seller.phone_confirmed_at is null
  and nullif(own.phone,'') is not null and own.phone_confirmed_at=c.owner_verified_at
  and c.owner_phone_fingerprint=sha256(convert_to(own.id::text||':'||own.phone,'UTF8'))
  and v.verification_provider='supabase_auth' and v.verification_method='SMS_OTP'
  and v.identity_channel='supabase_phone' and v.verification_status='verified'
  and v.phone_verified and v.verified_at=c.seller_verified_at and v.revoked_at is null
$status$;
revoke all on function market_contact_internal.current_seller_contact() from public,anon,authenticated;
grant execute on function market_contact_internal.current_seller_contact() to authenticated;

-- No parameters, phone numbers, contact IDs, or cross-account lookups in the response.
create function public.market_linked_contact_status()
returns timestamptz language sql stable security invoker set search_path='' as $status$
 select market_contact_internal.current_seller_contact()
$status$;
revoke all on function public.market_linked_contact_status() from public,anon,authenticated;
grant execute on function public.market_linked_contact_status() to authenticated;
