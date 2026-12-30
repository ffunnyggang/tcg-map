import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {acceptMove,table,project} from '../src/core.mjs';
const html=readFileSync(new URL('../../trade-lounge-realtime-beta.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../../trade-lounge-realtime-beta.js',import.meta.url),'utf8');
const fixtures=readFileSync(new URL('../../trade-gallery-fixtures.svg',import.meta.url),'utf8');
const bounds=[...html.matchAll(/data-bounds="([0-9,]+)" data-booth="부스 (\d+)" data-side="(east|south)"/g)].map(m=>({box:m[1].split(',').map(Number),label:m[2],side:m[3]}));
const clear=p=>!!acceptMove(p,{...p,seq:1},200);
test('gallery has six identically sized open booths with wall-facing orientation and no plants',()=>{
 assert.equal(bounds.length,6);
 assert(!html.includes('#plant-'));assert(!fixtures.includes('plant-'));
 for(const {box:[x,y,w,h],label,side} of bounds){
  assert.deepEqual([w,h],side==='east'?[39,76]:[76,39]);
  assert(!clear({x:x+w/2,y:y+h/2}),label);
 }
 const client=JSON.parse(js.match(/const obstacles=(\[\[.*?\]\]);/)[1]);
 assert.deepEqual(client,[[506,369,644,432],...bounds.map(({box:[x,y,w,h]})=>[x,y,x+w,y+h])]);
 for(const p of [{x:36,y:78},{x:941,y:100},{x:940,y:509}])assert(clear(p));
});
test('spawn, each booth front and central trading zone are walkable and reachable',()=>{
 const spawn={x:225,y:475}, q=[spawn], keys=new Set([spawn.x+','+spawn.y]);const step=5;
 for(let i=0;i<q.length;i++){const p=q[i];for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){const v={x:p.x+dx,y:p.y+dy};const k=v.x+','+v.y;if(keys.has(k)||!acceptMove(p,{...v,seq:1},200))continue;keys.add(k);q.push(v)}}
 for(const {box:[x,y,w,h],side,label} of bounds){const targets=q.filter(p=>{const east=side==='east';const outward=east?p.x-(x+w):p.y-(y+h);const lateral=east?p.y-(y+h/2):p.x-(x+w/2);return outward>=10&&outward<=40&&Math.abs(lateral)<(east?h:w)/2});assert(targets.length,label);}
 assert(q.some(p=>table(p)));assert(clear(spawn));
});

test('rear row has clear separation from booth 03, labels follow floor and panel planes',()=>{
 const third=bounds[2].box;
 for(const {box} of bounds.slice(3))assert(box[1]+box[3]+14<=third[1],'rear row must not overlap left booth front');
 assert(!html.includes('class="zone-sign"'));
 assert(!fixtures.includes('rect x="-12"'));
 const world=readFileSync(new URL('../../trade-gallery-world.svg',import.meta.url),'utf8');
 assert(world.includes('TRADE ZONE')); assert(!world.includes('TRADING ZONE'));
 assert.deepEqual([...world.matchAll(/data-wall-poster="(\d+)"/g)].map(m=>m[1]), ['04','05','06']);
 assert.equal((world.match(/>모집중<\/text>/g)||[]).length,2); assert(world.includes('>FUNYFRAME</text>'));
 const css=readFileSync(new URL('../../trade-lounge-realtime-beta.css',import.meta.url),'utf8');
 assert(css.includes('width:182px;height:96px'));
 assert(world.includes('viewBox="0 0 1200 820"'));
});
test('projection matches the wider floor and interaction inverse',()=>{
 const pjs=js.match(/const project=(.*?);/)[1], invjs=js.match(/const unprojectVector=(.*?);/)[1];
 const projectClient=Function('return '+pjs)(), inverse=Function('return '+invjs)();
 const origin=projectClient({x:0,y:0});
 const edge=projectClient({x:0,y:600});
 const [x,y]=inverse(edge.x-origin.x,edge.y-origin.y);
 assert(Math.abs(x)<.00001); assert(Math.abs(y-600)<.00001);
 assert(Math.abs(Math.hypot(edge.x-origin.x,edge.y-origin.y)/Math.hypot(.43*600,.56*600)-1.1)<.00001);
 for(const q of [{x:20,y:48},{x:980,y:568},{x:400,y:320}]){const p=projectClient(q);assert.deepEqual([p.x,p.y],project(q));assert(p.x>=0&&p.x<1200&&p.y>=0&&p.y<820);}
});
