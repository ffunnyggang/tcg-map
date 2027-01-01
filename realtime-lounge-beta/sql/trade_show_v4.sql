-- FUNY Card Show V4; apply transactionally. Do not touch existing booth records or roles.
set local lock_timeout = '4s';
alter table metamon_lounge_internal.trade_vendor_booths
 add constraint trade_vendor_booths_seven check(booth in ('01','02','03','04','05','06','07'));
alter table metamon_lounge_internal.trade_vendor_booths drop constraint trade_vendor_booths_booth_check;
alter table metamon_lounge_internal.trade_vendor_booths rename constraint trade_vendor_booths_seven to trade_vendor_booths_booth_check;
insert into metamon_lounge_internal.trade_vendor_booths(booth,name,description,website,kakao)
 values ('07','용산골드카드','','','') on conflict (booth) do nothing;

-- Project the nearby-chat range back onto the expanded floor. This is an extra
-- restriction on the existing radius, not an alternative way to get messages.
create function metamon_lounge_internal.show_near(ax integer,ay integer,bx integer,by_ integer)
returns boolean language sql immutable strict parallel safe set search_path='' as $near$
  select
    ((case when ax<380 then 380+(ax-380)*480.0/232 when ax>760 then 760+(ax-760)*420.0/220 else ax end) -
     (case when bx<380 then 380+(bx-380)*480.0/232 when bx>760 then 760+(bx-760)*420.0/220 else bx end))^2
   +((case when ay<290 then 290+(ay-290)*260.0/190 when ay>530 then 530+(ay-530)*98.0/38 else ay end) -
     (case when by_<290 then 290+(by_-290)*260.0/190 when by_>530 then 530+(by_-530)*98.0/38 else by_ end))^2 <= 180^2
$near$;
revoke all on function metamon_lounge_internal.show_near(integer,integer,integer,integer) from public,anon,authenticated;

do $v4$
declare
  fn regprocedure;
  sql_text text;
begin
  fn := 'metamon_lounge_internal.trade_vendor_run(text,text,jsonb)'::regprocedure;
  select pg_get_functiondef(oid) into strict sql_text from pg_proc where oid=fn and md5(prosrc)='e0733873334ce78e6058d1ffb5992213';
  sql_text:=replace(sql_text,$old$p_booth not in ('01','02','03','04','05','06')$old$,$new$p_booth not in ('01','02','03','04','05','06','07')$new$);
  execute sql_text;
  fn := 'metamon_lounge_internal.run(text,text,jsonb)'::regprocedure;
  select pg_get_functiondef(oid) into strict sql_text from pg_proc where oid=fn and md5(prosrc)='968d7ed488e14f6173f5d6cd0af36077';
  sql_text:=replace(sql_text,$old$case p_room when 'metamon-20261227' then 225$old$,$new$case p_room when 'trade-realtime-beta' then 341 when 'metamon-20261227' then 225$new$);
  sql_text:=replace(sql_text,$old$case p_room when 'metamon-20261227' then 475$old$,$new$case p_room when 'trade-realtime-beta' then 542 when 'metamon-20261227' then 475$new$);
  sql_text:=replace(sql_text,$old$set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors,$old$,$new$set avatar=excluded.avatar,last_seen=excluded.last_seen,avatar_colors=excluded.avatar_colors,
        x=case when p_room='trade-realtime-beta' then excluded.x else players.x end,
        y=case when p_room='trade-realtime-beta' then excluded.y else players.y end,$new$);
  sql_text:=replace(sql_text,$old$((p.chat_x-m.x)^2+(p.chat_y-m.y)^2)<=180^2 and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2$old$,$new$((p.chat_x-m.x)^2+(p.chat_y-m.y)^2)<=180^2 and ((p.x-m.x)^2+(p.y-m.y)^2)<=180^2 and (p_room<>'trade-realtime-beta' or (metamon_lounge_internal.show_near(p.chat_x,p.chat_y,m.x,m.y) and metamon_lounge_internal.show_near(p.x,p.y,m.x,m.y)))$new$);
  execute sql_text;
  fn := 'metamon_lounge_internal.trade_chat_run(text,jsonb)'::regprocedure;
  select pg_get_functiondef(oid) into strict sql_text from pg_proc where oid=fn and md5(prosrc)='e0f277849f26990fe26552ec787bed12';
  sql_text:=replace(sql_text,$old$((c.x-m.x)^2+(c.y-m.y)^2)<=180^2$old$,$new$(((c.x-m.x)^2+(c.y-m.y)^2)<=180^2 and metamon_lounge_internal.show_near(c.x,c.y,m.x,m.y))$new$);
  sql_text:=replace(sql_text,$old$((p.x-m.x)^2+(p.y-m.y)^2)<=180^2$old$,$new$(((p.x-m.x)^2+(p.y-m.y)^2)<=180^2 and metamon_lounge_internal.show_near(p.x,p.y,m.x,m.y))$new$);
  sql_text:=replace(sql_text,$old$((report_msg.x-m.x)^2+(report_msg.y-m.y)^2)<=180^2$old$,$new$(((report_msg.x-m.x)^2+(report_msg.y-m.y)^2)<=180^2 and metamon_lounge_internal.show_near(report_msg.x,report_msg.y,m.x,m.y))$new$);
  execute sql_text;
end
$v4$;
