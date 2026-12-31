-- A booth links to a publication, never to the owner's private draft or its image bytes.
-- All operations use the existing authenticated trade_lounge_vendor entry point.
create table metamon_lounge_internal.trade_vendor_binders (
  booth text not null references metamon_lounge_internal.trade_vendor_booths(booth) on delete cascade,
  binder_id uuid not null references public.binder_publications(id) on delete cascade,
  added_by uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default clock_timestamp(),
  primary key (booth,binder_id)
);
create index trade_vendor_binders_publication_idx on metamon_lounge_internal.trade_vendor_binders (binder_id);
create index trade_vendor_binders_owner_idx on metamon_lounge_internal.trade_vendor_binders (added_by);
alter table metamon_lounge_internal.trade_vendor_binders enable row level security;
revoke all on metamon_lounge_internal.trade_vendor_binders from public, anon, authenticated;

-- Only valid, published images, scoped to the corresponding owner/binder directory.
-- Respect viewer blocks even when called inside the vendor security definer.
create view metamon_lounge_internal.trade_vendor_publications with (security_invoker=true) as
select pub.id,pub.user_id,pub.title,pub.description,pub.pockets,pub.cover_color,
       pub.is_listed,pub.published_at,pub.updated_at,
       case when starts_with(pub.cover,base.dir) and strpos(pub.cover,'..')=0 then pub.cover end as cover,
       valid.pages
from public.binder_publications pub
cross join lateral (select pub.user_id::text||'/'||pub.id::text||'/' as dir) base
cross join lateral (
  select jsonb_agg(jsonb_build_object('id',j.page->>'id','path',j.page->>'path') order by j.pos) as pages
  from jsonb_array_elements(pub.pages) with ordinality j(page,pos)
  where starts_with(j.page->>'path',base.dir) and length(j.page->>'path')>length(base.dir)
    and strpos(j.page->>'path','..')=0
) valid
where pub.is_public and not pub.hidden and valid.pages is not null
and not exists (select 1 from public.community_user_blocks bl
  where (bl.blocker_user_id=auth.uid() and bl.blocked_user_id=pub.user_id)
     or (bl.blocked_user_id=auth.uid() and bl.blocker_user_id=pub.user_id))
and not exists (select 1 from metamon_lounge_internal.bans bn
  where bn.room='trade-realtime-beta' and bn.account_id=pub.user_id);

-- Recheck the assigning owner's current booth or platform role even when offline.
create view metamon_lounge_internal.trade_vendor_showcase with (security_invoker=true) as
select link.booth,link.added_at,pub.*
from metamon_lounge_internal.trade_vendor_binders link
join metamon_lounge_internal.trade_vendor_publications pub
  on pub.id=link.binder_id and pub.user_id=link.added_by
where exists (select 1 from metamon_lounge_internal.trade_vendor_admins va
              where va.booth=link.booth and va.account_id=link.added_by)
   or exists (select 1 from auth.users au join public.admin_accounts aa on aa.email=lower(au.email)
              where au.id=link.added_by and aa.is_active);
revoke all on metamon_lounge_internal.trade_vendor_publications, metamon_lounge_internal.trade_vendor_showcase
  from public, anon, authenticated;

