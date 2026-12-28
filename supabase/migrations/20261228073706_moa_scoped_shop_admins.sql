-- MOA delegates gallery/inquiry management without granting FUNY PIN-wide privileges.
create table metamon_lounge_internal.moa_shop_admins (
  account_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table metamon_lounge_internal.moa_shop_admins enable row level security;
revoke all on table metamon_lounge_internal.moa_shop_admins from public, anon, authenticated;

do $migration$
declare
  definition text := pg_get_functiondef('metamon_lounge_internal.moa_shop_run(text,text,jsonb)'::regprocedure);
  old_check text := 'admin := public.is_funypin_admin();';
begin
  if array_length(string_to_array(definition, old_check),1) is distinct from 2 then
    raise exception 'Unexpected MOA admin authorization definition';
  end if;
  execute replace(definition, old_check,
    'admin := public.is_funypin_admin() or exists (select 1 from metamon_lounge_internal.moa_shop_admins a where a.account_id=me);');
end
$migration$;
