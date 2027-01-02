-- Run only after provisioning exceptions. Abort if any existing binder
-- would be stranded. No content, publication, or revision is rewritten.
do $migration$
declare
  f text := pg_catalog.pg_get_functiondef('public.binder_validate_draft()'::regprocedure);
  old_guard constant text := $before$if jsonb_typeof(new.pages)<>'array' or jsonb_array_length(new.pages)>60 then raise exception 'PAGE_LIMIT'; end if;$before$;
  new_guard constant text := $after$if jsonb_typeof(new.pages) is distinct from 'array'
    or jsonb_array_length(new.pages)>public.my_binder_page_limit(new.id) then
    raise exception 'PAGE_LIMIT' using detail=public.my_binder_page_limit(new.id)::text;
  end if;$after$;
begin
  if pg_catalog.strpos(f,old_guard)=0 or pg_catalog.strpos(f,'public.my_binder_limit()')=0
    or pg_catalog.strpos(f,'pg_advisory_xact_lock')=0 then
    raise exception 'Review current binder validator before changing page limits';
  end if;
  lock table public.binders in share row exclusive mode nowait;
  if exists (
    select 1 from public.binders b
    left join private.binder_page_overrides o on b.user_id=o.user_id
      and (o.binder_id is null or o.binder_id=b.id)
    where jsonb_array_length(b.pages)>coalesce(o.max_pages,30)
  ) then
    raise exception 'Provision missing page exceptions for existing binders first';
  end if;
  execute pg_catalog.replace(f,old_guard,new_guard);
end;
$migration$;
