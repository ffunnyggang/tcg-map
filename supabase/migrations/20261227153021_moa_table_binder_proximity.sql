-- Coordinates match the six numbered approaches in moa-lounge.js.
create or replace function metamon_lounge_internal.moa_trade_table(px integer, py integer)
returns integer language sql immutable strict set search_path = '' as $moa$
  select t.id from (values (1,315,195), (2,315,302), (3,541,195), (4,541,302), (5,765,195), (6,765,302)) as t(id,cx,cy)
  where abs(px - t.cx) <= 91 and abs(py - t.cy) <= 61
  order by (px - t.cx)^2 + (py - t.cy)^2, t.id
  limit 1
$moa$;

create or replace function metamon_lounge_internal.in_same_trade_area(room_slug text, x1 integer, y1 integer, x2 integer, y2 integer)
returns boolean language sql immutable strict set search_path = '' as $moa$
  select case when room_slug = 'moa-wangsimni'
    then coalesce(metamon_lounge_internal.moa_trade_table(x1,y1) = metamon_lounge_internal.moa_trade_table(x2,y2), false)
    else metamon_lounge_internal.at_table(x1,y1) and metamon_lounge_internal.at_table(x2,y2) end
$moa$;
revoke all on function metamon_lounge_internal.moa_trade_table(integer,integer) from public, anon, authenticated;
revoke all on function metamon_lounge_internal.in_same_trade_area(text,integer,integer,integer,integer) from public, anon, authenticated;

-- Apply narrow edits to the existing room RPC. Abort atomically on source drift.
do $upgrade$
declare
  source text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
  pattern text;
begin
  pattern := $patch$metamon_lounge_internal.at_table(m.x,m.y) and metamon_lounge_internal.at_table(p.x,p.y)$patch$;
  if (length(source) - length(replace(source, pattern, ''))) / length(pattern) <> 2 then
    raise exception 'Unexpected metamon_lounge_internal.run definition';
  end if;
  source := replace(source, pattern, $patch$metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,p.x,p.y)$patch$);
  pattern := $patch$if not metamon_lounge_internal.at_table(m.x,m.y) then raise exception 'TABLE_REQUIRED'; end if;$patch$;
  if (length(source) - length(replace(source, pattern, ''))) / length(pattern) <> 1 then
    raise exception 'Unexpected metamon_lounge_internal.run definition';
  end if;
  source := replace(source, pattern, $patch$if not metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,m.x,m.y) then raise exception 'TABLE_REQUIRED'; end if;$patch$);
  pattern := $patch$and metamon_lounge_internal.at_table(x,y);$patch$;
  if (length(source) - length(replace(source, pattern, ''))) / length(pattern) <> 1 then
    raise exception 'Unexpected metamon_lounge_internal.run definition';
  end if;
  source := replace(source, pattern, $patch$and metamon_lounge_internal.in_same_trade_area(p_room,m.x,m.y,x,y);$patch$);
  pattern := $patch$if p_payload->>'binder_id' is not null then$patch$;
  if (length(source) - length(replace(source, pattern, ''))) / length(pattern) <> 1 then
    raise exception 'Unexpected metamon_lounge_internal.run definition';
  end if;
  source := replace(source, pattern, $patch$if p_payload->>'binder_id' is not null then
      if p_room='moa-wangsimni' and metamon_lounge_internal.moa_trade_table(m.x,m.y) is null then
        raise exception 'TABLE_REQUIRED';
      end if;$patch$);
  pattern := $patch$y=greatest(22,least(578,(p_payload->>'y')::int)),last_seen=at_time$patch$;
  if (length(source) - length(replace(source, pattern, ''))) / length(pattern) <> 1 then
    raise exception 'Unexpected metamon_lounge_internal.run definition';
  end if;
  source := replace(source, pattern, $patch$y=greatest(22,least(578,(p_payload->>'y')::int)),last_seen=at_time,
      shared_binder=case when p_room='moa-wangsimni' and not metamon_lounge_internal.in_same_trade_area(
        p_room,m.x,m.y,greatest(18,least(982,(p_payload->>'x')::int)),greatest(22,least(578,(p_payload->>'y')::int)))
        then null else m.shared_binder end$patch$);
  execute source;
end
$upgrade$;
