import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {acceptMove,table} from '../src/core.mjs';
const {boxes,spawn,clear,toWire,fromWire,path,project,unprojectVector,inTrade,inPhoto}=createRequire(import.meta.url)('../../trade-show-layout.js');
const src=n=>readFileSync(new URL('../../'+n,import.meta.url),'utf8');
const html=src('funycardshow.html');
const booths=[...html.matchAll(/data-bounds="([.0-9,-]+)" data-booth="([^"]+)" data-side="(east|south)" data-booth-id="([^"]+)"/g)].map(m=>({box:m[1].split(',').map(Number),label:m[2],side:m[3],id:m[4]}));
test('six personal booths, one separate shop, and a personal-size event counter align with their collision areas',()=>{
 assert.deepEqual(booths.map(b=>b.id),['01','02','03','04','05','06','07','garapon']);
 for(const {box:[x,y,w,h],id,side} of booths){
   assert.deepEqual([w,h],id==='07'?[184,60]:side==='east'?[39,76]:[76,39]);
   assert(boxes.some(([l,t,r,b])=>l===x&&t===y&&r===x+w&&b===y+h));
   assert(!clear({x:x+w/2,y:y+h/2}));
 }
 assert.equal(booths[6].box[0]-booths[2].box[0]-booths[2].box[2],193);
 assert(!html.includes('#plant-'));assert(!html.includes('class="zone-sign"'));
 assert(html.includes('TRADE ZONE'));assert(!html.includes('TRADING ZONE'));
 assert.deepEqual([...html.matchAll(/data-wall-poster="(\d+)"/g)].map(m=>m[1]), ['01','02','03','04','05','06']);
 assert.equal((html.match(/>모집중<\/text>/g)||[]).length,2);assert(html.includes('>FUNYFRAME</text>'));
 assert.equal((html.slice(html.indexOf('<body>')).match(/trade-realtime-funnycardshow\.webp/g)||[]).length,1);
 assert.equal((html.match(/trade-yongsan-gold\.png/g)||[]).length,2);
 assert(html.includes('viewBox="0 0 1460 1040"'));assert(html.includes('ENTRANCE'));
 assert(src('trade-lounge-realtime-beta.css').includes('width:1460px;height:1040px'));
});
test('bulletin near the entrance is reachable without blocking the gate',()=>{
 assert(html.includes('data-bounds="239,420,122,23" data-board="게시판"'));
 assert(html.includes('id="board-open"')&&html.includes('id="show-board"'));
 const [bx,,bw]=html.match(/data-bounds="([\d,]+)" data-board=/)[1].split(',').map(Number);
 assert.equal(bx+bw/2,spawn.x);
 assert(!clear({x:300,y:431}));assert(clear({x:300,y:475}));
 assert.deepEqual(path(spawn,{x:300,y:475}).at(-1),{x:300,y:475});
});
test('rug, trade table and shared zone have the same displacement toward Garapon',()=>{
 const rug=project({x:452,y:290});
 assert(Math.abs(rug.x-(107+584.35))<.01&&Math.abs(rug.y-(50+495.68))<.01);
 assert(html.includes('matrix(.76 .27 -.473 .616 584.35 495.68)'));
 assert(html.includes('data-bounds="578,369,138,63"')&&html.includes('translate(73.92 90.04)'));
 assert(inTrade({x:825,y:400}));assert(!inTrade({x:400,y:400}));
 assert(!clear({x:647,y:399}));assert(clear({x:538,y:399}));
 assert.deepEqual(toWire({x:578,y:369}),{x:506,y:369});
 assert.deepEqual(toWire({x:716,y:432}),{x:644,y:432});
 for(let x=148;x<=980;x++)assert.equal(toWire(fromWire(x,320)).x,x);
});
test('room and Worker agree at every trade edge, including fractional positions and rounded coordinates',()=>{
 const xs=[-100,299,300,301,380,451,451.99,452,453,759,760,831,832,832.01,1180];
 const ys=[30,289.99,290,291,529,530,530.01,628];
 for(let i=0;i<130;i++){xs.push(i*9.8-100);ys.push(30+4.6*i)}
 for(const x of xs)for(const y of ys){
  const w=toWire({x,y}),round=fromWire(w.x,w.y);
  assert.equal(table(w),inTrade({x,y}));assert.equal(inTrade(round),inTrade({x,y}));
  assert(Math.hypot(round.x-x,round.y-y)<3.7);
  if(clear({x,y}))assert(acceptMove(w,{...w,seq:1},200));
 }
});
test('entrance, personal & shop fronts, trade, draw and photo reachable; routed steps accepted by current Worker',()=>{
 assert(clear(spawn));assert.deepEqual(toWire(spawn),{x:341,y:542});
 const points=booths.map(({box:[x,y,w,h],side})=>side==='east'?{x:x+w+32,y:y+h/2}:{x:x+w/2,y:y+h+32});
 const photo={x:1054,y:128};assert(inPhoto(photo));
 points.push(spawn,photo,{x:300,y:475},{x:642,y:465},{x:642,y:335},{x:-80,y:610},{x:1142,y:610});
 for(const start of points)for(const goal of points){
  if(start===goal)continue;
  assert(clear(start)&&clear(goal));
  const route=path(start,goal);assert.deepEqual(route.at(-1),goal);
  let a=start,w=toWire(a);
  for(const b of route){
    const p=project(a),q=project(b),n=Math.max(1,Math.ceil(Math.hypot(p.x-q.x,p.y-q.y)/33.2));
    for(let j=1;j<=n;j++){
      const loc={x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n};
      assert(clear(loc));const dest=toWire(loc);
      assert(acceptMove(w,{...dest,seq:j},200),JSON.stringify([a,b,w,dest]));w=dest;
    }
    a=b;
  }
 }
});
test('isometric floor projection and tap inverse agree',()=>{
 for(const v of [spawn,{x:-100,y:628},{x:1180,y:30},{x:1054,y:141}]){
  const at=project(v),[x,y]=unprojectVector(at.x-485,at.y-245);
  assert(Math.abs(x-v.x)<1e-6&&Math.abs(y-v.y)<1e-6);
  assert(at.x>0&&at.x<1460&&at.y>0&&at.y<1040);
 }
});

