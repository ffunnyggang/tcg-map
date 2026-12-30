do $m$
declare
 f text := pg_get_functiondef('metamon_lounge_internal.run(text,text,jsonb)'::regprocedure);
 vt text := pg_get_functiondef('metamon_lounge_internal.venue_trade_table(text,integer,integer)'::regprocedure);
 old_scope text := $$p_room in ('moa-wangsimni','collecton-daerim','funycard-shop')$$;
 new_scope text := $$p_room in ('moa-wangsimni','collecton-daerim','funycard-shop','trade-realtime-beta')$$;
 old_venue text := $$when 'collecton-daerim' then case when x between 295 and 705 and y between 157 and 423 then 1 end$$;
 new_venue text := $$when 'trade-realtime-beta' then case when metamon_lounge_internal.at_table(x,y) then 1 end
    when 'collecton-daerim' then case when x between 295 and 705 and y between 157 and 423 then 1 end$$;
 old_fixture text := $$'fixture_names',case when p_room='funycard-shop' then$$;
 new_fixture text := $$'fixture_names',case when p_room='trade-realtime-beta' then '{}'::jsonb when p_room='funycard-shop' then$$;
 old_return text := $$return jsonb_build_object('title',binder.title,'pages',items,'binder_id',binder.id,'revision',binder.updated_at)$$;
 new_return text := $$return jsonb_build_object('title',binder.title,'pages',items,'binder_id',binder.id,'revision',binder.updated_at)
      || case when p_room='trade-realtime-beta' then jsonb_build_object('pockets',binder.pockets,'description',binder.description,'cover_color',binder.cover_color,'cover',case when left(binder.cover,length(peer.account_id::text||'/'||binder.id::text||'/'))=peer.account_id::text||'/'||binder.id::text||'/' then binder.cover end) else '{}'::jsonb end$$;
begin
 if (length(f)-length(replace(f,old_scope,'')))/length(old_scope)<>17 then raise exception 'RUN_SCOPE_CHANGED'; end if;
 if (length(vt)-length(replace(vt,old_venue,'')))/length(old_venue)<>1 then raise exception 'VENUE_CHANGED'; end if;
 if (length(f)-length(replace(f,old_fixture,'')))/length(old_fixture)<>1 then raise exception 'FIXTURE_CHANGED'; end if;
 if (length(f)-length(replace(f,old_return,'')))/length(old_return)<>1 then raise exception 'VIEW_CHANGED'; end if;
 execute replace(vt,old_venue,new_venue);
 execute replace(replace(replace(f,old_scope,new_scope),old_fixture,new_fixture),old_return,new_return);
end $m$;