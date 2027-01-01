// In-room only. The server rechecks membership and authorship for every operation.
(()=>{
'use strict';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=text;return n;};
const button=(label,cls,run)=>{const b=el('button',cls,label);b.type='button';b.onclick=run;return b;};
const kinds={notice:'공지사항',sell:'판매해요',buy:'구매해요'};
const contact=/^https:\/\/open\.kakao\.com\/o\/[A-Za-z0-9_-]+\/?$/;
const dates=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const amount=n=>Number(n).toLocaleString('ko-KR')+'원';
const format=(p)=>p.nickname+' · '+dates.format(new Date(p.created_at));
const errors={
 NOTICE_ONLY:'공지 작성 권한이 없어요.',BAD_PHOTOS:'사진 수와 파일 형식을 확인해 주세요.',
 BAD_TEXT:'제목과 자세한 내용을 확인해 주세요.',BAD_PRICE:'가격을 원 단위로 입력해 주세요.',
 BAD_KAKAO:'카카오톡 오픈채팅 초대 링크를 확인해 주세요.',POST_CHANGED:'글이 변경됐어요. 다시 열어 확인해 주세요.',
 POST_NOT_FOUND:'삭제되었거나 볼 수 없는 글이에요.',POST_TOO_SOON:'등록한 직후예요. 5초 뒤 다시 시도해 주세요.',
 ROOM_CLOSED:'행사가 종료되었어요.',ACCESS_DENIED:'게시판을 이용할 수 없어요.',
 REJOIN_REQUIRED:'라운지에 다시 입장해 주세요.',LOGIN_REQUIRED:'로그인이 필요해요.',
 STALE_PAGE:'목록이 바뀌었어요. 새로고침해 주세요.',PHOTO_SIZE:'사진이 너무 커요. 다른 사진을 선택해 주세요.'
};
function explain(e,fallback){return errors[e?.message]||fallback;}
function mount({client,dialog,isPlaying,media}){
 if(!dialog||!media)return null;
 const {preparePhoto,safeJpeg,shopGallery,kakaoLink}=media;
 let kind='notice',screen='list',serial=0,canNotice=false,busy=false,dirty=false;
 const active=t=>t===serial&&dialog.open&&isPlaying();
 async function rpc(action,values={}){
  if(!dialog.open||!isPlaying()||!client())throw Error('REJOIN_REQUIRED');
  const {data,error}=await client().rpc('trade_lounge_board',{p_action:action,p_payload:{...values,kind}});
  if(error)throw error;
  if(!data)throw Error('NO_DATA');
  return data;
 }
 const writable=()=>kind!=='notice'||canNotice;
 const head=el('div','bd-head'),title=el('h2','','게시판'),nav=el('nav','bd-tabs'),body=el('div','bd-content');
 title.id='board-heading';nav.setAttribute('aria-label','게시판 분류');
 const foot=el('div','bd-foot'),actions=el('div','bd-actions'),msg=el('p','bd-feedback');
 msg.setAttribute('role','status');
 function note(text='',error=false){msg.textContent=text;msg.dataset.error=String(error);fit();}
 function back(close=false){
  if(busy)return;
  if(dirty&&!window.confirm('작성 중인 내용을 버릴까요?'))return;
  if(close||screen==='list')dialog.close();
  else void list();
 }
 const prev=button('‹','bd-icon',()=>back()),close=button('×','bd-icon',()=>back(true));
 prev.setAttribute('aria-label','목록으로');close.setAttribute('aria-label','게시판 닫기');
 const refresh=button('↻','bd-icon bd-refresh',()=>list());refresh.setAttribute('aria-label','새로고침');
 head.append(prev,title,refresh,close);
 for(const [key,value] of Object.entries(kinds)){
  const tab=button(value,'bd-tab',()=>{if(busy)return;kind=key;void list();});
  tab.dataset.kind=key;nav.append(tab);
 }
 foot.append(msg,actions);dialog.append(head,nav,body,foot);
 const viewport=window.visualViewport;
 function fit(){
  if(!dialog.open)return;
  const h=viewport&&viewport.scale<=1.05?Math.max(0,innerHeight-viewport.height-viewport.offsetTop):0;
  const inset=Math.max(h,navigator.virtualKeyboard?.boundingRect?.height||0);
  dialog.style.setProperty('--board-inset',inset+'px');
  dialog.style.setProperty('--board-view',Math.min(innerHeight-inset,viewport?.height||innerHeight)+'px');
 }
 viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);
 navigator.virtualKeyboard?.addEventListener('geometrychange',fit);
 dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
 function cleanup(){
  ++serial;dirty=busy=canNotice=false;kind='notice';screen='list';
  body.replaceChildren();actions.replaceChildren();note();freeze(false);
 }
 dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
 function freeze(v){
  busy=v;prev.disabled=close.disabled=refresh.disabled=v;
  body.inert=actions.inert=nav.inert=v;
 }
 function show(view,label){
  ++serial;screen=view;dirty=false;freeze(false);
  title.textContent=label;
  prev.hidden=view==='list';nav.hidden=refresh.hidden=view!=='list';
  for(const b of nav.children)b.setAttribute('aria-pressed',String(kind===b.dataset.kind));
  body.replaceChildren();actions.replaceChildren();body.scrollTop=0;
  note();fit();return serial;
 }
 function empty(){
  const wrap=el('section','bd-empty');
  wrap.append(el('strong','',kind==='notice'?'아직 공지사항이 없어요.':kind==='sell'?'아직 판매 글이 없어요.':'아직 구매 글이 없어요.'));
  wrap.append(el('span','',kind==='notice'?'행사 소식은 여기에 올라와요.':kind==='sell'?'판매할 카드가 있다면 첫 글을 남겨 보세요.':'찾고 있는 카드를 사진과 함께 올려 보세요.'));
  return wrap;
 }
 function row(p){
  const r=button('','bd-row',()=>detail(p.id)),info=el('span','bd-row-info');
  if(safeJpeg(p.thumb,61440)){
   const im=el('img','bd-thumb');im.src=p.thumb;im.alt='';im.loading='lazy';r.append(im);
  }
  const labels=el('span','bd-labels');
  if(p.mine)labels.append(el('span','bd-my','내 글'));
  if(p.done)labels.append(el('span','bd-done','거래 완료'));
  if(labels.childElementCount)info.append(labels);
  info.append(el('strong','bd-row-title',p.title));
  if(kind!=='notice')info.append(el('b','bd-price',amount(p.price)));
  info.append(el('small','bd-meta',format(p)));r.append(info,el('span','bd-chevron','›'));return r;
 }
 async function list(feedback=''){
  const t=show('list','게시판');
  const posts=el('div','bd-list');
  body.append(posts);
  async function page(before){
   const more=button('불러오는 중…','bd-more',null);more.disabled=true;body.append(more);
   try{
    const data=await rpc('list',before?{before}:{});
    if(!active(t))return;
    if(!Array.isArray(data.posts))throw Error('NO_DATA');
    canNotice=data.can_notice===true;more.remove();
    for(const item of data.posts)posts.append(row(item));
    if(!posts.childElementCount)posts.append(empty());
    if(data.has_more&&data.posts.length){
     const next=button('더 보기','bd-more',()=>{next.remove();void page(data.posts.at(-1).id);});body.append(next);
    }
    actions.replaceChildren();
    if(writable())actions.append(button(kind==='notice'?'공지 작성':'글쓰기','bd-primary',()=>compose()));
    note(typeof feedback==='string'?feedback:'');
   }catch(e){
    if(!active(t))return;
    note(explain(e,'목록을 불러오지 못했어요.'),true);more.textContent='다시 불러오기';more.disabled=false;more.onclick=()=>list();
   }
  }
  await page();
 }
 async function detail(id){
  const t=show('detail',kinds[kind]);note('글을 불러오고 있어요.');
  try{
   const p=await rpc('detail',{id});if(!active(t))return;
   if(p.id!==id||p.kind!==kind||!Array.isArray(p.photos)||p.photos.length>3||p.photos.some(u=>!safeJpeg(u,655360)))throw Error('BAD_PHOTOS');
   note();
   const card=el('article','bd-article');
   if(p.photos.length){
    const gallery=shopGallery(p.photos.map((url,i)=>({url,alt:p.title+' 사진 '+(i+1)})),null,'게시글 사진');
    card.append(gallery.root);gallery.move(0);
   }
   if(p.done)card.append(el('span','bd-done','거래 완료'));
   card.append(el('h3','',p.title),el('p','bd-meta',format(p)));
   if(kind!=='notice')card.append(el('b','bd-price',amount(p.price)));
   card.append(el('p','bd-description',p.body));body.append(card);
   if(p.mine&&writable()){
    const tools=el('div','bd-tools');
    tools.append(button('수정','',()=>compose(p)),button('삭제','bd-delete',()=>change('delete')));
    if(kind!=='notice')tools.append(button(p.done?'다시 열기':'거래 완료','',()=>change('status')));
    body.append(tools);
   }
   async function change(action){
    if(!active(t)||busy)return;
    if(action==='delete'&&!window.confirm('글과 사진을 삭제할까요? 삭제한 글은 되돌릴 수 없어요.'))return;
    freeze(true);note('저장 중이에요.');
    try{
     await rpc(action,{id,revision:p.revision,done:!p.done});
     if(active(t))await list(action==='delete'?'글을 삭제했어요.':p.done?'글을 다시 열었어요.':'거래 완료로 표시했어요.');
    }catch(e){if(active(t)){freeze(false);note(explain(e,'저장하지 못했어요.'),true);}}
   }
   if(kind!=='notice'&&!p.done&&contact.test(p.kakao)){
    const link=kakaoLink(p.kakao);link.lastElementChild.textContent='카카오톡 오픈채팅';link.setAttribute('aria-label','카카오톡 오픈채팅 열기');actions.append(link);
   }
  }catch(e){if(active(t)){note(explain(e,'글을 불러오지 못했어요.'),true);actions.append(button('목록으로','bd-primary',()=>list()));}}
 }
 function compose(post=null){
  if(!writable()||busy)return;
  const isTrade=kind!=='notice';
  const t=show('edit',kinds[kind]+(post?' 수정':' 작성'));
  const form=el('form','bd-form product-sheet');form.id='board-form';form.noValidate=true;
  const photos=(post?.photos||[]).map((photo,i)=>({photo,thumb:i===0?post.thumb:null}));
  const id=post?.id||crypto.randomUUID();
  let pending=false;
  const save=el('button','bd-primary',post?'수정 완료':'등록하기');save.type='submit';save.setAttribute('form',form.id);
  const caption=el('div','bd-caption'),grid=el('div','talk-photo-grid'),pick=el('label','talk-photo-add');
  const input=el('input','talk-photo-input');input.type='file';input.accept='image/*';input.multiple=true;input.setAttribute('aria-label','게시글 사진 추가');
  const text=el('span');text.append(el('b','talk-photo-plus','+'),'사진 추가');pick.append(text,input);grid.append(pick);
  function draw(){
   caption.replaceChildren(el('strong','','사진'+(isTrade?'':' (선택)')),el('small','',photos.length+' / 3장'));
   for(const item of grid.querySelectorAll('.talk-photo-item'))item.remove();
   photos.forEach((image,i)=>{
    const tile=el('div','talk-photo-item'),im=el('img');im.alt='사진 '+(i+1);im.src=image.thumb||image.photo;
    const del=button('×','',()=>{if(!active(t)||pending||busy)return;photos.splice(i,1);dirty=true;note();draw();});
    del.setAttribute('aria-label',(i+1)+'번 사진 삭제');del.disabled=pending;tile.append(im,del);
    if(!i)tile.append(el('span','vendor-cover-label','대표'));grid.insertBefore(tile,pick);
   });
   pick.hidden=photos.length===3;
   input.disabled=pick.hidden||pending;save.disabled=pending;
  }
  input.onchange=async()=>{
   const files=Array.from(input.files||[]);input.value='';
   if(!active(t)||busy||pending||!files.length)return;
   pending=true;draw();let warning='';
   for(const file of files){
    if(photos.length>=3){warning='사진은 최대 3장까지만 추가돼요.';break;}
    note('사진을 준비하고 있어요.');
    try{
     const photo=await preparePhoto(file);if(!active(t))return;photos.push(photo);dirty=true;
    }catch(e){if(!active(t))return;warning=explain(e,'기기에서 읽을 수 있는 사진을 선택해 주세요.');}
   }
   if(active(t)){pending=false;draw();note(warning,!!warning);}
  };
  draw();form.append(caption,grid);
  function field(key,label,placeholder,n,value='',type='text'){
   const wrap=el('label','bd-field',label);
   const ctl=el(type==='textarea'?'textarea':'input');
   if(type!=='textarea')ctl.type=type;
   ctl.name=key;ctl.placeholder=placeholder;ctl.value=value;ctl.maxLength=n;ctl.required=true;
   ctl.oninput=()=>{dirty=true;ctl.removeAttribute('aria-invalid');note();};
   ctl.onfocus=()=>setTimeout(()=>{if(active(t)&&document.activeElement===ctl)ctl.scrollIntoView({block:'nearest'});},250);
   wrap.append(ctl);form.append(wrap);return ctl;
  }
  const headline=field('title','제목',isTrade?'카드명, 시리즈 등':'공지 제목',80,post?.title);
  const content=field('body','자세한 내용',isTrade?'카드 상태와 희망 거래 조건을 적어 주세요.':'참여자에게 알릴 내용을 적어 주세요.',2000,post?.body,'textarea');
  let price,link;
  if(isTrade){
   price=field('price',kind==='buy'?'희망 구매 가격 (원)':'판매 가격 (원)','예: 15,000',15,post?Number(post.price).toLocaleString('ko-KR'):'');
   price.inputMode='numeric';
   price.onblur=()=>{if(/^\d{1,12}$/.test(price.value.trim()))price.value=Number(price.value.trim()).toLocaleString('ko-KR');};
   link=field('kakao','카카오톡 오픈채팅 URL','https://open.kakao.com/o/…',160,post?.kakao,'url');
   link.autocapitalize='none';link.autocomplete='off';link.spellcheck=false;
   form.append(el('p','bd-guide','사진 1~3장과 모든 항목이 필수예요. 오픈채팅 링크는 라운지 참여자에게 공개돼요.'));
  }
  const fail=(text,ctl)=>{
   note(text,true);if(ctl){ctl.setAttribute('aria-invalid','true');ctl.focus();}
  };
  form.onsubmit=async e=>{
   e.preventDefault();if(!active(t)||pending||busy)return;
   const payload={id,title:headline.value.trim(),body:content.value.trim(),photos:photos.map(x=>x.photo)};
   if(post)payload.revision=post.revision;
   if(isTrade&&!photos.length)return fail('사진을 한 장 이상 추가해 주세요.',input);
   if(!payload.title)return fail('제목을 입력해 주세요.',headline);
   if(!payload.body)return fail('자세한 내용을 입력해 주세요.',content);
   if(isTrade){
    const raw=price.value.trim();
    if(!/^(\d{1,12}|\d{1,3}(,\d{3}){1,3})$/.test(raw))return fail('가격을 원 단위 숫자로 입력해 주세요.',price);
    payload.price=Number(raw.replace(/,/g,''));payload.kakao=link.value.trim();
    if(!contact.test(payload.kakao))return fail('https://open.kakao.com/o/로 시작하는 초대 링크를 입력해 주세요.',link);
   }
   freeze(true);note('저장 중이에요.');
   try{
    if(photos.length){
     if(!photos[0].thumb){
      const data=atob(photos[0].photo.split(',')[1]);
      const blob=new Blob([Uint8Array.from(data,c=>c.charCodeAt(0))],{type:'image/jpeg'});
      photos[0].thumb=(await preparePhoto(blob)).thumb;
      if(!active(t))return;
     }
     payload.thumb=photos[0].thumb;
    }
    await rpc(post?'update':'create',payload);
    if(active(t))await list(post?'수정했어요.':'등록했어요.');
   }catch(err){if(active(t)){freeze(false);note(explain(err,'저장하지 못했어요. 다시 시도해 주세요.'),true);}}
  };
  body.append(form);actions.append(save);
 }
 function open(){
  if(dialog.open||!isPlaying())return;
  kind='notice';canNotice=false;dialog.showModal();void list();
 }
 function reset(){if(dialog.open)dialog.close();cleanup();}
 return {open,reset};
}
window.FUNY_SHOW_BOARD={mount};
})();
