/* Trade beta vendor booth module. Server derives vendor permissions from authenticated membership. */
(() => {
'use strict';
const digits=/^0[1-7]$/, uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO_LIMIT=50, PRODUCT_NAME_LIMIT=50, PRODUCT_PHOTOS=5;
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
function galleryPhotos(d){
 const extra=d?.extra_photos??[];
 if(!Array.isArray(extra)||extra.length>=PRODUCT_PHOTOS)throw Error('BAD_PHOTO');
 const urls=[d?.photo,...extra];
 if(urls.some(url=>!safeJpeg(url,655360)))throw Error('BAD_PHOTO');
 return urls;
}
function link(text,url,cls){const a=el('a',cls,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function kakaoLink(url){
 const a=link('',url,'vendor-kakao');a.setAttribute('aria-label','문의하기');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 32 30');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const path=document.createElementNS(ns,'path');path.setAttribute('fill','currentColor');path.setAttribute('d','M16 3C8.3 3 2 7.7 2 13.5c0 3.7 2.6 7 6.5 8.9L7 27l5.3-3.2c1.2.2 2.4.3 3.7.3 7.7 0 14-4.7 14-10.6S23.7 3 16 3Z');
 const text=document.createElementNS(ns,'text');for(const [k,v] of Object.entries({x:'16',y:'16.4','text-anchor':'middle',fill:'#fee500','font-family':'Arial,sans-serif','font-size':'7.7','font-weight':'800','letter-spacing':'-.5'}))text.setAttribute(k,v);text.textContent='TALK';
 svg.append(path,text);a.append(svg,el('span','','문의하기'));return a;
}
async function preparePhoto(file,asIcon=false){
 if(!(file instanceof Blob)||file.size>20*1024*1024)throw Error('PHOTO_SIZE');
 const objectURL=URL.createObjectURL(file);let img=new Image();
 try{
  const decode=src=>new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error('BAD_PHOTO'));img.src=src;});
  try{await decode(objectURL);}catch(_){
   // iOS WebViews can fail to resolve a camera/library file's object URL; retry the same local bytes.
   const fallback=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error('BAD_PHOTO'));reader.readAsDataURL(file);});
   await decode(fallback);
  }
  if(!img.naturalWidth||!img.naturalHeight)throw Error('BAD_PHOTO');
  function render(edge,crop,quality){
   const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas'),scale=Math.min(1,edge/Math.max(w,h));
   if(crop)c.width=c.height=edge;else{c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));}
   const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   if(crop){const short=Math.min(w,h);ctx.drawImage(img,(w-short)/2,(h-short)/2,short,short,0,0,edge,edge);}
   else ctx.drawImage(img,0,0,c.width,c.height);
   const result=c.toDataURL('image/jpeg',quality);c.width=c.height=1;return result;
  }
  if(asIcon){
   for(const [edge,q] of [[224,.9],[192,.84],[160,.78],[128,.70]]){
    // Store the aspect ratio, not letterbox pixels. The header contains it;
    // the wall crops to the dimensions of the existing poster.
    const image=render(edge,false,q);
    if(safeJpeg(image,24599))return image;
   }
   throw Error('PHOTO_SIZE');
  }
  let thumb='',photo='';
  for(const [edge,q] of [[320,.84],[280,.78],[240,.7]]){thumb=render(edge,true,q);if(thumb.length<=61440)break;}
  for(const [edge,q] of [[1800,.90],[1600,.84],[1400,.78],[1100,.70],[900,.64]]){photo=render(edge,false,q);if(photo.length<=655360)break;}
  if(!safeJpeg(thumb,61440)||!safeJpeg(photo,655360))throw Error('PHOTO_SIZE');return {thumb,photo};
 }finally{URL.revokeObjectURL(objectURL);img.src='';}
}
// Same read model and gallery order as TCG MAP. This is not editable vendor inventory.
const GOLD_SHOP = 'KR-SEO-046';
const SHOP_FIELDS = 'id,name,is_active,status,address,nearest_station,walk_minutes,hours_display,closed_display,parking_status,phone,naver_map_url,google_map_url,instagram_url,website_url,tcg,features,images';
const titles = {pokemon:'포켓몬',one_piece:'원피스',dragon_ball:'드래곤볼',riftbound:'리프트바운드',other:'기타 TCG'};
const services = {single:'싱글카드',graded:'등급카드',vintage:'빈티지카드',oripa:'오리파',box:'박스제품',pack:'낱개팩',supplies:'카드용품',buy:'카드매입',consignment:'위탁판매',grading:'등급대행',play_space:'플레이공간',unmanned:'무인매장',tax_free:'면세'};
function shopPhotos(shop) {
 const list = Array.isArray(shop.images) ? shop.images : [];
 const images = [];
 for (const row of list) {
  if (row?.type !== 'gallery') continue;
  const src = row.storage_path || row.source_path;
  if (typeof src !== 'string' || !src.trim()) continue;
  let url;
  try { url = new URL(src, location.href); } catch { continue; }
  const stored = url.origin === 'https://wdttzpbmqavaqfcbaywj.supabase.co' &&
   url.pathname.startsWith('/storage/v1/object/public/shop-images/'+GOLD_SHOP+'/');
  const local = url.origin === location.origin && url.pathname.startsWith('/images/shops/'+GOLD_SHOP+'/');
  if ((!stored && !local) || !safeURL(url.href)) continue;
  images.push({url:url.href,alt:clean(row.alt_text,120),order:Number(row.sort_order)||0});
 }
 return images.sort((a,b)=>a.order-b.order);
}

// Use native scrolling for touch, with the same controls and index in the full-size viewer.
function shopGallery(images, expand, label='매장 사진') {
 const root=el('div','shop-gallery'), track=el('div','shop-strip');
 root.setAttribute('role','group');
 root.setAttribute('aria-label',label);
 const count=el('span','shop-count');
 let current=0;
 const slides=images.map((photo,i)=>{
  const item=expand ? button('',()=>expand(i),'shop-slide') : el('div','shop-slide');
  if(expand)item.setAttribute('aria-label',label+' '+(i+1)+' 크게 보기');
  const img=el('img');
  img.alt=photo.alt||label+' '+(i+1);
  img.decoding='async';
  img.draggable=false;
  img.addEventListener('error',()=>item.replaceChildren(el('span','','사진을 불러오지 못했어요.')),{once:true});
  item.append(img);
  track.append(item);
  return img;
 });
 function setIndex(i){
  current=Math.min(images.length-1,Math.max(0,i));
  count.textContent=(current+1)+' / '+images.length;
  // A store can have many full-resolution originals. Fetch only the visible image and neighbors.
  for(const j of [current,current+1,current-1]){
   if(slides[j]&&!slides[j].hasAttribute('src'))slides[j].src=images[j].url;
  }
 }
 function move(i){
  setIndex((i+images.length)%images.length);
  track.scrollLeft=current*track.clientWidth;
 }
 root.append(track);
 if(images.length>1){
  for(const [step,label] of [[-1,'이전 사진'],[1,'다음 사진']]){
   const arrow=button(step<0?'‹':'›',()=>move(current+step),'shop-arrow');
   arrow.setAttribute('aria-label',label);
   root.append(arrow);
  }
  root.append(count);
  track.addEventListener('scroll',()=>{
   if(!track.clientWidth)return;
   const next=Math.round(track.scrollLeft/track.clientWidth);
   if(next!==current)setIndex(next);
  },{passive:true});
 }
 root.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();
   move(current+(event.key==='ArrowLeft'?-1:1));
  }
 });
 return {root,move,index:()=>current};
}

