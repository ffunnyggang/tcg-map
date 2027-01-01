-- One private board for the FUNY Card Show only. Does not touch TALK or seller listings.
set local lock_timeout='4s';
create table metamon_lounge_internal.trade_board_publishers (
  account_id uuid primary key references auth.users(id) on delete cascade
);
create table metamon_lounge_internal.trade_board_posts (
  id uuid primary key,
  author_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check(kind in ('notice','sell','buy')),
  title text not null check(char_length(title) between 1 and 80),
  body text not null check(char_length(body) between 1 and 2000),
  price bigint check(price between 0 and 999999999999),
  kakao text check(length(kakao)<=160 and kakao ~ '^https://open[.]kakao[.]com/o/[A-Za-z0-9_-]+/?$'),
  thumb bytea check(octet_length(thumb) between 10 and 46080),
  photos bytea[] not null default '{}' check(cardinality(photos)<=3),
  done boolean not null default false,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  constraint board_valid_category check(
    (kind='notice' and price is null and kakao is null and not done) or
    (kind in ('sell','buy') and price is not null and kakao is not null and cardinality(photos)>=1)),
  constraint board_cover check((thumb is null)=(cardinality(photos)=0))
);
create index trade_board_recent on metamon_lounge_internal.trade_board_posts(kind,created_at desc,id desc);
create index trade_board_author on metamon_lounge_internal.trade_board_posts(author_id,created_at desc);
alter table metamon_lounge_internal.trade_board_posts enable row level security;
alter table metamon_lounge_internal.trade_board_publishers enable row level security;
revoke all on metamon_lounge_internal.trade_board_posts,metamon_lounge_internal.trade_board_publishers from public,anon,authenticated;
-- At install, set the transaction-local funypin.show_board_publishers setting to the
-- two approved, exact display names (JSON array). The public repository and the
-- web bundle do not carry the production list. Only immutable account IDs persist.
do $accounts$
declare n int;
  members jsonb:=current_setting('funypin.show_board_publishers',true)::jsonb;
begin
  if jsonb_typeof(members) is distinct from 'array' or jsonb_array_length(members)<>2 then
    raise exception 'BOARD_PUBLISHERS_REQUIRED';
  end if;
  insert into metamon_lounge_internal.trade_board_publishers(account_id)
  select p.user_id from public.profiles p join auth.users u on u.id=p.user_id
  where p.nickname in (select jsonb_array_elements_text(members)) and u.deleted_at is null and (u.banned_until is null or u.banned_until<now());
  get diagnostics n=row_count;
  if n<>2 or (select count(distinct nickname) from public.profiles p join metamon_lounge_internal.trade_board_publishers a on p.user_id=a.account_id)<>2
    then raise exception 'BOARD_PUBLISHERS_NOT_UNIQUE'; end if;
