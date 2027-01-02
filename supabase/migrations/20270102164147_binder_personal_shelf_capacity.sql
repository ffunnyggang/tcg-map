-- The shelf is independent from TALK publications and lounge sharing.
-- Exceptions are provisioned separately by user_id, never by public display name.
create schema if not exists private;
create table private.binder_capacity_overrides (
  user_id uuid primary key references auth.users(id) on delete cascade,
  max_binders integer not null check (max_binders between 4 and 10)
);
alter table private.binder_capacity_overrides enable row level security;
revoke all on private.binder_capacity_overrides from public, anon, authenticated;

-- A caller can read only their own scalar capacity. No list or write API.
create function public.my_binder_limit() returns integer
language sql stable security definer set search_path = ''
as $quota$
  select coalesce((
    select b.max_binders from private.binder_capacity_overrides b
    where b.user_id = (select auth.uid())
  ), 3);
$quota$;
revoke all on function public.my_binder_limit() from public, anon, authenticated;
grant execute on function public.my_binder_limit() to authenticated;

-- Retain the existing invoker, row ownership, content checks and advisory lock.
-- Do not replace a newer validator with a stale definition.
do $migration$
declare
  f text := pg_catalog.pg_get_functiondef('public.binder_validate_draft()'::regprocedure);
  old_guard constant text := $before$if (select count(*) from public.binders where user_id=new.user_id)>=3 then raise exception 'BINDER_LIMIT'; end if;$before$;
  new_guard constant text := $after$if (select count(*) from public.binders where user_id=new.user_id)>=public.my_binder_limit() then
    raise exception 'BINDER_LIMIT' using detail=public.my_binder_limit()::text;
  end if;$after$;
begin
  if pg_catalog.strpos(f, old_guard)=0 or pg_catalog.strpos(f,'pg_advisory_xact_lock')=0 then
    raise exception 'Review current binder validator before changing its capacity check';
  end if;
  execute pg_catalog.replace(f,old_guard,new_guard);
end;
$migration$;
notify pgrst, 'reload schema';
