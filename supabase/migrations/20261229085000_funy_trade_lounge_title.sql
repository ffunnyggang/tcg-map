-- Keep the existing room identity, sessions, invite settings and binder zone.
update metamon_lounge_internal.rooms
set title = '퍼니핀 트레이드 라운지'
where slug = 'metamon-20261227' and title is distinct from '퍼니핀 트레이드 라운지';
