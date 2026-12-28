-- This data belongs only to the Wangsimni MOA room. No other room or RPC is changed.
create table metamon_lounge_internal.moa_display_photos (
  id uuid primary key,
  fixture text not null check (fixture in ('rack-box','rack-bevel','rack-n1','rack-n2','rack-e1','rack-e2','rack-e3','rack-binder','rack-entry')),
  position smallint not null check (position between 1 and 8),
  thumb bytea not null check (octet_length(thumb) between 10 and 46080),
  photo bytea not null check (octet_length(photo) between 10 and 491520),
  constraint moa_display_photo_slot unique (fixture,position) deferrable initially deferred
);
create table metamon_lounge_internal.moa_inquiries (
  id uuid primary key,
  author_id uuid not null references auth.users(id) on delete cascade,
  fixture text not null,
  body text not null check (char_length(body) between 1 and 500),
  submitted_at timestamptz not null default now()
);
create index moa_inquiries_author_time_idx on metamon_lounge_internal.moa_inquiries(author_id, submitted_at desc);
create index moa_inquiries_time_id_idx on metamon_lounge_internal.moa_inquiries(submitted_at desc, id desc);
alter table metamon_lounge_internal.moa_display_photos enable row level security;
alter table metamon_lounge_internal.moa_inquiries enable row level security;
revoke all on table metamon_lounge_internal.moa_display_photos, metamon_lounge_internal.moa_inquiries from public, anon, authenticated;