end
$accounts$;
create function metamon_lounge_internal.trade_board_run(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $board$
declare
  me uuid:=auth.uid(); room_key constant text:='trade-realtime-beta';
  publisher boolean; category text; pid uuid; cursor_at timestamptz; cursor_id uuid;
  old_post metamon_lounge_internal.trade_board_posts%rowtype;
  headline text; content text; amount bigint; contact text;
  img jsonb; raw text; bytes bytea; cover bytea; pics bytea[]:='{}';
  result jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'LOGIN_REQUIRED'; end if;
  if not exists(select 1 from metamon_lounge_internal.rooms where slug=room_key and enabled and now()>=opens_at and now()<closes_at)
     then raise exception 'ROOM_CLOSED'; end if;
  if exists(select 1 from metamon_lounge_internal.bans where room=room_key and account_id=me)
     then raise exception 'ACCESS_DENIED'; end if;
  if not exists(select 1 from metamon_lounge_internal.players where room=room_key and account_id=me and last_seen>=now()-interval '60 seconds')
     then raise exception 'REJOIN_REQUIRED'; end if;
  if p_action is null or p_action not in ('list','detail','create','update','status','delete')
    or jsonb_typeof(p_payload) is distinct from 'object'
    or pg_column_size(p_payload)>(case when p_action in ('create','update') then 2100000 else 2048 end) then raise exception 'BAD_REQUEST'; end if;
  publisher:=exists(select 1 from metamon_lounge_internal.trade_board_publishers where account_id=me);
  category:=p_payload->>'kind';
  if category is null or category not in ('notice','sell','buy') then raise exception 'BAD_CATEGORY'; end if;
  if p_action='list' then
    if p_payload ? 'before' then
      cursor_id:=(p_payload->>'before')::uuid;
      select p.created_at into cursor_at from metamon_lounge_internal.trade_board_posts p where p.id=cursor_id and p.kind=category;
      if not found then raise exception 'STALE_PAGE'; end if;
    end if;
    -- Keep contacts and full images out of search pages. The 13th row is only a next-page indicator.
    with feed as (
      select p.id,p.title,p.created_at,p.author_id=me as mine,p.price,p.done,p.thumb,
        coalesce(nullif(btrim(pr.nickname),''),'수집가') as nickname
      from metamon_lounge_internal.trade_board_posts p left join public.profiles pr on pr.user_id=p.author_id
      where p.kind=category and (cursor_at is null or (p.created_at,p.id)<(cursor_at,cursor_id))
        and not exists(select 1 from metamon_lounge_internal.bans b where b.room=room_key and b.account_id=p.author_id)
        and not exists(select 1 from public.community_user_blocks x where (x.blocker_user_id=me and x.blocked_user_id=p.author_id) or (x.blocked_user_id=me and x.blocker_user_id=p.author_id))
        and not exists(select 1 from public.market_user_blocks x where (x.blocker_user_id=me and x.blocked_user_id=p.author_id) or (x.blocked_user_id=me and x.blocker_user_id=p.author_id))
      order by p.created_at desc,p.id desc limit 13
    ), page as (select * from feed order by created_at desc,id desc limit 12)
    select jsonb_build_object('can_notice',publisher,'has_more',(select count(*)>12 from feed),
      'posts',coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'created_at',created_at,'mine',mine,
        'nickname',nickname,'price',price,'done',done,'thumb','data:image/jpeg;base64,'||replace(encode(thumb,'base64'),chr(10),''))
        order by created_at desc,id desc),'[]'::jsonb)) into result from page;
    return result;
  end if;
  if coalesce(p_payload->>'id','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then raise exception 'BAD_REQUEST'; end if;
  pid:=(p_payload->>'id')::uuid;
  if p_action='detail' then
    select jsonb_build_object('id',p.id,'kind',p.kind,'title',p.title,'body',p.body,'price',p.price,
      'nickname',coalesce(nullif(btrim(pr.nickname),''),'수집가'),'kakao',case when p.done and p.author_id<>me then null else p.kakao end,
      'created_at',p.created_at,'mine',p.author_id=me,'done',p.done,'revision',p.revision,
      'thumb','data:image/jpeg;base64,'||replace(encode(p.thumb,'base64'),chr(10),''),
      'photos',coalesce((select jsonb_agg('data:image/jpeg;base64,'||replace(encode(i,'base64'),chr(10),'') order by ordinal)
        from unnest(p.photos) with ordinality as a(i,ordinal)),'[]'::jsonb))
    into result from metamon_lounge_internal.trade_board_posts p left join public.profiles pr on pr.user_id=p.author_id
    where p.id=pid and p.kind=category
      and not exists(select 1 from metamon_lounge_internal.bans b where b.room=room_key and b.account_id=p.author_id)
      and not exists(select 1 from public.community_user_blocks x where (x.blocker_user_id=me and x.blocked_user_id=p.author_id) or (x.blocked_user_id=me and x.blocker_user_id=p.author_id))
      and not exists(select 1 from public.market_user_blocks x where (x.blocker_user_id=me and x.blocked_user_id=p.author_id) or (x.blocked_user_id=me and x.blocker_user_id=p.author_id));
    if not found then raise exception 'POST_NOT_FOUND'; end if;
    return result;
  end if;
  -- This is an independent event board. Both regular participants and booth
  -- managers can trade here. Neither role automatically grants notice access.
  if category='notice' and not publisher then raise exception 'NOTICE_ONLY'; end if;
  if p_action<>'create' then
    select * into old_post from metamon_lounge_internal.trade_board_posts p
      where p.id=pid and p.author_id=me and p.kind=category for update;
    if not found then raise exception 'POST_NOT_FOUND'; end if;
    if old_post.revision::text is distinct from (p_payload->>'revision') then raise exception 'POST_CHANGED'; end if;
    if p_action='delete' then
      delete from metamon_lounge_internal.trade_board_posts where id=pid and author_id=me;
      return jsonb_build_object('id',pid);
    elsif p_action='status' then
      if category='notice' or jsonb_typeof(p_payload->'done') is distinct from 'boolean' then raise exception 'BAD_REQUEST'; end if;
      update metamon_lounge_internal.trade_board_posts set done=(p_payload->>'done')::boolean,revision=revision+1 where id=pid and author_id=me;
      return jsonb_build_object('id',pid);
    end if;
  end if;
  headline:=regexp_replace(p_payload->>'title','^[[:space:]]+|[[:space:]]+$','','g');
  content:=regexp_replace(p_payload->>'body','^[[:space:]]+|[[:space:]]+$','','g');
  if jsonb_typeof(p_payload->'title') is distinct from 'string' or char_length(headline) not between 1 and 80 or headline ~ '[[:cntrl:]]'
    or jsonb_typeof(p_payload->'body') is distinct from 'string' or char_length(content) not between 1 and 2000 then raise exception 'BAD_TEXT'; end if;
  if category<>'notice' then
    if jsonb_typeof(p_payload->'price') is distinct from 'number' or (p_payload->>'price') !~ '^[0-9]{1,12}$' then raise exception 'BAD_PRICE'; end if;
    amount:=(p_payload->>'price')::bigint;
    contact:=btrim(p_payload->>'kakao');
    if jsonb_typeof(p_payload->'kakao') is distinct from 'string' or char_length(contact)>160
       or contact !~ '^https://open[.]kakao[.]com/o/[A-Za-z0-9_-]+/?$' then raise exception 'BAD_KAKAO'; end if;
  end if;
  if jsonb_typeof(p_payload->'photos') is distinct from 'array' then raise exception 'BAD_PHOTOS'; end if;
  if jsonb_array_length(p_payload->'photos')>3 or (category<>'notice' and jsonb_array_length(p_payload->'photos')=0) then raise exception 'BAD_PHOTOS'; end if;
  if jsonb_array_length(p_payload->'photos')>0 then
    for img in select value from jsonb_array_elements(jsonb_build_array(p_payload->'thumb')||(p_payload->'photos')) with ordinality as a(value,num) order by num loop
      if jsonb_typeof(img) is distinct from 'string' then raise exception 'BAD_PHOTOS'; end if;
      raw:=img#>>'{}';
      if length(raw)>(case when cover is null then 61440 else 655360 end) or raw !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'BAD_PHOTOS'; end if;
      begin bytes:=decode(substr(raw,24),'base64'); exception when others then raise exception 'BAD_PHOTOS'; end;
      if octet_length(bytes)<10 or substring(bytes from 1 for 3)<>decode('ffd8ff','hex') or substring(bytes from octet_length(bytes)-1 for 2)<>decode('ffd9','hex') then raise exception 'BAD_PHOTOS'; end if;
      if cover is null then cover:=bytes; else pics:=array_append(pics,bytes); end if;
    end loop;
  end if;
  if p_action='create' then
    -- Serialize repeat taps by one member without locking the room or the realtime player row.
    perform pg_advisory_xact_lock(hashtextextended('show-board:'||me::text,0));
    if exists(select 1 from metamon_lounge_internal.trade_board_posts where author_id=me and kind=category and id<>pid and created_at>now()-interval '5 seconds')
      then raise exception 'POST_TOO_SOON'; end if;
    -- Reusing the same random client request ID cannot produce a second post.
    insert into metamon_lounge_internal.trade_board_posts(id,author_id,kind,title,body,price,kakao,thumb,photos)
      values(pid,me,category,headline,content,amount,contact,cover,pics) on conflict(id) do nothing;
    if not found and not exists(select 1 from metamon_lounge_internal.trade_board_posts where id=pid and author_id=me and kind=category) then raise exception 'BAD_REQUEST'; end if;
  else
    update metamon_lounge_internal.trade_board_posts set title=headline,body=content,price=amount,kakao=contact,
      thumb=cover,photos=pics,revision=revision+1 where id=pid and author_id=me;
  end if;
  return jsonb_build_object('id',pid);
end
$board$;
revoke all on function metamon_lounge_internal.trade_board_run(text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.trade_board_run(text,jsonb) to authenticated;
create function public.trade_lounge_board(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $wrapper$
  select metamon_lounge_internal.trade_board_run(p_action,p_payload)
$wrapper$;
revoke all on function public.trade_lounge_board(text,jsonb) from public,anon,authenticated;
grant execute on function public.trade_lounge_board(text,jsonb) to authenticated;
notify pgrst,'reload schema';
