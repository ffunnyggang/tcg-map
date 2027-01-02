-- Page caps are independent of shelf size, publication and trade settings.
-- Provision by stable account id before enabling the new validator. A non-null
-- binder_id applies only to that particular book and expires on deletion.
create table private.binder_page_overrides (
  user_id uuid primary key references auth.users(id) on delete cascade,
  binder_id uuid unique references public.binders(id) on delete cascade,
  max_pages integer not null check (max_pages between 31 and 60)
);
alter table private.binder_page_overrides enable row level security;
revoke all on private.binder_page_overrides from public, anon, authenticated;

-- Never accept a caller-supplied owner or expose other users' limits.
create function public.my_binder_page_limit(p_binder_id uuid)
returns integer language sql stable security definer set search_path = ''
as $quota$
  select coalesce((
    select o.max_pages from private.binder_page_overrides o
    where o.user_id = (select auth.uid())
      and (o.binder_id is null or o.binder_id = p_binder_id)
  ), 30);
$quota$;
revoke all on function public.my_binder_page_limit(uuid) from public, anon, authenticated;
grant execute on function public.my_binder_page_limit(uuid) to authenticated;
notify pgrst, 'reload schema';
