-- Venue-specific catalog details and private replies. No other lounge is changed.
create table metamon_lounge_internal.moa_fixture_details (
  fixture text primary key check (fixture in ('rack-box','rack-bevel','rack-n1','rack-n2','rack-e1','rack-e2','rack-e3','rack-entry','cashier')),
  name text not null check (char_length(name) between 1 and 60),
  description text not null check (char_length(description)<=400),
  notice text not null check (char_length(notice)<=300),
  updated_at timestamptz not null default now()
);
alter table metamon_lounge_internal.moa_inquiries add column fixture_name text check (char_length(fixture_name) between 1 and 60);

create table metamon_lounge_internal.moa_inquiry_replies (
  id uuid primary key,
  inquiry_id uuid not null references metamon_lounge_internal.moa_inquiries(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index moa_inquiry_replies_thread_idx on metamon_lounge_internal.moa_inquiry_replies(inquiry_id,created_at,id);
alter table metamon_lounge_internal.moa_fixture_details enable row level security;
alter table metamon_lounge_internal.moa_inquiry_replies enable row level security;
revoke all on table metamon_lounge_internal.moa_fixture_details, metamon_lounge_internal.moa_inquiry_replies from public,anon,authenticated;

create function metamon_lounge_internal.moa_fixture_default(f text)
returns text language sql immutable set search_path='' as $$
  select case f when 'rack-box' then '박스 제품 진열장' when 'rack-bevel' then '싱글카드 진열장 1'
    when 'rack-n1' then '싱글카드 진열장 2' when 'rack-n2' then '싱글카드 진열장 3'
    when 'rack-e1' then '싱글카드 진열장 4' when 'rack-e2' then '위탁 진열장 1'
    when 'rack-e3' then '위탁 진열장 2' when 'rack-entry' then '싱글카드 진열장 5'
    when 'rack-binder' then '바인더 모음' when 'cashier' then '카운터' else '매장 문의' end
$$;
revoke all on function metamon_lounge_internal.moa_fixture_default(text) from public,anon,authenticated;

create function metamon_lounge_internal.moa_snapshot_fixture_name()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.fixture='rack-binder' then raise exception 'MOA_FIXTURE_INVALID' using errcode='22023'; end if;
  new.fixture_name := coalesce((select d.name from metamon_lounge_internal.moa_fixture_details d where d.fixture=new.fixture),
    metamon_lounge_internal.moa_fixture_default(new.fixture));
  return new;
end
$$;
revoke all on function metamon_lounge_internal.moa_snapshot_fixture_name() from public,anon,authenticated;
create trigger moa_snapshot_fixture_name before insert on metamon_lounge_internal.moa_inquiries
for each row execute function metamon_lounge_internal.moa_snapshot_fixture_name();

-- Prevent old clients from using the retired fixture without deleting any past photos or inquiries.
do $patch$
declare
  definition text:=pg_get_functiondef('metamon_lounge_internal.moa_shop_run(text,text,jsonb)'::regprocedure);
  needle text:=',''rack-binder''';
begin
  if array_length(string_to_array(definition,needle),1) is distinct from 2 then
    raise exception 'Unexpected MOA fixture allowlist';
  end if;
  execute replace(definition,needle,'');
end
$patch$;

create function metamon_lounge_internal.moa_shop_extra(p_action text,p_fixture text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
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
  admin := public.is_funypin_admin() or exists(select 1 from metamon_lounge_internal.moa_shop_admins a where a.account_id=me);
  if p_action in ('set-details','threads','add-reply','edit-reply','delete-reply') and not admin then
    raise exception 'MOA_ADMIN_REQUIRED' using errcode='42501';
  end if;
  if p_action in ('details','set-details') then
    if not exists(
      select 1 from metamon_lounge_internal.players p join metamon_lounge_internal.rooms r on r.slug=p.room
      where p.room='moa-wangsimni' and p.account_id=me and p.last_seen>=at_time-interval '60 seconds'
        and r.enabled and r.opens_at<=at_time and r.closes_at>at_time
    ) then raise exception 'MOA_SESSION_REQUIRED' using errcode='42501'; end if;
    if p_action='details' then
      select coalesce(jsonb_object_agg(fixture,jsonb_build_object('name',name,'description',description,'notice',notice)),'{}'::jsonb)
        into result from metamon_lounge_internal.moa_fixture_details;
      return result;
    end if;
    if f is null or f not in ('rack-box','rack-bevel','rack-n1','rack-n2','rack-e1','rack-e2','rack-e3','rack-entry','cashier') then
      raise exception 'MOA_FIXTURE_INVALID' using errcode='22023';
    end if;
    value:=regexp_replace(coalesce(p_payload->>'name',''),'^[[:space:]]+|[[:space:]]+$','','g');
    d:=regexp_replace(coalesce(p_payload->>'description',''),'^[[:space:]]+|[[:space:]]+$','','g');
    n:=regexp_replace(coalesce(p_payload->>'notice',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if char_length(value) not between 1 and 60 or char_length(d)>400 or char_length(n)>300 or value~'[[:cntrl:]]' then
      raise exception 'MOA_DETAIL_INVALID' using errcode='22023';
    end if;
    insert into metamon_lounge_internal.moa_fixture_details(fixture,name,description,notice) values(f,value,d,n)
      on conflict(fixture) do update set name=excluded.name,description=excluded.description,notice=excluded.notice,updated_at=at_time;
    return jsonb_build_object('name',value,'description',d,'notice',n);
  end if;
  if p_action in ('add-reply','edit-reply','delete-reply') then
    thread_key:=(p_payload->>'thread')::uuid;
    reply_key:=(p_payload->>'id')::uuid;
    if thread_key is null or reply_key is null or not exists(select 1 from metamon_lounge_internal.moa_inquiries where id=thread_key) then
      raise exception 'MOA_THREAD_MISSING' using errcode='P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('moa.reply.'||thread_key::text,0));
    value:=regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
    if p_action<>'delete-reply' and char_length(value) not between 1 and 500 then
      raise exception 'MOA_BODY_INVALID' using errcode='22023';
    end if;
    case p_action
    when 'add-reply' then
      if not exists(select 1 from metamon_lounge_internal.moa_inquiry_replies where id=reply_key and inquiry_id=thread_key) then
        if (select count(*) from metamon_lounge_internal.moa_inquiry_replies where inquiry_id=thread_key)>=30 then
          raise exception 'MOA_REPLY_LIMIT' using errcode='P0001';
        end if;
        insert into metamon_lounge_internal.moa_inquiry_replies(id,inquiry_id,body) values(reply_key,thread_key,value);
      end if;
    when 'edit-reply' then
      update metamon_lounge_internal.moa_inquiry_replies set body=value,edited_at=at_time where id=reply_key and inquiry_id=thread_key;
      if not found then raise exception 'MOA_REPLY_MISSING' using errcode='P0001'; end if;
    when 'delete-reply' then
      delete from metamon_lounge_internal.moa_inquiry_replies where id=reply_key and inquiry_id=thread_key;
      if not found then raise exception 'MOA_REPLY_MISSING' using errcode='P0001'; end if;
    end case;
    return jsonb_build_object('ok',true);
  end if;
  if p_action in ('threads','my-threads') then
    skip:=greatest(0,least(100000,coalesce((p_payload->>'offset')::int,0)));
    select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted_at desc,q.id desc),'[]'::jsonb) into result
    from (
      select i.id,coalesce(i.fixture_name,metamon_lounge_internal.moa_fixture_default(i.fixture)) as fixture_name,
        i.body,i.submitted_at,left(coalesce(nullif(pr.nickname,''),'수집가'),40) as nickname,
        (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'created_at',r.created_at,'edited_at',r.edited_at)
         order by r.created_at,r.id),'[]'::jsonb) from metamon_lounge_internal.moa_inquiry_replies r where r.inquiry_id=i.id) as replies
      from metamon_lounge_internal.moa_inquiries i left join public.profiles pr on pr.user_id=i.author_id
      where p_action='threads' or i.author_id=me
      order by i.submitted_at desc,i.id desc offset skip limit 31
    ) q;
    return jsonb_build_object('items',result);
  end if;
  raise exception 'MOA_ACTION_INVALID' using errcode='22023';
end
$$;
revoke all on function metamon_lounge_internal.moa_shop_extra(text,text,jsonb) from public,anon,authenticated;
grant execute on function metamon_lounge_internal.moa_shop_extra(text,text,jsonb) to authenticated;

create or replace function public.moa_lounge_shop(p_action text,p_fixture text default null,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select case when p_action in ('details','set-details','threads','my-threads','add-reply','edit-reply','delete-reply')
  then metamon_lounge_internal.moa_shop_extra(p_action,p_fixture,p_payload)
  else metamon_lounge_internal.moa_shop_run(p_action,p_fixture,p_payload) end
$$;
revoke all on function public.moa_lounge_shop(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.moa_lounge_shop(text,text,jsonb) to authenticated;
