import {imageSource} from './binder-images.mjs?v=20261024-images10';
import {layouts,esc,newDraft,newPage,filled,MAX_PAGES,message,TCG_TYPES,normalizeTypes,spreadSlots,visibleSpreads} from './binder-core.mjs?v=20261024-paired16';
import {capturePhoto,editPhoto} from './binder-photo.mjs?v=20261212-retake2';
import {BinderTrade,PURPOSES} from './binder-trade.mjs?v=20261218-cardphoto1';
import {binderListOptions,binderListBadges,filterSortBinders} from './binder-list-utils.mjs?v=20261218-meta1';
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),A=window.FUNY_WEB_AUTH;
let persisted=false,autosaveStarted=false,showcaseIntent=false;
let db,uid,draft=null,publication=null,busy=false,dirty=false,saving=null,changeNo=0,saveTimer,viewMode='single',pageIndex=0,zoom=1,urls=new Map(),observer,toastTimer;
const q=new URLSearchParams(location.search),view=q.get('view')||'mine',isEdit=view==='edit'||view==='new';
let id=q.get('id'),listRows=new Map(),listPublications=new Map(),menuBinder=null,qrBinder=null;
const date=s=>{if(!s)return'-';const d=new Date(s);if(Number.isNaN(d.getTime()))return'-';const m=Math.max(0,Math.floor((Date.now()-d.getTime())/60000));if(m<1)return'방금 전';if(m<60)return m+'분 전';if(m<1440)return Math.floor(m/60)+'시간 전';if(m<10080)return Math.floor(m/1440)+'일 전';return d.toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})};
const check=r=>{if(r.error)throw r.error;return r.data};
const style=p=>`--ratio:${layouts[p].ratio};--cols:${layouts[p].cols}`;
if(window.ReactNativeWebView||q.get('app')==='1')document.documentElement.classList.add('app-shell');
if(q.get('nativeHeader')==='1'&&document.documentElement.classList.contains('app-shell'))document.documentElement.classList.add('binder-native-header');
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4000)}
function localKey(){return `funy-binder-draft:${uid}:${draft.id}`}
function saveStatusHTML(s,retry=false){return s==='자동저장됨'&&publication?.is_listed?'<span class="listed-save-notice">자랑 중인 바인더에 자동 저장됨</span>':esc(s)+(retry?' <button data-act="retry">다시 저장</button>':'')}
function setStatus(s,retry=false){const el=$('#saveState');if(el)el.innerHTML=saveStatusHTML(s,retry)}
function changed(){dirty=true;changeNo++;if(!autosaveStarted){setStatus('사진을 추가하면 자동저장이 시작돼요.');return;}try{sessionStorage.setItem(localKey(),JSON.stringify(draft))}catch(_){}setStatus('저장 대기 중…');clearTimeout(saveTimer);saveTimer=setTimeout(()=>save().catch(e=>toast(message(e))),650)}
async function save(){clearTimeout(saveTimer);if(saving)return saving;if(!dirty||!draft||!autosaveStarted)return;
 saving=(async()=>{while(dirty){const n=changeNo,snapshot=structuredClone(draft);setStatus('저장 중…');const r=await db.from('binders').update({title:snapshot.title.trim()||'나의 바인더',description:snapshot.description,pockets:snapshot.pockets,tcg_types:normalizeTypes(snapshot.tcg_types),cover_color:snapshot.cover_color,pages:snapshot.pages,cover:snapshot.cover,revision:snapshot.revision+1}).eq('id',snapshot.id).eq('revision',snapshot.revision).select('revision,updated_at').single();if(r.error)throw r.error;draft.revision=r.data.revision;draft.updated_at=r.data.updated_at;dirty=n!==changeNo;if(!dirty){sessionStorage.removeItem(localKey());setStatus('자동저장됨');}else{sessionStorage.setItem(localKey(),JSON.stringify(draft));}}})().catch(e=>{setStatus('저장하지 못했어요',true);if(e.code==='PGRST116')throw Error('REVISION_CONFLICT');throw e}).finally(()=>saving=null);return saving;
}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){toast(message(e))}finally{busy=false}}
function postNative(type,payload={}){try{window.ReactNativeWebView?.postMessage(JSON.stringify({type,url:location.href,...payload}));}catch(_){}}
function setNativeDim(open,reason='binder'){postNative('WEB_MODAL_DIM_STATE',{open:!!open,reason});}
function showModal(html){modal.classList.remove('talk-report-sheet');modal.classList.add('funy-standard-modal');modal.innerHTML=html;if(!modal.open)modal.showModal();setNativeDim(true,'binder-modal');}
function closeModal(){const wasOpen=modal.open;if(modal.open)modal.close();modal.classList.remove('talk-report-sheet','funy-standard-modal');if(wasOpen)setNativeDim(false,'binder-modal');}
modal.addEventListener('click',e=>{if(e.target!==modal)return;const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();});
const head=t=>`<div class="modal-head"><h2>${t}</h2><button class="icon" data-act="close" aria-label="닫기">×</button></div>`;
const trade=new BinderTrade({client:()=>db,user:()=>uid,binder:()=>draft,showModal,closeModal,loadImages,toast});
const colors=['#b9a6ca','#91a9c6','#93b5aa','#ceaaa8','#d1bd97','#817a8c'];
const coverColor=b=>/^#[0-9a-fA-F]{6}$/.test(b.cover_color||'')?b.cover_color:'#b9a6ca';
function cover(b,classes=''){return `<div class="cover binder-cover-depth ${classes}" style="--cover-color:${coverColor(b)}">${b.cover?`<img data-path="${esc(b.cover)}" alt="바인더 표지">`:`<b>${esc(b.title)}</b><small>MY CARD COLLECTION</small>`}</div>`}
function person(b){const safe=/^https:\/\//.test(b.avatar_url||'');return `<div class="person">${safe?`<img class="avatar" src="${esc(b.avatar_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'<span class="avatar" aria-hidden="true"></span>'}<span>${esc(b.author_nickname||'수집가')}</span></div>`}
async function imageURL(path){if(urls.has(path))return urls.get(path);const task=(window.FUNY_EFFICIENCY&&uid?window.FUNY_EFFICIENCY.privateImage(db,uid,path):db.storage.from('binders').download(path).then(check)).then(imageSource).catch(e=>{urls.delete(path);throw e});urls.set(path,task);return task;}
function loadImages(){observer?.disconnect();observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const el=entry.target;observer.unobserve(el);imageURL(el.dataset.path).then(url=>{if(el.isConnected){el.onload=()=>sampleOverviewMat(el);el.src=url;if(el.complete&&el.naturalWidth)sampleOverviewMat(el);delete el.dataset.imageError}}).catch(()=>{el.dataset.imageError='1';el.alt='사진을 불러오지 못했어요';el.onclick=()=>{urls.delete(el.dataset.path);loadImages()}})}},{rootMargin:'250px'});document.querySelectorAll('img[data-path]:not([src])').forEach(el=>{if(!el.closest('.binder-flip-root'))observer.observe(el)});}
function setHeader(title,editing=false){if($('#detailHeaderMenu'))$('#detailHeaderMenu').innerHTML='';$('#pageTitle').textContent=title;$('#pageTitle').setAttribute('data-native-header-title',title);try{window.ReactNativeWebView?.postMessage(JSON.stringify({type:'WEB_PAGE_TITLE',title,url:location.href}));}catch(_){}$('#back').hidden=editing;$('#editorClose').hidden=!editing;}
async function counts(bid){const [l,c,v]=await Promise.all(['binder_likes','binder_comments','binder_views'].map(t=>db.from(t).select(uid?'*':'binder_id',{count:'exact',head:true}).eq('binder_id',bid)));for(const r of [l,c,v])if(r.error)throw r.error;return {likes:l.count||0,comments:c.count||0,views:v.count||0};}
function metrics(b){return `좋아요 ${b?.binder_likes?.[0]?.count||0} · 댓글 ${b?.binder_comments?.[0]?.count||0} · 조회 ${b?.binder_views?.[0]?.count||0}`}
function createTile(){return '<button class="create-tile" data-act="create"><span>+</span><b>내 바인더 만들기</b></button>'}
function shelfAuthor(author,timestamp){const time=date(timestamp);return (/^https:\/\//.test(author.avatar_url||'')?'<img class="avatar" src="'+esc(author.avatar_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="avatar" aria-hidden="true"></span>')+'<div class="shelf-identity"><span>'+esc(author.author_nickname||'수집가')+'</span><time datetime="'+esc(timestamp)+'">'+esc(time)+'</time></div>'}
async function list(){
 const mine=view!=='feed';
 draft=null;listRows.clear();listPublications.clear();setHeader(mine?'바인더 보관함':'바인더 자랑하기');
 const options=binderListOptions();
 const renderOptions=(items)=>items.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
 app.innerHTML=`<section class="intro"><p class="eyebrow">MY CARD COLLECTION</p><h1>${mine?'한 장씩 채우는<br>나의 수집 이야기':'취향이 담긴 바인더,<br>함께 넘겨봐요'}</h1><p>${mine?'좋아하는 카드와 쌓아온 시간을 담아보세요.':'수집가들의 소중한 컬렉션을 만나보세요.'}</p>${mine?'<p class="shelf-publish-note">※ 보관함의 바인더는 ‘자랑하기’를 설정해야 자랑 목록에 공개돼요.</p><a class="binder-showcase-link" href="/talk.html?tab=binders" data-act="browse-showcase" aria-label="TALK 바인더 자랑 탭으로 이동">바인더 자랑 보러가기 <span aria-hidden="true">→</span></a>':''}</section>
 <section class="binder-list-controls" aria-label="바인더 필터 및 정렬">
  <label>유형<select id="binderTypeFilter" aria-label="바인더 유형 필터">${renderOptions([['all','전체 유형'],...options.types.map(x=>[x,x])])}</select></label>
  <label>목적<select id="binderPurposeFilter" aria-label="바인더 이용 목적 필터">${renderOptions([['all','전체 목적'],...options.purposes])}</select></label>
  <label>정렬<select id="binderSortOrder" aria-label="바인더 정렬">${renderOptions(options.sorts)}</select></label>
 </section><div id="binderList" class="grid"></div><div id="more"></div>`;
 const profile=mine?check(await db.from('profiles').select('nickname,avatar_url').eq('user_id',uid).maybeSingle()):null;
 // Retrieve the complete eligible listing in bounded pages before sorting, so filters
 // never accidentally sort only the first server page (the shelf has just 3 items).
 const rows=[];const batchSize=100;
 for(let start=0;start<5000;start+=batchSize){
  let query=db.from(mine?'binders':'binder_publications')
   .select(mine?'*':'*,binder_likes(count),binder_comments(count),binder_views(count)')
   .order(mine?'updated_at':'published_at',{ascending:false})
   .range(start,start+batchSize-1);
  if(mine)query=query.eq('user_id',uid);
  else query=query.eq('is_public',true).eq('is_listed',true).eq('hidden',false);
  const batch=check(await query)||[];
  rows.push(...batch);if(batch.length<batchSize)break;
 }
 let publications=[];
 if(mine&&rows.length)publications=check(await db.from('binder_publications')
  .select('*,binder_likes(count),binder_comments(count),binder_views(count)')
  .in('id',rows.map(x=>x.id)))||[];
 for(const p of publications)listPublications.set(p.id,p);
 for(const b of rows)listRows.set(b.id,b);
 const purposeByBinder=new Map();
 if(rows.length){
  if(mine){
   const result=await db.from('binder_trade_settings').select('binder_id,purpose').in('binder_id',rows.map(b=>b.id));
   if(result.error)throw result.error;
   for(const entry of result.data||[])purposeByBinder.set(entry.binder_id,entry.purpose);
  }else{
   // The existing public projection accepts up to 40 ids per invocation.
   for(let i=0;i<rows.length;i+=40){
    const result=await db.rpc('binder_public_trade_purposes',{p_binders:rows.slice(i,i+40).map(b=>b.id)});
    if(result.error)throw result.error;
    for(const entry of result.data||[])if(entry.binder_id)purposeByBinder.set(entry.binder_id,entry.purpose);
   }
  }
 }
 const controls={sort:'recent',type:'all',purpose:'all',mine};
 let shown=20,matching=[];
 const display=()=>{
  matching=filterSortBinders(rows,purposeByBinder,controls);
  const box=$('#binderList'),more=$('#more');if(!box||!more)return;
  box.className=matching.length||mine?'grid':'empty';box.innerHTML='';
  if(!matching.length){
   if(mine&&rows.length)box.innerHTML='<div class="binder-filter-empty">선택한 조건에 맞는 바인더가 없어요.</div>';
   else if(!mine&&rows.length)box.innerHTML='<div class="binder-filter-empty">조건에 맞는 공개 바인더가 없어요.</div>';
   else if(!mine)box.innerHTML='<div class="empty-art">▤</div><b>첫 번째 바인더를 기다리고 있어요</b>보관함에서 자랑하기를 선택하면 이곳에 보여요.';
  }
  box.insertAdjacentHTML('beforeend',matching.slice(0,shown).map(b=>{
   const pub=mine?listPublications.get(b.id):b;
   const author=mine?{author_nickname:profile?.nickname||'수집가',avatar_url:profile?.avatar_url}:b;
   return `<article class="binder-card"><a data-funy-link-mode="inapp" data-funy-inapp-presentation="page" href="/binder.html?view=${mine?'edit':'detail'}&id=${b.id}" aria-label="${esc(b.title)} ${mine?'편집':'보기'}"><div style="position:relative">${cover(b)}${mine&&pub?.is_listed?'<span class="status">자랑 중</span>':''}</div></a><div class="binder-author">${shelfAuthor(author,b.updated_at||b.created_at||b.published_at)}${mine?`<button type="button" class="list-more" data-shelf-menu data-act="list-menu" data-id="${b.id}" aria-label="${esc(b.title)} 더보기" aria-haspopup="menu" aria-expanded="false">⋮</button>`:''}</div>${binderListBadges(b,purposeByBinder.get(b.id))}<div class="stats">${metrics(pub)}</div></article>`;
  }).join(''));
  if(mine&&rows.length<3)box.insertAdjacentHTML('beforeend',createTile());
  if(shown<matching.length){more.innerHTML='<div class="toolbar"><button type="button" class="btn wide" id="loadMore">더 보기</button></div>';$('#loadMore').onclick=()=>{shown+=20;display();};}
  else more.innerHTML=mine&&rows.length===3?'<p class="hint shelf-limit">바인더는 최대 3개까지 보관할 수 있어요.</p>':'';
  loadImages();
 };
 for(const [selector,key] of [['#binderSortOrder','sort'],['#binderTypeFilter','type'],['#binderPurposeFilter','purpose']]){
  const control=$(selector);control.onchange=e=>{controls[key]=e.target.value;shown=20;display();};
 }
 display();
}
function layoutChoices(){return `<fieldset class="binder-layout"><legend>바인더 종류</legend><div class="inline-choices">${Object.entries(layouts).filter(([n])=>n!=='6').map(([n,l])=>`<button type="button" class="layout-choice ${Number(n)===draft.pockets?'on':''}" data-act="layout" data-pockets="${n}" aria-pressed="${Number(n)===draft.pockets}"><b>${n}구</b><small>${l.cols} × ${l.rows}</small></button>`).join('')}</div></fieldset>`}
function typeChoices(){return '<fieldset class="binder-types"><legend>바인더 유형 <small>중복 선택 가능</small></legend><div class="type-chips">'+TCG_TYPES.map(t=>'<button type="button" data-act="tcg-type" data-type="'+t+'" aria-pressed="'+normalizeTypes(draft.tcg_types).includes(t)+'">'+t+'</button>').join('')+'</div></fieldset>'}
function blankSheet(){return '<div class="sheet binder-blank" aria-label="사진을 추가할 수 없는 공란"><div class="blank-page"></div></div>'}
function spreadHTML(pages,render){let number=0;return spreadSlots(pages).map((p,i)=>(i%2===0?'<div class="spread">':'')+(p?render(p,number++):blankSheet())+(i%2===1?'</div>':'')).join('')}
function swatches(){return `<div class="color-picker" aria-label="표지 컬러">${colors.map(c=>`<button type="button" data-act="color" data-color="${c}" style="--swatch:${c}" class="color-swatch ${coverColor(draft)===c?'on':''}" aria-label="${({'#b9a6ca':'라벤더','#91a9c6':'블루','#93b5aa':'민트','#ceaaa8':'로즈','#d1bd97':'샌드','#817a8c':'그레이'})[c]} 표지" aria-pressed="${coverColor(draft)===c}"></button>`).join('')}</div>`}
function pageHTML(p,i){return `<div class="sheet"><button class="page-photo" data-act="photo" data-page="${p.id}" aria-label="${i+1}페이지 ${p.path?'사진 편집':'사진 추가'}">${p.path?`<img data-path="${esc(p.path)}" alt="${i+1}페이지">`:`<span class="pockets">${'<i></i>'.repeat(draft.pockets)}</span><span class="add-mark">+</span>`}</button><span class="page-number">${String(i+1).padStart(2,'0')}</span><button type="button" class="binder-page-delete" data-act="delete-page" data-page="${esc(p.id)}" aria-label="${i+1}페이지 삭제">×</button></div>`}
function pageControls(p){if(!p)return '<div class="binder-page-controls binder-page-controls-blank" aria-hidden="true"></div>';return `<div class="binder-page-controls">${trade.pageButton(p)}</div>`}
function editorSpreads(){
 const slots=spreadSlots(draft.pages);let number=0;
 return Array.from({length:slots.length/2},(_,i)=>{
  const pair=slots.slice(i*2,i*2+2);
  if(!pair.some(Boolean))return '';
  const sheets=pair.map(p=>p?pageHTML(p,number++):blankSheet()).join('');
  return '<div class="binder-spread-block"><div class="spread'+(pair.some(p=>p?.path)?' has-photo':'')+'">'+sheets+'</div><div class="binder-spread-controls">'+pair.map(p=>pageControls(p)).join('')+'</div></div>';
 }).join('');
}
function renderPages(){
 const count=$('#pageCount');if(count)count.textContent=draft.pages.length+'페이지 · 표지 별도';
 const desk=$('#pages');desk.style=style(draft.pockets);
 desk.innerHTML=`<div class="edit-cover"><button class="cover" style="--cover-color:${coverColor(draft)}" data-act="photo" data-page="cover" aria-label="표지 사진 편집">${draft.cover?`<img data-path="${esc(draft.cover)}" alt="표지">`:`<b>${esc(draft.title)}</b><small>MY CARD COLLECTION</small>`}</button><div class="label">표지 · 눌러서 사진 변경</div></div>${swatches()}`+editorSpreads()+`<button class="btn wide" data-act="add-page" ${draft.pages.length>=MAX_PAGES?'disabled':''}>+ 마지막에 페이지 추가 (${draft.pages.length} / ${MAX_PAGES})</button>`;
 loadImages();
}

async function edit(){setHeader('내 바인더 만들기',true);preview=false;if(!draft||draft.id!==id){draft=check(await db.from('binders').select('*').eq('id',id).single());persisted=true;autosaveStarted=!!draft.cover||draft.pages.some(p=>p.path);publication=check(await db.from('binder_publications').select('*').eq('id',id).maybeSingle());showcaseIntent=!!publication?.is_listed;await trade.loadOwner(id);}
 const backup=sessionStorage.getItem(localKey());if(backup){try{const b=JSON.parse(backup);if(b.revision===draft.revision&&confirm('이 화면에서 저장하지 못한 편집 내용이 있어요. 이어서 편집할까요?')){draft=b;dirty=true;changeNo++;}else sessionStorage.removeItem(localKey());}catch(_) {}}
 app.innerHTML=`<div class="fields editor-fields">${layoutChoices()}${typeChoices()}<label>바인더 이름<input id="draftTitle" maxlength="60" value="${esc(draft.title)}" placeholder="나의 카드 컬렉션"></label><label>바인더 소개<textarea id="draftDescription" maxlength="500" placeholder="어떤 마음으로 모은 카드인가요?">${esc(draft.description)}</textarea></label>${trade.purposeControls()}<label class="binder-showcase-toggle"><span class="binder-showcase-copy"><span class="binder-showcase-label">바인더 자랑하기</span><small>다른 수집가에게 내 바인더를 공개해요.</small></span><input id="showcaseToggle" class="binder-switch-input" type="checkbox" role="switch" ${showcaseIntent?'checked':''} aria-label="바인더 자랑하기"><span class="binder-switch-track" aria-hidden="true"></span></label></div><div class="edit-info"><span id="saveState">${saveStatusHTML(!autosaveStarted?'사진을 추가하면 자동저장이 시작돼요.':dirty?'저장 대기 중…':'자동저장됨')}</span><span id="pageCount">${draft.pages.length}페이지 · 표지 별도</span></div><div id="pages" class="book-desk"></div><div class="dock editor-dock"><button class="btn" data-act="preview">미리보기</button><button class="btn primary" data-act="store">보관함 이동</button></div>`;
 $('#draftTitle').oninput=e=>{draft.title=e.target.value;const title=$('.edit-cover .cover b');if(title)title.textContent=draft.title||'나의 바인더';changed()};$('#draftDescription').oninput=e=>{draft.description=e.target.value;changed()};$('#binderTradePricePublic').onchange=e=>run(async()=>{const previous=trade.settings.price_public;trade.settings.price_public=e.target.checked;try{if(persisted)await trade.saveSettings();}catch(error){trade.settings.price_public=previous;e.target.checked=previous;throw error;}});$('#showcaseToggle').onchange=e=>run(async()=>{const wanted=e.target.checked;try{if(wanted&&!draft.cover&&!draft.pages.some(p=>p.path)){showcaseIntent=true;toast('사진을 추가하면 바인더가 공개돼요.');return;}if(autosaveStarted)await save();if(wanted){publication=await sharedSnapshot(draft,true);}else if(publication){publication=check(await db.from('binder_publications').update({is_listed:false}).eq('id',draft.id).select().single());}showcaseIntent=wanted;toast(wanted?'바인더 자랑하기가 켜졌어요.':'바인더 자랑하기가 꺼졌어요.');}catch(error){e.target.checked=!wanted;throw error;}});renderPages();if(dirty)await save();}

let selectedPage=null,photoPending=false;
function photoMenu(pid){if(pid!=='cover'&&!draft.pages.some(p=>p.id===pid))return;selectedPage=pid;const path=pid==='cover'?draft.cover:draft.pages.find(p=>p.id===pid)?.path;showModal(head(pid==='cover'?'표지 꾸미기':'페이지 사진')+`<div class="action-list"><button class="btn primary" data-act="camera">사진 촬영</button><button class="btn" data-act="library">사진 보관함에서 선택</button>${path?'<button class="btn" data-act="recrop">위치·크기·회전 조정</button>':''}${pid==='cover'&&path?'<button class="btn" data-act="clear-cover">기본 표지로 변경</button>':''}</div>`)}
async function applyPhoto(blob,pid){if(!blob||!draft||(pid!=='cover'&&!draft.pages.some(p=>p.id===pid)))return;const oldPhoto=pid==='cover'?draft.cover:draft.pages.find(p=>p.id===pid)?.path;const hadCardData=pid!=='cover'&&[...trade.cards.values()].some(c=>c.page_id===pid&&c.image_path===oldPhoto);let edited=await editPhoto(blob,draft.pockets,modal,{allowRetake:arguments.length>2&&arguments[2]===true});while(edited==='RETAKE'){const next=await capturePhoto(draft.pockets,modal);if(!next)return;edited=await editPhoto(next,draft.pockets,modal,{allowRetake:true});}if(!edited)return;if(hadCardData&&!confirm('이 사진을 교체하면 해당 페이지의 카드 가격과 거래 정보가 초기화돼요. 계속할까요?'))return;photoPending=true;let created=false,uploaded=false;try{setStatus('사진 업로드 중…');if(!persisted){const row=check(await db.from('binders').insert({...draft,title:draft.title.trim()||'나의 바인더'}).select().single());draft.revision=row.revision;draft.updated_at=row.updated_at;persisted=true;created=true;}const path=`${uid}/${draft.id}/${crypto.randomUUID()}.jpg`;check(await db.storage.from('binders').upload(path,edited,{contentType:'image/jpeg',upsert:false}));uploaded=true;autosaveStarted=true;if(pid==='cover')draft.cover=path;else{const page=draft.pages.find(p=>p.id===pid);if(!page)throw Error('페이지가 변경되었어요. 다시 선택해주세요.');page.path=path;}changed();renderPages();await save();if(hadCardData){const clear=await db.from('binder_card_entries').delete().eq('binder_id',draft.id).eq('page_id',pid);if(clear.error)throw clear.error;for(const [key,entry] of trade.cards)if(entry.page_id===pid)trade.cards.delete(key);}if(created)await trade.saveSettings();if(showcaseIntent&&!publication){publication=await sharedSnapshot(draft,true);}if(created)history.replaceState(null,'','/binder.html?view=edit&id='+id);}catch(error){if(created&&!uploaded){const cleanup=await db.from('binders').delete().eq('id',id);if(!cleanup.error)persisted=false;}setStatus(autosaveStarted?'저장하지 못했어요':'사진을 추가하면 자동저장이 시작돼요.',autosaveStarted);throw error;}finally{photoPending=false}}
$('#photo').onchange=()=>{const file=$('#photo').files[0],pid=selectedPage;$('#photo').value='';if(file)run(async()=>{if(file.size>30*1024*1024)throw Error('사진은 30MB 이하로 선택해주세요.');if(!file.type.startsWith('image/'))throw Error('사진 파일을 선택해주세요.');await applyPhoto(file,pid)})};
async function sharedSnapshot(b,listed){const old=check(await db.from('binder_publications').select('*').eq('id',b.id).maybeSingle());const data={is_public:true,is_listed:listed===undefined?!!old?.is_listed:listed};const result=old?await db.from('binder_publications').update(data).eq('id',b.id).select().single():await db.from('binder_publications').insert({id:b.id,user_id:uid,...data}).select().single();return check(result);}
function listMenu(b,anchor){if(!b)return;menuBinder=b;const mine=view!=='feed',listed=!!listPublications.get(b.id)?.is_listed;openBinderMenu(anchor,[...(mine?[listed?{label:'자랑 멈추기',act:'shelf-stop'}:{label:'자랑하기',act:'showcase'}]:[]),{label:'공유하기',act:'shelf-share'},...(mine&&listed?[{label:'QR코드 생성하기',act:'shelf-qr'}]:[]),mine?{label:'삭제하기',act:'shelf-delete',danger:true}:{label:'자랑 멈추기',act:'hide-showcase'}]);}
let menuCleanup=null;
function closeBinderMenu(){menuCleanup?.();menuCleanup=null;}
function openBinderMenu(anchor,items){
 if(anchor?.getAttribute('aria-expanded')==='true'){closeBinderMenu();return;}closeBinderMenu();const menu=document.createElement('div');menu.className='binder-dropdown';menu.setAttribute('role','menu');menu.innerHTML=items.map((x,i)=>'<button type="button" role="menuitem" data-menu-index="'+i+'" class="'+(x.danger?'danger':'')+'">'+esc(x.label)+'</button>').join('');document.body.appendChild(menu);anchor?.setAttribute('aria-expanded','true');
 const r=anchor?.getBoundingClientRect()||{right:innerWidth-16,bottom:8};menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,r.bottom+4))+'px';
 const closeOutside=e=>{if(!menu.contains(e.target)&&!anchor?.contains(e.target))closeBinderMenu();},key=e=>{const buttons=[...menu.querySelectorAll('button')];if(e.key==='Escape'){e.preventDefault();closeBinderMenu();anchor?.focus();}else if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const i=buttons.indexOf(document.activeElement);buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}};
 menuCleanup=()=>{menu.remove();anchor?.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',closeOutside,true);document.removeEventListener('keydown',key);window.removeEventListener('resize',closeBinderMenu);};
 document.addEventListener('pointerdown',closeOutside,true);document.addEventListener('keydown',key);window.addEventListener('resize',closeBinderMenu);
 menu.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{const item=items[Number(btn.dataset.menuIndex)];closeBinderMenu();run(async()=>{if(item.act==='stop'){if(!confirm('바인더 자랑을 멈출까요? 공유한 링크는 유지됩니다.'))return;menuBinder=detail;return action('hide-showcase',{dataset:{}});}return action(item.act,{dataset:{user:detail?.user_id}});});});menu.querySelector('button')?.focus({preventScroll:true});
}