function shopPanel(client,active) {
 const panel=el('section','vendor-shop');
 let request=null,viewer=null,store=null,contact='',website='';
 const actions=el('div','shop-actions'),footer=el('div','booth-links'),locationLine=el('span','booth-byline');
 function showActions(kakao,url){
  contact=kakao;website=url;
  actions.replaceChildren();footer.replaceChildren();
  const instagram=safeURL(store?.instagram_url),home=safeURL(store?.website_url);
  const add=(label,value)=>{const href=safeURL(value);if(href)actions.append(link(label,href,'shop-action'));};
  add('네이버지도',store?.naver_map_url);
  add('Google 지도',store?.google_map_url);
  if(instagram)footer.append(link('인스타그램',instagram,'shop-action'));
  else if(website||home)footer.append(link('홈페이지',website||home,'shop-action'));
  if(contact)footer.append(kakaoLink(contact));
  if(instagram&&website&&website!==instagram)add('홈페이지',website);
  if(home&&home!==website&&home!==instagram&&(instagram||website))add('매장 홈페이지',home);
  footer.hidden=!footer.childElementCount;
  if(actions.childElementCount)panel.append(actions);else actions.remove();
  const district=clean(store?.address).trim().split(/\s+/).slice(0,2).join(' ');
  locationLine.textContent=[district,clean(store?.nearest_station)].filter(Boolean).join(' · ');
  locationLine.hidden=!locationLine.textContent;
 }
 function gallery(images){
  if(!images.length)return;
  const preview=shopGallery(images,index=>{
   if(!active()||viewer)return;
   const box=el('dialog','dialog shop-lightbox'), large=shopGallery(images);
   box.setAttribute('aria-label','매장 사진 크게 보기');
   const close=button('×',()=>box.close(),'shop-close');
   close.setAttribute('aria-label','매장 사진 닫기');
   large.root.append(close);
   box.append(large.root);
   box.addEventListener('close',()=>{
    if(active())preview.move(large.index());
    box.remove();
    viewer=null;
   },{once:true});
   document.body.append(box);
   viewer=box;
   box.showModal();
   large.move(index);
   close.focus({preventScroll:true});
  });
  panel.append(preview.root);
  preview.move(0);
 }
 function paint(shop) {
  panel.replaceChildren();
  gallery(shopPhotos(shop));
  const top=el('div','shop-heading'), info=el('dl','shop-info');
  top.append(el('h3','','매장 정보'),link('퍼니핀 상세 ↗','/shops.html#/shop/'+GOLD_SHOP,'shop-detail'));
  panel.append(top,info);
  function row(label,value) {
   if(!value)return;
   const dd=el('dd');
   dd.append(value);
   info.append(el('dt','',label),dd);
   return dd;
  }
  const address=row('주소',clean(shop.address));
  const station=clean(shop.nearest_station);
  if(station){
   const walk=Number.isInteger(shop.walk_minutes)&&shop.walk_minutes>0?' 도보 '+shop.walk_minutes+'분':'';
   if(address)address.append(el('small','',station+walk));
   else row('교통',station+walk);
  }
  row('영업시간',clean(shop.hours_display).replace(/\s+\/\s+/g,'\n'));
  row('정기휴무',clean(shop.closed_display));
  row('주차',clean(shop.parking_status));
  const phone=clean(shop.phone,40).trim(), digits=phone.replace(/[ ()-]/g,'');
  if(/^\+?\d{7,16}$/.test(digits)){
   const tel=el('a','shop-phone',phone);
   tel.href='tel:'+digits;
   row('전화',tel);
  }
  row('취급 TCG',Object.keys(titles).filter(k=>shop.tcg?.[k]?.status===true).map(k=>titles[k]).join(' · '));
  const tags=el('div','shop-tags');
  for(const [k,label] of Object.entries(services)){
   if(shop.features?.[k]?.value===true)tags.append(el('span','',label));
  }
  if(tags.childElementCount)panel.append(tags);
  store=shop;
 }
 async function load(){
  if(!active()||request)return;
  const controller=new AbortController();
  request=controller;
  const timeout=setTimeout(()=>controller.abort(),9000);
  panel.replaceChildren(el('p','hint','매장 정보를 불러오는 중이에요.'));
  try{
   const {data,error}=await client().from('v_app_shops').select(SHOP_FIELDS)
    .eq('id',GOLD_SHOP).eq('is_active',true).abortSignal(controller.signal).maybeSingle();
   if(!active())return;
   if(error)throw error;
   if(!data||data.id!==GOLD_SHOP||data.is_active!==true||/폐업|영업종료|closed/i.test(data.status||'')){
    panel.replaceChildren(el('p','hint','현재 공개된 매장 정보가 없어요.'));
    return;
   }
   paint(data);
  }catch{
   if(active())panel.replaceChildren(el('p','hint','매장 정보를 불러오지 못했어요.'),button('다시 시도',()=>void load()));
  }finally{
   clearTimeout(timeout);
   request=null;
   if(active())showActions(contact,website);
  }
 }
 void load();
 return {panel,footer,locationLine,showActions,dispose(){request?.abort();viewer?.close();}};
}

// Only public, eligible records from the booth's linked shop reach these controls.
function catalogRows(data){
 return (Array.isArray(data?.items)?data.items:[]).filter(p=>typeof p?.id==='string'&&
  (p.kind==='box'&&p.id.length>0||p.kind==='graded'&&uid.test(p.id))).map(p=>({
   ...p,key:p.kind+':'+p.id,title:clean(p.title,300)||'상품명 미정',grade:clean(p.grade,50)
  }));
}
function catalogPhoto(p){
 const frame=el('span','fp-product-photo');
 const raw=clean(p.image,2048);
 const src=p.kind==='graded'?safeURL(raw):
  /^assets\/[\w./-]+$/.test(raw)&&!raw.includes('..')?'/'+raw:
  raw&&!raw.includes('..')&&!raw.startsWith('/')?'https://wdttzpbmqavaqfcbaywj.supabase.co/storage/v1/object/public/box-products/'+encodeURIComponent(raw):'';
 const fallback=()=>frame.replaceChildren(el('span','',p.kind==='box'?'BOX':'CARD'));
 if(!src){fallback();return frame;}
 const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
 img.addEventListener('error',fallback,{once:true});img.src=src;frame.append(img);
 return frame;
}
function productText(p){
 const text=el('span','fp-product-text');
 if(p.grade||p.reserved)text.append(el('small','fp-grade',[p.grade,p.reserved?'예약 중':''].filter(Boolean).join(' · ')));
 text.append(el('span','fp-product-name',p.title));
 const amount=p.ask?'가격 문의':Number.isSafeInteger(p.price)&&p.price>=0?p.price.toLocaleString('ko-KR')+'원':'가격 미정';
 text.append(el('strong','',amount));
 if(p.kind==='box'&&p.price_date)text.append(el('small','',clean(p.price_date,10).replaceAll('-','.')+' 기준'));
 return text;
}
function catalogTabs(rows,change){
 const tabs=el('div','fp-catalog-tabs'),buttons={};
 for(const [kind,name] of [['box','카드 박스'],['graded','등급 카드']]){
  buttons[kind]=button(name,()=>change(kind));
  buttons[kind].dataset.kind=kind;
  tabs.append(buttons[kind]);
 }
 function paint(kind,chosen){
  for(const [k,b] of Object.entries(buttons)){
   const list=rows.filter(p=>p.kind===k);
   b.hidden=!chosen&&!list.length;
   b.setAttribute('aria-pressed',String(k===kind));
   b.textContent=(k==='box'?'카드 박스 ':'등급 카드 ')+(chosen?list.filter(p=>chosen.has(p.key)).length+'/':'')+list.length;
  }
 }
 return {tabs,paint};
}

