-- Same 180-unit nearby chat distance, using the moved rug's hall coordinates.
-- No changes to membership, shared-table wire boundaries or stored positions.
set local lock_timeout='4s';
do $check$
begin
 if not exists(select 1 from pg_proc where oid='metamon_lounge_internal.show_near(integer,integer,integer,integer)'::regprocedure
    and md5(prosrc)='83321c93ebb6ae63620edf7a9f9fb40a') then
   raise exception 'SHOW_MAP_VERSION_CHANGED';
 end if;
end
$check$;
create or replace function metamon_lounge_internal.show_near(ax integer,ay integer,bx integer,by_ integer)
returns boolean language sql immutable strict parallel safe set search_path='' as $near$
  select
    ((case when ax<=341 then 300+(ax-341)*400.0/193 when ax<380 then 300+(ax-341)*151.0/38 when ax>760 then 832+(ax-760)*348.0/220 else ax+72 end) -
     (case when bx<=341 then 300+(bx-341)*400.0/193 when bx<380 then 300+(bx-341)*151.0/38 when bx>760 then 832+(bx-760)*348.0/220 else bx+72 end))^2
   +((case when ay<290 then 290+(ay-290)*260.0/190 when ay>530 then 530+(ay-530)*98.0/38 else ay end) -
     (case when by_<290 then 290+(by_-290)*260.0/190 when by_>530 then 530+(by_-530)*98.0/38 else by_ end))^2 <= 180^2
$near$;
revoke all on function metamon_lounge_internal.show_near(integer,integer,integer,integer) from public,anon,authenticated;