test('local guides and mascots do not occupy a booth or change walking and sharing boundaries',()=>{
 const nodes=[...html.matchAll(/class="scene-prop show-cast" id="([^"]+)" data-bounds="([0-9,]+)" style="left:([0-9]+)px;top:([0-9]+)px"/g)];
 assert.deepEqual(nodes.map(n=>n[1]),['show-guide','show-shuffle','show-companion']);
 for(const [,id,bounds,left,top] of nodes){
  const [x,y,w,h]=bounds.split(',').map(Number),at={x:x+w/2,y:y+h/2};
  assert(clear(at),id);assert.deepEqual(path(spawn,at).at(-1),at);
  assert.equal(inTrade(at),id==='show-shuffle');
  const point=project(at);
  assert(Math.hypot(point.x-Number(left),point.y-Number(top))<1,id);
 }
 const guideTarget={x:575,y:476};
 assert(inTrade(guideTarget)&&clear(guideTarget));
 assert.deepEqual(path(spawn,guideTarget).at(-1),guideTarget);
 assert.equal(booths.length,8);
 const events=src('trade-show-events.js');
 assert.match(events,/together\.checked=false/);
 assert.match(events,/if\(companion\)/);
 assert(!events.includes('localStorage'));
});
test('local patrols use smooth, independent, passable routes around their own exhibit',()=>{
 const layout=createRequire(import.meta.url)('../../trade-show-layout.js');
 const {castRoute}=layout;
 const ids=['guide','shuffle','companion'];
 const visitors=ids.map(castRoute);
 for(const w of visitors){
   const i=visitors.indexOf(w),id=ids[i],origin={...w.at};
   const [x,y,width,height]=html.match(new RegExp('id="show-'+id+'" data-bounds="([0-9,]+)"'))[1].split(',').map(Number);
   assert.deepEqual(origin,{x:x+width/2,y:y+height/2});
   let moved=0,rests=0,range=0;
   for(let n=0;n<2600;n++){
     const before=w.point;
     w.advance(1/60);
     const p=w.at;
     assert(clear(p));assert(!inPhoto(p));assert.equal(inTrade(p),id==='shuffle');
     if(i===0)assert(p.x<222&&p.y>=385&&p.y<540);
     if(i===2)assert(p.x>=870&&p.x<=1130&&p.y>=110&&p.y<300);
     for(const [l,t,r,b] of boxes)assert(Math.hypot(Math.max(l-p.x,0,p.x-r),Math.max(t-p.y,0,p.y-b))>38,id);
     assert.deepEqual(w.point,project(p));assert.equal(w.depth,w.point.y);
     assert(Math.hypot(w.point.x-before.x,w.point.y-before.y)<1.6);
     range=Math.max(range,Math.hypot(p.x-origin.x,p.y-origin.y));
     assert(w.phase>=0&&w.phase<1);
     if(w.moving)moved++;else if(moved)rests++;
   }
   assert(range>72&&moved>500&&rests>250);
   while(!w.moving)w.advance(.04);
   const stopped={...w.at};
   for(let n=0;n<100;n++)w.advance(.04,true);
   assert.deepEqual(w.at,stopped);assert(!w.moving);
   w.advance(20);assert(Math.hypot(w.at.x-stopped.x,w.at.y-stopped.y)<8);
   w.reset();assert.deepEqual(w.at,origin);assert(!w.moving);
 }
});
test('photo wall, shop permissions, and inactive Garapon are separate surfaces',()=>{
 const events=src('trade-show-events.js');
 assert.match(events,/w=1080,h=1350/);assert(!events.includes('9:16'));
 assert(events.includes('낮 버전')&&events.includes('밤 버전'));
 assert(events.includes('companion?459:540'));
 assert(events.includes('together.checked=true'));
 assert.match(html,/id="show-companion"[^>]*>\s*<div class="cast-pet"><img [^>]*data-cast-src="\.\/assets\/funymon\/10-neon\.png"/);
 assert(events.includes("$('show-companion').querySelector('img').dataset.castSrc"));
 assert(events.includes('네온과 같이 찍기')&&events.includes("'-neon'"));
 for(const style of ['day','night']){
   const asset='show-photo-'+style+'-v4.webp';
   assert(events.includes(asset));
   const bytes=readFileSync(new URL('../../'+asset,import.meta.url));
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
   assert(bytes.length<600000);
 }
 assert(events.includes('check.checked?me.name'));
 assert.match(events,/check.checked=false/);assert.match(events,/navigator.canShare/);
 assert.match(events,/GARAPON_EVENT_ID=''/);assert(!events.includes('garapon_join_event'));
 assert.match(src('trade-lounge-vendor.js'),/record\.booth==='07'/);
 const sql=src('realtime-lounge-beta/sql/trade_show_v4.sql');
 assert(sql.includes("'07','용산골드카드'"));assert(!sql.includes('insert into metamon_lounge_internal.trade_vendor_admins'));
 assert(sql.includes("p_room<>'trade-realtime-beta' or (metamon_lounge_internal.show_near"));
});

