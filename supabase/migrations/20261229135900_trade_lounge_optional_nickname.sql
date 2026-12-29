-- Permit signed-in invitees without a profile nickname in the repurposed Trade Lounge.
-- Patch only the two Trade Lounge nickname checks, preserving other venue/auth logic.
do $migration$
declare
  src text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  gate constant text := $gate$    if p_room='metamon-20261227' and not exists (
      select 1 from public.profiles where user_id=me and nullif(btrim(nickname),'') is not null
    ) then raise exception 'NICKNAME_REQUIRED'; end if;
$gate$;
  old_label constant text := $label$nullif(pr.nickname,'')$label$;
begin
  if (length(src)-length(replace(src,gate,''))) <> length(gate)*2
     or (length(src)-length(replace(src,old_label,''))) <> length(old_label) then
    raise exception 'Unexpected lounge function; review nickname migration';
  end if;
  execute replace(replace(src,gate,''),old_label,$label$nullif(case when p_room='metamon-20261227' then btrim(pr.nickname) else pr.nickname end,'')$label$);
end
$migration$;
