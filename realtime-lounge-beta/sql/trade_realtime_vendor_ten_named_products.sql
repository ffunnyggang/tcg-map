-- Realtime Trade Lounge only: ten photos and optional display titles.
alter table metamon_lounge_internal.trade_vendor_photos
 add column product_name text not null default '' check (char_length(product_name)<=50 and product_name !~ '[[:cntrl:]]');
do $change$
declare d text; k text; v text; i integer;
 keys text[]:=array[$a$>=9 then raise exception 'PHOTO_LIMIT'$a$,$a$'limit',9,'photos'$a$,$a$if p_action='set' then$a$,$a$removed_at=now(),thumb=null,photo=null$a$,$a$jsonb_build_object('id',id,'thumb'$a$];
 vals text[]:=array[$a$>=10 then raise exception 'PHOTO_LIMIT'$a$,$a$'limit',10,'photos'$a$,$a$if p_action='set' then
    -- All metadata edits stay inside the existing booth permission and row lock.
    if p_payload ? 'photo_names' then
      if jsonb_typeof(p_payload->'photo_names') is distinct from 'object' then raise exception 'BAD_PHOTO_NAME'; end if;
      if (select count(*) from jsonb_each(p_payload->'photo_names'))>10 then raise exception 'BAD_PHOTO_NAME'; end if;
      if exists(
        select 1 from jsonb_each(p_payload->'photo_names') e
        where jsonb_typeof(e.value)<>'string' or char_length(btrim(e.value#>>'{}'))>50 or (e.value#>>'{}') ~ '[[:cntrl:]]'
          or not exists(select 1 from metamon_lounge_internal.trade_vendor_photos q where q.booth=p_booth and q.removed_at is null and q.id::text=e.key)
      ) then raise exception 'BAD_PHOTO_NAME'; end if;
      update metamon_lounge_internal.trade_vendor_photos q set product_name=btrim(e.value#>>'{}')
      from jsonb_each(p_payload->'photo_names') e where q.booth=p_booth and q.removed_at is null and q.id::text=e.key;
    end if;$a$,$a$removed_at=now(),thumb=null,photo=null,product_name=''$a$,$a$jsonb_build_object('id',id,'name',product_name,'thumb'$a$];
begin
 select pg_get_functiondef('metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure) into d;
 for i in 1..array_length(keys,1) loop
   k:=keys[i];v:=vals[i];if length(d)-length(replace(d,k,''))<>length(k) then raise exception 'Expected vendor marker % not found exactly once',i; end if;
   d:=replace(d,k,v);
 end loop;
 execute d;
end $change$;