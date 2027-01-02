-- Display current profile nicknames, not booth names or account IDs.
-- Leave membership, presence, block and ban predicates unchanged.
set local lock_timeout='4s';
do $patch$
declare src text;
begin
  select pg_get_functiondef(oid) into strict src from pg_proc
  where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure
    and md5(prosrc)='8117b420f2778608ccccb1879abe968e';

  src:=replace(src,$old$select jsonb_object_agg(h.booth,jsonb_build_object(
          'avatar',coalesce(ap.avatar,3212),$old$,
    $new$select jsonb_object_agg(h.booth,jsonb_build_object(
          'name',left(nullif(btrim(hp.nickname),''),20),
          'avatar',coalesce(ap.avatar,3212),$new$);
  src:=replace(src,$old$from metamon_lounge_internal.trade_show_hosts h
        left join metamon_lounge_internal.avatar_preferences ap$old$,
    $new$from metamon_lounge_internal.trade_show_hosts h
        join public.profiles hp on hp.user_id=h.account_id
        left join metamon_lounge_internal.avatar_preferences ap$new$);
  if strpos(src,'btrim(hp.nickname)')=0 or strpos(src,'hp.user_id=h.account_id')=0 then
    raise exception 'unexpected host lookup';
  end if;
  execute src;
end;
$patch$;