-- Retain the existing membership, admin, image and metadata checks, including the booth lock.
do $migration$
declare
  body text:=pg_get_functiondef('metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure);
  attach_actions text:=$ops$
  if p_action='binder-mine' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',q.id,'title',q.title,'color',q.cover_color,'count',jsonb_array_length(q.pages),
      'listed',q.is_listed,'linked',exists(select 1 from metamon_lounge_internal.trade_vendor_binders l
                       where l.booth=p_booth and l.binder_id=q.id)
      ) order by q.published_at desc,q.id),'[]'::jsonb)
    into binder_items from metamon_lounge_internal.trade_vendor_publications q where q.user_id=me;
    return jsonb_build_object('booth',p_booth,'binders',binder_items);
  elsif p_action='binder-link' then
    if jsonb_typeof(p_payload->'ids') is distinct from 'array' or pg_column_size(p_payload)>4096 then
      raise exception 'BAD_REQUEST';
    end if;
    if jsonb_array_length(p_payload->'ids') not between 1 and 30 then raise exception 'BAD_REQUEST'; end if;
    -- One invalid or unowned ID rejects the entire selection. Repeated submissions are idempotent.
    for selected_id in select jsonb_array_elements_text(p_payload->'ids') loop
      if selected_id is null or selected_id !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
        then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
      if not exists(select 1 from metamon_lounge_internal.trade_vendor_publications q
                    where q.id=selected_id::uuid and q.user_id=me)
        then raise exception 'BINDER_NOT_ELIGIBLE'; end if;
      insert into metamon_lounge_internal.trade_vendor_binders(booth,binder_id,added_by)
        values(p_booth,selected_id::uuid,me) on conflict (booth,binder_id) do nothing;
    end loop;
  elsif p_action='binder-unlink' then
    delete from metamon_lounge_internal.trade_vendor_binders l
    where l.booth=p_booth and l.binder_id::text=p_payload->>'id';
    if not found then raise exception 'BINDER_UNAVAILABLE'; end if;
  end if;

  -- Never include image paths or page bodies in the booth's list response.
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,'title',q.title,'color',q.cover_color,'count',jsonb_array_length(q.pages),
    'revision',q.updated_at) order by q.added_at,q.id),'[]'::jsonb)
  into binder_items from metamon_lounge_internal.trade_vendor_showcase q where q.booth=p_booth;
  if p_action='binder-view' then
    select jsonb_build_object('binder_id',q.id,'title',q.title,'pages',q.pages,'cover',q.cover,
      'description',q.description,'pockets',q.pockets,'cover_color',q.cover_color,
      'revision',q.updated_at,'binders',binder_items)
    into items from metamon_lounge_internal.trade_vendor_showcase q
    where q.booth=p_booth and q.id::text=p_payload->>'id';
    if not found then raise exception 'BINDER_UNAVAILABLE'; end if;
    return items;
  elsif p_action in ('binder-list','binder-link','binder-unlink') then
    return jsonb_build_object('booth',p_booth,'binders',binder_items);
  end if;
$ops$;
  marker text:='  select coalesce(jsonb_agg(jsonb_build_object(''id'',id,''name'',product_name,';
begin
  if strpos(body,'binder-link')<>0 or strpos(body,marker)=0
     or strpos(body,'  items jsonb;')=0 or strpos(body,'''photos'',items)')=0
     or strpos(body,'if p_action not in (''detail'',''photo'',''set'',''upload'',''remove'')')=0
     or strpos(body,'if p_action in (''set'',''upload'',''remove'') and not staff')=0
     or strpos(body,'if p_action in (''set'',''upload'',''remove'') then')=0
   then raise exception 'Unexpected trade_vendor_run version'; end if;
  body:=replace(body,'  items jsonb;','  items jsonb; binder_items jsonb; selected_id text;');
  body:=replace(body,'if p_action not in (''detail'',''photo'',''set'',''upload'',''remove'')',
    'if p_action is null or p_action not in (''detail'',''photo'',''set'',''upload'',''remove'',''binder-mine'',''binder-link'',''binder-unlink'',''binder-view'',''binder-list'')');
  body:=replace(body,'if p_action in (''set'',''upload'',''remove'') and not staff',
    'if p_action in (''set'',''upload'',''remove'',''binder-mine'',''binder-link'',''binder-unlink'') and staff is not true');
  body:=replace(body,'if p_action in (''set'',''upload'',''remove'') then',
    'if p_action in (''set'',''upload'',''remove'',''binder-link'',''binder-unlink'') then');
  body:=replace(body,marker,attach_actions||marker);
  body:=replace(body,'''photos'',items)','''photos'',items,''binders'',binder_items)');
  execute body;
end $migration$;
