-- Display-only stand-ins. Host assignment never grants booth permissions.
-- Resolve approved nicknames once when provisioning the private roster;
-- account IDs and names are never sent in the NPC payload.
set local lock_timeout = '4s';
create table metamon_lounge_internal.trade_show_hosts (
  booth text primary key references metamon_lounge_internal.trade_vendor_booths(booth) on delete cascade
    check (booth in ('01','02','03','04','05','06')),
  account_id uuid not null unique references auth.users(id) on delete cascade
);
alter table metamon_lounge_internal.trade_show_hosts enable row level security;
revoke all on table metamon_lounge_internal.trade_show_hosts from public, anon, authenticated;

do $patch$
declare src text;
begin
  select pg_get_functiondef(oid) into strict src from pg_proc
    where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure
      and md5(prosrc)='c59d454328c3b0c80c9caa6fae93edf5';

  -- Only after all membership checks; reuse the same 18s presence boundary as people.
  -- Never add NPCs to players, capacity, presence, chat or sharing.
  src:=replace(src,$old$'bubbles',bubbles,'shared_binder',m.shared_binder)$old$,
    $new$'bubbles',bubbles,'shared_binder',m.shared_binder)
    || case when p_room='trade-realtime-beta' then jsonb_build_object(
      'booth_hosts',coalesce((
        select jsonb_object_agg(h.booth,jsonb_build_object(
          'avatar',coalesce(ap.avatar,3212),
          'colors',coalesce(ap.avatar_colors,'{}'::jsonb)))
        from metamon_lounge_internal.trade_show_hosts h
        left join metamon_lounge_internal.avatar_preferences ap
          on ap.room=p_room and ap.account_id=h.account_id
        where h.account_id<>me
          and not exists(select 1 from metamon_lounge_internal.players active
            where active.room=p_room and active.account_id=h.account_id and active.last_seen>=active_from)
          and not exists(select 1 from metamon_lounge_internal.bans banned
            where banned.room=p_room and banned.account_id=h.account_id)
          and not metamon_lounge_internal.blocked(me,h.account_id)
      ),'{}'::jsonb)) else '{}'::jsonb end$new$);
  if strpos(src,'from metamon_lounge_internal.trade_show_hosts h')=0 then
    raise exception 'unexpected card show response';
  end if;
  execute src;
end;
$patch$;