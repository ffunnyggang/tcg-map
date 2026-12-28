-- CollectON is a separate venue; never copy MOA staff, images, or inquiries.
create table metamon_lounge_internal.collecton_shop_admins (
  account_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table metamon_lounge_internal.collecton_shop_admins enable row level security;
revoke all on table metamon_lounge_internal.collecton_shop_admins from public, anon, authenticated;

create table metamon_lounge_internal.collecton_counter_posts (
  id uuid primary key,
  kind text not null check(kind in ('notice','event')),
  title text not null check(char_length(title) between 1 and 80),
  body text not null check(char_length(body)<=800),
  event_on date check(kind='event' or event_on is null),
  thumb bytea check(octet_length(thumb) between 10 and 46080),
  photo bytea check(octet_length(photo) between 10 and 491520),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check((photo is null)=(thumb is null))
);
create index collecton_counter_kind_created_idx on metamon_lounge_internal.collecton_counter_posts(kind,created_at desc,id desc);
alter table metamon_lounge_internal.collecton_counter_posts enable row level security;
revoke all on table metamon_lounge_internal.collecton_counter_posts from public,anon,authenticated;

create table metamon_lounge_internal.collecton_display_photos (
  id uuid primary key,
  fixture text not null check (fixture in ('left-1','left-2','left-3','left-4','right-1','right-2','right-3','rear-box','rear-aux','entry-display')),
  position smallint not null check (position between 1 and 8),
  thumb bytea not null check (octet_length(thumb) between 10 and 46080),
  photo bytea not null check (octet_length(photo) between 10 and 491520),
  constraint collecton_display_photo_slot unique (fixture,position) deferrable initially deferred
);
create table metamon_lounge_internal.collecton_inquiries (
  id uuid primary key,
  author_id uuid not null references auth.users(id) on delete cascade,
  fixture text not null,
  body text not null check (char_length(body) between 1 and 500),
  submitted_at timestamptz not null default now()
);
create index collecton_inquiries_author_time_idx on metamon_lounge_internal.collecton_inquiries(author_id, submitted_at desc);
create index collecton_inquiries_time_id_idx on metamon_lounge_internal.collecton_inquiries(submitted_at desc, id desc);
alter table metamon_lounge_internal.collecton_display_photos enable row level security;
alter table metamon_lounge_internal.collecton_inquiries enable row level security;
revoke all on table metamon_lounge_internal.collecton_display_photos, metamon_lounge_internal.collecton_inquiries from public, anon, authenticated;

create table metamon_lounge_internal.collecton_fixture_details (
  fixture text primary key check (fixture in ('left-1','left-2','left-3','left-4','right-1','right-2','right-3','rear-box','rear-aux','entry-display','cashier')),
  name text not null check (char_length(name) between 1 and 60),
  description text not null check (char_length(description)<=400),
  notice text not null check (char_length(notice)<=300),
  updated_at timestamptz not null default now()
);
alter table metamon_lounge_internal.collecton_inquiries add column fixture_name text check (char_length(fixture_name) between 1 and 60);

create table metamon_lounge_internal.collecton_inquiry_replies (
  id uuid primary key,
  inquiry_id uuid not null references metamon_lounge_internal.collecton_inquiries(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index collecton_inquiry_replies_thread_idx on metamon_lounge_internal.collecton_inquiry_replies(inquiry_id,created_at,id);
alter table metamon_lounge_internal.collecton_fixture_details enable row level security;
alter table metamon_lounge_internal.collecton_inquiry_replies enable row level security;
revoke all on table metamon_lounge_internal.collecton_fixture_details, metamon_lounge_internal.collecton_inquiry_replies from public,anon,authenticated;

create function metamon_lounge_internal.collecton_fixture_default(f text)
returns text language sql immutable set search_path='' as $$
  select case f when 'left-1' then '카드 진열장 1' when 'left-2' then '카드 진열장 2' when 'left-3' then '카드 진열장 3' when 'left-4' then '카드 진열장 4' when 'right-1' then '카드 진열장 5' when 'right-2' then '카드 진열장 6' when 'right-3' then '카드 진열장 7' when 'rear-box' then '박스 제품 진열장' when 'rear-aux' then '보조 진열장' when 'entry-display' then '입구 진열대' when 'cashier' then '카운터' else '매장 문의' end
$$;
revoke all on function metamon_lounge_internal.collecton_fixture_default(text) from public,anon,authenticated;

create function metamon_lounge_internal.collecton_snapshot_fixture_name()
returns trigger language plpgsql set search_path='' as $$
begin
  new.fixture_name := coalesce((select d.name from metamon_lounge_internal.collecton_fixture_details d where d.fixture=new.fixture),
    metamon_lounge_internal.collecton_fixture_default(new.fixture));
  return new;
end
$$;
revoke all on function metamon_lounge_internal.collecton_snapshot_fixture_name() from public,anon,authenticated;
create trigger collecton_snapshot_fixture_name before insert on metamon_lounge_internal.collecton_inquiries
for each row execute function metamon_lounge_internal.collecton_snapshot_fixture_name();

CREATE OR REPLACE FUNCTION metamon_lounge_internal.collecton_shop_run(p_action text, p_fixture text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  admin := public.is_funypin_admin() or exists (select 1 from metamon_lounge_internal.collecton_shop_admins a where a.account_id=me);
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
        from metamon_lounge_internal.collecton_inquiries i left join public.profiles pr on pr.user_id=i.author_id
        order by i.submitted_at desc,i.id desc offset page_offset limit 31) q;
    return jsonb_build_object('items',listing);
  end if;
  if not exists (
    select 1 from metamon_lounge_internal.players p join metamon_lounge_internal.rooms r on r.slug=p.room
    where p.room='collecton-daerim' and p.account_id=me and p.last_seen >= at_time - interval '60 seconds'
      and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
  ) or exists(select 1 from metamon_lounge_internal.bans b where b.room='collecton-daerim' and b.account_id=me) then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
  if f is null or f not in ('left-1','left-2','left-3','left-4','right-1','right-2','right-3','rear-box','rear-aux','entry-display','cashier') then
    raise exception 'MOA_FIXTURE_INVALID' using errcode='22023';
  end if;
  if p_action = 'inquire' then
    body_text := regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if char_length(body_text) not between 1 and 500 then raise exception 'MOA_BODY_INVALID' using errcode='22023'; end if;
    req := (p_payload->>'id')::uuid;
    if req is null then raise exception 'MOA_BODY_INVALID' using errcode='22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended('collecton.inquiry.'||me::text,0));
    if exists(select 1 from metamon_lounge_internal.collecton_inquiries where id=req and author_id=me) then
      return jsonb_build_object('ok',true);
    end if;
    if exists(select 1 from metamon_lounge_internal.collecton_inquiries where author_id=me and submitted_at >= at_time - interval '20 seconds')
      or (select count(*) from metamon_lounge_internal.collecton_inquiries where author_id=me and submitted_at >= at_time - interval '24 hours')>=10 then
      raise exception 'MOA_INQUIRY_RATE' using errcode='P0001';
    end if;
    insert into metamon_lounge_internal.collecton_inquiries (id,author_id,fixture,body) values(req,me,f,body_text);
    return jsonb_build_object('ok',true);
  end if;
  if f='cashier' and p_action<>'list' then raise exception 'MOA_FIXTURE_INVALID' using errcode='22023'; end if;
  if p_action = 'photo' then
    select photo into pic from metamon_lounge_internal.collecton_display_photos where fixture=f and id=(p_payload->>'id')::uuid;
    if not found then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
    return jsonb_build_object('photo',encode(pic,'base64'));
  end if;
  if p_action in ('upload','remove','move') then
    photo_id := (p_payload->>'id')::uuid;
    if photo_id is null then raise exception 'MOA_FIXTURE_INVALID' using errcode='22023'; end if;
    -- Serialize all mutations for this display so concurrent uploads respect the limit.
    perform pg_advisory_xact_lock(hashtextextended('collecton.display.'||f,0));
    if p_action='upload' then
      if not exists(select 1 from metamon_lounge_internal.collecton_display_photos where fixture=f and id=photo_id) then
        select count(*) into nb from metamon_lounge_internal.collecton_display_photos where fixture=f;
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
        insert into metamon_lounge_internal.collecton_display_photos values(photo_id,f,nb+1,t,pic);
      end if;
    else
      select position into old_slot from metamon_lounge_internal.collecton_display_photos where fixture=f and id=photo_id;
      if not found then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
      if p_action='remove' then
        delete from metamon_lounge_internal.collecton_display_photos where fixture=f and id=photo_id;
        update metamon_lounge_internal.collecton_display_photos set position=position-1 where fixture=f and position>old_slot;
      else
        case p_payload->>'direction' when 'up' then next_slot:=old_slot-1; when 'down' then next_slot:=old_slot+1;
          else raise exception 'MOA_DIRECTION_INVALID' using errcode='22023'; end case;
        if exists(select 1 from metamon_lounge_internal.collecton_display_photos where fixture=f and position=next_slot) then
          update metamon_lounge_internal.collecton_display_photos
            set position=case when id=photo_id then next_slot else old_slot end
            where fixture=f and position in (old_slot,next_slot);
        end if;
      end if;
    end if;
  elsif p_action is distinct from 'list' then
    raise exception 'MOA_ACTION_INVALID' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'thumb',encode(thumb,'base64')) order by position),'[]'::jsonb)
    into listing from metamon_lounge_internal.collecton_display_photos where fixture=f;
  return jsonb_build_object('admin',admin,'limit',8,'photos',listing);
