// Isolated authorization/validation regression test; no network or production database.
// Run with @electric-sql/pglite available: node scripts/check-board.mjs
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite(),exec=s=>db.exec(s),q=async(s,v=[])=> (await db.query(s,v)).rows;
const id=i=>'ccbbccaa-0011-4222-8333-'+String(i).padStart(12,'0');
const f=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const who=async i=>exec("select set_config('test.id','"+id(i)+"',false)");
const api=async(action,payload)=>(await q('select public.trade_lounge_board($1,$2::jsonb) as result',[action,JSON.stringify(payload)]))[0].result;
await exec(`create role anon;create role authenticated;create schema auth;create schema metamon_lounge_internal;grant usage on schema metamon_lounge_internal to authenticated;
create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('test.id')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
create table public.profiles(user_id uuid primary key,nickname text);
create table public.community_user_blocks(blocker_user_id uuid,blocked_user_id uuid);
create table public.market_user_blocks(blocker_user_id uuid,blocked_user_id uuid);
create table metamon_lounge_internal.rooms(slug text primary key,enabled boolean,opens_at timestamptz,closes_at timestamptz);
create table metamon_lounge_internal.players(room text,account_id uuid,last_seen timestamptz);
create table metamon_lounge_internal.bans(room text,account_id uuid);
create table metamon_lounge_internal.trade_vendor_admins(booth text,account_id uuid);
insert into metamon_lounge_internal.rooms values('trade-realtime-beta',true,now()-interval '1 day',now()+interval '1 day');
insert into public.profiles values('${id(1)}','공지테스터A'),('${id(2)}','공지테스터B'),('${id(3)}','한강수집가'),('${id(4)}','부스담당자'),('${id(5)}','외부테스터');
insert into auth.users(id) select user_id from public.profiles;
insert into metamon_lounge_internal.trade_vendor_admins values('05','${id(4)}');
insert into metamon_lounge_internal.players select 'trade-realtime-beta',user_id,now()+interval '1 hour' from public.profiles where user_id<>'${id(5)}';
insert into metamon_lounge_internal.players values('other','${id(5)}',now());
`);
await exec(`begin;set local funypin.show_board_publishers='["공지테스터A","공지테스터B"]';`+f('../sql/trade_show_board.sql')+'commit;');
const pic=(c=5,n=20)=>'data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(n,c),Buffer.from([255,217])]).toString('base64');
const notice={kind:'notice',id:id(101),title:'행사 안내',body:'환영합니다.',photos:[]};
const sell={kind:'sell',id:id(102),title:'소장 카드',body:'상세 내용',price:32000,kakao:'https://open.kakao.com/o/a123B',thumb:pic(),photos:[pic(1),pic(2),pic(3)]};
const buy={...sell,id:id(103),kind:'buy'};
const ask=(action,data)=>api(action,data),reject=(x,match)=>assert.rejects(x,new RegExp(match));
try{
await who(5);await reject(ask("list",{kind:"sell"}),'REJOIN_REQUIRED');
await who(1);await exec('set role authenticated;');await reject(q("select * from metamon_lounge_internal.trade_board_posts"),'permission denied');await ask('create',notice);
await who(2);await ask('create',{...notice,id:id(104),photos:[pic()],thumb:pic()});
await exec("reset role;update profiles set nickname='바꾼 계정' where nickname='공지테스터B';update profiles set nickname='공지테스터B' where user_id='"+id(3)+"';");
assert.equal((await ask('list',{kind:'notice'})).can_notice,true);
await who(3);assert.equal((await ask('list',{kind:'notice'})).can_notice,false);
await reject(ask('create',notice),'NOTICE_ONLY');
await who(4);await reject(ask('create',notice),'NOTICE_ONLY');
await ask('create',buy);await who(3);
for(const kind of ['sell','buy']){
 for(const part of [{title:'   '},{body:'\n '},{price:null},{price:-1},{price:'12'},{price:2.3},{kakao:'https://open.kakao.com.mysite.io/o/img'},{kakao:'javascript:1'},{kakao:'https://open.kakao.com/o/'},{photos:[]},{thumb:null},{photos:[pic(),pic(),pic(),pic()]},{photos:[pic(1,493000)]},{photos:[null]},{photos:['data:image/svg+xml;base64,AA==']}]){
  await reject(ask('create',{...sell,kind,...part}),'BAD_');
 }
}
await ask('create',sell);await ask('create',sell);
const list=await ask('list',{kind:'sell'});assert.equal(list.posts.length,1);assert.equal(list.posts[0].thumb,sell.thumb);for(const k of ['body','photos','author_id','kakao'])assert(!(k in list.posts[0]));
await reject(ask('create',{...sell,id:id(1200)}),'POST_TOO_SOON');
await who(1);await reject(ask('delete',{...sell,revision:1}),'POST_NOT_FOUND');
await reject(ask('update',{...sell,revision:1}),'POST_NOT_FOUND');
await reject(ask('detail',{kind:'buy',id:sell.id}),'POST_NOT_FOUND');
const result=await ask('detail',{kind:'sell',id:sell.id});assert(!result.mine);assert.deepEqual(result.photos,sell.photos);
await exec("insert into public.market_user_blocks values('"+id(3)+"','"+id(1)+"')");
await reject(ask('detail',{kind:'sell',id:sell.id}),'POST_NOT_FOUND');assert(!(await ask('list',{kind:'sell'})).posts.length);
await who(3);
await ask('update',{...sell,price:0,revision:1,photos:[pic(2)]});await reject(ask('status',{kind:'sell',id:sell.id,revision:1,done:true}),'POST_CHANGED');
await ask('status',{kind:'sell',id:sell.id,revision:2,done:true});
await who(4);assert.equal((await ask('detail',{kind:'sell',id:sell.id})).kakao,null);
await who(3);await ask('delete',{kind:'sell',id:sell.id,revision:3});await reject(ask('detail',{kind:'sell',id:sell.id}),'POST_NOT_FOUND');
await exec("delete from public.market_user_blocks;insert into metamon_lounge_internal.trade_board_posts(id,kind,author_id,title,body) select gen_random_uuid(),'notice','"+id(1)+"','title '||x,'내용' from generate_series(1,12)x;");
const a=await ask('list',{kind:'notice'}),b=await ask('list',{kind:'notice',before:a.posts.at(-1).id});assert(a.has_more);assert.equal(new Set(a.posts.concat(b.posts).map(x=>x.id)).size,14);assert(!b.has_more);
await exec("insert into metamon_lounge_internal.bans values('trade-realtime-beta','"+id(3)+"')");
await reject(ask('list',{kind:'sell'}),'ACCESS_DENIED');
await who(2);await exec("update metamon_lounge_internal.rooms set enabled=false");await reject(ask('list',{kind:'sell'}),'ROOM_CLOSED');
console.log('PASS board publishers incl rename, both trade roles, fields/photos x 2, visibility, auth, blocked pairs, revisions, paging, removal, closed');
}finally{await db.close()}