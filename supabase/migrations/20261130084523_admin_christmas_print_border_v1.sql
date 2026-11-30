create function public.admin_christmas_print_border_v1(p_variant text)
returns text
language sql stable security definer
set search_path = ''
as $function$
  select pg_catalog.convert_from(a.asset,'UTF8')
  from private.overlay_edition_draft_assets_v1 a
  where a.edition_id='christmas-extended-art-v1'
    and p_variant in ('01-evergreen','02-red-velvet','03-frosted-silver','04-candy-cane')
    and a.variant=p_variant and a.layout='bleed' and a.media_type='image/svg+xml'
$function$;
revoke all on function public.admin_christmas_print_border_v1(text) from public, anon, authenticated;
grant execute on function public.admin_christmas_print_border_v1(text) to service_role;