end
$function$;
CREATE OR REPLACE FUNCTION metamon_lounge_internal.collecton_shop_extra(p_action text, p_fixture text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid:=auth.uid();
  admin boolean;
  at_time timestamptz:=statement_timestamp();
  f text:=p_fixture;
  thread_key uuid;
  reply_key uuid;
  value text;
  d text;
  n text;
  skip int;
  result jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'LOGIN_REQUIRED' using errcode='28000';
  end if;
  admin := public.is_funypin_admin() or exists(select 1 from metamon_lounge_internal.collecton_shop_admins a where a.account_id=me);
  if p_action in ('set-details','threads','add-reply','edit-reply','delete-reply') and not admin then
    raise exception 'MOA_ADMIN_REQUIRED' using errcode='42501';
  end if;
  if p_action in ('details','set-details') then
    if not exists(
      select 1 from metamon_lounge_internal.players p join metamon_lounge_internal.rooms r on r.slug=p.room
      where p.room='collecton-daerim' and p.account_id=me and p.last_seen>=at_time-interval '60 seconds'
        and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
    ) or exists(select 1 from metamon_lounge_internal.bans b where b.room='collecton-daerim' and b.account_id=me) then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
    if p_action='details' then
      select coalesce(jsonb_object_agg(fixture,jsonb_build_object('name',name,'description',description,'notice',notice)),'{}'::jsonb)
        into result from metamon_lounge_internal.collecton_fixture_details;
      return result;
    end if;
    if f is null or f not in ('left-1','left-2','left-3','left-4','right-1','right-2','right-3','rear-box','rear-aux','entry-display','cashier') then
      raise exception 'MOA_FIXTURE_INVALID' using errcode='22023';
    end if;
    value:=regexp_replace(coalesce(p_payload->>'name',''),'^[[:space:]]+|[[:space:]]+$','','g');
    d:=regexp_replace(coalesce(p_payload->>'description',''),'^[[:space:]]+|[[:space:]]+$','','g');
    n:=regexp_replace(coalesce(p_payload->>'notice',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if char_length(value) not between 1 and 60 or char_length(d)>400 or char_length(n)>300 or value~'[[:cntrl:]]' then
      raise exception 'MOA_DETAIL_INVALID' using errcode='22023';
    end if;
    insert into metamon_lounge_internal.collecton_fixture_details(fixture,name,description,notice) values(f,value,d,n)
      on conflict(fixture) do update set name=excluded.name,description=excluded.description,notice=excluded.notice,updated_at=at_time;
    return jsonb_build_object('name',value,'description',d,'notice',n);
  end if;
  if p_action in ('add-reply','edit-reply','delete-reply') then
    thread_key:=(p_payload->>'thread')::uuid;
    reply_key:=(p_payload->>'id')::uuid;
    if thread_key is null or reply_key is null or not exists(select 1 from metamon_lounge_internal.collecton_inquiries where id=thread_key) then
      raise exception 'MOA_THREAD_MISSING' using errcode='P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('collecton.reply.'||thread_key::text,0));
    value:=regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if p_action<>'delete-reply' and char_length(value) not between 1 and 500 then
      raise exception 'MOA_BODY_INVALID' using errcode='22023';
    end if;
    case p_action
    when 'add-reply' then
      if not exists(select 1 from metamon_lounge_internal.collecton_inquiry_replies where id=reply_key and inquiry_id=thread_key) then
        if (select count(*) from metamon_lounge_internal.collecton_inquiry_replies where inquiry_id=thread_key)>=30 then
          raise exception 'MOA_REPLY_LIMIT' using errcode='P0001';
        end if;
        insert into metamon_lounge_internal.collecton_inquiry_replies(id,inquiry_id,body) values(reply_key,thread_key,value);
      end if;
    when 'edit-reply' then
      update metamon_lounge_internal.collecton_inquiry_replies set body=value,edited_at=at_time where id=reply_key and inquiry_id=thread_key;
      if not found then raise exception 'MOA_REPLY_MISSING' using errcode='P0001'; end if;
    when 'delete-reply' then
      delete from metamon_lounge_internal.collecton_inquiry_replies where id=reply_key and inquiry_id=thread_key;
      if not found then raise exception 'MOA_REPLY_MISSING' using errcode='P0001'; end if;
    end case;
    return jsonb_build_object('ok',true);
  end if;
  if p_action in ('threads','my-threads') then
    skip:=greatest(0,least(100000,coalesce((p_payload->>'offset')::int,0)));
    select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted_at desc,q.id desc),'[]'::jsonb) into result
    from (
      select i.id,coalesce(i.fixture_name,metamon_lounge_internal.collecton_fixture_default(i.fixture)) as fixture_name,
        i.body,i.submitted_at,left(coalesce(nullif(pr.nickname,''),'수집가'),40) as nickname,
        (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'created_at',r.created_at,'edited_at',r.edited_at)
         order by r.created_at,r.id),'[]'::jsonb) from metamon_lounge_internal.collecton_inquiry_replies r where r.inquiry_id=i.id) as replies
      from metamon_lounge_internal.collecton_inquiries i left join public.profiles pr on pr.user_id=i.author_id
      where p_action='threads' or i.author_id=me
      order by i.submitted_at desc,i.id desc offset skip limit 31
    ) q;
    return jsonb_build_object('items',result);
  end if;
  raise exception 'MOA_ACTION_INVALID' using errcode='22023';
