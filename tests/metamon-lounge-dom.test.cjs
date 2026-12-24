const path=require('node:path');
const A=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
class Node{
 constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty:(k,v)=>{this.style[k]=v},removeProperty:k=>{delete this.style[k]}};this.clientWidth=390;this.clientHeight=680;this.events={};this.attrs={};this.classList={toggle:()=>{},add:()=>{},remove:()=>{}};this.hidden=false;this.value='';this.textContent='';}
 addEventListener(key,fn){(this.events[key]??=[]).push(fn);}
 async fire(type,props={}){return Promise.all((this.events[type]||[]).map(fn=>fn({type,target:this,currentTarget:this,preventDefault(){},...props})));}
 append(...children){for(const c of children){this.children.push(c);c.parent=this;}}
 replaceChildren(...c){this.children=[];this.append(...c);}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];if(k==='src')this.src=null;}
 getAttribute(k){return this.attrs[k];}
 querySelectorAll(tag){return this.children.flatMap(x=>[...(x.tag===tag?[x]:[]),...x.querySelectorAll(tag)]);}
 closest(tag){return null;} focus(){} setPointerCapture(){} getBoundingClientRect(){return {left:0,top:0,width:116,height:116};}
 showModal(){this.open=true;} close(){this.open=false;this.fire('close');}
}
const html=fs.readFileSync(path.join(__dirname,'../metamon-lounge.html'),'utf8'), src=fs.readFileSync(path.join(__dirname,'../metamon-lounge.js'),'utf8');
const fixture=`
(() => {
 const self='10000000-0000-0000-0000-000000000001',pid='10000000-0000-0000-0000-000000000002',binder='10000000-0000-0000-0000-000000000003';
 let x=130,y=150,avatar=0,b=null,chat='',active=false;
 window.profileName='테스터';window.entryAvatar=768;window.entryColors={};window.rev='1';window.peerY=360;window.downloads=[];window.calls=[];window.revoked=[];
 let revoke=URL.revokeObjectURL.bind(URL);
 URL.revokeObjectURL=u=>{window.revoked.push(u);revoke(u);};
 window.FUNY_WEB_AUTH={init:async()=>{},getSession:async()=>location.search==="?logout"?null:{},goLogin:()=>window.loginInvoked=true,client:{
 rpc:async(name,p)=>{
  if(name!=='metamon_lounge'||p.p_room!=='metamon-20261227')throw Error('route mismatch');
  const a=p.p_action,d=p.p_payload; window.calls.push([a,d]);
  const ok=data=>({data,error:null}), err=message=>({data:null,error:{message}});
  if(a==='entry')return ok({count:7,capacity:100,avatar:window.entryAvatar,colors:window.entryColors,profile:{nickname:window.profileName,avatar_url:null}});
  if(a==='save_avatar'){window.entryAvatar=d.avatar;window.entryColors=d.colors;return ok({avatar:d.avatar,colors:d.colors});}
  if(a==='join'){if(d.code!=='0123456789abcdef')return err('BAD_CODE'); active=true;avatar=d.avatar;}
  else if(!active)return err('REJOIN_REQUIRED');
  if(a==='leave'){active=false;return ok({});}
  if(a==='sync'){if(window.syncNeedsResume){window.syncNeedsResume=false;return err('REJOIN_REQUIRED');}x=d.x;y=d.y;}
  const here=x>=380&&x<=760&&y>=290&&y<=530;
  if(a==='share')b=d.binder_id;
  if(a==='chat')chat=d.text;
  if(a==='mine')return ok({binders:[{id:binder,title:'<img src=no> 내 바인더'}],shared_binder:b});
  if(a==='view')return here&&d.user_id===pid?ok({title:'<svg onload=bad()> 상대 바인더',pages:[{path:'user/binder/01.png'},{path:'user/binder/02.png'},{path:'../skip'},{path:'user/binder/%2e%2e/rejected.jpg'}]}):err('TABLE_REQUIRED');
  return ok({self,room_title:'메타몽 천재 테스트',shared_binder:b,people:[{id:self,name:'나',avatar,colors:window.entryColors,x,y,shared:here&&!!b},{id:pid,name:'<img src=x> 참가자',x:555,y:window.peerY,avatar:3,shared:here,binder_revision:here?window.rev:null}],bubbles:chat?[{id:self,body:chat}]:[]});
 }, storage:{from:bucket=>({download:async path=>{if(bucket!=='binders')throw Error('bucket'); window.downloads.push(path); await new Promise(r=>setTimeout(r,100));return {data:new Blob([Uint8Array.from(atob('YQ=='),c=>c.charCodeAt(0))],{type:'image/png'}),error:null};}})}
 }};
})();
`;
const nodes=new Map([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)].map(([,tag,id])=>[id,new Node(tag)]));
const el=id=>nodes.get(id);
const scenery=Object.assign(new Node('svg'),{dataset:{bounds:'506,369,138,63'}});
const document=Object.assign(new Node(),{getElementById:el,createElement:tag=>new Node(tag),querySelectorAll:s=>s==='.scene-prop'?[scenery]:[],hidden:false});
const viewport=Object.assign(new Node(),{height:680,offsetTop:0,scale:1});
const URL={createObjectURL:()=>('blob:test-'+Math.random()),revokeObjectURL:()=>{}};
const window=Object.assign(new Node(),{visualViewport:viewport}),frames=[];
const ctx=vm.createContext({window,document,URL,location:{href:'http://lounge.local',search:''},navigator:{onLine:true},Blob,atob,console,performance,FormData:class{get(){return '2'}},requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},setTimeout,clearTimeout,setInterval:()=>0});
function type(dir){return window.fire('keydown',{key:dir});}
function stop(dir){return window.fire('keyup',{key:dir});}
function drawAt(now,count){for(let j=0;j<count;j++) frames.shift()(now+50*j);}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 vm.runInContext(fixture,ctx);vm.runInContext(src,ctx);
 await wait(1);A.equal(el('join').hidden,false);
 A.equal(el('entry-count').textContent,'7/100');A.equal(el('profile-name').textContent,'테스터');
 window.profileName='';await window.fire('focus');
 el('code').value='';await el('join-button').fire('click');A.ok(!el('invite-dialog').open);
 A.match(el('entry-status').textContent,/닉네임/);A.equal(el('setup-profile').hidden,false);
 A.equal(window.calls.filter(x=>x[0]==='join').length,0);
 window.profileName='테스터';await window.fire('focus');
 A.equal(el('setup-profile').hidden,true);
 await el('edit-avatar').fire('click');A.equal(el('avatar-dialog').open,true);
 await el('join-button').fire('click');A.equal(el('invite-dialog').open,true);
 A.equal(window.calls.filter(x=>x[0]==='join').length,0);
 await el('invite-form').fire('submit');A.equal(el('code').getAttribute('aria-invalid'),'true');
 A.equal(window.calls.filter(x=>x[0]==='join').length,0);
 el('code').value='1111111111111111';await el('invite-form').fire('submit');A.match(el('invite-status').textContent,/입장 코드를 확인/);
 A.ok(el('invite-dialog').open);A.equal(el('invite-submit').disabled,false);
 await el('invite-close').fire('click');A.ok(!el('invite-dialog').open);A.equal(el('code').value,'');
 A.equal(el('avatar-tabs').children.map(e=>e.textContent).join('/'),'성별/머리/얼굴/의상');
 A.equal(el('avatar-options').children.length,2);A.equal(el('avatar-palette').hidden,true);
 A.equal(el('avatar-compact').dataset.avatar,'2212','convert a stock preset to studio avatar');
 await el('avatar-options').children[1].fire('click');
 for(const tab of [1,2,3]){
   await el('avatar-tabs').children[tab].fire('click');
   A.equal(el('avatar-options').children.length,5);
   A.equal(el('avatar-palette').children.length,4);
   await el('avatar-options').children[4].fire('click');
   await el('avatar-palette').children[3].fire('click');
   A.equal(el('avatar-options').children[4].getAttribute('aria-pressed'),'true');
   A.equal(el('avatar-palette').children[3].getAttribute('aria-pressed'),'true');
 }
 el('avatar-custom-color').value='#123456';
 await el('avatar-custom-color').fire('input');
 A.equal(el('custom-color-row').dataset.active,'true');
 A.equal(el('avatar-palette').children[3].getAttribute('aria-pressed'),'false');
 await el('save-avatar').fire('click');A.equal(window.entryAvatar,18211);
 A.equal(window.entryColors.outfit,'#123456');
 A.match(el('avatar-compact').dataset.appearance,/#123456/);
 A.equal(el('avatar-dialog').open,false);A.equal(el('avatar-compact').dataset.avatar,'18211');
 await el('edit-avatar').fire('click');await el('avatar-options').children[0].fire('click');
 await el('cancel-avatar').fire('click');A.equal(window.entryAvatar,18211);
 await el('edit-avatar').fire('click');A.equal(el('avatar-preview').dataset.avatar,'18211');
 await el('cancel-avatar').fire('click');
 await el('join-button').fire('click');el('code').value='0123456789abcdef';await el('invite-form').fire('submit');A.equal(el('game').hidden,false);A.ok(!el('invite-dialog').open);
 A.equal(window.calls.filter(x=>x[0]==='join').at(-1)[1].avatar,18211);
 A.equal(el('avatars').children.find(x=>x.children[1].textContent==='나').children[0].style['--avatar'],el('avatar-preview').style['--avatar']);
 A.equal(el('avatar-preview').dataset.atlas,'true');
 A.match(el('avatar-preview').style['--avatar'],/assets\/location\/female1/);
 const openCount=window.calls.filter(x=>x[0]==='resume').length;
 document.hidden=true;await document.fire('visibilitychange');
 document.hidden=false;await document.fire('visibilitychange');await wait(1);
 A.equal(window.calls.filter(x=>x[0]==='resume').length,openCount+1);
 A.equal(el('game').hidden,false);
 A.equal(el('count').textContent,'1명');
 A.match(el('world').style.transform,/scale/);
 A.match(el('zone-label').textContent,/자유 이동/);
 await el('table-toggle').fire('click');A.equal(el('table-panel').hidden,false);
 A.equal(el('table-toggle').getAttribute('aria-expanded'),'true');
 await el('table-close').fire('click');A.equal(el('table-panel').hidden,true);
 await el('table-toggle').fire('click');
 el('chat').value='<img src=x>';await el('chat-form').fire('submit');
 A.equal(el('bubbles').children[0].children[0].textContent,'<img src=x>');
 const avatarImmediately=el('avatars').children[0];
 A.ok(+avatarImmediately.style.zIndex<+scenery.style.zIndex,'avatar behind table paints below it');
 const cameraBefore=el('world').style.transform;
 document.activeElement=el('chat');
 await el('chat').fire('focus');
 viewport.height=407;viewport.offsetTop=34;
 await viewport.fire('resize');
 A.equal(el('shell').style['--scene-height'],'680px','keep viewport height at focus');
 A.equal(el('shell').style['--keyboard-inset'],'273px','dock rises by keyboard height');
 A.equal(el('shell').style['--scene-pan'],'34px','compensate browser visual panning');
 A.equal(el('shell').style['--rest-dock-height'],'116px','preserve the original chat dock space');
 A.equal(el('world').style.transform,cameraBefore,'map position and zoom remain unchanged');
 document.activeElement=null;
 await el('chat').fire('blur');
 viewport.height=680;viewport.offsetTop=0;await viewport.fire('scroll');
 A.equal(el('shell').style['--scene-height'],undefined,'unlock shell after dismissal');
 A.equal(el('world').style.transform,cameraBefore,'restore ordinary camera on dismissal');
 await el('binders').fire('click');await el('binder-options').querySelectorAll('button')[0].fire('click');
 A.equal(el('withdraw').hidden,false);
 await el('withdraw').fire('click');A.equal(el('withdraw').hidden,true);
 const from=el('avatars').children.find(x=>x.children[1].textContent==='나');
 const startX=parseFloat(from.style.left),startY=parseFloat(from.style.top);
 await type('ArrowDown');drawAt(2200,23);await stop('ArrowDown');await wait(1);
 A.ok(Math.abs(parseFloat(from.style.left)-startX)<0.1,'down is screen-down');
 A.ok(parseFloat(from.style.top)>startY+150);
 A.equal(from.dataset.direction,'down');
 await type('ArrowRight');drawAt(3550,19);await stop('ArrowRight');await wait(1);
 drawAt(5100,1);await wait(1);
 A.equal(el('count').textContent,'2명');
 const peer=el('avatars').children.find(a=>a!==from);
 A.ok(+peer.style.zIndex<+scenery.style.zIndex,'shared participant behind table paints below');
 window.peerY=465;drawAt(6850,1);await wait(1);
 A.ok(+peer.style.zIndex>+scenery.style.zIndex,'participant in front paints above');
 A.match(el('zone-label').textContent,/트레이딩 존 안/);
 A.match(el('world').style.transform,/translate\(-[1-9]/);
 await el('people').querySelectorAll('button')[0].fire('click');A.equal(el('page-no').textContent,'1 / 2');A.match(el('viewer-title').textContent,/<svg/);A.match(el('page-img').src,/blob:test/);
 const first=el('page-img').src;await el('next').fire('click');await wait(150);A.equal(el('page-no').textContent,'2 / 2');A.ok(window.revoked.includes(first));
 window.rev='2';drawAt(8650,1);await wait(1);A.equal(el('viewer').open,false);A.equal(el('page-img').src,null);
 const stick=el('joystick'), knob=el('joystick-knob');
 const p0=[parseFloat(from.style.left),parseFloat(from.style.top)];
 await stick.fire('pointerdown',{pointerId:8,button:0,clientX:58,clientY:58});
 drawAt(8750,3);
 A.deepEqual([parseFloat(from.style.left),parseFloat(from.style.top)],p0,'dead zone does not move');
 await stick.fire('pointermove',{pointerId:8,clientX:81,clientY:72});
 drawAt(8950,3);
 const p1=[parseFloat(from.style.left),parseFloat(from.style.top)];
 A.ok(p1[0]>p0[0]&&p1[1]>p0[1],'arbitrary diagonal moves on both screen axes');
 A.ok(Math.abs((p1[1]-p0[1])/(p1[0]-p0[0])-14/23)<.015,'direction is analog, not snapped to 45 degrees');
 await stick.fire('pointerup',{pointerId:8});
 drawAt(9150,3);
 A.deepEqual([parseFloat(from.style.left),parseFloat(from.style.top)],p1,'release stops movement');
 A.equal(knob.style['--joy-x'],'0px');A.equal(knob.style['--joy-y'],'0px');
 await stick.fire('pointerdown',{pointerId:9,button:0,clientX:20,clientY:48});
 await stick.fire('lostpointercapture',{pointerId:9});
 drawAt(9400,2);
 A.deepEqual([parseFloat(from.style.left),parseFloat(from.style.top)],p1,'lost pointer releases the joystick');
 await el('leave').fire('click');A.equal(el('game').hidden,true);
 console.log('PASS DOM + RPC fixture: incorrect/correct code, avatar, nearby chat outside table, no HTML injection, share and withdraw outside table, keyboard reaches roster, pagination and path rejection, blob revoke on page switch and share revision, analog joystick, scenery depth, compact keyboard camera, avatar variants, leave.');
})().catch(e=>{console.error(e);process.exitCode=1;});
