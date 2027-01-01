-- FUNY Card Show: only explicitly addressed hall messages have a room-wide history.
-- Preserve all old audiences (including cached trade clients). No message backfill.
do $change$
declare
  send_fn text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  read_fn text := pg_get_functiondef('metamon_lounge_internal.trade_chat_run(text,jsonb)'::regprocedure);
  old_send text := $q$if coalesce(p_payload->>'scope','nearby') not in ('nearby','trade')$q$;
  old_bubble text := $q$chat_scope=case when p_room='trade-realtime-beta' then coalesce(p_payload->>'scope','nearby') else 'nearby' end$q$;
  old_read text := $q$if scope_key not in ('nearby','trade')$q$;
  old_range text := $q$and ((scope_key='nearby'$q$;
  old_report text := $q$or not ((report_msg.scope='nearby'$q$;
begin
  perform set_config('lock_timeout','3s',true);
  if (length(send_fn)-length(replace(send_fn,old_send,'')))<>length(old_send)
    or (length(send_fn)-length(replace(send_fn,old_bubble,'')))<>length(old_bubble)
    or (length(read_fn)-length(replace(read_fn,old_read,'')))<>length(old_read)
    or (length(read_fn)-length(replace(read_fn,old_range,'')))<>length(old_range)
    or (length(read_fn)-length(replace(read_fn,old_report,'')))<>length(old_report)
    or strpos(read_fn,'where c.scope=scope_key and c.sent_at')=0
    or strpos(read_fn,'and not metamon_lounge_internal.blocked(me,c.author_id)')=0
    or strpos(send_fn,$q$values(me,m.actor_id,coalesce(p_payload->>'scope','nearby')$q$)=0
    or strpos(send_fn,$q$p.chat_scope='nearby'$q$)=0 then
    raise exception 'CHECK_CHAT_SOURCES';
  end if;
  alter table metamon_lounge_internal.trade_chat_messages
    drop constraint trade_chat_messages_scope_check,
    add constraint trade_chat_messages_scope_check check (scope in ('nearby','trade','hall'));
  send_fn:=replace(send_fn,old_send,$q$if coalesce(p_payload->>'scope','nearby') not in ('nearby','trade','hall')$q$);
  -- Balloons and history have separate audiences. Never set players.chat_scope to hall.
  send_fn:=replace(send_fn,old_bubble,$q$chat_scope=case when p_room='trade-realtime-beta' and p_payload->>'scope'='trade' then 'trade' else 'nearby' end$q$);
  read_fn:=replace(read_fn,old_read,$q$if scope_key not in ('nearby','trade','hall')$q$);
  read_fn:=replace(read_fn,old_range,$q$and (scope_key='hall' or (scope_key='nearby'$q$);
  read_fn:=replace(read_fn,old_report,$q$or not (report_msg.scope='hall' or (report_msg.scope='nearby'$q$);
  execute send_fn;
  execute read_fn;
end $change$;