async function deleteBinder(b){if(!confirm('바인더와 좋아요·댓글이 모두 삭제됩니다. 삭제할까요?'))return;check(await db.from('binders').delete().eq('id',b.id));sessionStorage.removeItem(`funy-binder-draft:${uid}:${b.id}`);try{const files=check(await db.storage.from('binders').list(`${uid}/${b.id}`,{limit:1000}));if(files.length)check(await db.storage.from('binders').remove(files.map(f=>`${uid}/${b.id}/${f.name}`)));}catch(_){toast('바인더는 삭제했어요. 일부 사진 파일 정리가 지연될 수 있어요.');}closeModal();return list();}
let detailMatColor='',overviewMatSamples=new Map();
let detail=null,preview=false,commentLimit=30,replyParent=null;const commentRows=new Map(),openThreads=new Set(),threadLimits=new Map();
async function detailPage(){detail=check(await db.from('binder_publications').select('*').eq('id',id).eq('is_public',true).eq('hidden',false).single());preview=false;await trade.loadPublic(id);trade.publicPockets=detail.pockets;trade.publicPages=detail.pages;if(uid){const kst=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);const vr=await db.from('binder_views').insert({binder_id:id,user_id:uid,view_day:kst});if(vr.error&&vr.error.code!=='23505')console.warn('View count unavailable');}await renderDetail();}