test('public share URL has no beta filename or invitation data; old entry point is retired',()=>{
 const code=src('trade-lounge-realtime-beta.js');
 assert(html.includes('<link rel="canonical" href="https://funypin.kr/funycardshow">'));
 assert(html.includes('property="og:url" content="https://funypin.kr/funycardshow"'));
 assert(code.includes("const SHOW_PATH='/funycardshow'"));
 assert(code.includes('new URL(SHOW_PATH,location.origin).href'));
 assert.throws(()=>src('trade-lounge-realtime-beta.html'),{code:'ENOENT'});
});

test('booth hosts take only small steps behind the matching counter, on the walkable floor',()=>{
 const {boothRoute}=createRequire(import.meta.url)('../../trade-show-layout.js');
 for(const {box:[x,y,w,h],id,side} of booths.filter(b=>/^0[1-6]$/.test(b.id))){
   const host=boothRoute({x,y,w,h,id,side}),start={...host.at};
   let walked=false,rested=false;
   for(let i=0;i<1200;i++){
     host.advance(.025);
     const at=host.at;
     assert(clear(at)&&at.x>=-100&&at.y>=30);
     assert(side==='east'?at.x<x-10:at.y<y-10);
     assert(Math.hypot(start.x-at.x,start.y-at.y)<=13);
     if(host.moving)walked=true;
     if(walked&&!host.moving)rested=true;
   }
   assert(walked&&rested);
   host.reset();assert.deepEqual(host.at,start);
 }
});
