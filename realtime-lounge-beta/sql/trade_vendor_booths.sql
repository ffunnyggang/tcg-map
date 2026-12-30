-- Scoped to the authenticated realtime trade beta. No changes to other venue tables.
create table metamon_lounge_internal.trade_vendor_booths (
  booth text primary key check (booth in ('01','02','03','04','05','06')),
  name text not null check (char_length(name) between 1 and 10),
  description text not null default '' check (char_length(description)<=600),
  website text not null default '' check (char_length(website)<=500),
  kakao text not null default '' check (char_length(kakao)<=500),
  updated_at timestamptz not null default now()
);
insert into metamon_lounge_internal.trade_vendor_booths(booth,name)
select to_char(n,'FM00'),to_char(n,'FM00') from generate_series(1,6) n;
create table metamon_lounge_internal.trade_vendor_admins (
  booth text not null references metamon_lounge_internal.trade_vendor_booths(booth),
  account_id uuid not null references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key(booth,account_id)
);
create table metamon_lounge_internal.trade_vendor_photos (
  id uuid primary key,
  booth text not null references metamon_lounge_internal.trade_vendor_booths(booth),
  thumb bytea, photo bytea,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  check ((removed_at is null and thumb is not null and photo is not null and octet_length(thumb)<=46080 and octet_length(photo)<=491520)
      or (removed_at is not null and thumb is null and photo is null))
);
create index trade_vendor_photos_active on metamon_lounge_internal.trade_vendor_photos(booth,created_at,id) where removed_at is null;
alter table metamon_lounge_internal.trade_vendor_booths enable row level security;
alter table metamon_lounge_internal.trade_vendor_admins enable row level security;
alter table metamon_lounge_internal.trade_vendor_photos enable row level security;
revoke all on metamon_lounge_internal.trade_vendor_booths,metamon_lounge_internal.trade_vendor_admins,metamon_lounge_internal.trade_vendor_photos from public,anon,authenticated;
create or replace function metamon_lounge_internal.trade_vendor_run(p_action text,p_booth text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare
  me uuid := auth.uid();
  room_key constant text := 'trade-realtime-beta';
  b metamon_lounge_internal.trade_vendor_booths%rowtype;
  p metamon_lounge_internal.trade_vendor_photos%rowtype;
  staff boolean:=false;
  new_name text; new_description text; new_website text; new_kakao text;
  photo_id uuid; raw_thumb text; raw_photo text; bt bytea; bp bytea;
  items jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'LOGIN_REQUIRED'; end if;
  if not exists(select 1 from metamon_lounge_internal.rooms r where r.slug=room_key and r.enabled and now()>=r.opens_at and now()<r.closes_at) then raise exception 'ROOM_CLOSED'; end if;
  if exists(select 1 from metamon_lounge_internal.bans where room=room_key and account_id=me) then raise exception 'ACCESS_DENIED'; end if;
  if not exists(select 1 from metamon_lounge_internal.players where room=room_key and account_id=me and last_seen>=now()-interval '60 seconds') then raise exception 'REJOIN_REQUIRED'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>900000 then raise exception 'BAD_REQUEST'; end if;
  if p_action='names' then
    return jsonb_build_object('names',(select jsonb_object_agg(booth,name) from metamon_lounge_internal.trade_vendor_booths));
  end if;
  if p_booth is null or p_booth not in ('01','02','03','04','05','06') then raise exception 'BAD_BOOTH'; end if;
  if p_action not in ('detail','photo','set','upload','remove') then raise exception 'BAD_REQUEST'; end if;
  staff:=public.is_funypin_admin() or exists(select 1 from metamon_lounge_internal.trade_vendor_admins where booth=p_booth and account_id=me);
  if p_action in ('set','upload','remove') and not staff then raise exception 'ADMIN_REQUIRED'; end if;
  if p_action in ('set','upload','remove') then
    select * into b from metamon_lounge_internal.trade_vendor_booths where booth=p_booth for update;
  else
    select * into b from metamon_lounge_internal.trade_vendor_booths where booth=p_booth;
  end if;
  if not found then raise exception 'BAD_BOOTH'; end if;
  if p_action='set' then
    new_name:=btrim(coalesce(p_payload->>'name',''));
    new_description:=btrim(coalesce(p_payload->>'description',''));
    new_website:=btrim(coalesce(p_payload->>'website',''));
    new_kakao:=btrim(coalesce(p_payload->>'kakao',''));
    if char_length(new_name) not between 1 and 10 or new_name ~ '[[:cntrl:]]' or char_length(new_description)>600 then raise exception 'BAD_DETAILS'; end if;
    if char_length(new_website)>500 or (new_website<>'' and (new_website !~ $url$^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([:/?#][^[:space:][:cntrl:]<>"']*)?$$url$ or new_website ~ '^https://[^/?#]*@')) then raise exception 'BAD_WEBSITE'; end if;
    if char_length(new_kakao)>500 or (new_kakao<>'' and new_kakao !~ '^https://open[.]kakao[.]com/o/[A-Za-z0-9_-]+/?$') then raise exception 'BAD_KAKAO'; end if;
    update metamon_lounge_internal.trade_vendor_booths set name=new_name,description=new_description,website=new_website,kakao=new_kakao,updated_at=now() where booth=p_booth returning * into b;
  elsif p_action in ('upload','remove','photo') then
    if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'BAD_PHOTO'; end if;
    photo_id:=(p_payload->>'id')::uuid;
    if p_action='photo' then
      select * into p from metamon_lounge_internal.trade_vendor_photos where id=photo_id and booth=p_booth and removed_at is null;
      if not found then raise exception 'PHOTO_NOT_FOUND'; end if;
      return jsonb_build_object('photo','data:image/jpeg;base64,'||replace(encode(p.photo,'base64'),chr(10),''));
    elsif p_action='upload' then
      if exists(select 1 from metamon_lounge_internal.trade_vendor_photos where id=photo_id and booth=p_booth and removed_at is null) then
        null; -- retried delivery of the same upload is idempotent
      else
        if (select count(*) from metamon_lounge_internal.trade_vendor_photos where booth=p_booth and removed_at is null)>=8 then raise exception 'PHOTO_LIMIT'; end if;
        raw_thumb:=coalesce(p_payload->>'thumb','');raw_photo:=coalesce(p_payload->>'photo','');
        if length(raw_thumb)>61440 or length(raw_photo)>655360 or raw_thumb !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or raw_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTO'; end if;
        begin
          bt:=decode(substr(raw_thumb,24),'base64');bp:=decode(substr(raw_photo,24),'base64');
        exception when others then raise exception 'BAD_PHOTO'; end;
        if octet_length(bt)<10 or octet_length(bp)<10 or substring(bt from 1 for 3)<>decode('ffd8ff','hex') or substring(bp from 1 for 3)<>decode('ffd8ff','hex') or substring(bt from octet_length(bt)-1 for 2)<>decode('ffd9','hex') or substring(bp from octet_length(bp)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTO'; end if;
        insert into metamon_lounge_internal.trade_vendor_photos(id,booth,thumb,photo) values(photo_id,p_booth,bt,bp);
      end if;
    elsif p_action='remove' then
      -- Purge the image bytes and tombstone only the requested booth's image.
      update metamon_lounge_internal.trade_vendor_photos set removed_at=now(),thumb=null,photo=null where id=photo_id and booth=p_booth and removed_at is null;
      if not found then raise exception 'PHOTO_NOT_FOUND'; end if;
    end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'thumb','data:image/jpeg;base64,'||replace(encode(thumb,'base64'),chr(10),'')) order by created_at,id),'[]'::jsonb) into items from metamon_lounge_internal.trade_vendor_photos where booth=p_booth and removed_at is null;
  return jsonb_build_object('booth',b.booth,'name',b.name,'description',b.description,'website',b.website,'kakao',b.kakao,'admin',staff,'limit',8,'photos',items);
end
$function$;
create or replace function public.trade_lounge_vendor(p_action text,p_booth text default null,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
select metamon_lounge_internal.trade_vendor_run(p_action,p_booth,p_payload)
$$;
revoke all on function metamon_lounge_internal.trade_vendor_run(text,text,jsonb), public.trade_lounge_vendor(text,text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.trade_vendor_run(text,text,jsonb), public.trade_lounge_vendor(text,text,jsonb) to authenticated;