let nativeBinderMenuTimer,nativeBinderMenuToken=0;
function syncNativeBinderMenu(){
 clearTimeout(nativeBinderMenuTimer);const token=++nativeBinderMenuToken;
 if(view!=='detail'||!detail||preview)return;
 let attempts=0;
 const send=()=>{
  if(token!==nativeBinderMenuToken||view!=='detail'||!detail||preview)return;
  try{
   const bridge=window.ReactNativeWebView;
   if(bridge?.postMessage){
    // Route must reach the shell before context: its header is keyed by currentTarget.
    bridge.postMessage(JSON.stringify({type:'WEB_ROUTE',url:location.href}));
    bridge.postMessage(JSON.stringify({type:'BINDER_DETAIL_CONTEXT',url:location.href,mine:detail.user_id===uid,preview:false}));
   }
  }catch(_){}
  if(++attempts<12&&!document.documentElement.classList.contains('binder-native-menu'))nativeBinderMenuTimer=setTimeout(send,500);
 };
 send();
}
window.addEventListener('load',()=>{if(detail&&!preview)syncNativeBinderMenu();});
window.addEventListener('pageshow',()=>{if(detail&&!preview)syncNativeBinderMenu();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&detail&&!preview)syncNativeBinderMenu();});
window.addEventListener('pagehide',()=>{nativeBinderMenuToken++;clearTimeout(nativeBinderMenuTimer);});

