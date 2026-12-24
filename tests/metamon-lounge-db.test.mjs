import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const a='77a00000-0000-4000-8000-000000000001', b='77a00000-0000-4000-8000-000000000002', c='77a00000-0000-4000-8000-000000000003', book='77b00000-0000-4000-8000-000000000001', code='staging-only-fixture-001';
const room='metamon-20261227';
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create table public.binders(id uuid primary key,user_id uuid);
create table public.binder_publications(id uuid primary key, user_id uuid,title text,pages jsonb,is_public bool,hidden bool,published_at timestamptz,updated_at timestamptz);
create table public.profiles(user_id uuid primary key,nickname text,avatar_url text);
create table public.community_user_blocks(blocker_user_id uuid,blocked_user_id uuid);
insert into auth.users values ('${a}'),('${b}'),('${c}');
insert into public.profiles(user_id,nickname) values ('${a}','테스터 A'),('${b}','테스터 B');
insert into public.binders values ('${book}','${b}');
insert into public.binder_publications values ('${book}','${b}','샘플 바인더',
'[{"id":"good","path":"${b}/${book}/sample.jpg"},{"id":"foreign","path":"${a}/${book}/private.jpg"}]',
true,false,now(),now());
`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261223060407_metamon_lounge.sql',import.meta.url),'utf8'));
await db.exec(readFileSync(new URL('../supabase/migrations/20261224063500_metamon_avatar_palette.sql',import.meta.url),'utf8'));
await db.exec(readFileSync(new URL('../supabase/migrations/20261224072300_metamon_modular_avatar.sql',import.meta.url),'utf8'));
async function admin(sql,params){await db.exec('reset role');return db.query(sql,params);}
async function rpc(user,action,payload={},anon=false){
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[user,anon?'{"is_anonymous":true}':'{}']);
  await db.exec('set role authenticated');
  const {rows}=await db.query('select public.metamon_lounge($1,$2,$3) as data',[room,action,JSON.stringify(payload)]);
  return rows[0].data;
}
const move=async(user,x,y)=>{
  await admin("update metamon_lounge_internal.players set last_seen=now()-interval '1 second' where account_id=$1",[user]);
  return rpc(user,'sync',{x,y});
};
await assert.rejects(rpc(a,'join',{code,avatar:1}),/ROOM_CLOSED/);
await admin("insert into metamon_lounge_internal.rooms values ($1,'stage',sha256(convert_to($2,'UTF8')),now()-interval '1 hour',now()+interval '1 hour',true,2)",[room,code]);
await admin("update public.profiles set avatar_url='https://lounge.example/test.png' where user_id=$1",[a]);
const before=await admin("select enabled,opens_at,closes_at,encode(code_hash,'hex') as invite from metamon_lounge_internal.rooms where slug=$1",[room]);
await db.exec(readFileSync(new URL('../supabase/migrations/20261224075200_metamon_entry_lobby.sql',import.meta.url),'utf8'));
const after=await admin("select enabled,opens_at,closes_at,encode(code_hash,'hex') as invite from metamon_lounge_internal.rooms where slug=$1",[room]);
assert.deepEqual(after.rows,before.rows);
const entry=await rpc(a,'entry');
assert.equal(entry.capacity,100);assert.equal(entry.count,0);assert.ok(entry.avatar>=772&&entry.avatar<=2211);
assert.equal(entry.profile.nickname,'테스터 A');assert.equal(entry.profile.avatar_url,'https://lounge.example/test.png');
assert.equal((await rpc(a,'entry')).avatar,entry.avatar);
assert.equal((await rpc(c,'entry')).profile,null);
await assert.rejects(rpc(c,'join',{code,avatar:772}),/NICKNAME_REQUIRED/);
await assert.rejects(rpc(a,'entry',{},true),/LOGIN_REQUIRED/);
await assert.rejects(rpc(a,'save_avatar',{avatar:9999}),/BAD_AVATAR/);
await rpc(a,'save_avatar',{avatar:2211});
assert.equal((await rpc(a,'entry')).avatar,2211);
await admin('select 1');
await db.exec(readFileSync(new URL('../supabase/migrations/20261224081200_metamon_avatar_studio.sql',import.meta.url),'utf8'));
assert.equal((await rpc(a,'entry')).avatar,2211);
const fresh='77a00000-0000-4000-8000-000000000008';
await admin('insert into auth.users values ($1)',[fresh]);
assert.ok((await rpc(fresh,'entry')).avatar>=2212);
for(const avatar of [2212,18211]){
  await rpc(a,'save_avatar',{avatar});
  assert.equal((await rpc(a,'entry')).avatar,avatar);
  const entered=await rpc(a,'join',{code,avatar});
  assert.equal(entered.people.find(p=>p.id===entered.self).avatar,avatar);
}
await rpc(a,'leave');
await assert.rejects(rpc(a,'save_avatar',{avatar:18212}),/BAD_AVATAR/);
await assert.rejects(rpc(a,'join',{code,avatar:18212}),/BAD_AVATAR/);
await admin('select 1');
await db.exec(readFileSync(new URL('../supabase/migrations/20261224082300_metamon_avatar_colors.sql',import.meta.url),'utf8'));
const colors={hair:'#8b00ff',face:'#7abebe',outfit:'#1094ac'};
for(const bad of [null,[],{hair:'red'},{face:0},{outfit:null},{skin:'#abcdef'}]){
  await assert.rejects(rpc(a,'save_avatar',{avatar:18211,colors:bad}),/BAD_AVATAR_COLORS/);
}
assert.deepEqual((await rpc(a,'save_avatar',{avatar:18211,colors})).colors,colors);
assert.deepEqual((await rpc(a,'entry')).colors,colors);
assert.deepEqual((await rpc(b,'entry')).colors,{});
const colored=await rpc(a,'join',{code,avatar:18211});
assert.deepEqual(colored.people.find(p=>p.id===colored.self).colors,colors);
const witness=await rpc(b,'join',{code,avatar:18210});
assert.deepEqual(witness.people.find(p=>p.id===colored.self).colors,colors);
await rpc(a,'leave');await rpc(b,'leave');
await rpc(a,'save_avatar',{avatar:2211});
await assert.rejects(db.query('select * from metamon_lounge_internal.avatar_preferences'),/permission denied/);
await admin("insert into public.profiles(user_id,nickname) values ($1,'테스터 C')",[c]);
await admin("insert into auth.users select md5('capacity-fixture-'||i)::uuid from generate_series(1,100) i");
await admin("insert into metamon_lounge_internal.players(room,account_id,avatar,last_seen) select $1,md5('capacity-fixture-'||i)::uuid,772,now() from generate_series(1,100) i",[room]);
assert.equal((await rpc(a,'entry')).count,100);
await assert.rejects(rpc(a,'join',{code,avatar:772}),/ROOM_FULL/);
await admin("update metamon_lounge_internal.players set last_seen=now()-interval '20 sec' where account_id=md5('capacity-fixture-1')::uuid");
assert.equal((await rpc(a,'entry')).count,99);
assert.equal((await rpc(a,'join',{code,avatar:772})).people.length,100);
await admin("delete from metamon_lounge_internal.players where room=$1",[room]);
await admin("update metamon_lounge_internal.rooms set capacity=2 where slug=$1",[room]);
await assert.rejects(rpc(a,'join',{code,avatar:1},true),/LOGIN_REQUIRED/);
await assert.rejects(rpc(a,'join',{code:'bad',avatar:1}),/BAD_CODE/);
await assert.rejects(rpc(a,'sync',{x:100,y:100}),/REJOIN_REQUIRED/);
const one=await rpc(a,'join',{code,avatar:1});
for(const avatar of [-1,18212,19999,20000,1.5,'x','007',null]){
  await assert.rejects(rpc(b,'join',{code,avatar}),/BAD_AVATAR/);
}
for(const avatar of [767,768,771,772]) assert.equal((await rpc(b,'join',{code,avatar})).people.find(p=>p.avatar===avatar).avatar,avatar);
const two=await rpc(b,'join',{code,avatar:2211});
assert.equal(two.people.find(p=>p.id===two.self).avatar,2211);
assert.equal(two.people.find(p=>p.id===one.self).avatar,1);
assert.notEqual(two.self,b);
assert.notEqual(one.self,two.self);
await assert.rejects(rpc(c,'join',{code,avatar:0}),/ROOM_FULL/);
assert.equal(two.people.length,2);
await assert.rejects(db.query('select * from metamon_lounge_internal.players'),/permission denied/);
assert.deepEqual((await rpc(b,'mine')).binders.map(x=>x.id),[book]);
assert.deepEqual((await rpc(a,'mine')).binders,[]);
await assert.rejects(rpc(a,'share',{binder_id:book}),/BINDER_NOT_ELIGIBLE/);
assert.equal((await rpc(b,'share',{binder_id:book})).shared_binder,book);
await assert.rejects(rpc(a,'view',{user_id:two.self}),/TABLE_REQUIRED/);
assert.equal((await move(a,440,350)).people.find(p=>p.id===two.self).shared,false);
await assert.rejects(rpc(a,'view',{user_id:two.self}),/BINDER_UNAVAILABLE/);
await move(b,465,365);
assert.deepEqual((await rpc(a,'view',{user_id:two.self})).pages,[{id:'good',path:`${b}/${book}/sample.jpg`}]);
assert.equal((await rpc(b,'chat',{text:'12/27에 봐요!'})).bubbles[0].body,'12/27에 봐요!');
assert.equal((await move(a,451,350)).bubbles[0].id,two.self);
await assert.rejects(rpc(b,'chat',{text:'두 번째 메시지'}),/CHAT_SLOW_DOWN/);
await assert.rejects(rpc(b,'chat',{text:'https://example.com'}),/BAD_MESSAGE/);
assert.deepEqual((await move(a,900,100)).bubbles,[]);
assert.equal((await move(a,9999,9999)).people.find(p=>p.id===one.self).x,982);
await move(a,450,355);
await rpc(b,'share',{binder_id:null});
await assert.rejects(rpc(a,'view',{user_id:two.self}),/BINDER_UNAVAILABLE/);
await rpc(b,'share',{binder_id:book});
await admin('update public.binder_publications set is_public=false where id=$1',[book]);
await assert.rejects(rpc(a,'view',{user_id:two.self}),/BINDER_UNAVAILABLE/);
await admin('update public.binder_publications set is_public=true where id=$1',[book]);
await admin('insert into public.community_user_blocks values($1,$2)',[b,a]);
assert.equal((await move(a,450,355)).people.length,1);
await assert.rejects(rpc(a,'view',{user_id:two.self}),/BINDER_UNAVAILABLE/);
await admin('delete from public.community_user_blocks');
await admin('insert into metamon_lounge_internal.bans values($1,$2)',[room,b]);
await assert.rejects(rpc(b,'sync',{x:460,y:350}),/ACCESS_DENIED/);
assert.equal((await move(a,441,355)).people.length,1);
await admin('delete from metamon_lounge_internal.bans');
await rpc(b,'leave');
assert.equal((await move(a,441,355)).people.length,1);
await admin("update metamon_lounge_internal.players set last_seen=now()-interval '19 seconds' where account_id=$1",[a]);
await assert.rejects(rpc(a,'mine'),/REJOIN_REQUIRED/);
await admin('update metamon_lounge_internal.rooms set enabled=false where slug=$1',[room]);
await assert.rejects(rpc(a,'join',{code,avatar:1}),/ROOM_CLOSED/);
assert.equal((await rpc(a,'entry')).count,0);
assert.equal((await rpc(a,'entry')).avatar,2211);
await db.close();
console.log('PASS: legacy and expanded avatar IDs, invalid IDs, auth, invite, capacity, host visibility, public binder opt-in, same-table gating, consent revocation, proximity chat, mute/block, ban, leave, expiry, room closed');
