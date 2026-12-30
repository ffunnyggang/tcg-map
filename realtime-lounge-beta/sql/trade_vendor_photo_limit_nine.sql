-- Increase only realtime trade beta booth photo cap from 8 to 9.
do $change$
declare d text; a text:='>=8 then raise exception ''PHOTO_LIMIT'''; b text:='''limit'',8,''photos''';
begin
 select pg_get_functiondef('metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure) into d;
 if (length(d)-length(replace(d,a,'')))<>length(a) or (length(d)-length(replace(d,b,'')))<>length(b) then raise exception 'Expected vendor limit markers not found exactly once'; end if;
 execute replace(replace(d,a,'>=9 then raise exception ''PHOTO_LIMIT'''),b,'''limit'',9,''photos''');
end $change$;