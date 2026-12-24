-- Keep legacy codes readable for clients already in the room.
-- New studio uses 2 body variants, 5 style x 4 color for each of three parts.
begin;
alter table metamon_lounge_internal.players drop constraint players_avatar_check,
  add constraint players_avatar_check check (avatar between 0 and 18211);
alter table metamon_lounge_internal.avatar_preferences drop constraint avatar_preferences_avatar_check,
  add constraint avatar_preferences_avatar_check check (avatar between 768 and 18211);
do $migration$
declare
  def text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
begin
  if strpos(def,'a > 2211')=0 or strpos(def,'a not between 768 and 2211')=0
    or strpos(def,'772+floor(random()*1440)::int')=0 or strpos(def,'[0-9]{0,3}')=0
    or strpos(def,'[0-9]{3,4}')=0 then raise exception 'Unexpected lounge avatar definition'; end if;
  def := replace(def,'a > 2211','a > 18211');
  def := replace(def,'a not between 768 and 2211','a not between 768 and 18211');
  def := replace(def,'772+floor(random()*1440)::int','2212+floor(random()*16000)::int');
  def := replace(def,'[0-9]{0,3}','[0-9]{0,4}');
  def := replace(def,'[0-9]{3,4}','[0-9]{3,5}');
  execute def;
end
$migration$;
commit;
