-- FUNY Card Show: the assigned social-login nicknames are not chosen names.
-- Compare against this account's two possible defaults, not a prefix.
-- Do not touch profile rows here, the cooldown trigger or other lounges.
set local lock_timeout='4s';
-- A receipt is only created for an actual cooldown exception, never for
-- normal nickname setup. One per account, removed on account deletion.
create table metamon_lounge_internal.trade_show_name_claims (
  account_id uuid primary key references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now()
);
alter table metamon_lounge_internal.trade_show_name_claims enable row level security;
revoke all on table metamon_lounge_internal.trade_show_name_claims from public, anon, authenticated;

do $patch$
declare src text;
begin
  select pg_get_functiondef(oid) into strict src from pg_proc
  where oid='metamon_lounge_internal.run(text,text,jsonb)'::regprocedure
    and md5(prosrc)='f6268097c6cffd832872363ec58a3180';

  src:=replace(src,$old$  avatar_colors_input jsonb;
begin$old$,$new$  avatar_colors_input jsonb;
  assigned_names text[] := '{}'::text[];
begin
  if p_room='trade-realtime-beta' and p_action in ('entry','join','resume') then
    -- Match public.handle_new_user_profile, including the collision fallback.
    assigned_names := array['FUNY회원'||upper(right(me::text,4)),
                            'FUNY회원'||upper(right(me::text,6))];
  end if;$new$);

  -- Cached clients also need to show the existing inline nickname field.
  src:=replace(src,$old$'nickname',nullif(btrim(pr.nickname),''),'avatar_url',pr.avatar_url$old$,
    $new$'nickname',case when btrim(pr.nickname)=any(assigned_names) then null
                     else nullif(btrim(pr.nickname),'') end,'avatar_url',pr.avatar_url$new$);

  -- Identical condition for new joins and session resumes.
  src:=replace(src,$old$pr.user_id=me and nullif(btrim(pr.nickname),'') is not null$old$,
    $new$pr.user_id=me and nullif(btrim(pr.nickname),'') is not null
        and not (btrim(pr.nickname)=any(assigned_names))$new$);

  src:=replace(src,$old$    -- Register once, in the same transaction as the player. Never rename
    -- an existing profile or change its image, including concurrent joins.$old$,
    $new$    -- Claim only an absent or assigned name, atomically with admission.
    -- Never overwrite an already chosen name or another profile field.$new$);

  src:=replace(src,$old$      if p_payload->>'nickname_for' is distinct from me::text then$old$,
    $new$      if p_room='trade-realtime-beta' and btrim(p_payload->>'initial_nickname') ~* '^FUNY회원[0-9A-F]{4}([0-9A-F]{2})?$' then
        raise exception 'NICKNAME_INVALID';
      end if;
      if p_payload->>'nickname_for' is distinct from me::text then$new$);
  src:=replace(src,$old$        insert into public.profiles as pr (user_id,nickname,nickname_changed_at,updated_at)$old$,
    $new$        -- One-time exception only for the owner's exact assigned name at
        -- the show. Take the profile lock after all admission checks. The
        -- regular trigger starts a fresh 30-day period on the upsert below.
        -- A duplicate, error or failed join rolls back both updates and claim.
        if p_room='trade-realtime-beta' and exists (
          select from public.profiles pr where pr.user_id=me
            and btrim(pr.nickname)=any(assigned_names)
            and pr.nickname_changed_at>now()-interval '30 days'
          for update
        ) then
          insert into metamon_lounge_internal.trade_show_name_claims(account_id)
            values(me) on conflict (account_id) do nothing;
          if not found then raise exception 'NICKNAME_CHANGE_COOLDOWN'; end if;
          update public.profiles pr set nickname_changed_at=null
            where pr.user_id=me and btrim(pr.nickname)=any(assigned_names);
        end if;
        insert into public.profiles as pr (user_id,nickname,nickname_changed_at,updated_at)$new$);
  src:=replace(src,$old$        where nullif(btrim(pr.nickname),'') is null;$old$,
    $new$        where nullif(btrim(pr.nickname),'') is null
           or btrim(pr.nickname)=any(assigned_names);$new$);
  if (select count(*) from regexp_matches(src,'any\(assigned_names\)','g')) <> 6
     or strpos(src,'assigned_names := array')=0 or strpos(src,'^FUNY회원[0-9A-F]')=0 then
    raise exception 'unexpected card show nickname checks';
  end if;
  if strpos(src,'trade_show_name_claims(account_id)')=0 or
     (select md5(prosrc) from pg_proc where oid='public.enforce_profile_nickname_cooldown()'::regprocedure)
       is distinct from 'cd962d7fd4fcc5ef0763438be2778796' then
    raise exception 'unexpected profile nickname trigger';
  end if;
  execute src;
end;
$patch$;