end
$function$;
CREATE OR REPLACE FUNCTION metamon_lounge_internal.collecton_counter_run(p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid:=auth.uid();
  at_time timestamptz:=statement_timestamp();
  admin boolean;
  shop jsonb;
  posts jsonb;
  item metamon_lounge_internal.collecton_counter_posts%rowtype;
  post_id uuid;
  post_kind text;
  new_title text;
  new_body text;
  new_date date;
  image_mode text;
  t bytea;
  pic bytea;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'LOGIN_REQUIRED' using errcode='28000';
  end if;
  if p_action is null or p_action not in ('list','photo','save','delete')
      or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>750000 then
    raise exception 'MOA_COUNTER_INVALID' using errcode='22023';
  end if;
  if not exists (
    select 1 from metamon_lounge_internal.players p join metamon_lounge_internal.rooms r on r.slug=p.room
    where p.room='collecton-daerim' and p.account_id=me and p.last_seen>=at_time-interval '60 seconds'
      and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
  ) or exists(select 1 from metamon_lounge_internal.bans b where b.room='collecton-daerim' and b.account_id=me)
    then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
  admin:=public.is_funypin_admin() or exists(
    select 1 from metamon_lounge_internal.collecton_shop_admins a where a.account_id=me);
  if p_action in ('save','delete') and not admin then raise exception 'MOA_ADMIN_REQUIRED' using errcode='42501'; end if;

  if p_action<>'list' then
    post_id:=(p_payload->>'id')::uuid;
    if post_id is null then raise exception 'MOA_COUNTER_INVALID' using errcode='22023'; end if;
  end if;
  if p_action='photo' then
    select photo into pic from metamon_lounge_internal.collecton_counter_posts where id=post_id;
    if not found or pic is null then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
    return jsonb_build_object('photo',encode(pic,'base64'));
  end if;
  if p_action in ('save','delete') then
    perform pg_advisory_xact_lock(hashtextextended('collecton.counter.posts',0));
    select * into item from metamon_lounge_internal.collecton_counter_posts where id=post_id;
    if p_action='delete' then
      if not found then raise exception 'MOA_COUNTER_MISSING' using errcode='P0001'; end if;
      delete from metamon_lounge_internal.collecton_counter_posts where id=post_id;
    else
      post_kind:=p_payload->>'kind';
      new_title:=regexp_replace(coalesce(p_payload->>'title',''),'^[[:space:]]+|[[:space:]]+$','','g');
      new_body:=regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
      image_mode:=coalesce(p_payload->>'image_mode','keep');
      if post_kind is null or post_kind not in ('notice','event') or char_length(new_title) not between 1 and 80
        or new_title~'[[:cntrl:]]' or char_length(new_body)>800 or image_mode not in ('keep','replace','remove')
        or (item.id is not null and item.kind<>post_kind) then
        raise exception 'MOA_COUNTER_INVALID' using errcode='22023';
      end if;
      if post_kind='event' and nullif(p_payload->>'event_on','') is not null then
        if (p_payload->>'event_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
          raise exception 'MOA_COUNTER_INVALID' using errcode='22023';
        end if;
        new_date:=(p_payload->>'event_on')::date;
      end if;
      if item.id is null and (select count(*) from metamon_lounge_internal.collecton_counter_posts where kind=post_kind)>=20 then
        raise exception 'MOA_COUNTER_LIMIT' using errcode='P0001';
      end if;
      if image_mode='replace' then
        if not coalesce(length(p_payload->>'thumb') between 10 and 62208 and length(p_payload->>'photo') between 10 and 665600,false) then
          raise exception 'MOA_PHOTO_INVALID' using errcode='22023';
        end if;
        t:=decode(p_payload->>'thumb','base64');pic:=decode(p_payload->>'photo','base64');
        if octet_length(t) not between 10 and 46080 or octet_length(pic) not between 10 and 491520
           or substring(t from 1 for 3)<>decode('ffd8ff','hex') or substring(pic from 1 for 3)<>decode('ffd8ff','hex')
           or substring(t from octet_length(t)-1 for 2)<>decode('ffd9','hex')
           or substring(pic from octet_length(pic)-1 for 2)<>decode('ffd9','hex') then
          raise exception 'MOA_PHOTO_INVALID' using errcode='22023';
        end if;
      elsif image_mode='keep' then t:=item.thumb;pic:=item.photo; end if;
      insert into metamon_lounge_internal.collecton_counter_posts(id,kind,title,body,event_on,thumb,photo)
        values(post_id,post_kind,new_title,new_body,new_date,t,pic)
        on conflict(id) do update set title=excluded.title,body=excluded.body,event_on=excluded.event_on,
          thumb=excluded.thumb,photo=excluded.photo,updated_at=at_time;
    end if;
  end if;

  select jsonb_build_object('name',s.name,'address',s.address,'hours',s.hours_display,'closed',s.closed_display,
    'station',s.nearest_station,'walk_minutes',s.walk_minutes,'phone',s.phone,'instagram',s.instagram_url,
    'naver_map',s.naver_map_url,'google_map',s.google_map_url,
    'tcg',(select coalesce(jsonb_agg(t.name_ko order by t.sort_order,t.id),'[]'::jsonb)
      from public.shop_tcg st join public.tcg_types t on t.id=st.tcg_id where st.shop_id=s.id and st.status and t.is_active),
    'features',(select coalesce(jsonb_agg(f.name_ko order by f.sort_order,f.id),'[]'::jsonb)
      from public.shop_features sf join public.features f on f.id=sf.feature_id where sf.shop_id=s.id and sf.value and f.is_active))
  into shop from public.shops s where s.id='KR-SEO-004' and s.is_active;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'kind',q.kind,'title',q.title,'body',q.body,'event_on',q.event_on,
    'thumb',encode(q.thumb,'base64'),'created_at',q.created_at) order by q.created_at desc,q.id desc),'[]'::jsonb)
  into posts from metamon_lounge_internal.collecton_counter_posts q;
  return jsonb_build_object('admin',admin,'shop',shop,'posts',posts,'limit',20);