create function metamon_lounge_internal.moa_shop_run(p_action text, p_fixture text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  at_time timestamptz := statement_timestamp();
  admin boolean;
  f text := p_fixture;
  photo_id uuid;
  req uuid;
  nb int;
  listing jsonb;
  body_text text;
  t bytea;
  pic bytea;
  old_slot int;
  next_slot int;
  page_offset int;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'LOGIN_REQUIRED' using errcode='28000';
  end if;
  admin := public.is_funypin_admin();
  if p_action = 'role' then
    return jsonb_build_object('admin', admin);
  end if;
  if p_action in ('upload','remove','move','inbox') and not admin then
    raise exception 'MOA_ADMIN_REQUIRED' using errcode='42501';
  end if;
  -- Management can still check submitted questions after the event session ends.
  if p_action = 'inbox' then
    page_offset := greatest(0,least(100000,coalesce((p_payload->>'offset')::int,0)));
    select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted_at desc,q.id desc),'[]'::jsonb) into listing
      from (select i.id,i.fixture,i.body,i.submitted_at,left(coalesce(nullif(pr.nickname,''),'수집가'),40) as nickname
        from metamon_lounge_internal.moa_inquiries i left join public.profiles pr on pr.user_id=i.author_id
        order by i.submitted_at desc,i.id desc offset page_offset limit 31) q;
    return jsonb_build_object('items',listing);
  end if;
  if not exists (
    select 1 from metamon_lounge_internal.players p join metamon_lounge_internal.rooms r on r.slug=p.room
    where p.room='moa-wangsimni' and p.account_id=me and p.last_seen >= at_time - interval '60 seconds'
      and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
  ) then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
  if f is null or f not in ('rack-box','rack-bevel','rack-n1','rack-n2','rack-e1','rack-e2','rack-e3','rack-binder','rack-entry','cashier') then
    raise exception 'MOA_FIXTURE_INVALID' using errcode='22023';
  end if;
  if p_action = 'inquire' then
    body_text := regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if char_length(body_text) not between 1 and 500 then raise exception 'MOA_BODY_INVALID' using errcode='22023'; end if;
    req := (p_payload->>'id')::uuid;
    if req is null then raise exception 'MOA_BODY_INVALID' using errcode='22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended('moa.inquiry.'||me::text,0));
    if exists(select 1 from metamon_lounge_internal.moa_inquiries where id=req and author_id=me) then
      return jsonb_build_object('ok',true);
    end if;
    if exists(select 1 from metamon_lounge_internal.moa_inquiries where author_id=me and submitted_at >= at_time - interval '20 seconds')
      or (select count(*) from metamon_lounge_internal.moa_inquiries where author_id=me and submitted_at >= at_time - interval '24 hours')>=10 then
      raise exception 'MOA_INQUIRY_RATE' using errcode='P0001';
    end if;
    insert into metamon_lounge_internal.moa_inquiries (id,author_id,fixture,body) values(req,me,f,body_text);
    return jsonb_build_object('ok',true);
  end if;
  if f='cashier' and p_action<>'list' then raise exception 'MOA_FIXTURE_INVALID' using errcode='22023'; end if;
  if p_action = 'photo' then
    select photo into pic from metamon_lounge_internal.moa_display_photos where fixture=f and id=(p_payload->>'id')::uuid;
    if not found then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
    return jsonb_build_object('photo',encode(pic,'base64'));
  end if;
  if p_action in ('upload','remove','move') then
    photo_id := (p_payload->>'id')::uuid;
    if photo_id is null then raise exception 'MOA_FIXTURE_INVALID' using errcode='22023'; end if;
    -- Serialize all mutations for this display so concurrent uploads respect the limit.
    perform pg_advisory_xact_lock(hashtextextended('moa.display.'||f,0));
    if p_action='upload' then
      if not exists(select 1 from metamon_lounge_internal.moa_display_photos where fixture=f and id=photo_id) then
        select count(*) into nb from metamon_lounge_internal.moa_display_photos where fixture=f;
        if nb>=8 then raise exception 'MOA_PHOTO_LIMIT' using errcode='P0001'; end if;
        if not coalesce(length(p_payload->>'thumb') between 10 and 62208 and length(p_payload->>'photo') between 10 and 665600,false)
           then raise exception 'MOA_PHOTO_INVALID' using errcode='22023'; end if;
        t:=decode(p_payload->>'thumb','base64');
        pic:=decode(p_payload->>'photo','base64');
        if octet_length(t) not between 10 and 46080 or octet_length(pic) not between 10 and 491520
          or substring(t from 1 for 3)<>decode('ffd8ff','hex') or substring(pic from 1 for 3)<>decode('ffd8ff','hex')
          or right(encode(substring(t from octet_length(t)-1 for 2),'hex'),4)<>'ffd9'
          or right(encode(substring(pic from octet_length(pic)-1 for 2),'hex'),4)<>'ffd9' then
          raise exception 'MOA_PHOTO_INVALID' using errcode='22023';
        end if;
        insert into metamon_lounge_internal.moa_display_photos values(photo_id,f,nb+1,t,pic);
      end if;
    else
      select position into old_slot from metamon_lounge_internal.moa_display_photos where fixture=f and id=photo_id;
      if not found then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
      if p_action='remove' then
        delete from metamon_lounge_internal.moa_display_photos where fixture=f and id=photo_id;
        update metamon_lounge_internal.moa_display_photos set position=position-1 where fixture=f and position>old_slot;
      else
        case p_payload->>'direction' when 'up' then next_slot:=old_slot-1; when 'down' then next_slot:=old_slot+1;
          else raise exception 'MOA_DIRECTION_INVALID' using errcode='22023'; end case;
        if exists(select 1 from metamon_lounge_internal.moa_display_photos where fixture=f and position=next_slot) then
          update metamon_lounge_internal.moa_display_photos
            set position=case when id=photo_id then next_slot else old_slot end
            where fixture=f and position in (old_slot,next_slot);
        end if;
      end if;
    end if;
  elsif p_action is distinct from 'list' then
    raise exception 'MOA_ACTION_INVALID' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'thumb',encode(thumb,'base64')) order by position),'[]'::jsonb)
    into listing from metamon_lounge_internal.moa_display_photos where fixture=f;
  return jsonb_build_object('admin',admin,'limit',8,'photos',listing);
end
$$;
revoke all on function metamon_lounge_internal.moa_shop_run(text,text,jsonb) from public, anon, authenticated;
grant execute on function metamon_lounge_internal.moa_shop_run(text,text,jsonb) to authenticated;

create function public.moa_lounge_shop(p_action text, p_fixture text default null, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select metamon_lounge_internal.moa_shop_run(p_action,p_fixture,p_payload)
$$;
revoke all on function public.moa_lounge_shop(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.moa_lounge_shop(text,text,jsonb) to authenticated;