function detailMenu(){return '<button type="button" class="detail-more-native" data-detail-menu data-act="detail-more" aria-label="바인더 더보기" aria-haspopup="menu" aria-expanded="false">⋮</button>'}
function detailAuthor(b){const timestamp=b.published_at||b.created_at||b.updated_at;const published=date(timestamp);return '<div class="detail-author">'+(/^https:\/\//.test(b.avatar_url||'')?'<img class="avatar" src="'+esc(b.avatar_url)+'" alt="" referrerpolicy="no-referrer">':'<span class="avatar" aria-hidden="true"></span>')+'<div class="detail-identity"><b>'+esc(b.author_nickname||'수집가')+'</b><time datetime="'+esc(timestamp)+'">'+esc(published)+'</time></div>'+detailMenu()+'</div>'}
window.addEventListener('funy:native-binder-action',e=>{if(!detail||preview)return;const choice=e.detail?.action;if(choice==='share')return run(()=>share());if(choice==='stop'&&detail.user_id===uid)return run(async()=>{if(!confirm('바인더 자랑을 멈출까요? 공유한 링크는 유지됩니다.'))return;menuBinder=detail;await action('hide-showcase',{dataset:{}});});if((choice==='report'||choice==='block')&&detail.user_id!==uid)return run(()=>action(choice,{dataset:{user:detail.user_id}}));});
document.addEventListener('change',e=>{if(!e.target.matches('[data-detail-menu]'))return;const choice=e.target.value;e.target.value='';run(async()=>{if(choice==='share')return share();if(choice==='report'||choice==='block')return action(choice,{dataset:{user:detail.user_id}});if(choice==='stop'){if(!confirm('바인더 자랑을 멈출까요? 공유한 링크는 유지됩니다.'))return;menuBinder=detail;return action('hide-showcase',e.target);}})});


let previewScroll=0;
async function openBinderPreview(){
 await save();if(pageFullview.open)return;
 previewScroll=window.scrollY;detail={...structuredClone(draft),author_nickname:'나'};preview=true;
 return openPageFullview(0,true);
}
function closeBinderPreview(){return closePageFullview();}
async function renderDetail(){const b=detail;setHeader(preview?'바인더 미리보기':'바인더 자랑하기',preview);if(!preview&&$('#detailHeaderMenu'))$('#detailHeaderMenu').innerHTML=detailMenu();app.innerHTML=`<section class="detail-head">${preview?'<p class="eyebrow">나만 보는 미리보기</p>':detailAuthor(b)}<h1>${esc(b.title)}</h1>${preview?'':trade.publicHeader()}<p class="description">${esc(b.description)}</p>${preview?'<div class="meta">좌우 모두 사진이 없는 면은 표시하지 않아요.</div>':''}</section><div class="viewer-head"><div id="pageNav" class="page-nav"></div>${!preview&&trade.hasPublicPrices()?'<button type="button" id="binderPriceToggle" class="binder-price-view-toggle" data-act="trade-toggle-prices" role="switch" aria-checked="'+(trade.showPrices?'true':'false')+'" aria-label="가격 보기"><span class="binder-price-toggle-track"><span class="binder-price-toggle-label">가격 보기</span><span class="binder-price-toggle-state">'+(trade.showPrices?'ON':'OFF')+'</span></span></button>':''}<div class="seg"><button data-act="mode-single" class="on">한 장</button><button data-act="mode-all">전체</button></div></div><div class="binder-viewer-wrap"><div class="viewer" id="viewer" style="${style(b.pockets)}"><div class="viewer-content" id="viewerContent"></div></div><div id="viewerArrows" class="viewer-arrows"></div></div>${preview?'<div class="dock"><button class="btn primary" data-act="back-edit">편집으로 돌아가기</button></div>':'<div class="binder-social-bar" id="detailStats"><div class="binder-social-left"><button id="likeBtn" data-act="like" aria-pressed="false">♡ 좋아요 0</button><span id="commentCount">댓글 0</span></div><span id="viewCount">조회 0</span></div><section id="otherBinders" class="binder-other-binders" hidden></section><section class="comments binder-detail-comments"><div id="comments"></div></section><form id="commentForm" class="comment-form binder-comment-fixed"><div id="replyTarget" hidden></div><textarea id="commentBody" rows="1" maxlength="500" placeholder="댓글을 남겨보세요." required aria-label="댓글 내용"></textarea><button class="btn primary" type="submit">등록</button></form>'}`;
 syncNativeBinderMenu();
 viewMode='single';pageIndex=0;zoom=1;renderViewer();bindViewer();if(!preview){await refreshSocial();await loadOtherBinders();if(!uid){$('#commentBody').readOnly=true;$('#commentBody').placeholder='로그인 후 댓글을 남길 수 있어요.';$('#commentBody').onclick=()=>requireBinderLogin();}$('#commentForm').onsubmit=e=>{e.preventDefault();if(!uid)return requireBinderLogin();run(async()=>{const body=$('#commentBody').value.trim();if(!body)return;check(await db.from('binder_comments').insert({binder_id:detail.id,user_id:uid,body,parent_id:replyParent?.id||null}));if(replyParent)openThreads.add(replyParent.id);setReply(null);$('#commentBody').value='';await refreshSocial()})};}}
function rememberMat(color){detailMatColor=color;$('#viewerContent')?.style.setProperty('--binder-mat-color',color);}
function sampleOverviewMat(img){
 if(img.closest('#pages .sheet')){const color=window.FUNY_BINDER_MAT?.average([window.FUNY_BINDER_MAT?.sample(img)]);if(color){img.closest('.sheet').style.setProperty('--page-mat-color',color);const spread=img.closest('.spread');if(spread){spread.style.setProperty('--endpaper-mat-color',color);spread.style.setProperty('--spread-mat-color',color);}}return;}

 if(viewMode!=='all'||!img.closest('#viewerContent .sheet'))return;
 if(!overviewMatSamples.has(img.dataset.path))overviewMatSamples.set(img.dataset.path,window.FUNY_BINDER_MAT?.sample(img));
 const paths=viewerPages().slice(1).filter(p=>p.path).map(p=>p.path);
 if(paths.every(path=>overviewMatSamples.has(path))){const color=window.FUNY_BINDER_MAT?.average(paths.map(path=>overviewMatSamples.get(path)));if(color)rememberMat(color);}
}
function overviewSpreadsHTML(pages){return visibleSpreads(detail.pages).map(pair=>'<div class="spread">'+pair.map(p=>{
 if(!p)return blankSheet();
 const i=pages.findIndex(x=>x.id===p.id);
 const photo=viewerPhoto(p,false);
 const interactive=view==='detail'&&!preview&&p.path;
 const face=interactive?`<button class="viewer-page overview-page-button" data-act="full-page" data-index="${i}" aria-label="${i}페이지 전체보기">${photo}</button>`:`<div class="viewer-page">${photo}</div>`;
 // The separate overlay prevents nested buttons, and anchors price labels to each card's bottom.
 return '<div class="sheet"><div class="binder-overview-trade-wrap">'+face+(interactive?trade.overlay(p,trade.showPrices):'')+'</div><span class="page-number">'+i+'</span></div>';
}).join('')+'</div>').join('')}
function viewerPages(){return [{id:'cover',path:detail.cover},...visibleSpreads(detail.pages).flat().filter(Boolean)]}
function viewerPhoto(p,withTrade=true){return p.id==='cover'?cover(detail):!p.path?'<div class="viewer-empty-page" aria-label="빈 페이지"></div>':`<img data-path="${esc(p.path)}" alt="바인더 페이지" loading="lazy">${withTrade&&!preview&&view==='detail'?trade.overlay(p,trade.showPrices):''}`}
let pageTurnToken=0,pageTurning=false,pageTurnTimer,showcaseFlip=null;
const binderViewport=$('meta[name="viewport"]'),binderViewportOriginal=binderViewport?.getAttribute('content');
function syncShowcaseBounds(active){document.documentElement.classList.toggle('binder-showcase-open',active);const appLock=document.documentElement.classList.contains('app-shell')&&!isEdit;document.documentElement.classList.toggle('binder-app-zoom-locked',appLock);if(document.documentElement.classList.contains('app-shell')&&binderViewport){binderViewport.setAttribute('content',active||appLock?binderViewportOriginal+',maximum-scale=1,user-scalable=no':binderViewportOriginal);}}
syncShowcaseBounds(false);
function disposeShowcaseFlip(){showcaseFlip?.destroy();showcaseFlip=null;syncShowcaseBounds(false);}
function stopAppPageZoom(e){if(document.documentElement.classList.contains('app-shell')&&(document.documentElement.classList.contains('binder-showcase-open')||document.documentElement.classList.contains('binder-app-zoom-locked'))&&(e.type==='gesturestart'||e.touches?.length>1)&&e.cancelable)e.preventDefault();}
document.addEventListener('touchmove',stopAppPageZoom,{passive:false});
document.addEventListener('gesturestart',stopAppPageZoom,{passive:false});
function updateShowcaseNav(){const pages=viewerPages();$('#pageNav').innerHTML=`<span>${pageIndex===0?'표지':pageIndex+'페이지'} · ${pages.length-1}면</span>`;$('#viewerArrows').innerHTML=`<button class="viewer-arrow prev" data-act="prev" aria-label="이전 페이지" ${pageIndex===0?'disabled':''}><svg viewBox="0 0 18 28" aria-hidden="true"><path d="M12 5 4 14l8 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="viewer-arrow next" data-act="next" aria-label="다음 페이지" ${pageIndex===pages.length-1?'disabled':''}><svg viewBox="0 0 18 28" aria-hidden="true"><path d="m6 5 8 9-8 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;}
function renderViewer(direction=''){disposeShowcaseFlip();pageTurnToken++;pageTurning=false;clearTimeout(pageTurnTimer);const pages=viewerPages(),content=$('#viewerContent');if(detailMatColor)content.style.setProperty('--binder-mat-color',detailMatColor);pageIndex=Math.max(0,Math.min(pages.length-1,pageIndex));$('#viewer').classList.toggle('all',viewMode==='all');document.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.act==='mode-'+viewMode));if(viewMode==='all'){content.innerHTML=`<div class="edit-cover">${cover(detail)}</div>`+overviewSpreadsHTML(pages);$('#pageNav').innerHTML='';$('#viewerArrows').innerHTML='';}else{content.innerHTML=`<div class="viewer-page ${direction?'turn-'+direction:''}">${viewerPhoto(pages[pageIndex])}</div>`;$('#pageNav').innerHTML=`<span>${pageIndex===0?'표지':pageIndex+'페이지'} · ${pages.length-1}면</span>`;$('#viewerArrows').innerHTML=`<button class="viewer-arrow prev" data-act="prev" aria-label="이전 페이지" ${pageIndex===0?'disabled':''}>‹</button><button class="viewer-arrow next" data-act="next" aria-label="다음 페이지" ${pageIndex===pages.length-1?'disabled':''}>›</button>`;}const viewer=$('#viewer');const useFlip=view==='detail'&&!preview&&viewMode==='single'&&pages.length>1&&window.FUNY_BINDER_FLIPBOOK&&window.St?.PageFlip;syncShowcaseBounds(!!useFlip);viewer.classList.toggle('showcase-flip',!!useFlip);viewer.closest('.binder-viewer-wrap').classList.toggle('showcase-single',!!useFlip);if(useFlip){content.style.width='100%';showcaseFlip=window.FUNY_BINDER_FLIPBOOK.mount({host:content,viewer,pages:pages.map(viewerPhoto),index:pageIndex,ratio:layouts[detail.pockets].ratio,loadImage:imageURL,onMat:rememberMat,onFlip:index=>{pageIndex=index;updateShowcaseNav();},onState:turning=>{pageTurning=turning;if(!turning)updateShowcaseNav();else document.querySelectorAll('#viewerArrows button').forEach(b=>b.disabled=true);}});}applyZoom();loadImages();}
// Keep the viewport stable while the long overview collapses into a single page.
let viewerModeScrollToken=0,viewerScrollFloor=null;
function releaseViewerScrollFloor(force=false){
 if(!viewerScrollFloor)return;
 const shell=document.querySelector('.shell');
 if(!force&&shell&&shell.getBoundingClientRect().bottom+window.scrollY+1<window.scrollY+window.innerHeight)return;
 const saved=viewerScrollFloor;viewerScrollFloor=null;
 if(saved.value)document.body.style.setProperty('min-height',saved.value,saved.priority);else document.body.style.removeProperty('min-height');
}
function changeViewerMode(mode){
 const preserve=view==='detail'&&!preview,x=window.scrollX,y=window.scrollY,token=++viewerModeScrollToken;
 if(preserve){
  if(!viewerScrollFloor)viewerScrollFloor={value:document.body.style.getPropertyValue('min-height'),priority:document.body.style.getPropertyPriority('min-height'),minimum:parseFloat(getComputedStyle(document.body).minHeight)||0};
  document.body.style.setProperty('min-height',Math.max(y+window.innerHeight,viewerScrollFloor.minimum)+'px',viewerScrollFloor.priority);
 }
 viewMode=mode;zoom=1;renderViewer();
 if(!preserve)return;
 const restore=()=>{if(token===viewerModeScrollToken)window.scrollTo({left:x,top:y,behavior:'auto'});};
 restore();requestAnimationFrame(()=>{restore();requestAnimationFrame(()=>{if(token!==viewerModeScrollToken)return;restore();releaseViewerScrollFloor();});});
}
window.addEventListener('scroll',()=>releaseViewerScrollFloor(),{passive:true});
window.addEventListener('resize',()=>{if(viewerScrollFloor){document.body.style.setProperty('min-height',Math.max(window.scrollY+window.innerHeight,viewerScrollFloor.minimum)+'px',viewerScrollFloor.priority);releaseViewerScrollFloor();}});
window.addEventListener('pagehide',()=>{viewerModeScrollToken++;releaseViewerScrollFloor(true);});
function applyZoom(){if(view==='detail'&&!preview&&viewMode==='all')zoom=1;showcaseFlip?.setEnabled(zoom<=1.03);if(zoom<1.03)zoom=1;const viewer=$('#viewer');if(viewer){viewer.style.touchAction=zoom>1||viewMode==='all'?'pan-x pan-y':'pan-x pan-y';viewer.classList.toggle('is-zoomed',zoom>1);}const c=$('#viewerContent');if(c)c.style.width=zoom*100+'%';showcaseFlip?.setZoom(zoom);if($('#viewerArrows'))$('#viewerArrows').hidden=zoom>1;}
async function turn(delta){
 if(showcaseFlip){if(zoom===1)showcaseFlip.turn(delta);return;}
 if(zoom>1||pageTurning||viewMode!=='single')return;
 const pages=viewerPages(),next=pageIndex+delta;if(next<0||next>=pages.length)return;
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){pageIndex=next;renderViewer();return;}
 const content=$('#viewerContent'),current=content?.querySelector('.viewer-page');if(!current)return;
 const token=++pageTurnToken;pageTurning=true;
 document.querySelectorAll('#viewerArrows button').forEach(b=>b.disabled=true);
 const target=document.createElement('div');target.className='viewer-page';target.innerHTML=viewerPhoto(pages[next]);
 // Never gate navigation on decoding a detached, lazy-loaded image.
 const preload=Promise.all([...target.querySelectorAll('img[data-path]')].map(async img=>{img.loading='eager';try{img.src=await imageURL(img.dataset.path);}catch(_){img.alt='사진을 불러오지 못했어요';}}));
 let preloadTimeout;await Promise.race([preload,new Promise(resolve=>{preloadTimeout=setTimeout(resolve,1500);})]);clearTimeout(preloadTimeout);
 if(token!==pageTurnToken||!content.isConnected)return;
 const stage=document.createElement('div');stage.className='book-turn-stage '+(delta>0?'book-forward':'book-backward');
 const base=delta>0?target:current.cloneNode(true);base.classList.add('book-turn-base');stage.appendChild(base);
 const leaf=document.createElement('div');leaf.className='book-turn-leaf';
 const front=document.createElement('div');front.className='book-turn-front';front.appendChild(delta>0?current.cloneNode(true):target);
 const back=document.createElement('div');back.className='book-turn-back';back.setAttribute('aria-hidden','true');
 leaf.append(front,back);stage.appendChild(leaf);content.replaceChildren(stage);
 const finish=()=>{if(token!==pageTurnToken)return;pageIndex=next;renderViewer();};
 leaf.addEventListener('animationend',finish,{once:true});
 pageTurnTimer=setTimeout(finish,650);
}
function bindViewer(){const el=$('#viewer');let pointers=new Map(),start=null,pinch=null,hadPinch=false;el.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){start={x:e.clientX,y:e.clientY};hadPinch=false}if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),zoom};hadPinch=true}};el.onpointermove=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2&&pinch&&canZoomViewer()&&e.pointerType!=='touch'){const [a,b]=[...pointers.values()];zoom=Math.min(3,Math.max(1,pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance));applyZoom();}};el.onpointerup=e=>{if(!showcaseFlip&&!hadPinch&&start&&zoom===1&&viewMode==='single'){const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1)}pointers.delete(e.pointerId);if(!pointers.size){start=null;pinch=null}};el.onpointercancel=()=>{pointers.clear();start=pinch=null};
 // Allow one-finger scrolling; consume two-finger gestures inside the viewer only.
 let touchPinch=null;
 const canZoomViewer=()=>!(view==='detail'&&!preview&&viewMode==='all');
 const insideImage=touches=>{if(!showcaseFlip)return true;const image=el.querySelector('.binder-flip-root'),r=image?.getBoundingClientRect(),v=el.getBoundingClientRect();return !!r&&[...touches].every(t=>t.clientX>=Math.max(r.left,v.left)&&t.clientX<=Math.min(r.right,v.right)&&t.clientY>=Math.max(r.top,v.top)&&t.clientY<=Math.min(r.bottom,v.bottom));};
 el.addEventListener('touchstart',e=>{if(e.touches.length===2&&canZoomViewer()&&insideImage(e.touches)){showcaseFlip?.cancel();const [a,b]=e.touches;touchPinch={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom};hadPinch=true;}},{passive:true});
 el.addEventListener('touchmove',e=>{if(e.touches.length===2&&canZoomViewer()&&touchPinch){e.preventDefault();const [a,b]=e.touches;zoom=Math.min(3,Math.max(1,touchPinch.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/touchPinch.distance));applyZoom();}},{passive:false});
 el.addEventListener('touchend',e=>{if(e.touches.length<2)touchPinch=null;},{passive:true});el.addEventListener('touchcancel',()=>{touchPinch=null;},{passive:true});}

// A dedicated modal keeps page inspection separate from the non-zoomable overview.
let fullPageZoom=1,fullPageToken=0,fullPageHistory=false,fullPageIndex=0;
let previewFlip=null;
const pageFullview=$('#pageFullview');
function setFullPageZoom(value){
 fullPageZoom=Math.max(1,Math.min(3,value));
 const stage=pageFullview.querySelectorAll('.page-fullview-stage')[fullPageIndex],plane=stage?.querySelector('.page-fullview-plane');if(!plane)return;
 plane.style.width=fullPageZoom*100+'%';plane.style.height=fullPageZoom*100+'%';
 const track=pageFullview.querySelector('.page-fullview-track');track.style.overflowX=fullPageZoom>1?'hidden':'auto';
 stage.style.touchAction=fullPageZoom>1?'pan-x pan-y':'pan-y';
 if(fullPageZoom===1){stage.scrollLeft=0;stage.scrollTop=0;}
}
async function openPageFullview(index,editorPreview=false){
 if(pageFullview.open||(!editorPreview&&(view!=='detail'||preview||viewMode!=='all')))return;
 const selected=viewerPages()[index],pages=editorPreview?viewerPages():viewerPages().slice(1).filter(p=>p.path),selectedIndex=editorPreview?0:pages.findIndex(p=>p.id===selected?.id);if(selectedIndex<0)return;
 const token=++fullPageToken;fullPageIndex=selectedIndex;fullPageZoom=1;
 pageFullview.innerHTML='<header class="page-fullview-header"><button type="button" data-act="'+(editorPreview?'back-edit':'close-full-page')+'" aria-label="'+(editorPreview?'미리보기 닫기':'페이지 전체보기 닫기')+'">×</button><strong id="pageFullviewTitle" class="page-fullview-accessible-title">'+index+'페이지</strong><span data-page-count></span></header><div class="page-fullview-track">'+pages.map((p,i)=>'<div class="page-fullview-stage" data-full-page="'+i+'"><div class="page-fullview-plane">'+(p.path?'<img alt="바인더 '+(p.id==='cover'?'표지':i+'페이지')+'" draggable="false">':p.id==='cover'?'<div class="page-fullview-cover">'+cover(detail)+'</div>':'<div class="page-fullview-blank" aria-label="빈 페이지"></div>')+'</div>'+(p.path?'<p class="page-fullview-status" role="status">사진을 불러오는 중…</p>':'')+'</div>').join('')+'</div>';
 pageFullview.classList.toggle('binder-preview-dim',editorPreview);
 pageFullview.showModal();document.documentElement.classList.add('binder-page-fullview-open');
 if(editorPreview)setNativeDim(true,'binder-preview');else postNative('BINDER_FULLVIEW_STATE',{open:true,color:'#09090b'});
 try{history.pushState({...history.state,binderPageFullview:true},'',location.href);fullPageHistory=true;}catch(_){fullPageHistory=false;}
 if(editorPreview){mountPreviewFlip(pages);return;}
 const track=pageFullview.querySelector('.page-fullview-track'),stages=[...track.children],loading=new Set();
 const load=async i=>{
  if(!pages[i]?.path||loading.has(i))return;loading.add(i);
  const stage=stages[i],img=stage.querySelector('img');
  try{const url=await imageURL(pages[i].path);if(token!==fullPageToken||!pageFullview.open)return;
   img.onload=()=>stage.querySelector('.page-fullview-status')?.remove();
   img.onerror=()=>{const status=stage.querySelector('.page-fullview-status');if(status)status.textContent='사진을 불러오지 못했어요. 닫은 뒤 다시 열어주세요.';};
   img.src=url;if(img.complete&&img.naturalWidth)img.onload();
  }catch(_){if(token===fullPageToken&&pageFullview.open)stage.querySelector('.page-fullview-status').textContent='사진을 불러오지 못했어요. 닫은 뒤 다시 열어주세요.';}
 };
 const update=()=>{
  const n=Math.max(0,Math.min(pages.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))));
  if(n!==fullPageIndex){setFullPageZoom(1);fullPageIndex=n;}
  pageFullview.querySelector('[data-page-count]').textContent=(n+1)+' / '+pages.length;
  pageFullview.querySelector('#pageFullviewTitle').textContent=(n+1)+'페이지';
  load(n);load(n+1);load(n-1);
 };
 track.onscroll=update;
 requestAnimationFrame(()=>{if(token!==fullPageToken||!pageFullview.open)return;track.scrollLeft=track.clientWidth*fullPageIndex;update();});
 stages.forEach((stage,i)=>{
  let pinch=null;
  stage.ondblclick=()=>{if(i===fullPageIndex)setFullPageZoom(fullPageZoom>1?1:2);};
  stage.ontouchstart=e=>{if(i===fullPageIndex&&e.touches.length===2){const[a,b]=e.touches;pinch={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom:fullPageZoom};}};
  stage.addEventListener('touchmove',e=>{if(e.touches.length===2&&pinch){e.preventDefault();const[a,b]=e.touches;setFullPageZoom(pinch.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/Math.max(1,pinch.distance));}},{passive:false});
  stage.ontouchend=()=>{pinch=null};stage.ontouchcancel=()=>{pinch=null};
 });
 pageFullview.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();setFullPageZoom(1);track.scrollTo({left:Math.max(0,Math.min(pages.length-1,fullPageIndex+(e.key==='ArrowRight'?1:-1)))*track.clientWidth,behavior:'auto'});}};
}

function mountPreviewFlip(pages){
 const track=pageFullview.querySelector('.page-fullview-track');
 track.outerHTML='<div class="preview-book-stage showcase-single"><div class="preview-book-frame"><div class="preview-book-viewport showcase-flip"><div class="preview-book-host"></div></div></div><button class="preview-book-arrow prev" aria-label="이전 페이지">‹</button><button class="preview-book-arrow next" aria-label="다음 페이지">›</button></div>';
 const stage=pageFullview.querySelector('.preview-book-stage'),frame=stage.querySelector('.preview-book-frame'),viewer=stage.querySelector('.preview-book-viewport'),host=stage.querySelector('.preview-book-host'),prev=stage.querySelector('.prev'),next=stage.querySelector('.next'),header=pageFullview.querySelector('.page-fullview-header');
 const ratio=layouts[detail.pockets].ratio;stage.style.setProperty('--preview-ratio',ratio);
 if(frame&&header)frame.insertBefore(header,viewer);
 let current=0,turning=false,scale=1,pinch=null;
 const update=()=>{pageFullview.querySelector('[data-page-count]').textContent=(current+1)+' / '+pages.length;pageFullview.querySelector('#pageFullviewTitle').textContent=current===0?'표지':current+'페이지';prev.disabled=turning||current===0;next.disabled=turning||current===pages.length-1;};
 const setZoom=value=>{scale=Math.max(1,Math.min(3,value));previewFlip?.setEnabled(scale===1);previewFlip?.setZoom(scale);viewer.classList.toggle('is-zoomed',scale>1);if(scale===1){viewer.scrollTop=0;viewer.scrollLeft=0;}};
 previewFlip=window.FUNY_BINDER_FLIPBOOK.mount({host,viewer,pages:pages.map(viewerPhoto),index:0,ratio,loadImage:imageURL,onFlip:i=>{current=i;update();},onState:value=>{turning=value;update();}});
 const turn=delta=>{setZoom(1);previewFlip?.turn(delta);};
 prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);
 viewer.ondblclick=()=>setZoom(scale>1?1:2);
 viewer.ontouchstart=e=>{if(e.touches.length===2){const[a,b]=e.touches;pinch={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),scale};}};
 viewer.addEventListener('touchmove',e=>{if(pinch&&e.touches.length===2){e.preventDefault();const[a,b]=e.touches;setZoom(pinch.scale*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/Math.max(1,pinch.distance));}},{passive:false});
 viewer.ontouchend=viewer.ontouchcancel=()=>{pinch=null;};
 pageFullview.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1);}};
 update();
}

function closePageFullview(fromHistory=false){
 if(!pageFullview.open)return;
 if(!fromHistory&&fullPageHistory&&history.state?.binderPageFullview){history.back();return;}
 fullPageHistory=false;fullPageToken++;previewFlip?.destroy();previewFlip=null;pageFullview.onkeydown=null;pageFullview.close();pageFullview.classList.remove('binder-preview-dim');pageFullview.innerHTML='';document.documentElement.classList.remove('binder-page-fullview-open');
 if(preview){setNativeDim(false,'binder-preview');preview=false;detail=null;window.scrollTo({top:previewScroll,behavior:'auto'});loadImages();}else postNative('BINDER_FULLVIEW_STATE',{open:false,color:'#ffffff'});
}
pageFullview.addEventListener('cancel',e=>{e.preventDefault();closePageFullview();});
pageFullview.addEventListener('click',e=>{if(!pageFullview.classList.contains('binder-preview-dim'))return;const target=e.target;if(target.closest?.('.preview-book-frame,.preview-book-arrow'))return;closePageFullview();});
window.addEventListener('funy:native-overlay-dismiss',()=>{if(pageFullview.open&&pageFullview.classList.contains('binder-preview-dim')){closePageFullview();return;}if(modal.open)closeModal();});
window.addEventListener('popstate',()=>{if(pageFullview.open)closePageFullview(true);});

const commentSelect='*';
function setReply(c){replyParent=c;const target=$('#replyTarget');if(!target)return;target.hidden=!c;target.innerHTML=c?'<span>'+esc(c.author_nickname||'수집가')+'님에게 답글</span><button type="button" data-act="cancel-reply" aria-label="답글 취소">×</button>':'';$('#commentBody').placeholder=c?'답글을 남겨보세요.':'댓글을 남겨보세요.';}
function commentHTML(c,liked){commentRows.set(c.id,c);const timestamp=date(c.created_at);return '<article class="comment comment-thread" data-comment-id="'+c.id+'"><div class="comment-content"><div class="comment-author">'+(/^https:\/\//.test(c.avatar_url||'')?'<img class="avatar" src="'+esc(c.avatar_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="avatar"></span>')+'<div class="comment-identity"><b>'+esc(c.author_nickname||'수집가')+'</b><time datetime="'+esc(c.created_at)+'">'+esc(timestamp)+'</time></div><button class="comment-more" data-act="comment-menu" data-comment="'+c.id+'" aria-label="댓글 더보기">⋮</button></div><p class="comment-body">'+esc(c.body)+'</p><div class="comment-social"><button data-act="comment-like" data-comment="'+c.id+'" aria-pressed="'+liked+'">'+(liked?'♥':'♡')+' 좋아요 '+(c.binder_comment_likes?.[0]?.count||0)+'</button><button data-act="comment-replies" data-comment="'+c.id+'">댓글 '+(c.replies?.[0]?.count||0)+'</button></div></div><div class="comment-replies" id="replies-'+c.id+'"></div></article>';}
async function renderCommentBatch(rows,container){const ids=rows.map(c=>c.id);let stats=[];if(ids.length){if(uid){const result=await db.rpc('binder_comment_stats',{ids});if(!result.error)stats=result.data||[];}else{const [likes,replies]=await Promise.all([db.from('binder_comment_likes').select('comment_id').in('comment_id',ids),db.from('binder_comments').select('parent_id').in('parent_id',ids).eq('hidden',false)]);if(!likes.error&&!replies.error){const byLikes=new Map(),byReplies=new Map();for(const l of likes.data||[])byLikes.set(l.comment_id,(byLikes.get(l.comment_id)||0)+1);for(const r of replies.data||[])byReplies.set(r.parent_id,(byReplies.get(r.parent_id)||0)+1);stats=ids.map(id=>({comment_id:id,like_count:byLikes.get(id)||0,reply_count:byReplies.get(id)||0,liked:false}));}}}const byId=new Map(stats.map(x=>[x.comment_id,x]));container.innerHTML=rows.map(c=>{const st=byId.get(c.id);return commentHTML({...c,binder_comment_likes:[{count:st?.like_count||0}],replies:[{count:st?.reply_count||0}]},!!st?.liked)}).join('');for(const c of rows)if(openThreads.has(c.id))await loadReplies(c.id);}
async function loadReplies(cid){const target=document.getElementById('replies-'+cid);if(!target)return;const limit=threadLimits.get(cid)||20;const rows=check(await db.from('binder_comments').select(commentSelect).eq('binder_id',detail.id).eq('parent_id',cid).order('created_at',{ascending:true}).range(0,limit-1));await renderCommentBatch(rows,target);if(rows.length===limit)target.insertAdjacentHTML('beforeend','<button data-act="more-replies" data-comment="'+cid+'">답글 더 보기</button>');}
function commentMenu(cid,anchor){const c=commentRows.get(cid);if(!c)return;document.querySelector('.binder-comment-menu')?.remove();const menu=document.createElement('div');menu.className='binder-comment-menu';menu.setAttribute('role','menu');const actions=c.user_id===uid?[['edit-comment','수정하기'],['delete-comment','삭제하기']]:[['report','신고하기']];menu.innerHTML=actions.map(([act,label])=>'<button role="menuitem" data-act="'+act+'" data-comment="'+cid+'">'+label+'</button>').join('');document.body.appendChild(menu);const rect=anchor.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(window.innerWidth-134,rect.right-126))+'px';menu.style.top=Math.max(8,Math.min(window.innerHeight-menu.offsetHeight-8,rect.bottom+4))+'px';}
document.addEventListener('click',e=>{if(!e.target.closest('.comment-more'))document.querySelector('.binder-comment-menu')?.remove();});
window.addEventListener('scroll',()=>document.querySelector('.binder-comment-menu')?.remove(),{passive:true});
async function refreshSocial(){const [c,liked,comments]=await Promise.all([counts(detail.id),uid?db.from('binder_likes').select('user_id').eq('binder_id',detail.id).eq('user_id',uid):Promise.resolve({data:[]}),db.from('binder_comments').select(commentSelect).eq('binder_id',detail.id).is('parent_id',null).order('created_at',{ascending:false}).range(0,commentLimit-1)]);check(liked);const rows=check(comments);$('#commentCount').textContent='댓글 '+c.comments;$('#viewCount').textContent='조회 '+c.views;$('#likeBtn').setAttribute('aria-pressed',String(liked.data.length>0));$('#likeBtn').textContent=(liked.data.length?'♥':'♡')+' 좋아요 '+c.likes;
 if(rows.length){await renderCommentBatch(rows,$('#comments'));if(rows.length===commentLimit)$('#comments').insertAdjacentHTML('beforeend','<button class="btn wide" data-act="more-comments">댓글 더 보기</button>');}else $('#comments').innerHTML='<div class="binder-comments-empty"><p class="hint">첫 댓글을 남겨보세요.</p><button class="btn soft" data-act="write-comment"><span aria-hidden="true">💬</span> 댓글 쓰기</button></div>';
}

function requireBinderLogin(){toast('좋아요와 댓글은 로그인 후 이용할 수 있어요.');A.goLogin(location.pathname+location.search);}
async function loadOtherBinders(){
 const box=$('#otherBinders');if(!box||!detail?.user_id)return;
 const rows=check(await db.from('binder_publications').select('id,title,cover,cover_color,pockets,author_nickname').eq('user_id',detail.user_id).eq('is_public',true).eq('is_listed',true).eq('hidden',false).neq('id',detail.id).order('published_at',{ascending:false}).limit(4));
 if(!rows.length)return;
 box.hidden=false;box.innerHTML='<h2>'+esc(detail.author_nickname||'수집가')+'님의 다른 바인더</h2><div class="binder-other-list">'+rows.map(b=>'<a data-funy-link-mode="inapp" data-funy-inapp-presentation="page" href="/binder.html?view=detail&id='+encodeURIComponent(b.id)+'">'+cover(b)+'<span>'+esc(b.title)+'</span></a>').join('')+'</div>';loadImages();
}
function binderShareURL(b=detail){return 'https://funypin.kr/binder.html?view=detail&id='+encodeURIComponent(b.id);}
async function showBinderQR(b){
 if(!b||!uid||b.user_id!==uid)return;
 qrBinder=b;
 const link=binderShareURL(b);
 showModal(head('바인더 QR코드')+'<p class="hint">QR을 스캔하면 공개 바인더로 이동해요.</p><div id="binderQR" class="binder-qr-box" role="img" aria-label="바인더 연결 QR코드"></div><p class="binder-qr-title">'+esc(b.title)+'</p><div class="modal-actions"><button class="btn" data-act="copy-binder-url">링크 복사</button><button class="btn primary" data-act="save-binder-qr">QR 이미지 저장</button></div>');
 if(!window.QRCode){await new Promise((resolve,reject)=>{const el=document.createElement('script');el.src='https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';el.onload=resolve;el.onerror=()=>reject(Error('QR코드를 불러오지 못했어요.'));document.head.appendChild(el);});}
 if(!modal.open)return;
 new window.QRCode($('#binderQR'),{text:link,width:220,height:220,correctLevel:window.QRCode.CorrectLevel.H});
}

async function share(b=detail){const url='https://funypin.kr/binder.html?view=detail&id='+b.id;if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:'SHARE_URL',title:b.title,text:'한 장씩 모은 나의 컬렉션, 함께 넘겨보세요.\n퍼니핀 바인더 자랑',url}));return;}try{if(navigator.share){await navigator.share({title:b.title,text:`한 장씩 모은 나의 컬렉션, 함께 넘겨보세요.\n퍼니핀 바인더 자랑`,url});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(url);toast('바인더 링크를 복사했어요.')}catch(_){showModal(head('바인더 공유')+'<p class="hint">링크를 복사해 공유해주세요. 로그인 없이도 공개 바인더를 볼 수 있어요.</p><input readonly id="shareURL" value="'+esc(url)+'">');$('#shareURL').select();}}
async function action(act,el){
 if(act==='full-page')return openPageFullview(Number(el.dataset.index));
 if(act==='close-full-page')return closePageFullview();
 if(act==='full-page-in'||act==='full-page-out'){setFullPageZoom(fullPageZoom+(act==='full-page-in'?.25:-.25));return;}
const pid=el.dataset.page;
 if(act==='comment-menu'){if(!uid)return requireBinderLogin();return commentMenu(el.dataset.comment,el);}
 if(act==='cancel-reply'){setReply(null);return;}
 if(act==='comment-replies'){const c=commentRows.get(el.dataset.comment);if(!c)return;openThreads.add(c.id);await loadReplies(c.id);if(uid){setReply(c);$('#commentBody').focus();}return;}
 if(act==='more-replies'){const cid=el.dataset.comment;threadLimits.set(cid,(threadLimits.get(cid)||20)+20);return loadReplies(cid);}
 if(act==='comment-like'){if(!uid)return requireBinderLogin();const cid=el.dataset.comment,on=el.getAttribute('aria-pressed')==='true';check(on?await db.from('binder_comment_likes').delete().eq('comment_id',cid).eq('user_id',uid):await db.from('binder_comment_likes').insert({comment_id:cid,user_id:uid}));return refreshSocial();}
 if(act==='trade-toggle-prices'){trade.showPrices=!trade.showPrices;el.setAttribute('aria-checked',String(trade.showPrices));const state=el.querySelector('.binder-price-toggle-state');if(state)state.textContent=trade.showPrices?'ON':'OFF';renderViewer();return;}
  if(act==='trade-purpose'){const value=el.dataset.purpose;if(!Object.prototype.hasOwnProperty.call(PURPOSES,value))return;const previous=trade.settings.purpose;trade.settings.purpose=value;try{if(persisted)await trade.saveSettings();document.querySelectorAll('[data-act="trade-purpose"]').forEach(b=>{const on=b.dataset.purpose===value;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});}catch(error){trade.settings.purpose=previous;throw error;}return;}
  if(act==='trade-edit-page')return trade.openPage(el.dataset.page);
  if(act==='trade-open-card')return trade.openSlot(Number(el.dataset.slot));
  if(act==='trade-back-grid')return trade.openPage(trade.editPage);
  if(act==='trade-save-card'||act==='trade-save-next'){if(!persisted)throw Error('바인더 사진을 먼저 저장해주세요.');await trade.saveCard(act==='trade-save-next');renderPages();return;}
  if(act==='trade-public-card')return trade.showPublicCard(el.dataset.page,Number(el.dataset.slot));
  if(act==='trade-comment'){if(!uid)return requireBinderLogin();const pageNum=trade.publicPages?.findIndex(p=>p.id===el.dataset.page)+1||1;closeModal();const field=$('#commentBody');if(!field)return;field.value=pageNum+'페이지 · '+el.dataset.slot+'번 카드에 관심 있어요!';field.focus();field.scrollIntoView({block:'center',behavior:'smooth'});return;}
  if(act==='browse-showcase'){const route='/talk.html?tab=binders';try{localStorage.setItem('funypin:talk:pending-tab:v1',JSON.stringify({tab:'binders',at:Date.now()}));}catch(_){}location.href=route;return;}
  if(act==='write-comment'){if(!uid)return requireBinderLogin();$('#commentBody')?.focus();return;}if(act==='close')return closeModal();if(act==='create'){location.href='/binder.html?view=new';return;}if(act==='photo')return photoMenu(pid);
 if(act==='library'){closeModal();$('#photo').click();return;}
 if(act==='camera'){const pid=selectedPage;const photo=await capturePhoto(draft.pockets,modal);await applyPhoto(photo,pid,true);return;}
 if(act==='recrop'){const path=selectedPage==='cover'?draft.cover:draft.pages.find(p=>p.id===selectedPage).path;const blob=check(await db.storage.from('binders').download(path));await applyPhoto(blob,selectedPage);return;}
 if(act==='retry')return save();
 if(act==='add-page'){
   if(draft.pages.length>=MAX_PAGES)throw Error('PAGE_LIMIT');
   draft.pages.push(newPage());changed();renderPages();return;
 }
 if(act==='delete-page'){
   const index=draft.pages.findIndex(p=>p.id===el.dataset.page);if(index<0)return;
   const page=draft.pages[index];const photos=draft.pages.filter(p=>p.path).length;
   if(page.path&&photos===1&&publication?.is_public)throw Error('공유 중인 바인더의 마지막 사진은 삭제할 수 없어요. 다른 사진을 추가한 다음 삭제하거나 바인더 자체를 삭제해주세요.');
   if(!confirm((index+1)+'페이지를 삭제할까요?'+(page.path?' 이 페이지 사진과 카드 정보도 삭제됩니다.':'')))return;
   if(persisted&&page.path){
     await save();
     const result=await db.from('binder_card_entries').delete().eq('binder_id',draft.id).eq('page_id',page.id);
     if(result.error)throw result.error;
   }
   for(const [key,item] of trade.cards)if(item.page_id===page.id)trade.cards.delete(key);
   draft.pages.splice(index,1);changed();renderPages();return;
 }

 if(act==='clear-photo'||act==='clear-cover'){if(!confirm('사진을 지울까요?'))return;if(act==='clear-cover')draft.cover=null;else draft.pages.find(p=>p.id===pid).path=null;closeModal();changed();renderPages();return;}
 if(act==='tcg-type'){if(!TCG_TYPES.includes(el.dataset.type))return;const types=new Set(normalizeTypes(draft.tcg_types));types.has(el.dataset.type)?types.delete(el.dataset.type):types.add(el.dataset.type);draft.tcg_types=normalizeTypes([...types]);document.querySelectorAll('[data-act="tcg-type"]').forEach(b=>b.setAttribute('aria-pressed',String(types.has(b.dataset.type))));changed();return;}
 if(act==='layout'){if(![4,9,12].includes(Number(el.dataset.pockets)))return;const newPockets=Number(el.dataset.pockets);if(newPockets!==draft.pockets&&trade.cards.size){if(!confirm('바인더 구성을 변경하면 카드별 가격·거래 정보가 초기화돼요. 계속할까요?'))return;if(persisted){const cleared=await db.from('binder_card_entries').delete().eq('binder_id',draft.id);if(cleared.error)throw cleared.error;}trade.cards.clear();}draft.pockets=newPockets;document.querySelectorAll('.layout-choice').forEach(b=>{const on=Number(b.dataset.pockets)===draft.pockets;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});changed();renderPages();return;}
 if(act==='color'){draft.cover_color=el.dataset.color;changed();renderPages();return;}
 if(act==='store'){if(!autosaveStarted){toast('사진을 1개 이상 추가해주세요.');return;}await save();location.href='/binder.html?view=mine';return;}
 if(act==='list-menu'){return listMenu(listRows.get(el.dataset.id),el);}
 if(act==='shelf-delete')return deleteBinder(menuBinder);
 if(act==='shelf-stop'){if(!confirm('바인더 자랑을 멈출까요? 공유한 링크는 유지됩니다.'))return;return action('hide-showcase',el);}
 if(act==='shelf-share'){const b=menuBinder.user_id===uid?await sharedSnapshot(menuBinder):menuBinder;closeModal();return share(b);}
 if(act==='shelf-qr'){const b=menuBinder;if(view!=='mine'||!b||b.user_id!==uid||!listPublications.get(b.id)?.is_listed)return;return showBinderQR(b);}
 if(act==='showcase'){if(!confirm('이 바인더를 자랑 목록에 공개할까요?'))return;await sharedSnapshot(menuBinder,true);closeModal();toast('바인더 자랑 목록에 등록했어요.');return list();}
 if(act==='hide-showcase'){check(await db.from('binder_publications').update({is_listed:false}).eq('id',menuBinder.id));closeModal();toast('자랑 목록에서 숨겼어요. 공유한 링크는 유지돼요.');if(view==='detail')location.href='/binder.html?view=feed';else return list();return;}
 if(act==='preview')return openBinderPreview();
 if(act==='back-edit')return closeBinderPreview();
 if(act==='mode-all'||act==='mode-single'){changeViewerMode(act==='mode-all'?'all':'single');return;}
 if(act==='zoom-in'||act==='zoom-out'){zoom=Math.max(1,Math.min(3,zoom+(act==='zoom-in'?.25:-.25)));applyZoom();return;}
 if(act==='prev'||act==='next'){turn(act==='next'?1:-1);return;}
 if(act==='more-comments'){commentLimit+=30;return refreshSocial();}
 if(act==='like'){if(!uid)return requireBinderLogin();const on=$('#likeBtn').getAttribute('aria-pressed')==='true';check(on?await db.from('binder_likes').delete().eq('binder_id',detail.id).eq('user_id',uid):await db.from('binder_likes').insert({binder_id:detail.id,user_id:uid}));return refreshSocial();}
 if(act==='share')return share();if(act==='copy-binder-url'){if(!qrBinder||qrBinder.user_id!==uid)return;await navigator.clipboard.writeText(binderShareURL(qrBinder));toast('바인더 링크를 복사했어요.');return;}if(act==='save-binder-qr'){if(!qrBinder||qrBinder.user_id!==uid)return;const canvas=$('#binderQR canvas'),img=$('#binderQR img');const src=canvas?.toDataURL('image/png')||img?.src;if(!src)throw Error('QR 이미지를 준비하지 못했어요.');const a=document.createElement('a');a.href=src;a.download='funypin-binder-'+qrBinder.id+'.png';document.body.appendChild(a);a.click();a.remove();toast('QR 이미지 저장을 요청했어요.');return;}
 if(act==='detail-more'){return openBinderMenu(el,[{label:'공유하기',act:'share'},...(uid&&detail.user_id===uid?[{label:'자랑 멈추기',act:'stop'}]:[{label:'신고하기',act:'report',danger:true},{label:'차단하기',act:'block',danger:true}])]);}
 if(act==='delete-comment'){if(!confirm('댓글과 연결된 답글을 삭제할까요?'))return;check(await db.from('binder_comments').delete().eq('id',el.dataset.comment));if(replyParent?.id===el.dataset.comment)setReply(null);return refreshSocial();}
 if(act==='edit-comment'){const text=commentRows.get(el.dataset.comment)?.body||'';showModal(head('댓글 수정')+`<textarea id="editComment" maxlength="500">${esc(text)}</textarea><button class="btn primary wide" data-act="save-comment" data-comment="${el.dataset.comment}">수정 완료</button>`);return;}
 if(act==='save-comment'){const body=$('#editComment').value.trim();if(!body)throw Error('댓글 내용을 입력해주세요.');check(await db.from('binder_comments').update({body}).eq('id',el.dataset.comment));closeModal();return refreshSocial();}
 if(act==='report'){const cid=el.dataset.comment||'';showModal('<div class="talk-community-handle"></div><div class="talk-community-head"><strong>'+ (cid?'댓글 신고':'게시물 신고')+'</strong><button type="button" class="talk-community-close" data-act="close" aria-label="닫기">×</button></div><p class="talk-policy">신고 사유를 선택해주세요.'+(cid?'':' 신고 내용은 LIVE PIN 신고와 별도로 관리됩니다.')+'</p><div class="talk-report-options">'+[['spam','도배 · 광고'],['abuse','욕설 · 괴롭힘'],['inappropriate','부적절한 콘텐츠'],['privacy','개인정보 노출'],['other','기타']].map(([value,label])=>'<button type="button" data-act="send-report" data-reason="'+value+'" data-comment="'+esc(cid)+'">'+label+'</button>').join('')+'</div>');modal.classList.add('talk-report-sheet');return;}
 if(act==='send-report'){if(!uid)return requireBinderLogin();const r=await db.from('community_post_reports').insert({binder_id:detail.id,binder_comment_id:el.dataset.comment||null,reporter_user_id:uid,reason:el.dataset.reason});if(r.error?.code==='23505')throw Error(el.dataset.comment?'이미 신고한 댓글이에요.':'이미 신고한 게시물이에요.');check(r);closeModal();toast('신고가 접수되었습니다.');return;}
 if(act==='block'){if(!uid)return requireBinderLogin();if(!confirm('이 회원을 차단할까요? 이 회원의 TALK 게시물, 바인더와 댓글이 숨겨집니다.'))return;const r=await db.from('community_user_blocks').insert({blocker_user_id:uid,blocked_user_id:el.dataset.user});if(r.error&&r.error.code!=='23505')throw r.error;closeModal();if(el.dataset.user===detail.user_id)location.href='/binder.html?view=feed';else await refreshSocial();}
}
document.addEventListener('change',e=>{const el=e.target.closest('[data-shelf-menu]');if(!el||!el.value)return;const act=el.value;el.value='';menuBinder=listRows.get(el.dataset.id);if(menuBinder)run(()=>action(act,el));});
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;e.preventDefault();if(el.dataset.act==='close'){closeModal();return}run(()=>action(el.dataset.act,el))});
$('#editorClose').onclick=()=>run(async()=>{await save();location.href='/binder.html?view=mine'});
$('#back').onclick=()=>run(async()=>{await save();if(preview)return closeBinderPreview();if(history.length>1)history.back();else {const backTo=new URLSearchParams(location.search).get('returnTo');location.href=backTo==='/talk.html'?backTo:(view==='detail'?'/talk.html':'/my.html')}});
window.addEventListener('beforeunload',e=>{if(dirty||saving||photoPending){e.preventDefault();e.returnValue=''}});
window.addEventListener('pagehide',()=>{closeBinderMenu();closePageFullview(true);disposeShowcaseFlip();observer?.disconnect();for(const promise of urls.values())Promise.resolve(promise).then(URL.revokeObjectURL);urls.clear()});
window.addEventListener('pageshow',event=>{if(event.persisted){if(view==='detail'&&!preview&&$('#viewer'))renderViewer();document.querySelectorAll('img[data-path]').forEach(image=>image.removeAttribute('src'));loadImages();}});
window.addEventListener('online',()=>{if(dirty)save().catch(e=>toast(message(e)))});
document.addEventListener('keydown',e=>{if(modal.open||pageFullview.open||$('.binder-dropdown')||e.target.matches('input,textarea'))return;if($('#viewer')&&viewMode==='single'){if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1)}});
(async()=>{try{await A.init();if(!A.session&&view!=='feed'&&view!=='detail'){app.innerHTML='<div class="empty"><div class="empty-art">▤</div><b>나의 수집 이야기를 시작해요</b>로그인하면 바인더를 만들고<br>다른 수집가의 바인더도 볼 수 있어요.<br><button class="btn primary" id="login">로그인하고 시작하기</button></div>';$('#login').onclick=()=>A.goLogin(location.pathname+location.search);return;}db=A.client;uid=A.session?.user?.id||null;if(view==='new'){draft={...newDraft(uid,4,'나의 바인더'),id:crypto.randomUUID(),revision:0};id=draft.id;persisted=false;autosaveStarted=false;}if(isEdit&&id)await edit();else if(view==='detail'&&id)await detailPage();else await list();}catch(e){app.innerHTML='<div class="empty"><b>바인더를 열 수 없어요</b>비공개로 전환되었거나 삭제된 바인더일 수 있어요.<br>연결 상태를 확인한 뒤 다시 시도해주세요.<br><a class="btn" href="/binder.html?view=mine">내 보관함으로</a> <button class="btn" id="reload">다시 시도</button></div>';$('#reload').onclick=()=>location.reload();console.error('[binder]',e);}})();


function syncCommentKeyboard(){const v=window.visualViewport;const focused=document.activeElement?.id==='commentBody';const offset=v&&focused?Math.max(0,window.innerHeight-v.height-v.offsetTop):0;document.documentElement.style.setProperty('--binder-keyboard-offset',offset+'px');}
window.visualViewport?.addEventListener('resize',syncCommentKeyboard);
window.visualViewport?.addEventListener('scroll',syncCommentKeyboard);
document.addEventListener('focusin',syncCommentKeyboard);
document.addEventListener('focusout',()=>setTimeout(syncCommentKeyboard,0));
