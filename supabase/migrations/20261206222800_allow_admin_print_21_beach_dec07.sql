-- Add only the new admin print asset reference; preserve every prior case.
do $f$
declare
  t constant regclass := 'private.overlay_admin_print_ja_full_bleed_nov25_v1'::regclass;
  n constant text := 'overlay_admin_print_ja_full_bleed_nov25_v1_reference_id_check';
  old_expr text;
begin
  select pg_get_expr(conbin,conrelid) into strict old_expr from pg_constraint where conrelid=t and conname=n and contype='c';
  if position('m6a-ja-037-dec07' in old_expr)=0 then
    execute format('alter table %s drop constraint %I, add constraint %I check ((%s) or reference_id=%L)', t,n,n,old_expr,'m6a-ja-037-dec07');
  end if;
end $f$;