end
$function$;
revoke all on function metamon_lounge_internal.collecton_shop_run(text,text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.collecton_shop_run(text,text,jsonb) to authenticated;
revoke all on function metamon_lounge_internal.collecton_shop_extra(text,text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.collecton_shop_extra(text,text,jsonb) to authenticated;
revoke all on function metamon_lounge_internal.collecton_counter_run(text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.collecton_counter_run(text,jsonb) to authenticated;
create or replace function public.collecton_lounge_shop(p_action text,p_fixture text default null,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select case when p_action in ('details','set-details','threads','my-threads','add-reply','edit-reply','delete-reply')
  then metamon_lounge_internal.collecton_shop_extra(p_action,p_fixture,p_payload)
  else metamon_lounge_internal.collecton_shop_run(p_action,p_fixture,p_payload) end
$$;
revoke all on function public.collecton_lounge_shop(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.collecton_lounge_shop(text,text,jsonb) to authenticated;
create function public.collecton_lounge_counter(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select metamon_lounge_internal.collecton_counter_run(p_action,p_payload)
$$;
revoke all on function public.collecton_lounge_counter(text,jsonb) from public,anon,authenticated;
grant execute on function public.collecton_lounge_counter(text,jsonb) to authenticated;

create function metamon_lounge_internal.venue_trade_table(room_slug text,x integer,y integer)
returns integer language sql immutable strict set search_path='' as $$
  select case room_slug when 'moa-wangsimni' then metamon_lounge_internal.moa_trade_table(x,y)
    when 'collecton-daerim' then case when x between 295 and 705 and y between 157 and 423 then 1 end
  end
$$;
revoke all on function metamon_lounge_internal.venue_trade_table(text,integer,integer) from public,anon,authenticated;

create or replace function metamon_lounge_internal.in_same_trade_area(room_slug text,x1 integer,y1 integer,x2 integer,y2 integer)
returns boolean language sql immutable strict set search_path='' as $$
  select case when room_slug in ('moa-wangsimni','collecton-daerim')
    then coalesce(metamon_lounge_internal.venue_trade_table(room_slug,x1,y1)=metamon_lounge_internal.venue_trade_table(room_slug,x2,y2),false)
    else metamon_lounge_internal.at_table(x1,y1) and metamon_lounge_internal.at_table(x2,y2) end
$$;

do $patch$
declare source text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  needle text;
begin
  needle := $old$p_room='moa-wangsimni'$old$;
  if (length(source)-length(replace(source,needle,'')))/length(needle)<>17 then raise exception 'Unexpected lounge function version'; end if;
  source := replace(source,needle,$new$p_room in ('moa-wangsimni','collecton-daerim')$new$);
  needle := $old$metamon_lounge_internal.moa_trade_table(m.x,m.y)$old$;
  if (length(source)-length(replace(source,needle,'')))/length(needle)<>3 then raise exception 'Unexpected lounge function version'; end if;
  source := replace(source,needle,$new$metamon_lounge_internal.venue_trade_table(p_room,m.x,m.y)$new$);
  needle := $old$case when p_room='metamon-20261227' then 225 else 130 end$old$;
  if (length(source)-length(replace(source,needle,'')))/length(needle)<>1 then raise exception 'Unexpected lounge function version'; end if;
  source := replace(source,needle,$new$case p_room when 'metamon-20261227' then 225 when 'collecton-daerim' then 760 else 130 end$new$);
  needle := $old$case when p_room='metamon-20261227' then 475 else 150 end$old$;
  if (length(source)-length(replace(source,needle,'')))/length(needle)<>1 then raise exception 'Unexpected lounge function version'; end if;
  source := replace(source,needle,$new$case p_room when 'metamon-20261227' then 475 when 'collecton-daerim' then 555 else 150 end$new$);
  needle := $old$(select coalesce(jsonb_object_agg(fixture,name),'{}'::jsonb) from metamon_lounge_internal.moa_fixture_details)$old$;
  if (length(source)-length(replace(source,needle,'')))/length(needle)<>1 then raise exception 'Unexpected lounge function version'; end if;
  source := replace(source,needle,$new$case when p_room='collecton-daerim' then (select coalesce(jsonb_object_agg(fixture,name),'{}'::jsonb) from metamon_lounge_internal.collecton_fixture_details) else (select coalesce(jsonb_object_agg(fixture,name),'{}'::jsonb) from metamon_lounge_internal.moa_fixture_details) end$new$);
  execute source;
end
$patch$;

-- Room stores its own hashed invitation. Activate separately when frontend is ready.
insert into metamon_lounge_internal.rooms(slug,title,code_hash,opens_at,closes_at,enabled,capacity)
values ('collecton-daerim','대림 콜렉트ON',sha256(convert_to(gen_random_uuid()::text,'UTF8')),
  statement_timestamp(),statement_timestamp()+interval '7 days',false,24);
