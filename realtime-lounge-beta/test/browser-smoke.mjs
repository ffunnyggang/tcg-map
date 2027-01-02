// Run against the local checkout only: synthetic users, no production auth/RPC/network.
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../../',import.meta.url)), chrome=process.argv[2];
if(!chrome)throw Error('usage: node browser-smoke.mjs /path/to/chrome');
const temp=mkdtempSync(join(tmpdir(),'funy-lounge-smoke-'));
const src=readFileSync(join(root,'funycardshow.html'),'utf8');
const jpeg='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwClRRRX1B0n/9k=';
function mock(scenario){
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',one='33333333-3333-4333-8333-333333333333',two='44444444-4444-4444-8444-444444444444',photo='55555555-5555-4555-8555-555555555555';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),e=id=>document.getElementById(id);
let signedIn=scenario!=='anonymous',signOutCalls=0,authListener=null;const sent=[];let didReport=false,handled=false,currentNotice=scenario==='chat'?{body:'테스트 공지',expires_at:new Date(Date.now()+1200000).toISOString()}:null;let shareIds=[],peerShared=true,staff=false,name='01',vendorDescription='테스트 부스',site='',kakao='https://open.kakao.com/o/abc123';
const dataURL='data:image/jpeg;base64,'+jpeg, blob=()=>new Blob([Uint8Array.from(atob(jpeg),c=>c.charCodeAt(0))],{type:'image/jpeg'});
let icon=null,iconVersion=0;const names=()=>({'01':name,'02':'02','03':'03','04':'04','05':'05','06':'06'});
let products=Array.from({length:scenario==='vendor'?49:9},(_,i)=>({id:i===0?photo:'55555555-5555-4555-8555-'+String(i).padStart(12,'0'),thumb:dataURL,name:''}));

 const demoBooks=[{id:one,title:'퍼니프레임 컬렉션',color:'#8f69c8',listed:true,count:2,revision:'r1'},{id:two,title:'카드쇼 교환 목록',color:'#65b2ab',listed:false,count:2,revision:'r2'}];
 let linked=scenario==='booth-prices'?[one,two]:[],unavailable=false,priceCalls=0,publishedPrices=true,priceError=false;
 const testPockets=9;
 const boothBooks=()=>demoBooks.filter(x=>linked.includes(x.id)&&!unavailable);
let mySales=[],attached=[];
const detail=()=>({thumbnail:icon,thumbnail_revision:iconVersion,market:mySales.filter(x=>attached.includes(x.id)),binders:boothBooks(),booth:'01',name,description:vendorDescription,website:site,kakao,admin:staff,limit:50,photos:products.map(({id,name,price,thumb})=>({id,name,price,thumb}))});
const offline=scenario==='hosts'?{'01':{name:'행복한수집가',avatar:3212},'02':{name:'bluecat',avatar:10239,colors:{hair:'#88ccee'}},'03':{name:'딸기',avatar:14212},'05':{name:'별사탕',avatar:16660},'06':{name:'바인더가게',avatar:17110}}:{};
const state=()=>({self:a,booth_hosts:offline,room_title:scenario==='binder'?'퍼니핀 트레이드 라운지 · 실시간 베타':'퍼니카드쇼 · 실시간 베타',shared_binder:shareIds[0]||null,share_ids:shareIds,people:[{id:a,name:'나',avatar:2212,x:(scenario==='binder'||scenario==='chat')?450:(scenario==='shop'?341:219),y:(scenario==='binder'||scenario==='chat')?320:(scenario==='shop'?189:510),shared:shareIds.length>0,binder_revision:shareIds.join(','),binder_count:shareIds.length},{id:b,name:'참가자',avatar:2212,x:500,y:350,shared:peerShared,binder_count:peerShared?(scenario==='chat'?1:2):0,binder_revision:peerShared?'r1':null}],bubbles:[]});
const needsName=['nickname','assigned4','assigned6'].includes(scenario);
const originalName=({nickname:'',assigned4:'FUNY회원1111',assigned6:'FUNY회원111111',logout:'FUNY회원별콩'})[scenario]??'나';
let nickname=originalName,resumeCalls=0,joinCalls=0;
let shopReads=0, catalogEnabled=false, catalogKeys=[], catalogRev=0;
const catalogItems=[
 {id:'pack_1',title:'전시 박스',kind:'box',price:10000},
 {id:'pack_2',title:'제외한 박스',kind:'box',price:20000},
 {id:one,title:'등급 카드 A',kind:'graded',grade:'PSA 10',ask:true,price:null}
];
const selected=p=>catalogKeys.includes(p.kind+':'+p.id);
const catalogState=()=>({enabled:catalogEnabled,items:catalogEnabled?catalogItems.filter(selected):[]});
const client={from(table){
 const filters={};
 return {
  select(fields){this.fields=fields;return this;},
  eq(key,value){filters[key]=value;return this;},
  abortSignal(){return this;},
  async maybeSingle(){
   if(table!=='v_app_shops'||filters.id!=='KR-SEO-046'||filters.is_active!==true||!this.fields.includes('images'))throw Error('wrong store query');
   shopReads++;
   return {data:{id:filters.id,is_active:true,instagram_url:'https://www.instagram.com/example/',address:'매장 주소 '+shopReads,hours_display:'11:00~18:00',tcg:{pokemon:{status:true},one_piece:{status:false}},features:{single:{value:true}},images:[{type:'gallery',storage_path:'javascript:void(0)'}],website_url:'javascript:void(0)'}};
  }
 };
},async rpc(fn,args){const action=args.p_action,p=args.p_payload||{};if(fn==='binder_public_trade'){
  priceCalls++;
  if(args.p_binder!==one||!publishedPrices)return {data:{price_public:false,cards:[{page_id:'p1',slot:1,price_krw:987654}]}};
  if(priceError)return {error:{message:'not available'}};
  return {data:{price_public:true,cards:[
    {page_id:'p1',slot:1,price_krw:85000},{page_id:'p1',slot:testPockets,price_krw:2500},
    {page_id:'p1',slot:2,price_krw:null},{page_id:'p1',slot:3,price_krw:-200},
    {page_id:'p1',slot:testPockets+1,price_krw:7777},{page_id:'missing',slot:4,price_krw:3333},
    {page_id:'p2',slot:2,price_krw:0}]}};
 }
 if(fn==='trade_lounge_chat'){
 if(action==='status')return {data:{admin:scenario==='chat',notice:currentNotice}};
 if(action==='history')return {data:{messages:[{id:photo,actor_id:b,author_name:'참가자',body:p.scope==='hall'?'전체 테스트 대화':'주변 테스트 대화',sent_at:new Date().toISOString(),own:false}]}};
 if(action==='report'){didReport=true;return {data:{ok:true}}}
 if(action==='notice-set'){currentNotice={body:p.text,expires_at:new Date(Date.now()+1200000).toISOString()};return {data:{ok:true}}}
 if(action==='notice-clear'){currentNotice=null;return {data:{ok:true}}}
 if(action==='reports')return {data:{reports:didReport&&!handled?[{id:photo,author_name:'참가자',body:'테스트 대화',reason:'spam'}]:[]}};
 if(action==='report-handled'){handled=true;return {data:{ok:true}}}
 return {error:{message:'BAD_REQUEST'}};
 }if(fn==='trade_lounge_vendor'){
 if(action.startsWith('binder-')){
  if(args.p_booth!=='01')return {error:{message:'BAD_BOOTH'}};
  if(action==='binder-list')return {data:{booth:'01',binders:boothBooks()}};
  if(action==='binder-covers')return {data:{booth:args.p_booth,covers:Object.fromEntries(boothBooks().filter(x=>x.id===one&&p.ids.includes(x.id)).map(x=>[x.id,a+'/'+x.id+'/cover.jpg']))}};
  if(action==='binder-view'){
   const item=boothBooks().find(x=>x.id===p.id);
   if(!item)return {error:{message:'BINDER_UNAVAILABLE'}};
   return {data:{...item,binder_id:item.id,pockets:testPockets,cover:a+'/'+p.id+'/cover.jpg',pages:[{id:'p1',path:a+'/'+p.id+'/page1.jpg'},{id:'p2',path:a+'/'+p.id+'/page2.jpg'}],binders:boothBooks()}};
  }
  if(!staff)return {error:{message:'ADMIN_REQUIRED'}};
  if(action==='binder-mine')return {data:{booth:'01',binders:demoBooks.map(x=>({...x,linked:linked.includes(x.id)}))}};
  if(action==='binder-link')linked=[...new Set([...linked,...p.ids])];
  if(action==='binder-unlink')linked=linked.filter(x=>x!==p.id);
  return {data:{booth:'01',binders:boothBooks()}};
 }
 if(action==='market-mine'&&staff)return {data:{booth:'01',items:mySales.map(s=>({...s,linked:attached.includes(s.id)})),remaining:50-products.length-attached.length}};
 if(action==='market-link'&&staff){attached.push(...p.ids);return {data:detail()};}
 if(action==='market-unlink'&&staff){attached=attached.filter(x=>x!==p.id);return {data:detail()};}
 if(action==='names')return {data:{names:names(),walls:{'01':{revision:iconVersion,thumbnail:icon}}}};
 if(action==='detail'&&args.p_booth==='07')return {data:{...detail(),booth:'07',name:'용산골드카드',kakao:'https://open.kakao.com/o/TestOnly',photos:[],catalog:catalogState()}};
 if(action==='catalog-options'&&staff&&args.p_booth==='07')return {data:{revision:catalogRev,enabled:catalogEnabled,items:catalogItems.map(i=>({...i,selected:selected(i)}))}};
 if(action==='catalog-save'&&staff&&args.p_booth==='07'&&p.revision===catalogRev){
  catalogRev++;catalogEnabled=p.enabled;catalogKeys=p.chosen;
  return {data:catalogState()};
 }
 if(action==='detail')return {data:detail()};
 if(action==='photo')return {data:{photo:dataURL,revision:0,...products.find(x=>x.id===p.id)}};
 if(action==='product-set'){
  if(!staff)return {error:{message:'ADMIN_REQUIRED'}};
  const x=products.find(row=>row.id===p.id);Object.assign(x,p.product,{name:p.product.title});if(p.extra_photos)Object.assign(x,{thumb:p.thumb,photo:p.photo,extra_photos:p.extra_photos});return {data:detail()};
 }
 if(action==='set'){if(!staff)return {error:{message:'ADMIN_REQUIRED'}};if(Object.hasOwn(p,'thumbnail')){icon=p.thumbnail;iconVersion++;}name=p.name;vendorDescription=p.description;site=p.website;kakao=p.kakao;for(const product of products)if(Object.hasOwn(p.photo_names||{},product.id))product.name=p.photo_names[product.id];return {data:detail()};}
 if(action==='upload'){if(!staff||products.length+attached.length>=50)return {error:{message:'PHOTO_LIMIT'}};products.push({id:p.id,thumb:p.thumb,photo:p.photo,extra_photos:p.extra_photos,...p.product,name:p.product.title});return {data:detail()};}
 return {data:detail()};
 }if(action==='entry')return {data:{count:2,capacity:100,avatar:2212,colors:{},profile:{nickname}}};
 if(action==='resume')resumeCalls++;
 if(action==='join'&&needsName){
  joinCalls++;
  if(p.avatar!==2212||p.nickname_for!==a)return {error:{message:'LOGIN_REQUIRED'}};
  if(p.code!=='518672')return {data:{join_error:'BAD_CODE'}};
  if(p.initial_nickname==='중복')return {error:{message:'NICKNAME_TAKEN'}};
  nickname=p.initial_nickname;
  const joined=state();joined.people[0].name=nickname;return {data:joined};
 }
 if(action==='resume'&&(scenario==='logout'||scenario==='anonymous'))return {error:{message:'REJOIN_REQUIRED'}};
 if(action==='resume'||action==='sync')return {data:state()};
 if(action==='chat'){sent.push(p);return {data:state()};}
 if(action==='mine')return {data:{binders:[{id:one,title:'내 바인더 1',cover:a+'/'+one+'/cover.jpg',count:6},{id:two,title:'내 바인더 2',count:3}],share_ids:shareIds}};
 if(action==='share'){if(p.enabled===true&&!shareIds.includes(p.binder_id))shareIds.push(p.binder_id);if(p.enabled===false)shareIds=shareIds.filter(x=>x!==p.binder_id);if(p.binder_id===null)shareIds=[];return {data:state()};}
 if(action==='view'&&p.shelf)return {data:{binders:[{id:one,title:'공유 1',cover:b+'/'+one+'/cover.jpg',count:8},{id:two,title:'공유 2',color:'#557c99',count:3}]}};
 if(action==='view')return {data:{binder_id:p.binder_id||one,title:'테스트 바인더',description:'공개 바인더',pockets:9,cover_color:'#b9a6ca',cover:a+'/'+one+'/cover.jpg',pages:[{id:one,path:a+'/'+one+'/p1.jpg'},{id:two,path:a+'/'+one+'/p2.jpg'}],binders:[{id:one,title:'공유 1'},{id:two,title:'공유 2'}]}};
 return {data:state()};},storage:{from(){return {download:async()=>{await sleep(60);return {data:blob()};}};}}};
 window.confirm=()=>true;
 window.FUNY_WEB_AUTH={init:async()=>{},getSession:async()=>signedIn?({user:{id:a}}):null,signOut:async()=>{signedIn=false;signOutCalls++;authListener?.(null);return {ok:true};},onChange(fn){authListener=fn;return()=>{};},client};
 // URLs in the test are not opened. WebSocket/production auth is never invoked (no JWT).
 const wait=async(test,label)=>{for(let i=0;i<220;i++){if(test())return;await sleep(35);}throw Error('timeout: '+label);};
 const assert=(t,l)=>{if(!t)throw Error(l);};
 window.addEventListener('error',event=>{document.body.dataset.smokeError=String(event.message);});
 window.addEventListener('DOMContentLoaded',async()=>{
 try{
 const reviewGuide=()=>{
  e('join-button').click();
  const dialog=e('show-entry-guide'),check=e('show-entry-guide-check'),next=e('show-entry-guide-continue');
  assert(dialog.open&&!check.checked&&next.disabled&&!e('invite-dialog').open,'fresh guide without preselection');
  next.dispatchEvent(new MouseEvent('click'));
  assert(dialog.open&&!e('invite-dialog').open&&!joinCalls,'unchecked guide cannot continue');
  check.click();assert(!next.disabled,'enable continue');
  check.click();assert(next.disabled,'uncheck blocks continue');
  check.click();next.click();
  assert(!dialog.open&&e('invite-dialog').open&&!joinCalls,'acknowledgement alone cannot join');
 };
 if(needsName){
  await wait(()=>!e('join-button').hidden,'lobby');
  assert(!resumeCalls&&e('game').hidden,'no auto-resume for missing or assigned name');
  assert(e('profile-name').textContent==='닉네임 설정 필요'&&e('entry-next').textContent==='닉네임과 입장코드 입력','prompt for a chosen name');
  reviewGuide();
  const field=e('entry-nickname'),code=e('code'),submit=e('invite-submit');
  assert(e('invite-dialog').open&&!field.disabled&&document.activeElement===field,'inline nickname field');
  code.value='111111';field.value='!';submit.click();await sleep(25);
  assert(!joinCalls&&field.getAttribute('aria-invalid')==='true','malformed nickname blocked');
  for(const value of ['FUNY회원1111','FUNY회원111111','FUNY회원B7C9','funy회원abcdef']){
   field.value=value;field.dispatchEvent(new Event('input'));submit.click();await sleep(25);
   assert(!joinCalls&&e('invite-status').textContent.includes('자동 생성'),'assigned format blocked');
  }
  field.value='수집가12';field.dispatchEvent(new Event('input'));submit.click();
  await wait(()=>!submit.disabled&&code.getAttribute('aria-invalid')==='true','incorrect invite');
  assert(nickname===originalName&&field.value==='수집가12','wrong invite keeps draft, no save');
  code.value='518672';code.dispatchEvent(new Event('input'));field.value='중복';submit.click();
  await wait(()=>!submit.disabled&&e('invite-status').textContent.includes('이미 사용'),'duplicate shown');
  assert(code.value==='518672'&&e('game').hidden,'duplicate preserves code');
  field.value='수집가12';field.dispatchEvent(new Event('input'));submit.click();
  await wait(()=>!e('game').hidden,'join with initial name');
  assert(nickname==='수집가12'&&!e('invite-dialog').open&&e('profile-name').textContent===nickname,'profile saved');
 }else if(scenario==='logout'){
  await wait(()=>!e('entry-logout').hidden&&!e('join').hidden&&!e('join-button').hidden,'authenticated entry');
  assert(e('entry-logout').closest('.entry-profile')&&e('profile-name').textContent===originalName,'logout adjacent to profile');
  const saved=e('avatar-compact').dataset.avatar;
  e('edit-avatar').click();
  const hero=e('avatar-preview'),pick=(id,index)=>e(id).children[index].click();
  assert(e('avatar-dialog').open&&e('avatar-sheet').dataset.part==='1'&&hero.dataset.avatar===saved,'hair opens with saved look');
  assert(e('avatar-options').children[0].textContent==='숏 크롭컷'&&e('avatar-options').children[1].textContent==='아이비리그컷','two short haircuts');
  // Real-clock browser: verify the hi-res atlas is present, not the 88px
  // offline fallback. --dump-dom's virtual clock can outrun image decoding.
  if(location.protocol!=='file:'){
   await wait(()=>hero.dataset.normalized==='true','lookbook decoded');
   const previewImage=new Image();
   previewImage.src=hero.style.getPropertyValue('--avatar').slice(5,-2);
   await previewImage.decode();
   assert(previewImage.width===3*264&&previewImage.height===4*264,'hi-res daily look in all directions');
   assert(getComputedStyle(hero).imageRendering==='auto','native illustration detail');
  }
  e('avatar-next').click();e('avatar-walk').click();
  assert(hero.style.getPropertyValue('--atlas-y')==='33.33333%'&&hero.classList.contains('av-moving'),'turn and walk preview');
  // Five independent hair styles × five garments, without changing saved IDs.
  const combinations=new Set();
  for(let h=0;h<5;h++){
   pick('avatar-tabs',1);assert(e('avatar-options').children.length===5,'five hair styles');
   pick('avatar-options',h);
   pick('avatar-tabs',3);assert(e('avatar-options').children.length===5,'five garments');
   for(let o=0;o<5;o++){
    pick('avatar-options',o);
    assert(Number(hero.dataset.avatar)===2212+1600*h+4*o,'stable wardrobe slots');
    combinations.add(hero.dataset.avatar);
   }
  }
  assert(combinations.size===25,'all combinations are independent');
  e('avatar-reset').click();pick('avatar-tabs',1);
  pick('avatar-options',1);pick('avatar-palette',3);
  assert(hero.dataset.avatar!==saved&&e('avatar-compact').dataset.avatar===saved,'draft only');
  e('avatar-reset').click();
  assert(hero.dataset.avatar===saved&&!hero.classList.contains('av-moving'),'reset without saving');
  pick('avatar-tabs',0);pick('avatar-options',1);pick('avatar-tabs',1);
  assert(e('avatar-options').children[0].textContent==='단발','alternate atlas labels');
  e('cancel-avatar').click();assert(e('avatar-compact').dataset.avatar===saved,'cancel does not write');
  assert(e('entry-next').textContent==='입장코드 입력하기'&&e('entry-login-help').hidden,'existing profile CTA');
  assert(e('entry-count').textContent==='접속 중 2 / 100명','current occupancy');
  e('poster-open').click();assert(e('poster-dialog').open&&e('poster-full').src.endsWith('/show-entry-hall-v3.webp'),'full event poster');e('poster-close').click();
  e('join-button').click();e('show-entry-guide-check').click();e('show-entry-guide-close').click();
  assert(!e('show-entry-guide').open&&!e('invite-dialog').open&&!joinCalls,'dismiss checked guide without joining');
  reviewGuide();assert(e('entry-nickname-fields').hidden&&e('entry-nickname').disabled,'named account code only');e('invite-close').click();
  reviewGuide();e('invite-close').click();
  e('entry-logout').click();await wait(()=>!e('login').hidden&&e('join').hidden&&e('entry-logout').hidden,'signed out entry');
  assert(!e('entry-login-help').hidden&&e('entry-count').textContent==='정원 100명','clear occupancy after logout');
  assert(signOutCalls===1&&e('profile-name').textContent==='수집가'&&e('game').hidden,'single logout and clean state');
 }else if(scenario==='anonymous'){
  await wait(()=>!e('login').hidden,'logged out entry');
  assert(e('entry-logout').hidden&&e('join').hidden&&signOutCalls===0,'no logout button for anonymous');
 }else{
 await wait(()=>!e('game').hidden,'entered lounge');
 assert(document.querySelector('.header .eyebrow').textContent==='FUNY PIN · 온라인 카드쇼'&&e('room-title').textContent==='퍼니카드쇼'&&e('join-title').textContent==='퍼니카드쇼','online card show headings');
 if(scenario==='binder'||scenario==='vendor')assert(e('zone-label').textContent===(scenario==='binder'?'트레이딩 존':'자유 이동'),'location label follows trade zone');
 if(scenario==='hosts'){
  const nodes=()=>[...document.querySelectorAll('.booth-host')];
  const host=id=>nodes().find(n=>n.dataset.host===id);
  assert(nodes().length===6&&!host('04')&&host('07'),'five assigned hosts plus the shop keeper');
  assert(host('07').querySelector('.sprite').style.getPropertyValue('--avatar').includes('gold-host.png'),'shop artwork');
  assert(document.querySelectorAll('.actor').length===2,'hosts are not players');
  assert(host('02').querySelector('.sprite').dataset.avatar==='10239','saved booth look');
  assert(nodes().every(n=>getComputedStyle(n).pointerEvents==='none'&&+n.style.zIndex<+document.querySelector('[data-booth-id="'+n.dataset.host+'"]').style.zIndex),'behind table, not interactive');
  const tag=id=>host(id).querySelector('.host-tag');
  assert(nodes().every(n=>tag(n.dataset.host).textContent===(n.dataset.host==='07'?'용산골드카드':offline[n.dataset.host].name)),'profile names instead of NPC');
  const before=host('03');
  offline['03'].name='별콩';
  await wait(()=>tag('03').textContent==='별콩','nickname updated on sync');
  assert(host('03')===before,'name refresh keeps the walker');
  const look=offline['02'];delete offline['02'];
  await wait(()=>!host('02'),'online owner removes stand-in');
  assert(nodes().length===5&&host('07'),'only that stand-in removed');
  offline['02']={...look,avatar:14211};
  await wait(()=>host('02')?.querySelector('.sprite').dataset.avatar==='14211','new look on return');
  assert(nodes().length===6&&tag('02').textContent==='bluecat','no duplicate on update, name restored');
  e('leave').click();await wait(()=>e('game').hidden,'left');
  assert(!nodes().length,'stand-ins removed on leave');
 }else if(scenario==='binder'){
  assert(!e('picker').open&&e('count').textContent==='2권','entry stays on map, available count excludes self');
  e('table-toggle').click();await wait(()=>document.querySelector('#people .tz-view'),'peer binder');
  assert(e('picker').open&&e('tz-head-count').textContent==='참가자 2명'&&document.querySelector('#people .tz-view').textContent==='바인더 선택','shared participant first');
  document.querySelector('.tz-more').click();assert(document.querySelector('.tz-mute').textContent==='말풍선 숨기기','mute under more');
  document.querySelector('.tz-more').click();
  document.querySelector('#people .tz-view').click();await wait(()=>e('tz-covers').children.length===2,'two covers');
  assert(!e('viewer').open&&e('tz-covers').textContent.includes('8페이지'),'choose before opening');
  e('tz-covers').firstElementChild.click();
  await wait(()=>e('viewer').open&&!e('page-img').hidden&&e('page-img').src.startsWith('blob:'),'cover loaded');
  assert(e('moa-viewer-select').options.length===2,'multi-binder selector');
  assert(e('booth-price-toggle').hidden&&priceCalls===0,'peer shares do not request booth prices');
  const old=e('page-img').src;e('next').click();assert(e('page-img').src===old&&!e('page-img').hidden,'previous page retained immediately');
  await wait(()=>e('page-img').src!==old&&!e('page-img').hidden,'next loaded');e('mode-all').click();
  await wait(()=>e('binder-overview').children.length===3,'overview pages');e('binder-overview').children[2].click();
  await wait(()=>!e('binder-single').hidden&&!e('page-img').hidden,'overview selects page');
  e('viewer').close();await sleep(50);assert(e('picker').open&&!e('tz-shelf').hidden,'back to covers');e('tz-back').click();e('binders').click();
  await wait(()=>e('binder-options').querySelectorAll('[data-binder-id]').length===2,'share toggles');
  const toggles=e('binder-options').querySelectorAll('[data-binder-id]');toggles[0].click();await wait(()=>toggles[0].getAttribute('aria-checked')==='true','share on 1');
  toggles[1].click();await wait(()=>toggles[1].getAttribute('aria-checked')==='true','share on 2');
  toggles[0].click();await wait(()=>toggles[0].getAttribute('aria-checked')==='false','share off 1');
  assert(e('count').textContent==='2권'&&e('tz-mine-count').textContent==='1권','peer counts and own counts independent');
  e('withdraw').click();assert(!e('tz-confirm').hidden&&shareIds.length===1,'ask first');
  e('tz-cancel').click();assert(shareIds.length===1,'cancel retains ON');
  e('withdraw').click();e('tz-accept').click();await wait(()=>!shareIds.length&&e('tz-confirm').hidden,'clear after confirmation');
  e('table-close').click();assert(!e('picker').open,'back to game');
 }else if(scenario==='chat'){
  const $=s=>document.querySelector(s),find=(selector,text)=>[...document.querySelectorAll(selector)].find(x=>x.textContent.trim()===text);
  await wait(()=>find('.trade-chat-channel','주변')&&!$('.trade-chat-channel').disabled,'chat controls enabled');
  await wait(()=>!e('trade-chat-notice').hidden,'admin notice visible');
  e('chat').value='안녕하세요';e('chat-form').requestSubmit();
  await wait(()=>sent.length===1,'nearby send');assert(sent[0].scope==='nearby'&&sent[0].text==='안녕하세요','nearby payload');
  await wait(()=>e('chat-dock').offsetHeight===64,'one-row composer');
  const [recent,entry,fast,sendButton]=$('#chat-form .row').children;
  assert(recent.getAttribute('aria-label')==='최근 대화'&&entry.contains(e('chat'))&&entry.querySelectorAll('.trade-chat-channel').length===1&&fast.getAttribute('aria-label')==='빠른 말'&&sendButton===e('send'),'chat bar order and inline selector');
  assert(!recent.textContent&&!fast.textContent&&recent.querySelector('svg')&&fast.querySelector('svg'),'icons only');
  assert(e('joystick').getClientRects().length>0,'joystick initially visible');
  const audience=entry.querySelector('.trade-chat-channel');
  await sleep(2050);fast.click();
  const picks=[...document.querySelectorAll('.trade-chat-phrase')];
  assert(picks.length===6&&picks.every(x=>x.getClientRects().length)&&!$('.trade-chat-quick [role="tab"]'),'six quick phrases without tabs');
  find('.trade-chat-phrase','안녕하세요! 👋').click();
  assert(e('chat').value==='안녕하세요! 👋'&&sent.length===1,'greeting staged in nearby');
  audience.click();
  assert(audience.textContent==='전체'&&!e('chat').value,'one tap to hall, no nearby draft');
  fast.click();find('.trade-chat-phrase','몇 페이지에 있나요?').click();
  assert(e('chat').value==='몇 페이지에 있나요?'&&sent.length===1,'page question staged in hall');
  audience.click();
  assert(audience.textContent==='주변'&&e('chat').value==='안녕하세요! 👋','one tap back restores nearby draft');
  audience.click();
  assert(e('chat').value==='몇 페이지에 있나요?'&&sent.length===1,'hall draft restored without sending');
  e('chat').value='';e('chat').dispatchEvent(new Event('input'));fast.click();
  assert($('.trade-chat-quick').scrollWidth<=$('.trade-chat-quick').clientWidth,'no horizontal phrase strip');
  find('.trade-chat-phrase','감사합니다!').click();await sleep(60);
  assert(sent.length===1&&e('chat').value==='감사합니다!'&&document.activeElement!==e('chat'),'quick phrase stages without sending or keyboard');
  e('send').click();await wait(()=>sent.length===2,'quick hall send');assert(sent[1].scope==='hall'&&sent[1].text==='감사합니다!','trade payload');
  const beforeMapHeight=e('map').clientHeight;$('.trade-chat-action[aria-label="최근 대화"]').click();await wait(()=>document.querySelector('.trade-chat-log').textContent.includes('전체 테스트 대화'),'history rendered');
  assert(e('map').clientHeight===beforeMapHeight&&beforeMapHeight>0,'history overlay retains map size');
  assert(!e('joystick').getClientRects().length,'joystick hidden with pinned transcript');
  recent.click();assert(e('joystick').getClientRects().length>0,'joystick returns on close');
  recent.click();await wait(()=>$('.chat-open-binder'),'reopen recent');
  const logPanel=$('.trade-chat-history'),grip=$('.chat-grip'),startHeight=logPanel.offsetHeight;
  grip.click();await wait(()=>logPanel.offsetHeight>startHeight,'expand pinned history');
  e('chat').focus();assert(!logPanel.hidden,'typing retains history');
  e('chat').blur();$('.trade-chat-action[aria-label="빠른 말"]').click();
  assert(!logPanel.hidden&&!$('.trade-chat-quick').hidden,'quick actions and history coexist');
  $('.trade-chat-action[aria-label="빠른 말"]').click();grip.click();await sleep(60);
  assert(!logPanel.hidden&&e('map').clientHeight===beforeMapHeight,'close tools without hiding history');
  await wait(()=>$('.chat-open-binder'),'binder link for sharing peer');
  $('.chat-open-binder').click();await wait(()=>e('viewer').open&&e('viewer-title').textContent==='테스트 바인더','chat binder read');
  e('viewer').querySelector('[data-close]').click();await wait(()=>!e('viewer').open,'back to chat');
  assert(!$('.trade-chat-history').hidden,'keep chat on binder return');
  peerShared=false;
  await wait(()=>!$('.chat-open-binder'),'share revoked removes link');
  $('.chat-more').click();find('.trade-chat-mini','숨기기').click();await wait(()=>!document.querySelector('.trade-chat-log').textContent.includes('전체 테스트 대화'),'mute hides log');
  document.querySelector('.trade-chat-muted summary').click();find('.trade-chat-muted-list button','참가자 · 표시').click();await wait(()=>document.querySelector('.trade-chat-log').textContent.includes('전체 테스트 대화'),'unmute restores log');
  $('.chat-more').click();find('.trade-chat-mini','신고').click();await wait(()=>[...document.querySelectorAll('.trade-chat-dialog')].some(x=>x.open&&x.getAttribute('aria-label')==='메시지 신고'),'report dialog');
  find('.trade-chat-dialog button','신고 보내기').click();await wait(()=>didReport&&!!find('.trade-chat-mini','신고됨'),'report success');
  assert(!$('.chat-manage').textContent&&$('.chat-manage svg'),'icon-only management');$('.chat-manage').click();await wait(()=>!!find('.trade-chat-dialog button','처리 완료'),'admin reports');
  document.querySelector('.trade-chat-dialog[aria-label="채팅 관리"] textarea').value='새로운 공지';
  find('.trade-chat-dialog button','공지 등록').click();await wait(()=>e('trade-chat-notice').textContent.includes('새로운 공지'),'announcement updated');
  find('.trade-chat-dialog button','처리 완료').click();await wait(()=>handled,'handled report');
 }else if(scenario==='shop'){
  for(let i=1;i<=2;i++){
   await wait(()=>!e('booth-prompt').hidden,'shop approach');
   e('booth-open').click();
   await wait(()=>document.querySelector('.shop-info'),'shop read model');
   const store=document.querySelector('.vendor-shop'),info=store.textContent;
   assert(!document.querySelector('.booth-byline')&&!store.querySelector('.shop-heading h3')&&store.querySelector('.shop-detail'),'no duplicate header or store title, detail link retained');
   assert(info.includes('매장 주소 '+i)&&info.includes('11:00~18:00')&&shopReads===i,'refresh only when reopened');
   assert(info.includes('포켓몬')&&info.includes('싱글카드')&&!info.includes('원피스'),'only current titles and services');
   assert(!store.querySelector('.shop-gallery')&&!store.querySelector('.shop-action')&&document.querySelectorAll('.booth-links .shop-action').length===1&&store.querySelector('.shop-detail').getAttribute('href')==='/shops.html#/shop/KR-SEO-046','unsafe images and links omitted');
   const insta=document.querySelector('.booth-links .shop-action'),contact=insta.nextElementSibling;
   assert(Math.abs(insta.offsetWidth-contact.offsetWidth)<=1&&insta.offsetWidth>0,'equal shop footer actions');
   assert(insta.textContent==='인스타그램'&&contact.href==='https://open.kakao.com/o/TestOnly'&&contact.querySelector('svg')&&contact.textContent.includes('문의하기')&&e('booth-content').querySelectorAll('.vendor-kakao').length===1,'single shop Kakao button right after Instagram');
   assert(!document.querySelector('.vendor-edit')&&!document.querySelector('.vendor-gallery-head')&&e('booth-tab-sales').hidden,'shop permission and product isolation');
   assert(e('booth-tab-info').getAttribute('aria-selected')==='true'&&!e('booth-pane-info').hidden&&e('booth-tab-books').hidden,'shop defaults to information, no empty visitor tabs');
   e('booth-close').click();await sleep(80);
  }
  const get=selector=>document.querySelector(selector);
  async function openShop(admin){
   staff=admin;e('booth-open').click();await wait(()=>get('.shop-info'),'shop detail');
  }
  async function settings(){
   assert(get('.booth-shop-tag').nextElementSibling===get('.vendor-edit'),'shop tag precedes edit');
   e('booth-tab-sales').click();
   const filters=get('.booth-filters'),config=get('.fp-booth-products .vendor-book-add');
   if(filters){
    const f=filters.getBoundingClientRect(),b=config.getBoundingClientRect();
    assert(f.right<=b.left&&Math.abs(f.top+f.height/2-b.top-b.height/2)<2,'settings beside filters');
   }
   config.click();await wait(()=>get('.fp-toggle'),'catalog options');
  }
  async function save(){
   get('.fp-selector .fp-footer .primary').click();await wait(()=>!get('.fp-selector'),'saved');
  }
  async function closeShop(){e('booth-close').click();await sleep(80);}
  await openShop(true);await settings();
  assert(get('.fp-toggle').getAttribute('aria-checked')==='false'&&!get('.fp-choice'),'OFF by default');
  get('.fp-toggle').click();get('.fp-choice input').click();
  get('.fp-selector [data-kind="graded"]').click();get('.fp-choice input').click();
  await save();await closeShop();await openShop(false);
  assert(get('.booth-tabs').firstElementChild===e('booth-tab-info')&&get('[role=tab][aria-selected=true]')===e('booth-tab-info')&&e('booth-pane-sales').hidden,'store info first even with products');
  e('booth-tab-sales').click();
  assert(!get('.fp-booth-products .vendor-book-add')&&get('.fp-linked-item').textContent.includes('전시 박스'),'visitor sees chosen box');
  assert(!e('booth-pane-sales').textContent.includes('제외한 박스'),'unselected product not present');
  assert(get('.booth-filters [data-kind=all]').getAttribute('aria-pressed')==='true'&&get('#booth-tab-sales .booth-count').textContent==='2','all items selected on entry');
  get('.booth-filters [data-kind=graded]').click();
  const grade=get('.fp-linked-item:not([hidden])');
  assert(grade.textContent.includes('가격 문의')&&grade.href.includes(one)&&get('[data-product-kind=box]').hidden,'linked inquiry item, no fake price');
  assert(!get('.booth-links').hidden&&get('.vendor-kakao').getClientRects().length,'inquiry stays visible on sales');
  e('booth-tab-info').click();e('booth-tab-sales').click();
  assert(grade.getClientRects().length&&get('[data-product-kind=box]').hidden,'filters survive tab change');
  await closeShop();await openShop(true);await settings();
  get('.fp-toggle').click();await save();await closeShop();await openShop(false);
  assert(e('booth-tab-sales').hidden&&!get('.fp-linked-item'),'OFF is hidden for visitors');
  await closeShop();await openShop(true);await settings();get('.fp-toggle').click();
  assert(get('.fp-choice input').checked,'OFF retains choices');
  get('.fp-selector .trade-icon').click();
  get('.vendor-edit').click();
  assert(get('.booth-shop-tag').nextElementSibling===get('.vendor-edit')&&get('.vendor-edit').textContent==='저장','shop tag precedes save');
  assert(e('booth-dialog').classList.contains('booth-browse')&&getComputedStyle(e('booth-content')).overflowY==='auto','shop shared shell, scrolling edit body');
  await closeShop();
 }else if(scenario==='booth-prices'){
  // The headless file runner can skip observer callbacks as its virtual clock jumps.
  // Exercise the bounded overview fallback here; HTTP mobile tests use real observers.
  if(location.protocol==='file:')window.IntersectionObserver=undefined;
  const $=s=>document.querySelector(s),labels=()=>[...document.querySelectorAll('.booth-price-label')].map(x=>x.textContent);
  const toggle=e('booth-price-toggle'),menu=e('moa-viewer-select');
  const choose=id=>{menu.value=id;menu.dispatchEvent(new Event('change'));};
  await wait(()=>!e('booth-prompt').hidden,'approach booth');e('booth-open').click();await wait(()=>$('.vendor-book-open'),'visitor binder');
  e('booth-tab-books').click();assert(priceCalls===0,'no price lookup in booth list');
  $('.vendor-book-open').click();
  await wait(()=>e('viewer').open&&!toggle.hidden&&!e('page-img').hidden,'public price control');
  assert(toggle.getAttribute('aria-checked')==='false'&&!labels().length,'price display starts off');
  toggle.click();await wait(()=>toggle.getAttribute('aria-checked')==='true','show prices');
  assert(!labels().length,'no tags on cover');e('next').click();
  await wait(()=>labels().length===2,'visible prices only');
  assert(labels().join('/')==='8.5만원/2,500원','redacted and invalid slots skipped');
  const marker=$('#binder-single .booth-price-marker:last-child');
  assert(marker.style.gridColumn===(testPockets<9?'2':'3')&&marker.style.gridRow===String(testPockets/(testPockets<9?2:3)),'last slot location');
  $('#binder-single .booth-price-marker').click();
  assert(e('booth-price-info').textContent.includes('85,000원'),'exact price detail');
  e('next').click();await wait(()=>labels().join()==='0원','page-specific zero price');assert(e('booth-price-info').hidden,'old detail cleared');
  e('mode-all').click();
  await wait(()=>$('#binder-overview .booth-price-label'),'overview prices');
  assert(!$('#binder-overview button button')&&!$('#binder-single .booth-price-grid'),'overview navigation preserved');
  toggle.click();assert(!labels().length&&e('booth-price-state').textContent==='OFF','toggle clears amount');
  toggle.click();await wait(()=>labels().length>0,'toggle on in overview');
  e('binder-overview').children[1].click();await wait(()=>labels().length===2,'overview opens correct page');
  choose(two);await wait(()=>e('viewer-title').textContent===demoBooks[1].title&&toggle.hidden&&priceCalls>=4,'private binder no prices');
  assert(!labels().length&&!e('viewer').textContent.includes('987,654'),'hidden master switch wins');
  choose(one);await wait(()=>!toggle.hidden,'reselect');assert(e('booth-price-state').textContent==='OFF','new binder resets toggle');
  priceError=true;toggle.click();await wait(()=>toggle.hidden,'failure clears prices');
  await wait(()=>!e('page-img').hidden,'cover stays readable after failure');assert(!labels().length&&e('viewer').open,'failure leaves binder readable');
  $('[data-close="viewer"]').click();assert(toggle.hidden&&!labels().length&&!e('booth-price-info').textContent,'closed clean');
 }else if(scenario==='booth-binders'){
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const reopen=async()=>{e('booth-close').click();await sleep(75);e('booth-open').click();await wait(()=>$('#booth-dialog[data-vendor-loaded]'),'booth reloaded');};
  await wait(()=>!e('booth-prompt').hidden,'approach booth');e('booth-open').click();await wait(()=>$('#booth-dialog[data-vendor-loaded]'),'visitor');
  assert(!$('.vendor-book-add')&&$('.vendor-books').hidden,'visitor has no management UI');
  staff=true;await reopen();e('booth-tab-books').click();
  $('.vendor-book-add').click();
  await wait(()=>all('.vendor-shelf input').length===2,'show public binders');
  assert($('.vendor-book-save').disabled&&$('.vendor-shelf-link').href.includes('binder.html?view=mine'),'shelf controls');
  for(const box of all('.vendor-shelf input'))box.click();
  assert($('.vendor-book-save').textContent==='2개 등록하기','multi select');
  $('.vendor-book-save').click();await wait(()=>!$('.vendor-shelf').open&&all('.vendor-book-open').length===2,'register');
  assert(all('.vendor-thumb').length===9&&shareIds.length===0,'no product slots or peer toggles changed');
  assert($('.booth-book-grid').lastElementChild.matches('.vendor-book-add')&&$('.vendor-book-add').textContent==='+바인더 등록','add binder tile follows covers');
  $('.vendor-book-add').click();await wait(()=>all('.vendor-book-tag').length===2,'duplicate guard');$('.vendor-shelf').close();
  staff=false;await reopen();
  assert(!$('.vendor-book-add')&&!$('.vendor-book-remove')&&all('.vendor-book-open').length===2,'visitor after admin left');
  assert(!e('booth-tab-info')&&e('booth-tab-sales').getAttribute('aria-selected')==='true'&&e('booth-pane-books').hidden,'personal booth starts on sales');
  const gridWidth=$('.vendor-grid').clientWidth;
  e('booth-tab-books').click();
  assert(getComputedStyle($('.booth-book-grid')).gridTemplateColumns.split(' ').length===2&&all('.booth-cover').length===2,'two column shelf');
  if(location.protocol!=='file:')await wait(()=>$('.booth-cover.has-cover img'),'authorized cover');
  assert(all('.booth-cover')[1].textContent===demoBooks[1].title&&!all('.booth-cover')[1].querySelector('img'),'fallback title cover');
  assert(gridWidth>0&&$('.vendor-books').clientWidth===gridWidth&&e('booth-pane-sales').hidden,'binder and sales content have the same available width');
  $('.vendor-book-open').click();await wait(()=>e('viewer').open&&e('page-img').src.startsWith('blob:'),'booth read outside zone');
  assert(e('table-toggle').dataset.inside==='false'&&e('booth-dialog').open&&e('viewer-title').textContent===demoBooks[0].title,'separate booth viewer');
  e('next').click();await wait(()=>e('page-no').textContent.includes('1페이지'),'next page');
  e('moa-viewer-select').value=two;e('moa-viewer-select').dispatchEvent(new Event('change'));
  await wait(()=>e('viewer-title').textContent===demoBooks[1].title&&!e('page-img').hidden,'second binder');e('mode-all').click();assert(e('binder-overview').children.length===3,'overview');
  $('[data-close="viewer"]').click();assert(!e('viewer').open&&e('booth-dialog').open&&!e('page-img').hasAttribute('src'),'close returns to booth and clears preview');
  assert(!e('booth-pane-books').hidden,'viewer returns to selected tab');
  staff=true;await reopen();$('.vendor-edit').click();$('.vendor-editor input').value='draft';
  $('.vendor-book-remove').click();await wait(()=>all('.vendor-book-open').length===1,'remove');
  assert($('.vendor-editor input').value==='draft'&&linked[0]===two&&demoBooks.length===2,'draft and originals preserved');
  staff=false;await reopen();assert(all('.vendor-book-open').length===1&&$('.vendor-book-meta strong').textContent===demoBooks[1].title,'removed for visitor');
  products=[];await reopen();
  assert(e('booth-tab-sales').hidden&&e('booth-tab-books').getAttribute('aria-selected')==='true','binder-only booth opens on books');
  unavailable=true;$('.vendor-book-open').click();
  await wait(()=>!e('viewer').open&&$('.vendor-books').hidden,'private unlisted');
  assert(!e('page-img').hasAttribute('src')&&shareIds.length===0&&e('booth-tab-books').hidden&&!e('booth-pane-sales').hidden,'no stale binder or stranded tab');
 }else{
  const audience=document.querySelector('.trade-chat-channel');
  assert(audience.textContent==='주변'&&!audience.disabled,'nearby channel outside trade zone');
  audience.click();assert(audience.textContent==='전체','hall channel outside trade zone');audience.click();
  await wait(()=>!e('booth-prompt').hidden,'approach booth');e('booth-open').click();
  await wait(()=>e('booth-dialog').dataset.vendorLoaded,'vendor loaded');
  assert(!e('booth-dialog').querySelector('.vendor-edit'),'visitor cannot edit');
  assert(!shopReads&&!document.querySelector('.vendor-shop'),'other booths do not read store data');
  assert(e('booth-content').querySelector('.vendor-kakao').hostname==='open.kakao.com','valid Kakao link');
  assert(e('booth-content').querySelector('.vendor-kakao').getAttribute('aria-label')==='문의하기'&&e('booth-content').querySelector('.vendor-kakao svg'),'Kakao inquiry label and graphic');
  assert(e('booth-content').querySelectorAll('.vendor-thumb').length===49&&!e('booth-content').querySelector('.vendor-gallery-head')&&e('booth-tab-sales').querySelector('.booth-count').textContent==='49','49 of 50 products shown');
  const intro=document.querySelector('.booth-intro').getBoundingClientRect();
  assert(e('booth-kicker').textContent==='FUNY PIN · 부스'&&e('booth-kicker').offsetHeight>0&&intro.top>=e('booth-icon-slot').getBoundingClientRect().bottom&&intro.bottom<=e('booth-tab-sales').getBoundingClientRect().top,'kicker and intro order');
  assert(e('booth-content').querySelector('.vendor-product-title').textContent==='01'&&!e('booth-content').querySelector('.vendor-add'),'visitor sees default product number only');
  assert(getComputedStyle(e('booth-close')).outlineStyle==='none','no autofocus outline in touch mode');
  e('booth-content').querySelector('.vendor-thumb').click();await wait(()=>document.querySelector('.trade-vendor-full').open&&!document.querySelector('.trade-vendor-full img').hidden,'product full');
  document.querySelector('.trade-vendor-full').close();e('booth-close').click();await sleep(70);staff=true;e('booth-open').click();
  await wait(()=>e('booth-dialog').querySelector('.vendor-edit'),'authorized edit');
  assert(document.querySelector('.vendor-add-limit').textContent==='최대 50개'&&!document.querySelector('.vendor-gallery-head .hint'),'limit shown in add tile only');
  assert(e('booth-dialog').querySelector('.vendor-edit').textContent==='편집'&&e('booth-content').querySelector('.vendor-add'),'edit and last-slot add');
  assert(e('booth-title').nextElementSibling.classList.contains('vendor-edit')&&!document.querySelector('.vendor-chip'),'owner control follows title without number chip');
  assert(e('booth-icon-slot').getBoundingClientRect().right<=e('booth-title').getBoundingClientRect().left,'icon precedes title');
  const cols=getComputedStyle(e('booth-content').querySelector('.vendor-grid')).gridTemplateColumns.trim().split(/\s+/);assert(cols.length===2,'exact two-column grid');
  e('booth-content').querySelector('.vendor-add').click();await wait(()=>document.querySelector('.vendor-source').open,'photo source chooser');
  const sale=s=>document.querySelector(s);
  assert(sale('.vendor-market-open').textContent.startsWith('TCG 거래 상품 추가')&&sale('.vendor-manual-open').textContent.startsWith('신규 등록'),'two sale sources');
  sale('.vendor-market-open').click();await wait(()=>sale('.trade-market-register'),'empty sales list');
  assert(sale('.trade-market-register').getAttribute('href')==='/market.html?v=20270101-tradecheck2#/register','registration route');
  mySales=[{id:one,title:'판매글 1',provider:'daangn',tcg_category:'pokemon',item_type:'single',price:12000,currency:'KRW',image:'javascript:void(0)'},{id:two,title:'판매글 2',price:9000,reserved:true}];
  sale('.trade-market-reload').click();await wait(()=>sale('.trade-market-choice input'),'mine');
  const labelsAt=parent=>Array.from(parent.querySelectorAll('.trade-sale-labels:has(+ .trade-sale-title) .trade-sale-label'),n=>n.textContent).join('|');
  assert(labelsAt(sale('.trade-market-choice'))==='당근|포켓몬스터|싱글카드','linked sale labels above picker title');
  assert(!sale('.trade-market-choice:nth-child(2) .trade-sale-labels'),'no fabricated labels for legacy rows');
  const picks=document.querySelectorAll('.trade-market-choice input');
  picks[0].click();assert(picks[1].disabled,'49 photos leave one slot');
  sale('.trade-market-footer button').click();
  await wait(()=>sale('.trade-sale-link'),'linked listing');
  assert(!sale('.vendor-add')&&sale('.trade-sale-link').getAttribute('href')==='/market.html#/listing/'+one,'linked tile and shared limit');
  assert(sale('.trade-sale-link').textContent.includes('12,000원')&&!sale('.trade-sale-link img'),'price and unsafe thumbnail handling');
  e('booth-close').click();await sleep(80);staff=false;e('booth-open').click();
  await wait(()=>sale('.trade-sale-link'),'reopen as visitor');
  assert(labelsAt(sale('.trade-sale-link'))==='당근|포켓몬스터|싱글카드','visitor sees linked sale labels above title');
  assert(!sale('.vendor-tile:not(.trade-linked-sale) .trade-sale-labels'),'manual products unchanged');
  assert(!sale('.vendor-edit')&&!sale('.vendor-delete'),'visitor cannot change links');
  e('booth-close').click();await sleep(80);staff=true;e('booth-open').click();
  await wait(()=>sale('.vendor-edit'),'edit after reopen');sale('.vendor-edit').click();
  assert(e('booth-dialog').classList.contains('booth-browse')&&getComputedStyle(e('booth-content')).overflowY==='auto','personal shared shell, scrolling edit body');
  const detach=sale('.trade-linked-sale .vendor-delete');detach.click();detach.click();
  await wait(()=>sale('.vendor-add')&&!sale('.trade-linked-sale'),'unlink on booth only');
  assert(mySales.length===2&&attached.length===0,'original listing retained');
  assert(sale('#booth-title-row .vendor-edit').textContent==='저장'&&!sale('#booth-content .vendor-save'),'header replaces bottom save');
  sale('.vendor-edit').click();await wait(()=>sale('.vendor-edit').textContent==='편집'&&!sale('.vendor-toast').hidden,'saved toast');
  sale('.vendor-add').click();sale('.vendor-manual-open').click();
  assert(sale('.talk-photo-grid .talk-photo-add input[multiple]')&&sale('.talk-photo-plus').textContent==='+','TALK multi-photo grid');
  if(location.protocol==='file:'){
   // The virtual-clock --dump-dom runner cannot reliably schedule image decoding; verify
   // the cap from a refreshed mock response. HTTP/WebKit real-time smoke exercises the file input.
   document.querySelector('.vendor-source').close();products.push({id:'66666666-6666-4666-8666-666666666666',thumb:dataURL,name:''});
   e('booth-close').click();await sleep(80);e('booth-open').click();
  }else{
  const sourceInput=document.querySelector('.vendor-source input[type=file]:not([capture])');const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');ctx.fillStyle='#8657bc';ctx.fillRect(0,0,32,32);const dt=new DataTransfer();for(let i=0;i<6;i++){
   ctx.fillStyle='rgb('+i*36+',90,120)';ctx.fillRect(0,0,32,32);
   dt.items.add(new File([await new Promise(r=>canvas.toBlob(r,'image/png'))],i+'.png',{type:'image/png'}));
  }
  const fifth=dt.files[4];sourceInput.files=dt.files;sourceInput.dispatchEvent(new Event('change'));
  await wait(()=>!sale('.vendor-product-save').disabled,'photo prepared');
  assert(products.length===49,'selecting a photo does not publish');
  const items=()=>[...document.querySelectorAll('.talk-photo-item img')];
  assert(items().length===5&&sale('.talk-photo-add').hidden,'max five images');
  const cover=items()[0].src;
  sale('.talk-photo-item:last-of-type button').click();
  assert(items().length===4&&!sale('.talk-photo-add').hidden,'reopen picker when space available');
  const extra=new DataTransfer();extra.items.add(fifth);sourceInput.files=extra.files;sourceInput.dispatchEvent(new Event('change'));
  await wait(()=>!sale('.vendor-product-save').disabled&&items().length===5,'refill fifth photo');
  const setField=(k,v)=>{sale('.vendor-product-form [name='+k+']').value=v;};
  setField('title','테스트 상품');setField('price','15,000');setField('details','상세 전용 문구');setField('url','javascript:void(0)');
  sale('.vendor-product-save').click();
  assert(products.length===49&&sale('.product-notice').textContent.includes('https://'),'unsafe link blocked');
  setField('url','https://example.com/product');sale('.vendor-product-save').click();
  await wait(()=>sale('.vendor-product-price'),'price shown after upload');
  const last=[...document.querySelectorAll('.vendor-tile')].at(-1);
  assert(last.textContent==='테스트 상품15,000원'&&!last.querySelector('a'),'only title and price on tile');
  assert(last.querySelector('.vendor-thumb img').src===cover&&products.at(-1).extra_photos.length===4,'one slot, first image as cover');
  last.querySelector('.vendor-thumb').click();
  await wait(()=>sale('.trade-vendor-full .vendor-product-url'),'product detail link');
  const gallery=sale('.trade-vendor-full .shop-gallery');
  assert(gallery.querySelectorAll('.shop-slide').length===5&&gallery.querySelector('.shop-count').textContent==='1 / 5','five photo viewer');
  gallery.querySelector('[aria-label="다음 사진"]').click();
  assert(gallery.querySelector('.shop-count').textContent==='2 / 5','second photo');
  assert(sale('.vendor-product-details').textContent==='상세 전용 문구'&&sale('.vendor-product-url').href==='https://example.com/product','details and URL in viewer');
  sale('.trade-vendor-full').close();
  }
  await wait(()=>e('booth-content').querySelectorAll('.vendor-thumb').length===50,'50th product uploaded');
  assert(!e('booth-content').querySelector('.vendor-add')&&!e('booth-content').querySelector('.vendor-gallery-head .hint')&&e('booth-tab-sales').querySelector('.booth-count').textContent==='50','full gallery no add');
  e('booth-dialog').querySelector('.vendor-edit').click();
  const form=e('booth-content').querySelector('form'), inputs=form.querySelectorAll('input');inputs[0].value='퍼니카드';inputs[1].value='https://example.com/shop';inputs[2].value='https://open.kakao.com/o/abc123';const names=e('booth-content').querySelectorAll('[data-product-name]');assert(names.length===50&&names[0].placeholder==='01'&&names[49].placeholder==='50','default numbers in edit mode');names[0].value='테스트 카드';
  if(location.protocol!=='file:'){
   const input=form.querySelector('input[type=file]'),cv=document.createElement('canvas');cv.width=64;cv.height=36;
   cv.getContext('2d').fillRect(0,0,64,36);
   const dt=new DataTransfer();dt.items.add(new File([await new Promise(r=>cv.toBlob(r))],'icon.png',{type:'image/png'}));
   input.files=dt.files;input.dispatchEvent(new Event('change'));
   await wait(()=>sale('#booth-icon-slot img'),'pending thumbnail preview');
   assert(!sale('[data-wall-poster="01"] .vendor-wall-custom'),'no preview on wall before save');
  }
  sale('#booth-title-row .vendor-edit').click();
  await wait(()=>e('booth-title').textContent==='퍼니카드','edited title saved');
  assert(sale('.vendor-toast').textContent==='부스 정보를 저장했어요.','saved confirmation');
  if(location.protocol!=='file:'){
   assert(icon&&sale('[data-wall-poster="01"] .vendor-wall-custom image').getAttribute('href')===icon,'saved icon on personal wall');
   const wall=sale('[data-wall-poster="01"] .vendor-wall-custom image');
   assert(wall.getAttribute('width')==='64'&&wall.getAttribute('height')==='80'&&(wall.getAttribute('preserveAspectRatio')==='xMidYMid slice'||wall.previousElementSibling?.getAttribute('width')==='64'),'edge-to-edge artwork');
   assert(!sale('[data-wall-poster="07"]'),'no custom storefront poster');
  }
  assert(document.querySelector('[data-booth-id="01"] [data-booth-sign]').textContent==='퍼니카드','front panel text updated');
  assert(Math.abs(sale('.booth-links .vendor-link').offsetWidth-sale('.booth-links .vendor-kakao').offsetWidth)<=1,'equal personal footer actions');
  assert(e('booth-content').querySelector('.vendor-product-title').textContent==='테스트 카드'&&[...e('booth-content').querySelectorAll('.vendor-product-title')].at(-1).textContent===(location.protocol==='file:'?'50':'테스트 상품'),'saved title and existing product preserved');
 }
 }
 assert(!document.body.dataset.smokeError,'unexpected runtime '+document.body.dataset.smokeError);
 document.body.dataset.smokeResult='PASS';document.body.dataset.smokeScenario=scenario;
 }catch(err){document.body.dataset.smokeResult='FAIL';document.body.dataset.smokeError=String(err);document.body.dataset.smokeScenario=scenario;}
 });
}
try{
 for(const scenario of ['nickname','assigned4','assigned6','hosts','binder','vendor','shop','logout','anonymous','chat','booth-binders','booth-prices']){
  const inline='const jpeg='+JSON.stringify(jpeg)+';('+mock.toString()+')('+JSON.stringify(scenario)+');';
  const page=src.replace(/<script defer src="\.\/web-auth\.js[^"]*"><\/script>/, '<script>'+inline+'</script>').replace('<head>','<head><base href="'+pathToFileURL(root.endsWith('/')||root.endsWith('\\')?root:root+'/').href+'">');
  const p=join(temp,scenario+'.html');writeFileSync(p,page);
  const profile=join(temp,'profile-'+scenario);
  const result=execFileSync(chrome,['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--allow-file-access-from-files','--user-data-dir='+profile,'--window-size=390,844','--virtual-time-budget=24000','--dump-dom',pathToFileURL(p).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore'],maxBuffer:5*1024*1024});
  const body=result.match(/<body[^>]*>/)?.[0]||'';
  console.log(scenario,body);
  if(!body.includes('data-smoke-result="PASS"'))throw Error('Browser smoke failed: '+body);
 }
}finally{rmSync(temp,{recursive:true,force:true,maxRetries:3});}