function mount({client,isPlaying,onNames,openBoothBinder}){
 const dialog=document.getElementById('booth-dialog'),host=document.getElementById('booth-content'),title=document.getElementById('booth-title');
 let shop=null,browse=null,currentTab='';
 const tabScroll=new Map();
 let selected=null,serial=0,namesSerial=0,record=null,busy=false,editing=false,photoSerial=0;
 const full=el('dialog','dialog trade-vendor-full');full.setAttribute('aria-label','상품 상세');
 const priceLabel=p=>Number.isSafeInteger(p)&&p>=0?p.toLocaleString('ko-KR')+'원':'';
 const fullBody=el('section','vendor-product-detail');
 const fullHead=el('div','dialog-head'),fullTitle=el('h2','','상품 이미지');fullHead.append(fullTitle,button('×',()=>full.close(),'trade-icon'));
 const picture=el('img');picture.alt='상품 이미지';picture.hidden=true;const fullStatus=el('p','hint');fullHead.lastElementChild.setAttribute('aria-label','상품 상세 닫기');
 const slides=el('div','vendor-product-slides');
 full.append(fullHead,picture,slides,fullStatus,fullBody);document.body.append(full);
 full.addEventListener('close',()=>{if(full.open)return;photoSerial++;fullBody.replaceChildren();slides.replaceChildren();picture.hidden=true;picture.removeAttribute('src');});
 function ok(id,v){return isPlaying()&&dialog.open&&selected===id&&serial===v;}
 const titleRow=document.getElementById('booth-title-row');
 const iconSlot=document.getElementById('booth-icon-slot');
 let iconDraft=null,iconJob=0,iconProcessing=false;
 const wallVersions=Object.create(null);
 function paintWall(id,raw,revision){
  // The shop's real signage is permanent; do not even create a wall image for 07.
  if(!/^0[1-6]$/.test(id)||!Number.isSafeInteger(revision)||revision<0||wallVersions[id]>=revision)return;
  const frame=document.querySelector('.show-floor [data-wall-poster="'+id+'"]');
  if(!frame)return;
  const jpeg=safeJpeg(raw,24600);
  if(raw!=null&&!jpeg)return;
  frame.querySelector('.vendor-wall-custom')?.remove();
  frame.classList.toggle('has-booth-logo',!!jpeg);
  if(jpeg){
   const ns='http://www.w3.org/2000/svg',h=Number(id)<=3?80:70;
   const group=document.createElementNS(ns,'g');group.setAttribute('class','vendor-wall-custom');
   function svg(tag,attrs){
    const node=document.createElementNS(ns,tag);
    for(const [k,val] of Object.entries(attrs))node.setAttribute(k,String(val));
    group.append(node);return node;
   }
   svg('rect',{x:2,y:3,width:64,height:h,rx:3,fill:'#281837',opacity:.27});
   const mask='vendor-poster-clip-'+id;
   const clip=svg('clipPath',{id:mask});
   clip.append(svg('rect',{width:64,height:h,rx:2}));
   const artwork=svg('image',{x:0,y:0,width:64,height:h,href:jpeg,preserveAspectRatio:'xMidYMid slice','clip-path':'url(#'+mask+')'});
   // A solid-backed logo should fill the sign without losing its lettering.
   // Photographs and patterned edges retain the centre crop above.
   const sample=new Image();
   sample.onload=()=>{
    if(!group.isConnected)return;
    const c=document.createElement('canvas');c.width=c.height=24;
    const ctx=c.getContext('2d');
    if(!ctx)return;
    ctx.drawImage(sample,0,0,24,24);
    const px=ctx.getImageData(0,0,24,24).data;
    const wide=sample.naturalWidth*h>=sample.naturalHeight*64;
    const rgb=Array.from(px.slice(0,3));
    for(let i=0;i<24;i++){
     for(const edge of [0,23]){
      const offset=4*(wide?(edge*24+i):(i*24+edge));
      if(rgb.some((value,ch)=>Math.abs(px[offset+ch]-value)>14))return;
     }
    }
    const backing=svg('rect',{width:64,height:h,fill:'rgb('+rgb.join(',')+')',rx:2});
    group.insertBefore(backing,artwork);
    artwork.setAttribute('preserveAspectRatio','xMidYMid meet');
   };
   sample.src=jpeg;
   svg('rect',{width:64,height:h,rx:2,fill:'none',stroke:'#45275d','stroke-width':.8});
   frame.append(group);
  }
  wallVersions[id]=revision;
 }
 function clearWalls(){
  for(const frame of document.querySelectorAll('.show-floor .has-booth-logo')){
   frame.querySelector('.vendor-wall-custom')?.remove();frame.classList.remove('has-booth-logo');
  }
  for(const id of Object.keys(wallVersions))delete wallVersions[id];
 }
 function clearBadge(){
  disposeCovers();browse=null;
  dialog.classList.remove('booth-browse');
  dialog.querySelectorAll('.booth-byline,.booth-shop-tag').forEach(n=>n.remove());
  titleRow.querySelector('.vendor-edit')?.remove();iconSlot.replaceChildren();iconSlot.hidden=true;
  delete dialog.dataset.vendorLoaded;
 }
 function discardIcon(){
  iconJob++;iconDraft=null;iconProcessing=false;
 }
 function boothImage(){
  return iconDraft?iconDraft.image:record.thumbnail;
 }
 function fillIcon(target){
  target.replaceChildren();
  const src=boothImage();
  if(src){
   const im=el('img');im.alt='';im.src=src;target.append(im);
  }else{
   const text=record.name===record.booth?'':Array.from(record.name)[0];
   if(text)target.append(el('span','',text));
   else{
    const card=el('span','vendor-icon-placeholder');target.append(card);
   }
  }
 }
 function renderBadge(){
  clearBadge();dialog.dataset.vendorLoaded=selected;
  document.getElementById('booth-kicker').textContent='FUNY PIN · 부스';
  iconSlot.hidden=false;fillIcon(iconSlot);
  if(record.admin){
   // Associate the header control with the form even when the form scrolls offscreen.
   const edit=el('button','vendor-edit',editing?'저장':'편집');
   edit.type=editing?'submit':'button';
   if(editing){
    edit.setAttribute('form','vendor-editor-form');
   }else{
    edit.onclick=()=>{
     if(busy||iconProcessing)return;
     hideToast();editing=true;discardIcon();render();dialog.scrollTop=0;
    };
   }
   edit.disabled=busy||iconProcessing;titleRow.append(edit);
  }
 }
 function thumbnailControls(form){
  const box=el('section','vendor-thumbnail-editor'),sample=el('div','vendor-icon-sample');
  const note=el('p','vendor-icon-note'),tools=el('div','vendor-icon-tools'),info=el('div','vendor-icon-info');
  note.setAttribute('role','status');
  const input=el('input');input.type='file';input.accept='image/*';input.hidden=true;
  input.setAttribute('aria-label','부스 썸네일 파일');
  const choose=button('',()=>{input.value='';input.click();},'vendor-icon-choose');
  const remove=button('삭제',()=>{
   if(busy||iconProcessing)return;
   iconDraft=record.thumbnail?{image:null,revision:iconDraft?.revision??record.thumbnail_revision}:null;paint();
  },'vendor-icon-remove');
  function paint(error=''){
   fillIcon(sample);fillIcon(iconSlot);
   choose.textContent=boothImage()?'썸네일 변경':'썸네일 등록';remove.hidden=!boothImage();
   choose.disabled=remove.disabled=iconProcessing||busy;
   note.textContent=error||(iconProcessing?'이미지를 준비하고 있어요.':record.booth==='07'?'저장하면 부스 상세에만 표시돼요.':'벽면에는 사진 중앙이 꽉 차게 표시돼요.');
   note.dataset.error=String(!!error);
   const edit=titleRow.querySelector('.vendor-edit');if(edit)edit.disabled=iconProcessing||busy;
  }
  input.addEventListener('change',async()=>{
   const file=input.files?.[0];input.value='';
   if(!file||busy||iconProcessing||!record?.admin||!editing)return;
   const job=++iconJob,booth=selected,v=serial,revision=iconDraft?.revision??record.thumbnail_revision;
   iconProcessing=true;paint();
   let error='';
   try{
    const image=await preparePhoto(file,true);
    if(iconJob===job&&ok(booth,v))iconDraft={image,revision};
   }catch(e){error=message(e,'썸네일을 준비하지 못했어요.');}
   finally{
    if(job===iconJob&&ok(booth,v)){
     iconProcessing=false;if(box.isConnected)paint(error);else render(readDraft());
    }
   }
  });
  tools.append(choose,remove,input);info.append(tools,note);box.append(sample,info);form.append(box);paint();
 }
 function message(error,fallback){const e=String(error?.message||'');return e.includes('THUMBNAIL_CHANGED')?'썸네일이 바뀌었어요. 부스를 다시 열어 주세요.':e.includes('BAD_THUMBNAIL')?'썸네일 파일을 확인해 주세요.':e.includes('PRODUCT_CHANGED')?'상품이 바뀌었어요. 부스를 다시 열어 확인해 주세요.':e.includes('BAD_PRICE')?'원 단위 가격을 확인해 주세요.':e.includes('BAD_PRODUCT_URL')?'https:// 상품 주소를 확인해 주세요.':e.includes('BAD_PRODUCT')?'상품 정보를 확인해 주세요.':e.includes('BINDER_NOT_ELIGIBLE')?'사진이 있는 내 공개 바인더만 등록할 수 있어요.':e.includes('BINDER_UNAVAILABLE')?'이미 전시가 끝난 바인더예요. 부스를 다시 열어 주세요.':e.includes('ADMIN_REQUIRED')?'이 부스를 편집할 권한이 없어요.':e.includes('MARKET_CHANGED')?'연결할 수 없는 판매글이 있어요. 목록을 새로고침해 주세요.':e.includes('PRODUCT_PHOTO_LIMIT')?'상품당 사진은 최대 5장까지 등록할 수 있어요.':e.includes('PHOTO_LIMIT')?'직접 등록한 상품과 거래 상품을 합쳐 '+PHOTO_LIMIT+'개까지 추가할 수 있어요.':e.includes('BAD_PHOTO_NAME')?'상품명을 확인해 주세요. (최대 50자)':e.includes('PHOTO_SIZE')?'사진 용량이 너무 커요. 다른 사진을 선택해 주세요.':e.includes('BAD_PHOTO')?'이미지를 읽지 못했어요. 다른 사진을 선택해 주세요.':e.includes('BAD_WEBSITE')?'홈페이지는 https:// 주소로 입력해 주세요.':e.includes('BAD_KAKAO')?'카카오 오픈채팅 초대 링크를 확인해 주세요.':/REJOIN_REQUIRED|ROOM_CLOSED|ACCESS_DENIED/.test(e)?'라운지에 다시 입장해 주세요.':fallback;}
 async function rpc(action,id=null,payload={}){
  if(!isPlaying())throw Error('REJOIN_REQUIRED');
  const c=client();if(!c?.rpc)throw Error('REJOIN_REQUIRED');
  const {data,error}=await c.rpc('trade_lounge_vendor',{p_action:action,p_booth:id,p_payload:payload});
  if(error)throw error;return data;
 }
 async function refreshNames(){
  if(!isPlaying()||document.hidden)return;
  const v=++namesSerial;try{const d=await rpc('names',null,{wall_versions:{...wallVersions}});if(!isPlaying()||v!==namesSerial)return;
   const out={};for(const [k,n] of Object.entries(d?.names||{}))if(digits.test(k)&&clean(n,10))out[k]=clean(n,10);
   onNames(out);
   for(const [id,x] of Object.entries(d?.walls||{}))paintWall(id,x?.thumbnail,x?.revision);
  }catch(_){}
 }
 const toast=el('div','vendor-toast');
 toast.hidden=true;toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');dialog.append(toast);
 let toastTimer;
 function hideToast(){clearTimeout(toastTimer);toast.hidden=true;toast.textContent='';}
 function showToast(text,error=false){
  hideToast();toast.dataset.error=String(error);toast.hidden=false;toast.textContent=text;
  toastTimer=setTimeout(hideToast,error?3600:2200);
 }
 function status(text,error=false){if(error)showToast(text,true);const n=host.querySelector('[data-vendor-status]');if(n){n.textContent=text;n.dataset.error=String(error);}}
 function loadRecord(d){if(!d||d.booth!==selected)throw Error('BAD_BOOTH');record={booth:d.booth,thumbnail:safeJpeg(d.thumbnail,24600)||null,thumbnail_revision:d.thumbnail_revision??0,market:marketRows(d.market).slice(0,PHOTO_LIMIT),catalog:d.catalog,name:clean(d.name,10)||selected,description:clean(d.description,600),website:safeURL(d.website),kakao:safeURL(d.kakao,true),admin:d.admin===true,binders:binderRows(d),photos:(Array.isArray(d.photos)?d.photos:[]).filter(x=>uid.test(x?.id||'')&&safeJpeg(x.thumb,61440)).slice(0,PHOTO_LIMIT).map(p=>({...p,name:clean(p.name,PRODUCT_NAME_LIMIT)}))};title.textContent=record.name;onNames({[selected]:record.name});paintWall(selected,record.thumbnail,d.thumbnail_revision);}
 // Booth exhibitions are independent of a person's temporary table switches.
 function binderRows(data){
  return (Array.isArray(data?.binders)?data.binders:[]).filter(b=>uid.test(b?.id||'')).map(b=>({
   id:b.id,title:clean(b.title,90)||'이름 없는 바인더',count:Number.isInteger(b.count)?b.count:0,
   color:/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#9975c4',linked:b.linked===true,listed:b.listed===true,revision:b.revision
  }));
 }
 const shelf=el('dialog','dialog vendor-shelf');shelf.setAttribute('aria-label','바인더 등록');document.body.append(shelf);
 let shelfToken=0,showcaseVersion=0;
 function bookLabel(b,chooser=false){
  const icon=el('span','vendor-book-icon');icon.setAttribute('aria-hidden','true');icon.style.backgroundColor=b.color;
  const meta=el('span','vendor-book-meta');
  meta.append(el('strong','',b.title),el('small','',b.count+'페이지'+(chooser?' · '+(b.listed?'바인더 자랑 중':'링크 공개'):'')));
  return [icon,meta];
 }
 function bookStatus(text,error=false){
  const note=host.querySelector('.vendor-books .vendor-book-status');if(note&&!note.closest('[hidden]')){note.textContent=text;note.dataset.error=String(error);}else if(error)showToast(text,true);
 }
 // Cover paths are not part of the booth payload. Fetch only visible, eligible
 // covers through the same room and publication checks as the full viewer.
 let disposeCovers=()=>{};
 function watchCovers(section){
  const booth=selected,v=serial,queue=[],urls=new Set();
  let ended=false,running=false,observer=null;
  const current=()=>!ended&&ok(booth,v)&&section.isConnected;
  const release=url=>{if(urls.delete(url))URL.revokeObjectURL(url);};
  disposeCovers=()=>{
   ended=true;observer?.disconnect();queue.length=0;
   for(const url of urls)release(url);
  };
  async function download(node,path){
   if(!current()||!node.isConnected||typeof path!=='string'||path.length>=600||
      /[\\?#%\x00-\x1f]/.test(path)||path.includes('..'))return;
   const parts=path.split('/');
   if(!uid.test(parts[0])||parts[1]!==node.dataset.book||parts.length<3||parts.some(p=>!p||p==='.'))return;
   try{
    const {data,error}=await client().storage.from('binders').download(path);
    if(error||!current()||!node.isConnected||!(data instanceof Blob))return;
    const url=URL.createObjectURL(data),img=el('img');
    urls.add(url);img.alt='';img.decoding='async';
    img.onload=()=>{release(url);if(current())node.classList.add('has-cover');};
    img.onerror=()=>{release(url);img.remove();};
    img.src=url;node.append(img);
   }catch{/* A missing or revoked image keeps the colored title cover. */}
  }
  async function drain(){
   if(running||!current())return;
   running=true;
   try{
    while(current()&&queue.length){
     const nodes=queue.splice(0,30);
     let data;
     try{data=await rpc('binder-covers',booth,{ids:nodes.map(n=>n.dataset.book)});}
     catch{continue;}
     if(!current()||data?.booth!==booth||!data.covers)continue;
     for(let i=0;i<nodes.length&&current();i+=3){
      await Promise.all(nodes.slice(i,i+3).map(n=>download(n,data.covers[n.dataset.book])));
     }
    }
   }finally{running=false;}
  }
  const covers=section.querySelectorAll('[data-book]');
  if(!('IntersectionObserver' in window)){
   queue.push(...covers);void drain();return;
  }
  observer=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
    observer.unobserve(e.target);queue.push(e.target);
   }
   void drain();
  },{rootMargin:'80px'});
  for(const cover of covers)observer.observe(cover);
 }
 function addTile(label,fn,cls){
  const tile=button('',fn,cls);
  tile.setAttribute('aria-label',label);
  tile.append(el('span','vendor-add-plus','+'),el('span','vendor-add-label',label));
  return tile;
 }
 function showBooks(){
  const section=host.querySelector('.vendor-books');if(!record||!section)return;
  disposeCovers();
  section.replaceChildren();section.hidden=!record.admin&&!record.binders.length;
  browse?.sync();
  if(section.hidden)return;
  if(!browse)section.append(el('h3','','전시 바인더'));
  const grid=el('div','booth-book-grid');section.append(grid);
  for(const b of record.binders){
   const row=el('div','booth-book');
   const read=button('',()=>{if(!busy)openBoothBinder(selected,b.id);},'vendor-book-open');
   const cover=el('span','booth-cover binder-cover-depth');
   cover.dataset.book=b.id;cover.style.setProperty('--cover-color',b.color);
   cover.setAttribute('aria-hidden','true');cover.append(el('b','',b.title));
   const meta=el('span','vendor-book-meta');
   meta.append(el('strong','',b.title),el('small','',b.count+'페이지'));
   read.append(cover,meta);row.append(read);
   if(record.admin&&editing){
    const remove=button('전시 해제',()=>{if(!busy&&confirm('‘'+b.title+'’을 이 부스에서만 내릴까요? 내 보관함의 원본은 유지돼요.'))void changeBooks('binder-unlink',{id:b.id});},'vendor-book-remove');
    remove.setAttribute('aria-label',b.title+' 전시 해제');row.append(remove);
   }
   grid.append(row);
  }
  if(record.admin)grid.append(addTile('바인더 등록',()=>void chooseBooks(),'vendor-book-add'));
  const note=el('p','vendor-book-status');note.setAttribute('role','status');section.append(note);
  if(record.binders.length)watchCovers(section);
 }
 async function chooseBooks(){
  if(!record?.admin||busy||shelf.open)return;
  const id=selected,v=serial,t=++shelfToken;
  const active=()=>ok(id,v)&&shelf.open&&shelfToken===t;
  const head=el('div','dialog-head'),close=button('×',()=>shelf.close(),'trade-icon');
  close.setAttribute('aria-label','바인더 등록 닫기');head.append(el('h2','','바인더 등록'),close);
  const list=el('div','vendor-book-options'),notice=el('p','vendor-book-status','내 바인더를 불러오는 중이에요.');
  notice.setAttribute('role','status');
  const mine=link('내 바인더 보관함 ↗','/binder.html?view=mine&nativeHeader=1','vendor-shelf-link');
  const save=button('등록하기',()=>{
   if(!active()||busy)return;
   const ids=[...list.querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value);
   if(ids.length)void changeBooks('binder-link',{ids});
  },'primary vendor-book-save');save.disabled=true;
  shelf.replaceChildren(head,el('p','vendor-shelf-help','등록한 바인더는 내가 접속하지 않아도 부스 방문자가 볼 수 있어요. 전시를 끝내려면 편집에서 해제하세요.'),list,notice,mine,save);
  shelf.showModal();
  try{
   const data=await rpc('binder-mine',id);if(!active()||data?.booth!==id)return;
   const options=binderRows(data);
   for(const b of options){
    const row=el('label','vendor-book-choice'),box=el('input');box.type='checkbox';box.value=b.id;box.disabled=b.linked;
    row.append(...bookLabel(b,true));
    if(b.linked){row.append(el('span','vendor-book-tag','전시 중'));row.classList.add('linked');}else row.append(box);
    list.append(row);
   }
   notice.textContent=!options.length?'등록할 바인더가 없어요. 보관함에서 사진을 넣고 자랑하기 또는 공유하기를 해주세요.':options.every(b=>b.linked)?'공개된 내 바인더를 모두 전시 중이에요.':'';
   list.addEventListener('change',()=>{
    const n=list.querySelectorAll('input:checked').length;save.disabled=!n||busy;save.textContent=n?n+'개 등록하기':'등록하기';
   });
  }catch(e){if(active()){notice.dataset.error='true';notice.textContent=message(e,'목록을 불러오지 못했어요. 다시 시도해 주세요.');}}
 }
 shelf.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 shelf.addEventListener('close',()=>{if(!shelf.open){shelfToken++;shelf.replaceChildren();}});
 async function changeBooks(action,payload){
  if(!record?.admin||busy||!selected)return;
  const id=selected,v=serial,adding=action==='binder-link',panel=adding?shelf:host;
  const note=panel.querySelector('.vendor-book-status');
  const controls=[...panel.querySelectorAll('button:enabled,input:enabled,textarea:enabled')];
  busy=true;showcaseVersion++;controls.forEach(n=>n.disabled=true);
  note.textContent=adding?'등록하는 중이에요.':'전시를 해제하는 중이에요.';note.dataset.error='false';
  try{
   const data=await rpc(action,id,payload);if(!ok(id,v))return;
   if(data?.booth!==id||!Array.isArray(data.binders))throw Error('BAD_BOOTH');
   if(adding&&shelf.open)shelf.close();
   record.binders=binderRows(data);showBooks();
   bookStatus(adding?'부스에 바인더를 등록했어요.':'이 부스에서만 전시를 해제했어요.');
  }catch(e){
   if(ok(id,v)){note.dataset.error='true';note.textContent=message(e,'저장하지 못했어요. 다시 시도해 주세요.');}
  }finally{if(ok(id,v)){busy=false;controls.forEach(n=>n.disabled=false);}}
 }
 function displaying(id){return !!record&&selected===id&&dialog.open&&isPlaying();}
 async function readBook(id,binderId){
  if(!displaying(id)||!uid.test(binderId||''))throw Error('BINDER_UNAVAILABLE');
  const v=serial,data=await rpc('binder-view',id,{id:binderId});
  if(!ok(id,v)||data?.binder_id!==binderId)throw Error('BINDER_UNAVAILABLE');
  return data;
 }
 async function refreshBooks(id){
  if(!displaying(id)||busy)return null;
  const v=serial,t=++showcaseVersion,data=await rpc('binder-list',id);
  if(!ok(id,v)||t!==showcaseVersion||busy||data?.booth!==id)return null;
  const rows=binderRows(data);
  if(JSON.stringify(record.binders)!==JSON.stringify(rows)){record.binders=rows;showBooks();}
  return rows;
 }
 async function showPhoto(id){
  if(!record||!uid.test(id))return;const booth=selected,v=serial,t=++photoSerial;
  const index=record.photos.findIndex(p=>p.id===id);fullTitle.textContent=index<0?'상품 이미지':(record.photos[index].name||String(index+1).padStart(2,'0'));
  fullBody.replaceChildren();slides.replaceChildren();full.scrollTop=0;picture.hidden=true;picture.removeAttribute('src');fullStatus.textContent='이미지를 불러오는 중이에요.';if(!full.open)full.showModal();
  try{
   const d=await rpc('photo',booth,{id,gallery:true});
   if(!ok(booth,v)||t!==photoSerial||!full.open)return;
   const urls=galleryPhotos(d);
   fullTitle.textContent=clean(d.name,50)||fullTitle.textContent;
   if(urls.length===1){
    picture.alt=fullTitle.textContent;
    picture.src=urls[0];picture.hidden=false;
   }else{
    const carousel=shopGallery(urls.map((url,i)=>({url,alt:fullTitle.textContent+' 사진 '+(i+1)})),null,'상품 사진');
    slides.append(carousel.root);carousel.move(0);
   }
   fullStatus.textContent='';
   const price=priceLabel(d.price),details=clean(d.details,2000),href=safeURL(d.url);
   if(price)fullBody.append(el('strong','vendor-product-price',price));
   if(details)fullBody.append(el('p','vendor-product-details',details));
   if(href){
    const visit=link('상품 링크 열기 ↗',href,'vendor-product-url');
    visit.referrerPolicy='no-referrer';visit.append(el('small','',new URL(href).hostname));
    fullBody.append(visit);
   }
   full.scrollTop=0;
  }
  catch(e){if(ok(booth,v)&&t===photoSerial)fullStatus.textContent=message(e,'이미지를 불러오지 못했어요.');}
 }
 const saleCount=()=>record.photos.length+record.market.length;
 // Mirror the marketplace's public labels; never infer categories from the title.
 const saleProviders=new Map([['daangn','당근'],['bunjang','번개장터'],['break','BREAK']]);
 const saleCategories=new Map([['pokemon','포켓몬스터'],['onepiece','원피스'],['dragonball','드래곤볼'],['other','기타']]);
 const saleTypes=new Map([['single','싱글카드'],['vintage','빈티지카드'],['graded','등급카드'],['box','박스제품'],['other','기타']]);
 function saleLabels(p){
  const tags=[];
  if(saleProviders.has(p.provider))tags.push(['provider '+p.provider,saleProviders.get(p.provider)]);
  if(saleCategories.has(p.tcg_category))tags.push(['category',saleCategories.get(p.tcg_category)]);
  if(saleTypes.has(p.item_type))tags.push(['type',saleTypes.get(p.item_type)]);
  return tags;
 }
 function marketRows(data){
  return (Array.isArray(data)?data:[]).filter(p=>uid.test(p?.id||'')).map(p=>({
   id:p.id,title:clean(p.title,300)||'제목 없는 상품',image:safeURL(p.image),reserved:p.reserved===true,
   linked:p.linked===true,price:Number.isSafeInteger(p.price)&&p.price>=0?p.price:null,
   kind:['box','graded'].includes(p.item_type)?p.item_type:'other',
   currency:/^[A-Z]{3}$/.test(p.currency)?p.currency:'KRW',labels:saleLabels(p)
  }));
 }
 function saleImage(item){
  const wrap=el('span','trade-sale-image');
  const empty=()=>wrap.replaceChildren(el('span','','TCG'));
  if(!item.image){empty();return wrap;}
  const image=el('img');image.referrerPolicy='no-referrer';image.alt='';image.loading='lazy';
  image.addEventListener('error',empty,{once:true});image.src=item.image;
  wrap.append(image);
  return wrap;
 }
 function saleInfo(item){
  const info=el('span','trade-sale-copy');
  if(item.labels.length){
   const labels=el('span','trade-sale-labels');
   for(const [kind,name] of item.labels)labels.append(el('span','trade-sale-label '+kind,name));
   info.append(labels);
  }
  const price=item.price===null?'가격 정보 없음':item.price.toLocaleString('ko-KR')+(item.currency==='KRW'?'원':' '+item.currency);
  info.append(el('span','trade-sale-title',item.title),el('strong','',price));
  if(item.reserved)info.append(el('small','','예약 중'));
  return info;
 }
 function saleTile(item){
  const tile=el('article','vendor-tile trade-linked-sale');
  tile.dataset.productKind=item.kind;
  const a=link('','/market.html#/listing/'+encodeURIComponent(item.id),'trade-sale-link');
  a.setAttribute('aria-label',[...item.labels.map(([,name])=>name),item.title,'TCG 거래 상세 보기'].join(' · '));
  a.append(saleImage(item),el('span','trade-sale-badge','TCG 거래 ↗'),saleInfo(item));
  tile.append(a);
  if(editing&&record.admin){
   let armed=false;
   tile.append(button('연동 해제',event=>{
    if(!armed){armed=true;event.currentTarget.textContent='해제 확인';return;}
    void mutate('market-unlink',{id:item.id});
   },'vendor-delete'));
  }
  return tile;
 }
 const source=el('dialog','dialog vendor-source');
 const sourceTitle=el('div','dialog-head'),sourceHeading=el('h2','','상품 추가');
 const sourceClose=button('×',()=>source.close(),'trade-icon');
 sourceClose.setAttribute('aria-label','상품 추가 닫기');
 const sourceBack=button('‹',()=>sourceMenu(),'trade-icon');
 sourceBack.setAttribute('aria-label','상품 추가로 돌아가기');
 sourceTitle.append(sourceBack,sourceHeading,sourceClose);
 let sourceBooth=null,sourceSerial=0,sourceRequest=0,linking=false;
 const sourceActive=t=>source.open&&t===sourceRequest&&ok(sourceBooth,sourceSerial)&&record?.admin;
 function sourcePage(label,first=false){
  sourceRequest++;source.classList.remove('product-sheet');
  sourceBack.disabled=sourceClose.disabled=false;
  sourceBack.hidden=first;
  sourceHeading.textContent=label;
  source.setAttribute('aria-label',label);
  source.replaceChildren(sourceTitle);
  source.scrollTop=0;
  return sourceRequest;
 }
 function sourceMenu(){
  if(linking)return;
  sourcePage('상품 추가',true);
  const market=button('TCG 거래 상품 추가',()=>void pickListings(),'vendor-source-choice vendor-market-open');
  const manual=button('신규 등록',photoSources,'vendor-source-choice vendor-manual-open');
  market.append(el('small','','퍼니핀에 올린 내 판매글을 연결해요.'));
  manual.append(el('small','','사진과 상품 정보를 직접 등록해요.'));
  source.append(el('p','trade-market-note','신규 등록과 TCG 거래 상품을 합쳐 부스당 최대 '+PHOTO_LIMIT+'개까지 등록할 수 있어요.'),market,manual);
 }
 function photoSources(){void productForm();}
 async function productForm(existing=null){
  if(!record?.admin||busy||linking||!dialog.open)return;
  sourceBooth=selected;sourceSerial=serial;
  const booth=selected,v=serial,t=sourcePage(existing?'상품 수정':'신규 등록',!!existing);
  source.classList.add('product-sheet');
  if(!source.open)source.showModal();
  const note=el('p','product-notice');note.setAttribute('role','status');
  source.append(note);
  let saved=null;
  if(existing){
   note.textContent='상품 정보를 불러오는 중이에요.';
   try{
    saved=await rpc('photo',booth,{id:existing.id,gallery:true});
    galleryPhotos(saved);
    if(!sourceActive(t))return;
    if(!Number.isSafeInteger(saved?.revision))throw Error('PRODUCT_CHANGED');
    note.textContent='';
   }catch(e){if(sourceActive(t))note.textContent=message(e,'상품을 불러오지 못했어요. 다시 열어 주세요.');return;}
  }
  const form=el('form','vendor-product-form');form.noValidate=true;
  const scroll=el('div','vendor-product-scroll'),photos=el('div','vendor-product-files');
  const images=saved?galleryPhotos(saved).map((photo,i)=>({photo,thumb:i===0?existing.thumb:null})):[];
  let changed=false,pending=false,requestId='';
  const [nameBox,name]=field('제목',existing?(readDraft()?.photo_names?.[existing.id]??saved.name??existing.name):'','text',PRODUCT_NAME_LIMIT);
  const [detailBox,details]=field('자세한 내용',saved?.details||'','textarea',2000);
  const [priceBox,price]=field('가격 (원)',saved?.price==null?'':String(saved.price),'text',15);
  const [urlBox,url]=field('링크 URL',saved?.url||'','url',2048);
  name.name='title';details.name='details';price.name='price';url.name='url';
  name.placeholder='미입력 시 상품 번호로 표시';details.placeholder='상품 상태, 구성, 거래 방법 등';details.rows=3;
  price.inputMode='numeric';price.placeholder='예: 15,000';url.placeholder='https://';url.autocapitalize='none';url.autocomplete='off';
  const moneyText=n=>Number(n).toLocaleString('ko-KR');
  const digitsOf=value=>value.trim().replace(/,/g,'');
  const validAmount=value=>/^([0-9]{1,12}|[0-9]{1,3}(,[0-9]{3}){1,3})$/.test(value.trim());
  const formatPrice=()=>{if(validAmount(price.value))price.value=moneyText(digitsOf(price.value));};
  formatPrice();price.onblur=formatPrice;
  price.oninput=event=>{
   if(event.isComposing||!price.value.includes(',')||!/^[\d,]+$/.test(price.value))return;
   const end=digitsOf(price.value.slice(0,price.selectionStart)).length;
   price.value=digitsOf(price.value);price.setSelectionRange(end,end);
  };
  const save=el('button','primary vendor-product-save',existing?'수정 완료':'상품 등록');
  save.type='submit';
  const error=(text,node)=>{note.textContent=text;note.dataset.error='true';if(node)node.focus();};
  // Same three-column photo composer as TALK, with the product-specific limit.
  const label=el('div','vendor-photo-label','사진 '),count=el('small');
  label.append(count);
  const grid=el('div','talk-photo-grid'),add=el('label','talk-photo-add'),caption=el('span');
  caption.append(el('b','talk-photo-plus','+'),'사진 추가');
  const input=el('input','talk-photo-input');input.type='file';input.accept='image/*';input.multiple=true;
  input.setAttribute('aria-label','상품 사진 추가');
  add.append(caption,input);grid.append(add);photos.append(label,grid);
  function draw(){
   grid.querySelectorAll('.talk-photo-item').forEach(n=>n.remove());
   count.textContent='('+images.length+' / '+PRODUCT_PHOTOS+'장 · 장당 20MB)';
   images.forEach((entry,i)=>{
    const item=el('div','talk-photo-item'),img=el('img');
    img.alt='상품 사진 '+(i+1);img.src=entry.thumb||entry.photo;
    const remove=button('×',()=>{
     if(pending||linking||!sourceActive(t))return;
     images.splice(i,1);changed=true;note.textContent='';draw();
    });
    remove.disabled=pending;remove.setAttribute('aria-label',(i+1)+'번 사진 삭제');
    item.append(img,remove);
    if(i===0)item.append(el('span','vendor-cover-label','대표'));
    grid.insertBefore(item,add);
   });
   add.hidden=images.length>=PRODUCT_PHOTOS;
   input.disabled=pending||add.hidden;save.disabled=pending||!images.length;
  }
  input.onchange=async()=>{
   const files=Array.from(input.files||[]);input.value='';
   if(!files.length||pending||linking||!sourceActive(t))return;
   pending=true;draw();note.dataset.error='false';
   let warning='';
   try{
    // Decode sequentially to preserve picker order and avoid parallel mobile canvases.
    for(const file of files){
     if(images.length===PRODUCT_PHOTOS){warning='상품당 사진은 5장까지 추가할 수 있어요.';break;}
     note.textContent='사진을 준비하고 있어요. ('+(images.length+1)+'/'+PRODUCT_PHOTOS+')';
     try{
      const prepared=await preparePhoto(file);
      if(!sourceActive(t))return;
      images.push(prepared);changed=true;
     }catch(e){
      if(!sourceActive(t))return;
      warning=message(e,'사진을 확인해 주세요.');
     }
    }
   }finally{
    if(sourceActive(t)){
     pending=false;draw();note.textContent=warning;note.dataset.error=String(!!warning);
    }
   }
  };
  draw();
  scroll.append(photos,nameBox,detailBox,priceBox,urlBox,
   el('p','product-help','자세한 내용과 링크는 상품을 선택하면 보여요.'));
  form.append(scroll,note,save);source.append(form);
  form.onsubmit=async e=>{
   e.preventDefault();
   if(linking||busy||pending||!sourceActive(t)||!images.length)return;
   const title=name.value.trim(),descr=details.value.trim(),cost=price.value.trim(),raw=url.value.trim();
   if(Array.from(title).length>50||/[\x00-\x1f\x7f]/.test(title))return error('제목은 50자 이내로 입력해 주세요.',name);
   if(Array.from(descr).length>2000)return error('자세한 내용은 2,000자 이내로 입력해 주세요.',details);
   if(cost&&!validAmount(cost))return error('가격은 12자리 이내의 원 단위 숫자로 입력해 주세요.',price);
   const href=safeURL(raw);
   if(raw&&(!href||href.length>2048||!/^https:\/\//i.test(raw)||/[<>\x00-\x1f\\]/.test(raw)))return error('https://로 시작하는 상품 링크를 입력해 주세요.',url);
   const product={title,details:descr,price:cost?Number(digitsOf(cost)):null,url:href};
   const payload=existing?{id:existing.id,revision:saved.revision,product}:{id:requestId||(requestId=crypto.randomUUID()),product};
   const draft=readDraft();
   if(existing&&draft)delete draft.photo_names[existing.id];
   linking=true;sourceBack.disabled=sourceClose.disabled=save.disabled=true;scroll.inert=true;
   note.dataset.error='false';note.textContent='상품을 저장하고 있어요.';
   try{
    if(changed){
     const first=images[0];
     // Promoting a saved secondary photo needs a new thumbnail, not a new full-size JPEG.
     if(!first.thumb){
      const data=atob(first.photo.slice(first.photo.indexOf(',')+1));
      const blob=new Blob([Uint8Array.from(data,c=>c.charCodeAt(0))],{type:'image/jpeg'});
      first.thumb=(await preparePhoto(blob)).thumb;
      if(!sourceActive(t))return;
     }
     payload.photo=first.photo;payload.thumb=first.thumb;
     payload.extra_photos=images.slice(1).map(x=>x.photo);
    }
    const result=await rpc(existing?'product-set':'upload',booth,payload);
    if(!sourceActive(t))return;
    loadRecord(result);editing=!!draft&&record.admin;
    source.close();render(draft);showToast(existing?'상품 정보를 수정했어요.':'상품을 등록했어요.');
   }catch(e){if(sourceActive(t))error(message(e,'저장하지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요.'));}
   finally{
    if(t===sourceRequest&&ok(booth,v)){
     linking=false;sourceBack.disabled=sourceClose.disabled=save.disabled=false;scroll.inert=false;
    }
   }
  };
 }
 async function pickListings(){
  const id=sourceBooth,t=sourcePage('TCG 거래 상품 추가');
  const note=el('p','trade-market-note','내 판매글을 불러오는 중이에요.');
  note.setAttribute('role','status');source.append(note);
  const refresh=button('새로고침',()=>void pickListings(),'trade-market-reload');
  try{
   const data=await rpc('market-mine',id);
   if(!sourceActive(t))return;
   if(data?.booth!==id||!Array.isArray(data.items)||!Number.isInteger(data.remaining))throw Error('BAD_MARKET');
   const items=marketRows(data.items),remaining=Math.max(0,Math.min(PHOTO_LIMIT,data.remaining));
   const register=link('TCG 거래에 판매글 등록 ↗','/market.html?v=20270101-tradecheck2#/register','trade-market-register');
   const actions=el('div','trade-market-tools');actions.append(register,refresh);
   if(!items.length){
    note.textContent='연결할 판매글이 없어요. 퍼니핀에 판매글을 등록한 뒤 새로고침해 주세요.';
    source.append(actions);
    return;
   }
   note.textContent='내 판매·예약 중 상품만 보여요. 판매 완료되거나 만료되면 부스에서도 사라져요.';
   const list=el('div','trade-market-list'),selectedIds=new Set();
   const footer=el('div','fp-footer trade-market-footer');
   const info=el('p','fp-notice');info.setAttribute('role','status');
   const add=button('',async()=>{
    if(linking||!sourceActive(t)||busy||!selectedIds.size||selectedIds.size>remaining)return;
    const draft=editing?readDraft():null;
    linking=busy=true;
    const controls=[...source.querySelectorAll('input:enabled,button:enabled')];
    controls.forEach(n=>n.disabled=true);register.hidden=true;
    info.textContent='연결하는 중이에요.';
    try{
     const d=await rpc('market-link',id,{ids:[...selectedIds]});
     if(!sourceActive(t))return;
     loadRecord(d);editing=!!draft&&record.admin;
     source.close();render(draft);status('선택한 판매글을 연결했어요.');
    }catch(e){
     if(!sourceActive(t))return;
     controls.forEach(n=>n.disabled=false);register.hidden=false;
     info.textContent=message(e,'상품을 연결하지 못했어요. 다시 시도해 주세요.');
    }finally{
     if(t===sourceRequest){sourceBack.disabled=sourceClose.disabled=false;linking=false;busy=false;}
    }
   },'primary');
   function sync(){
    const n=selectedIds.size;
    add.textContent=n?n+'개 추가하기':'최대 '+remaining+'개 추가 가능';
    add.disabled=!n||n>remaining;
    for(const check of list.querySelectorAll('input'))check.disabled=!check.checked&&n>=remaining;
   }
   for(const item of items){
    const row=el('label','trade-market-choice');
    row.append(saleImage(item),saleInfo(item));
    if(item.linked)row.append(el('span','trade-market-linked','연동 중'));
    else{
     const check=el('input');check.type='checkbox';check.setAttribute('aria-label',item.title);
     check.addEventListener('change',()=>{
      if(check.checked)selectedIds.add(item.id);else selectedIds.delete(item.id);sync();
     });
     row.append(check);
    }
    list.append(row);
   }
   if(!remaining)info.textContent='판매 상품이 '+PHOTO_LIMIT+'개예요. 편집에서 상품을 먼저 빼주세요.';
   else if(items.every(i=>i.linked))info.textContent='판매글을 모두 연결했어요.';
   footer.append(info,add);source.append(actions,list,footer);sync();
  }catch(e){
   if(sourceActive(t)){note.textContent=message(e,'판매글을 불러오지 못했어요.');source.append(refresh);}
  }
 }
 source.addEventListener('cancel',e=>{if(linking)e.preventDefault();});
 source.addEventListener('close',()=>{
  if(!source.open&&source.classList.contains('product-sheet')){
   sourceRequest++;source.classList.remove('product-sheet');source.replaceChildren();
  }
 });
 document.body.append(source);
 function chooseProduct(){
  if(!record?.admin||busy||saleCount()>=PHOTO_LIMIT||!dialog.open)return;
  sourceBooth=selected;sourceSerial=serial;
  sourceMenu();if(!source.open)source.showModal();
 }
 function readDraft(){
  const form=host.querySelector('.vendor-editor');if(!form)return null;
  const get=n=>form.elements.namedItem(n)?.value||'';
  const photo_names=Object.create(null);host.querySelectorAll('[data-product-name]').forEach(n=>photo_names[n.dataset.productName]=n.value);
  return {name:get('name'),description:get('description'),website:get('website'),kakao:get('kakao'),photo_names};
 }
 async function mutate(action,payload){
  if(!record?.admin||busy||!selected)return;const booth=selected,v=serial;
  const draft=editing&&action!=='set'?readDraft():null;
  busy=true;titleRow.querySelector('.vendor-edit')?.setAttribute('disabled','');host.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=true);status('저장하는 중이에요.');
  try{
   if(!ok(booth,v))return;const d=await rpc(action,booth,payload);if(!ok(booth,v))return;if(action==='set')discardIcon();loadRecord(d);editing=!!draft&&record.admin;busy=false;render(draft);
   if(action==='set')dialog.scrollTop=0;
   showToast(action==='set'?'부스 정보를 저장했어요.':action==='market-unlink'?'부스에서만 연동을 해제했어요.':'상품을 삭제했어요.');
   void refreshNames();
  }catch(e){if(ok(booth,v)){busy=false;titleRow.querySelector('.vendor-edit')?.removeAttribute('disabled');host.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=false);status(message(e,'저장하지 못했어요. 다시 시도해 주세요.'),true);}}
  finally{if(ok(booth,v))busy=false;}
 }
 function field(label,value,type,limit){const wrap=el('label','vendor-field',label),input=el(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.value=value;input.maxLength=limit;wrap.append(input);return [wrap,input];}
 // Separate dialog: saving the selection never submits a partially edited vendor form.
 let catalogDialog=null;
 function closeCatalog(){
  if(catalogDialog?.open)catalogDialog.close();
  catalogDialog=null;
 }
 function catalogTile(p){
  const href=(p.kind==='box'?'/box-detail.html?id=':'/graded-card-detail.html?id=')+encodeURIComponent(p.id);
  const tile=link('',href,'fp-linked-item');
  tile.dataset.productKind=p.kind;
  const photo=catalogPhoto(p),copy=productText(p);
  tile.append(photo,copy);
  if(!editing){
   const badge=copy.querySelector('.fp-grade');
   if(badge&&badge.textContent.length<=16){
    badge.classList.add('booth-kind');tile.append(badge);
   }else if(!badge&&p.kind==='box'&&photo.querySelector('img')){
    tile.append(el('span','booth-kind','BOX'));
   }
  }
  tile.setAttribute('aria-label',[p.title,p.grade,p.reserved?'예약 중':'',copy.querySelector('strong').textContent,'상세 보기 (새 창)'].filter(Boolean).join(' · '));
  return tile;
 }
 function showCatalog(){
  if(browse){browse.sales();browse.sync();return;}
  const section=host.querySelector('.fp-booth-products');
  if(!section||record?.booth!=='07')return;
  const enabled=record.catalog?.enabled===true;
  const rows=enabled?catalogRows(record.catalog):[];
  section.replaceChildren();
  section.hidden=!record.admin&&!rows.length;
  if(section.hidden)return;
  const head=el('div','vendor-books-head');
  head.append(el('h3','','퍼니핀 상품'));
  if(record.admin){
   const manage=button('연동 설정',()=>void editCatalog(),'vendor-book-add');
   head.append(el('small','fp-state',enabled?'ON':'OFF'),manage);
  }
  section.append(head);
  if(!rows.length){
   section.append(el('p','vendor-book-empty',enabled?'현재 전시할 수 있는 상품이 없어요.':'이 매장의 카드 박스와 등급 카드를 선택해 전시할 수 있어요.'));
   return;
  }
  const grid=el('div','fp-linked-grid');
  const {tabs,paint}=catalogTabs(rows,draw);
  function draw(kind){
   paint(kind);
   grid.replaceChildren();
   for(const p of rows.filter(p=>p.kind===kind))grid.append(catalogTile(p));
  }
  section.append(tabs,grid);
  draw(rows[0].kind);
 }
 async function editCatalog(){
  if(!record?.admin||selected!=='07'||busy||catalogDialog)return;
  const v=serial, box=el('dialog','dialog fp-selector');
  catalogDialog=box;
  const active=()=>ok('07',v)&&catalogDialog===box&&box.open&&record?.admin;
  const head=el('div','dialog-head'),title=el('h2','','퍼니핀 상품 연동');
  const close=button('×',()=>box.close(),'trade-icon');
  close.setAttribute('aria-label','상품 연동 설정 닫기');
  box.setAttribute('aria-label',title.textContent);
  head.append(title,close);
  const notice=el('p','fp-notice','상품을 불러오는 중이에요.');
  notice.setAttribute('role','status');
  box.append(head,notice);
  document.body.append(box);
  let saving=false;
  box.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  box.addEventListener('close',()=>{if(catalogDialog===box)catalogDialog=null;box.remove();},{once:true});
  box.showModal();
  async function load(){
   box.replaceChildren(head,notice);
   notice.textContent='상품을 불러오는 중이에요.';
   try{
    const data=await rpc('catalog-options','07');
    if(!active())return;
    if(!Array.isArray(data?.items)||!Number.isInteger(data?.revision))throw Error('BAD_OPTIONS');
    choose(data);
   }catch(e){
    if(active()){
     notice.textContent=message(e,'상품 목록을 불러오지 못했어요.');
     box.append(button('다시 시도',load,'fp-retry'));
    }
   }
  }
  function choose(data){
   const rows=catalogRows(data);
   const chosen=new Set(rows.filter(p=>p.selected===true).map(p=>p.key));
   let enabled=data.enabled===true,kind=rows[0]?.kind||'box',only=false;
   const bar=el('div','fp-switch-bar'),toggle=button('',()=>{enabled=!enabled;draw();},'fp-toggle');
   toggle.setAttribute('role','switch');toggle.setAttribute('aria-label','매장 상품 연동');
   bar.append(el('strong','','매장 상품 연동'),toggle);
   const hint=el('p','fp-help'),tools=el('div','fp-choose-tools');
   const {tabs,paint}=catalogTabs(rows,k=>{kind=k;search.value='';draw();});
   const search=el('input');search.type='search';search.placeholder='상품명 또는 등급 검색';search.setAttribute('aria-label','상품 검색');
   search.addEventListener('input',draw);
   const filter=button('선택만',()=>{only=!only;draw();},'fp-only');
   const line=el('div','fp-find');line.append(search,filter);tools.append(tabs,line);
   const list=el('div','fp-choose-list');
   const footer=el('div','fp-footer'),save=button('',submit,'primary');
   footer.append(notice,save);
   box.replaceChildren(head,bar,hint,tools,list,footer);
   notice.textContent='';
   function count(){
    paint(kind,chosen);
    save.textContent=enabled?chosen.size+'개 전시하기':'연동 끄고 저장';
    save.disabled=enabled&&!chosen.size;
    if(!enabled&&!data.enabled)save.textContent='OFF로 저장';
   }
   function draw(){
    toggle.textContent=enabled?'ON':'OFF';
    toggle.setAttribute('aria-checked',String(enabled));
    tools.hidden=list.hidden=!enabled;
    hint.textContent=!enabled?'OFF로 저장하면 상품을 숨기고 선택 내역은 유지해요.':
     kind==='box'?'최근 5일 안에 가격이 갱신된 박스만 전시돼요.':'퍼니핀의 판매 상태와 가격 공개 설정을 따릅니다.';
    filter.setAttribute('aria-pressed',String(only));
    count();
    list.replaceChildren();
    if(!enabled)return;
    const q=search.value.trim().toLowerCase();
    for(const p of rows){
     if(p.kind!==kind||only&&!chosen.has(p.key)||!(p.title+' '+p.grade).toLowerCase().includes(q))continue;
     const row=el('label','fp-choice'),check=el('input');
     check.type='checkbox';check.checked=chosen.has(p.key);
     check.setAttribute('aria-label',[p.grade,p.title].filter(Boolean).join(' '));
     check.addEventListener('change',()=>{
      if(check.checked)chosen.add(p.key);else chosen.delete(p.key);
      if(only)draw();else count();
     });
     const details=productText(p);
     if(p.kind==='box'&&Number.isFinite(Date.parse(p.expires_at))){
      const expiry=new Date(Date.parse(p.expires_at)+9*3600000);
      details.append(el('small','fp-expiry','미갱신 시 '+(expiry.getUTCMonth()+1)+'/'+expiry.getUTCDate()+' '+expiry.toISOString().slice(11,16)+'까지'));
     }
     row.append(catalogPhoto(p),details,check);
     list.append(row);
    }
    if(!list.childElementCount)list.append(el('p','vendor-book-empty',q?'검색 결과가 없어요.':only?'선택한 상품이 없어요.':'현재 연동 가능한 상품이 없어요.'));
    list.scrollTop=0;
   }
   async function submit(){
    if(!active()||saving||save.disabled)return;
    saving=true;
    const controls=[...box.querySelectorAll('button:enabled,input:enabled')];
    controls.forEach(b=>b.disabled=true);
    notice.textContent='저장 중이에요.';
    try{
     const result=await rpc('catalog-save','07',{enabled,chosen:[...chosen],revision:data.revision});
     if(!active())return;
     if(result?.enabled!==enabled||!Array.isArray(result.items))throw Error('BAD_RESPONSE');
     record.catalog=result;
     box.close();
     showCatalog();
     const msg=el('p','vendor-book-status',enabled?result.items.length+'개 상품을 전시했어요.':'상품 연동을 껐어요.');
     msg.role='status';
     if(browse)showToast(msg.textContent);
     else host.querySelector('.fp-booth-products .vendor-books-head')?.after(msg);
    }catch(e){
     if(!active())return;
     controls.forEach(b=>b.disabled=false);
     if(/CATALOG_CONFLICT|CATALOG_CHANGED/.test(e?.message||'')){
      notice.textContent='상품이나 전시 설정이 바뀌었어요. 최신 목록을 다시 확인해 주세요.';
      footer.replaceChildren(notice,button('최신 목록 불러오기',load,'primary'));
     }else notice.textContent=message(e,'저장하지 못했어요. 다시 시도해 주세요.');
    }finally{saving=false;}
   }
   draw();
  }
  await load();
 }

 function render(draft=null){
  if(!record)return;host.replaceChildren();
  renderBadge();
  if(!editing){renderStorefront();return;}
  let form=null;
  if(editing&&record.admin){
   form=el('form','vendor-editor');form.id='vendor-editor-form';
   const [a,name]=field('부스명 (최대 10자)',draft?.name??record.name,'text',20),[b,desc]=field('부스 소개',draft?.description??record.description,'textarea',600),[c,website]=field('홈페이지 링크',draft?.website??record.website,'url',500),[d,kakao]=field('카카오톡 오픈채팅 링크',draft?.kakao??record.kakao,'url',500);
   name.name='name';desc.name='description';website.name='website';kakao.name='kakao';form.append(a,b,c,d);thumbnailControls(form);
   form.addEventListener('submit',e=>{
    e.preventDefault();if(iconProcessing||busy)return;const n=name.value.trim(),w=website.value.trim(),k=kakao.value.trim();
    if(!n||Array.from(n).length>10){status('부스명은 1~10자로 입력해 주세요.',true);return;}
    if(w&&!safeURL(w)){status('홈페이지는 https:// 주소로 입력해 주세요.',true);return;}
    if(k&&!safeURL(k,true)){status('카카오톡 오픈채팅 초대 링크를 입력해 주세요.',true);return;}
    const photo_names=Object.create(null);for(const item of record.photos){
      const input=host.querySelector('[data-product-name="'+item.id+'"]');if(!input)continue;
      const value=input.value.trim();if(Array.from(value).length>PRODUCT_NAME_LIMIT||/[\x00-\x1f\x7f]/.test(value)){status('상품명은 최대 50자까지 입력해 주세요.',true);return;}
      if(value!==item.name)photo_names[item.id]=value;
    }
    void mutate('set',{name:n,description:desc.value.trim(),website:safeURL(w),kakao:safeURL(k,true),photo_names,...(iconDraft?{thumbnail:iconDraft.image,thumbnail_revision:iconDraft.revision}:{})});
   });host.append(form);
  }
  if(record.booth==='07'){host.append(el('section','fp-booth-products'));showCatalog();}
  host.append(el('section','vendor-books'));showBooks();
  const heading=el('div','vendor-gallery-head');heading.append(el('h3','','판매 상품'));host.append(heading);
  if(editing&&record.admin)host.append(el('p','vendor-name-hint','상품명을 입력하지 않으면 등록 순서대로 01~50이 표시돼요.'));
  host.append(buildGrid([],draft));
  appendStatus();
 }
 function appendStatus(){
  const p=el('p','hint');p.dataset.vendorStatus='';p.setAttribute('role','status');host.append(p);
 }
 function buildGrid(rows,draft=null){
  const grid=el('div','vendor-grid');
  for(const row of rows)grid.append(catalogTile(row));
  for(const [index,p] of record.photos.entries()){
   const number=String(index+1).padStart(2,'0'),display=p.name||number;
   const tile=el('article','vendor-tile'),open=button('',()=>void showPhoto(p.id),'vendor-thumb'),im=el('img');im.src=p.thumb;im.alt=display;im.loading='lazy';open.setAttribute('aria-label',display+' 상품 상세 보기');open.append(im);tile.append(open);
   tile.dataset.productKind='other';
   if(editing&&record.admin){
    const input=el('input','vendor-product-name');input.type='text';input.maxLength=PRODUCT_NAME_LIMIT;input.value=draft?.photo_names?.[p.id]??p.name;input.placeholder=number;input.dataset.productName=p.id;input.setAttribute('aria-label',number+' 상품명');input.setAttribute('form','vendor-editor-form');tile.append(input);
    tile.append(button('상품 수정',()=>void productForm(p),'vendor-product-edit'));
    let armed=false;const del=button('삭제',()=>{if(!armed){armed=true;del.textContent='삭제 확인';return;}void mutate('remove',{id:p.id});},'vendor-delete');tile.append(del);
   }else{
    const caption=button('',()=>void showPhoto(p.id),'vendor-product-caption');
    caption.append(el('span','vendor-product-title',display));
    const cost=priceLabel(p.price);if(cost)caption.append(el('strong','vendor-product-price',cost));
    tile.append(caption);
   }
   grid.append(tile);
  }
  for(const item of record.market)grid.append(saleTile(item));
  if(record.admin&&saleCount()<PHOTO_LIMIT){
   const plus=addTile('상품 추가',chooseProduct,'vendor-add');
   const limit=el('small','vendor-add-limit','최대 '+PHOTO_LIMIT+'개');
   limit.id='vendor-add-limit';plus.setAttribute('aria-describedby',limit.id);plus.append(limit);
   const tile=el('article','vendor-tile vendor-add-tile');tile.append(plus);grid.append(tile);
  }
  return grid;
 }
 // Keep linked catalog records out of the editable booth inventory.
 function renderStorefront(){
  dialog.classList.add('booth-browse');
  const isShop=record.booth==='07',heading=titleRow.parentElement;
  const nav=el('div','booth-tabs'),views=new Map();
  nav.setAttribute('role','tablist');nav.setAttribute('aria-label','부스 메뉴');
  if(record.description){
   const bio=el('div','booth-intro');
   const text=el('p','',record.description);
   text.id='booth-intro-copy';
   const more=button('더보기',()=>{
    const expanded=bio.classList.toggle('is-open');
    more.setAttribute('aria-expanded',String(expanded));
    more.textContent=expanded?'접기':'더보기';
    text.scrollTop=0;
   },'booth-intro-more');
   more.setAttribute('aria-controls',text.id);more.setAttribute('aria-expanded','false');
   more.hidden=true;bio.append(text,more);host.append(bio);
   more.hidden=text.scrollHeight<=text.clientHeight+1;
  }
  host.append(nav);
  function addTab(key,label){
   const tab=button('',()=>activate(key),'booth-tab');
   const pane=el('section','booth-pane');
   tab.id='booth-tab-'+key;tab.dataset.tab=key;
   tab.setAttribute('role','tab');tab.setAttribute('aria-controls','booth-pane-'+key);
   pane.id='booth-pane-'+key;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',tab.id);
   pane.tabIndex=0;pane.hidden=true;
   const count=el('span','booth-count');
   tab.append(document.createTextNode(label+' '),count);
   nav.append(tab);host.append(pane);
   views.set(key,{tab,pane,count});
   return pane;
  }
  function activate(key){
   if(!views.has(key))return;
   for(const [name,{tab,pane}] of views){
    const active=key===name;
    tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    if(active&&pane.hidden){pane.hidden=false;pane.scrollTop=tabScroll.get(name)||0;}
    if(!active&&!pane.hidden){tabScroll.set(name,pane.scrollTop);pane.hidden=true;}
   }
   currentTab=key;
  }
  nav.addEventListener('keydown',e=>{
   const available=[...nav.children].filter(t=>!t.hidden);
   const i=available.indexOf(e.target);
   if(i<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const n=available.length;
   const next=available[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:-1)+n)%n];
   activate(next.dataset.tab);next.focus({preventScroll:true});
  });
  let footer;
  if(isShop){
   const info=addTab('info','매장 정보'),v=serial;
   shop??=shopPanel(client,()=>ok('07',v));
   shop.showActions(record.kakao,record.website);
   if(!record.thumbnail){
    const mark=el('img','booth-gold-mark');mark.src='./trade-yongsan-gold.png';mark.alt='';
    iconSlot.replaceChildren(mark);
   }
   titleRow.append(el('span','booth-shop-tag','카드샵'));
   heading.append(shop.locationLine);
   info.append(shop.panel);
   footer=shop.footer;
  }else{
   footer=el('div','booth-links');
   if(record.website)footer.append(link('홈페이지',record.website,'vendor-link'));
   if(record.kakao)footer.append(kakaoLink(record.kakao));
   footer.hidden=!footer.childElementCount;
  }
  const salesPane=addTab('sales','판매 상품'),booksPane=addTab('books','전시 바인더');
  const books=el('section','vendor-books');booksPane.append(books);
  host.append(footer);appendStatus();
  let total=0;
  function sync(){
   const sale=views.get('sales'),shelf=views.get('books');
   sale.count.textContent=total?String(total):'';
   shelf.count.textContent=record.binders.length?String(record.binders.length):'';
   sale.tab.hidden=!record.admin&&!total&&(isShop||record.binders.length>0);
   shelf.tab.hidden=!record.admin&&!record.binders.length;
   const fallback=isShop?'info':!total&&record.binders.length?'books':'sales';
   activate(views.has(currentTab)&&!views.get(currentTab).tab.hidden?currentTab:fallback);
  }
  function sales(){
   salesPane.replaceChildren();
   const rows=isShop&&record.catalog?.enabled===true?catalogRows(record.catalog):[];
   total=rows.length+saleCount();
   if(record.admin&&isShop){
    const tools=el('div','vendor-gallery-head fp-booth-products');
    tools.append(button('연동 설정',()=>void editCatalog(),'vendor-book-add'));
    salesPane.append(tools);
   }
   const grid=buildGrid(rows);
   const kinds=new Set([...grid.children].map(x=>x.dataset.productKind).filter(Boolean));
   if(isShop&&kinds.size>1){
    const filters=el('div','booth-filters');
    filters.setAttribute('role','group');filters.setAttribute('aria-label','상품 종류');
    for(const [kind,label] of [['all','전체'],['box','카드 박스'],['graded','등급 카드'],['other','기타']]){
     if(kind!=='all'&&!kinds.has(kind))continue;
     const filter=button(label,()=>{
      for(const t of filters.children)t.setAttribute('aria-pressed',String(t===filter));
      for(const tile of grid.children){
       const type=tile.dataset.productKind;
       tile.hidden=kind!=='all'&&!!type&&type!==kind;
      }
     });
     filter.dataset.kind=kind;filter.setAttribute('aria-pressed',String(kind==='all'));filters.append(filter);
    }
    salesPane.append(filters);
   }
   salesPane.append(grid.childElementCount?grid:el('p','vendor-empty','등록된 상품이 없어요.'));
  }
  browse={sales,sync};
  sales();showBooks();
 }

 async function open(id){if(!digits.test(id)||!isPlaying())return;clearBadge();discardIcon();closeCatalog();shop?.dispose();shop=null;dialog.scrollTop=0;selected=id;currentTab='';tabScroll.clear();record=null;editing=false;busy=false;const v=++serial;title.textContent=id==='07'?'용산골드카드':'부스 '+id;host.replaceChildren(el('p','hint','부스 정보를 불러오는 중이에요.'));
  try{const d=await rpc('detail',id);if(!ok(id,v))return;loadRecord(d);render();}
  catch(e){if(ok(id,v)){clearBadge();const msg=el('p','hint',message(e,'부스 정보를 불러오지 못했어요.'));host.replaceChildren(msg,button('다시 시도',()=>void open(id)));}}
 }
 function reset(){hideToast();clearBadge();discardIcon();if(!isPlaying())clearWalls();sourceRequest++;linking=false;closeCatalog();shop?.dispose();shop=null;shelfToken++;showcaseVersion++;if(shelf.open)shelf.close();serial++;photoSerial++;namesSerial++;selected=null;record=null;busy=false;editing=false;if(full.open)full.close();if(source.open)source.close();sourceBooth=null;host.replaceChildren();}
 dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
 setInterval(()=>{if(isPlaying()&&!document.hidden)void refreshNames();},20000);
 return {open,refreshNames,reset,clearWalls,readBook,refreshBooks,displaying,bookStatus};
}
window.FUNY_TRADE_VENDOR={mount,media:{preparePhoto,shopGallery,safeJpeg,kakaoLink}};
})();
