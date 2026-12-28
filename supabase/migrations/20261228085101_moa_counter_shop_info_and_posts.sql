-- Only the MOA counter is extended; shop records remain the source of public business details.
create table metamon_lounge_internal.moa_counter_posts (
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
create index moa_counter_kind_created_idx on metamon_lounge_internal.moa_counter_posts(kind,created_at desc,id desc);
alter table metamon_lounge_internal.moa_counter_posts enable row level security;
revoke all on table metamon_lounge_internal.moa_counter_posts from public,anon,authenticated;

create function metamon_lounge_internal.moa_counter_run(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  at_time timestamptz:=statement_timestamp();
  admin boolean;
  shop jsonb;
  posts jsonb;
  item metamon_lounge_internal.moa_counter_posts%rowtype;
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
    where p.room='moa-wangsimni' and p.account_id=me and p.last_seen>=at_time-interval '60 seconds'
      and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
  ) or exists(select 1 from metamon_lounge_internal.bans b where b.room='moa-wangsimni' and b.account_id=me)
    then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
  admin:=public.is_funypin_admin() or exists(
    select 1 from metamon_lounge_internal.moa_shop_admins a where a.account_id=me);
  if p_action in ('save','delete') and not admin then raise exception 'MOA_ADMIN_REQUIRED' using errcode='42501'; end if;

  if p_action<>'list' then
    post_id:=(p_payload->>'id')::uuid;
    if post_id is null then raise exception 'MOA_COUNTER_INVALID' using errcode='22023'; end if;
  end if;
  if p_action='photo' then
    select photo into pic from metamon_lounge_internal.moa_counter_posts where id=post_id;
    if not found or pic is null then raise exception 'MOA_PHOTO_MISSING' using errcode='P0001'; end if;
    return jsonb_build_object('photo',encode(pic,'base64'));
  end if;
  if p_action in ('save','delete') then
    perform pg_advisory_xact_lock(hashtextextended('moa.counter.posts',0));
    select * into item from metamon_lounge_internal.moa_counter_posts where id=post_id;
    if p_action='delete' then
      if not found then raise exception 'MOA_COUNTER_MISSING' using errcode='P0001'; end if;
      delete from metamon_lounge_internal.moa_counter_posts where id=post_id;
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
      if item.id is null and (select count(*) from metamon_lounge_internal.moa_counter_posts where kind=post_kind)>=20 then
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
      insert into metamon_lounge_internal.moa_counter_posts(id,kind,title,body,event_on,thumb,photo)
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
  into shop from public.shops s where s.id='KR-SEO-007' and s.is_active;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'kind',q.kind,'title',q.title,'body',q.body,'event_on',q.event_on,
    'thumb',encode(q.thumb,'base64'),'created_at',q.created_at) order by q.created_at desc,q.id desc),'[]'::jsonb)
  into posts from metamon_lounge_internal.moa_counter_posts q;
  return jsonb_build_object('admin',admin,'shop',shop,'posts',posts,'limit',20);
end
$$;
revoke all on function metamon_lounge_internal.moa_counter_run(text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.moa_counter_run(text,jsonb) to authenticated;

create function public.moa_lounge_counter(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select metamon_lounge_internal.moa_counter_run(p_action,p_payload)
$$;
revoke all on function public.moa_lounge_counter(text,jsonb) from public,anon,authenticated;
grant execute on function public.moa_lounge_counter(text,jsonb) to authenticated;
