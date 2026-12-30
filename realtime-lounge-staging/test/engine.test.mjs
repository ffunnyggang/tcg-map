import test from 'node:test';import assert from 'node:assert/strict';import {Engine,project} from '../src/engine.mjs';import {ticket,verify,constantEqual} from '../src/auth.mjs';import {performance} from 'node:perf_hooks';
test('ticket: tamper, expiry, room binding, invite hash',async()=>{
 const key='a'.repeat(32),id='test-'+crypto.randomUUID(),now=100000;
 const t=await ticket(key,'trade-staging',id,now);assert.equal((await verify(key,t,'trade-staging',now)).actor,id);
 assert.equal(await verify(key,t,'other',now),null);assert.equal(await verify(key,t,'trade-staging',now+120000),null);assert.equal(await verify('b'.repeat(32),t,'trade-staging',now),null);assert.equal(await verify(key,t+'x','trade-staging',now),null);assert(await constantEqual(key,key));assert(!await constantEqual(key,'b'.repeat(32)));
});
test('server speed, sequence, invalid inputs, stale stop and bounds',()=>{
 const e=new Engine();e.join('x',1000);assert.equal(e.join('x',1000),false);e.step(1000);const p=e.players.get('x'),before=project(p);
 assert(!e.input('x',{t:'move',seq:1,x:100,y:0},1000));assert(e.input('x',{t:'move',seq:1,x:1,y:0},1000));assert(!e.input('x',{t:'move',seq:1,x:0,y:1},1200));assert(!e.input('x',{t:'move',seq:2,x:0,y:1},1050));e.step(1050);
 const after=project(p);assert(Math.abs(after[0]-before[0]-8.3)<.1);
 for(let now=1100;now<=1700;now+=50)e.step(now);assert(!p.moving);const position=[p.x,p.y];e.step(1800);assert.deepEqual([p.x,p.y],position);assert(e.input('x',{t:'move',seq:2,x:1,y:0},1800));
 for(let i=0;i<1000;i++){const now=2000+i*50;if(i%4===0)e.input('x',{t:'move',seq:3+i,x:1,y:0},now);e.step(now);assert(p.x>=20&&p.x<=980&&p.y>=48&&p.y<=568)}
});
for(const n of [6,25,50,100,120])test('synthetic capacity and load: '+n,()=>{
 const e=new Engine(),accepted=Math.min(n,100);let start=1000;for(let i=0;i<n;i++)assert.equal(e.join('u'+i,start),i<100);
 assert.equal(e.players.size,accepted);e.step(start);let frames=0,bytes=0,worst=0;
 for(let tick=0;tick<600;tick++){
  const now=start+tick*50,t=performance.now();
  if(tick%4===0)for(let i=0;i<accepted;i++)assert(e.input('u'+i,{t:'move',seq:tick+1,x:Math.cos(i+tick/30),y:Math.sin(i+tick/30)},now));
  e.step(now);
  if(tick%2===0)for(const id of e.players.keys()){const snap=e.snapshot(id);assert.equal(snap.count,accepted);assert(snap.players.some(p=>p[0]===id));bytes+=Buffer.byteLength(JSON.stringify(snap));frames++}
  worst=Math.max(worst,performance.now()-t);
 }
 assert.equal(frames,accepted*300);assert(e.leave('u0'));assert.equal(e.players.size,accepted-1);
 console.log(JSON.stringify({attempted:n,accepted,simulatedSeconds:30,frameMessages:frames,totalBytes:bytes,maxCpuTickMs:+worst.toFixed(2)}));
});
