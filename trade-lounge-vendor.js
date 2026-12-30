/* Trade beta vendor booth module. Server derives vendor permissions from authenticated membership. */
(() => {
'use strict';
const digits=/^0[1-6]$/, uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO_LIMIT=9;
const jpeg=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const button=(text,fn,cls='')=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n;};
const clean=(v,n=600)=>typeof v==='string'?Array.from(v).slice(0,n).join(''):'';
function safeURL(v,kakao=false){
 if(!v)return '';
 try{const u=new URL(v);if(u.protocol!=='https:'||!u.hostname||u.username||u.password)return '';
 if(kakao&&!(u.hostname==='open.kakao.com'&&!u.port&&!u.search&&!u.hash&&/^\/o\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)))return '';
 return u.href;}catch{return '';}
}
function safeJpeg(v,max){return typeof v==='string'&&v.length<=max&&jpeg.test(v)?v:'';}
function link(text,url,cls){const a=el('a',cls,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function kakaoLink(url){
 const a=link('',url,'vendor-kakao');a.setAttribute('aria-label','문의하기');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 32 30');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const path=document.createElementNS(ns,'path');path.setAttribute('fill','currentColor');path.setAttribute('d','M16 3C8.3 3 2 7.7 2 13.5c0 3.7 2.6 7 6.5 8.9L7 27l5.3-3.2c1.2.2 2.4.3 3.7.3 7.7 0 14-4.7 14-10.6S23.7 3 16 3Z');
 const text=document.createElementNS(ns,'text');for(const [k,v] of Object.entries({x:'16',y:'16.4','text-anchor':'middle',fill:'#fee500','font-family':'Arial,sans-serif','font-size':'7.7','font-weight':'800','letter-spacing':'-.5'}))text.setAttribute(k,v);text.textContent='TALK';
 svg.append(path,text);a.append(svg,el('span','','문의하기'));return a;
}
async function preparePhoto(file){
 if(!(file instanceof Blob)||file.size>20*1024*1024)throw Error('PHOTO_SIZE');
 const objectURL=URL.createObjectURL(file);let img=new Image();
 try{
  await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=objectURL;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('BAD_PHOTO');
  function render(edge,crop,quality){
   const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas'),scale=Math.min(1,edge/Math.max(w,h));
   if(crop)c.width=c.height=edge;else{c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));}
   const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   if(crop){const short=Math.min(w,h);ctx.drawImage(img,(w-short)/2,(h-short)/2,short,short,0,0,edge,edge);}
   else ctx.drawImage(img,0,0,c.width,c.height);
   const result=c.toDataURL('image/jpeg',quality);c.width=c.height=1;return result;
  }
  let thumb='',photo='';
  for(const [edge,q] of [[320,.84],[280,.78],[240,.7]]){thumb=render(edge,true,q);if(thumb.length<=61440)break;}
  for(const [edge,q] of [[1800,.90],[1600,.84],[1400,.78],[1100,.70],[900,.64]]){photo=render(edge,false,q);if(photo.length<=655360)break;}
  if(!safeJpeg(thumb,61440)||!safeJpeg(photo,655360))throw Error('PHOTO_SIZE');return {thumb,photo};
 }finally{URL.revokeObjectURL(objectURL);img.src='';}
}
function mount({client,isPlaying,onNames}){
 const dialog=document.getElementById('booth-dialog'),host=document.getElementById('booth-content'),title=document.getElementById('booth-title');
 let selected=null,serial=0,namesSerial=0,record=null,busy=false,editing=false,photoSerial=0;
 const full=el('dialog','dialog trade-vendor-full');full.setAttribute('aria-label','상품 이미지 전체 보기');
 const fullHead=el('div','dialog-head');fullHead.append(el('h2','','상품 이미지'),button('×',()=>full.close(),'trade-icon'));
 const picture=el('img');picture.alt='상품 이미지';picture.hidden=true;const fullStatus=el('p','hint');full.append(fullHead,picture,fullStatus);document.body.append(full);
 full.addEventListener('close',()=>{photoSerial++;picture.hidden=true;picture.removeAttribute('src');});
 function ok(id,v){return isPlaying()&&dialog.open&&selected===id&&serial===v;}
 function message(error,fallback){const e=String(error?.message||'');return e.includes('ADMIN_REQUIRED')?'이 부스를 편집할 권한이 없어요.':e.includes('PHOTO_LIMIT')?'사진은 최대 9장까지 등록할 수 있어요.':e.includes('PHOTO_SIZE')?'사진 용량이 너무 커요. 다른 사진을 선택해 주세요.':e.includes('BAD_WEBSITE')?'홈페이지는 https:// 주소로 입력해 주세요.':e.includes('BAD_KAKAO')?'카카오 오픈채팅 초대 링크를 확인해 주세요.':/REJOIN_REQUIRED|ROOM_CLOSED|ACCESS_DENIED/.test(e)?'라운지에 다시 입장해 주세요.':fallback;}
 async function rpc(action,id=null,payload={}){
  if(!isPlaying())throw Error('REJOIN_REQUIRED');
  const c=client();if(!c?.rpc)throw Error('REJOIN_REQUIRED');
  const {data,error}=await c.rpc('trade_lounge_vendor',{p_action:action,p_booth:id,p_payload:payload});
  if(error)throw error;return data;
 }
 async function refreshNames(){
  if(!isPlaying()||document.hidden)return;
  const v=++namesSerial;try{const d=await rpc('names');if(!isPlaying()||v!==namesSerial)return;
   const out={};for(const [k,n] of Object.entries(d?.names||{}))if(digits.test(k)&&clean(n,10))out[k]=clean(n,10);
   onNames(out);
  }catch(_){}
 }
 function status(text,error=false){const n=host.querySelector('[data-vendor-status]');if(n){n.textContent=text;n.dataset.error=String(error);}}
 function loadRecord(d){if(!d||d.booth!==selected)throw Error('BAD_BOOTH');record={booth:d.booth,name:clean(d.name,10)||selected,description:clean(d.description,600),website:safeURL(d.website),kakao:safeURL(d.kakao,true),admin:d.admin===true,photos:(Array.isArray(d.photos)?d.photos:[]).filter(x=>uid.test(x?.id||'')&&safeJpeg(x.thumb,61440)).slice(0,PHOTO_LIMIT)};title.textContent=record.name;onNames({[selected]:record.name});}
 async function showPhoto(id){
  if(!record||!uid.test(id))return;const booth=selected,v=serial,t=++photoSerial;
  picture.hidden=true;picture.removeAttribute('src');fullStatus.textContent='이미지를 불러오는 중이에요.';if(!full.open)full.showModal();
  try{const d=await rpc('photo',booth,{id});if(!ok(booth,v)||t!==photoSerial||!full.open)return;const url=safeJpeg(d?.photo,655360);if(!url)throw Error('BAD_PHOTO');picture.src=url;picture.hidden=false;fullStatus.textContent='';}
  catch(e){if(ok(booth,v)&&t===photoSerial)fullStatus.textContent=message(e,'이미지를 불러오지 못했어요.');}
 }
 async function mutate(action,payload){
  if(!record?.admin||busy||!selected)return;const booth=selected,v=serial;
  busy=true;host.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=true);status(action==='upload'?'이미지를 등록하는 중이에요.':'저장하는 중이에요.');
  try{
   if(action==='upload')payload={id:crypto.randomUUID(),...await preparePhoto(payload.file)};
   if(!ok(booth,v))return;const d=await rpc(action,booth,payload);if(!ok(booth,v))return;loadRecord(d);editing=false;busy=false;render();status(action==='set'?'부스 정보를 저장했어요.':action==='upload'?'상품 이미지를 등록했어요.':'상품 이미지를 삭제했어요.');void refreshNames();
  }catch(e){if(ok(booth,v)){busy=false;host.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=false);status(message(e,'저장하지 못했어요. 다시 시도해 주세요.'),true);}}
  finally{if(ok(booth,v))busy=false;}
 }
 function field(label,value,type,limit){const wrap=el('label','vendor-field',label),input=el(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.value=value;input.maxLength=limit;wrap.append(input);return [wrap,input];}
 function render(){
  if(!record)return;host.replaceChildren();
  const head=el('div','vendor-info');head.append(el('span','vendor-chip','VENDOR '+record.booth));
  if(record.admin)head.append(button(editing?'편집 닫기':'편집',()=>{editing=!editing;render();},'vendor-edit'));
  host.append(head,el('p','vendor-description',record.description||'아직 등록된 부스 소개가 없어요.'));
  const links=el('div','vendor-links');if(record.website)links.append(link('홈페이지',record.website,'vendor-link'));if(record.kakao)links.append(kakaoLink(record.kakao));if(links.childElementCount)host.append(links);
  if(editing&&record.admin){
   const form=el('form','vendor-editor');
   const [a,name]=field('부스명 (최대 10자)',record.name,'text',20),[b,desc]=field('부스 소개',record.description,'textarea',600),[c,website]=field('홈페이지 링크',record.website,'url',500),[d,kakao]=field('카카오톡 오픈채팅 링크',record.kakao,'url',500);
   const save=el('button','primary','저장');save.type='submit';form.append(a,b,c,d,save);form.addEventListener('submit',e=>{e.preventDefault();const n=name.value.trim(),w=website.value.trim(),k=kakao.value.trim();if(!n||Array.from(n).length>10){status('부스명은 1~10자로 입력해 주세요.',true);return;}if(w&&!safeURL(w)){status('홈페이지는 https:// 주소로 입력해 주세요.',true);return;}if(k&&!safeURL(k,true)){status('카카오톡 오픈채팅 초대 링크를 입력해 주세요.',true);return;}void mutate('set',{name:n,description:desc.value.trim(),website:safeURL(w),kakao:safeURL(k,true)});});host.append(form);
  }
  const heading=el('div','vendor-gallery-head');heading.append(el('h3','','판매 상품'),el('span','hint',record.photos.length+' / '+PHOTO_LIMIT));host.append(heading);
  if(record.admin&&record.photos.length<PHOTO_LIMIT){
   const tools=el('div','vendor-tools');for(const [capture,label] of [[true,'사진 촬영'],[false,'사진 보관함']]){
    const input=el('input');input.type='file';input.accept='image/*';input.hidden=true;if(capture)input.setAttribute('capture','environment');
    input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(file)void mutate('upload',{file});});tools.append(button(label,()=>input.click()),input);
   }host.append(tools);
  }
  const grid=el('div','vendor-grid');
  for(const p of record.photos){
   const tile=el('article','vendor-tile'),open=button('',()=>void showPhoto(p.id),'vendor-thumb'),im=el('img');im.src=p.thumb;im.alt='판매 상품 이미지';im.loading='lazy';open.append(im);tile.append(open);
   if(record.admin){let armed=false;const del=button('삭제',()=>{if(!armed){armed=true;del.textContent='삭제 확인';return;}void mutate('remove',{id:p.id});},'vendor-delete');tile.append(del);}
   grid.append(tile);
  }
  if(record.photos.length)host.append(grid);else host.append(el('p','vendor-empty','등록된 상품 이미지가 없어요.'));
  const p=el('p','hint');p.dataset.vendorStatus='';p.setAttribute('role','status');host.append(p);
 }
 async function open(id){if(!digits.test(id)||!isPlaying())return;selected=id;record=null;editing=false;busy=false;const v=++serial;title.textContent='부스 '+id;host.replaceChildren(el('p','hint','부스 정보를 불러오는 중이에요.'));
  try{const d=await rpc('detail',id);if(!ok(id,v))return;loadRecord(d);render();}
  catch(e){if(ok(id,v)){const msg=el('p','hint',message(e,'부스 정보를 불러오지 못했어요.'));host.replaceChildren(msg,button('다시 시도',()=>void open(id)));}}
 }
 function reset(){serial++;photoSerial++;namesSerial++;selected=null;record=null;busy=false;editing=false;if(full.open)full.close();host.replaceChildren();}
 dialog.addEventListener('close',reset);
 setInterval(()=>{if(isPlaying()&&!document.hidden)void refreshNames();},20000);
 return {open,refreshNames,reset};
}
window.FUNY_TRADE_VENDOR={mount};
})();