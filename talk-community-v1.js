/* FUNY TALK native community feed */
(function(){
'use strict';
if(!/\/talk\.html$/.test(location.pathname)||window.__FUNY_TALK_COMMUNITY)return;
window.__FUNY_TALK_COMMUNITY=true;
const SB='https://wdttzpbmqavaqfcbaywj.supabase.co',KEY='sb_publishable__wrSzngSE-JbGnyE7PZX9w_2QaW8bpq';
let boxPostNames=new Map();const boxLabel=id=>String(boxPostNames.get(String(id))||'').replace(/^\s*(?:포켓몬\s*TCG|원피스\s*카드게임)\s*/i,'').trim();async function ensureBoxNames(){if(boxPostNames.size)return;try{const r=await fetch('/data/box-products-v1.json',{cache:'no-store'});const d=await r.json();boxPostNames=new Map((d.products||[]).map(p=>[String(p.id),p.name_short_ko||p.name]))}catch(e){console.warn(e)}}
const CATS=['자유 게시판','카드 자랑','카드샵 후기','카드깡 후기','정보 공유'];
const normalizeCategory=value=>String(value||'')==='카드깡/카드샵 후기'?'카드샵 후기':String(value||'');
const feed=document.getElementById('feed'),fab=document.getElementById('pokamoFab'),popularSort=document.getElementById('popularSort'),shopReviewFilterBar=document.getElementById('talkShopReviewFilterBar'),shopReviewFilter=document.getElementById('talkShopReviewFilter'),shopReviewFilterLabel=document.getElementById('talkShopReviewFilterLabel'),boxReviewFilterBar=document.getElementById('talkBoxReviewFilterBar'),boxReviewFilter=document.getElementById('talkBoxReviewFilter'),boxReviewFilterLabel=document.getElementById('talkBoxReviewFilterLabel');let mixed=[],current='전체',popularMode='popular',blockedOwners=new Set(),talkReviewShopFilter='',talkBoxReviewFilter='';let boxFilterLoaded=false;let reviewShopOptionsLoaded=false,reviewShopOptionsLoading=null;let binderEpoch=0;const binderURLs=new Set();

const talkStateKey='funy-talk-list-state-v2';let pendingListScroll=null,rememberedBinderPages=1;
const binderBrowseState={purpose:'all',view:'grid'};
const entryParams=new URLSearchParams(location.search);
const talkNavigation=performance.getEntriesByType?.('navigation')[0]?.type;
const talkHistoryEntry=talkNavigation==='back_forward'||(!talkNavigation&&performance.navigation?.type===2);
// A native detail can sit in a separate WebView. Only a showcase detail arms
// this one-shot return; ordinary TALK menu entries do not read the last tab.
function takeBinderReturn(){
 if(!window.ReactNativeWebView&&entryParams.get('app')!=='1')return false;
 try{
  const key='funypin:talk:binder-return:v1',at=Number(localStorage.getItem(key));
  if(!at)return false;
  localStorage.removeItem(key);
  const age=Date.now()-at;
  return age>=0&&age<1800000&&!location.hash&&!entryParams.has('compose')&&!entryParams.has('entry');
 }catch(_){return false;}
}
function restoreTalkList(fromBinder){
 let saved;
 try{
  if(talkHistoryEntry)saved=history.state?.funyTalkList||JSON.parse(sessionStorage.getItem(talkStateKey)||'null');
  if(fromBinder&&!saved)saved=JSON.parse(localStorage.getItem(talkStateKey)||'null');
 }catch(_){}
 if(!saved||!(Date.now()-saved.at<86400000)||(fromBinder&&saved.current!=='바인더 자랑'))return false;
 current=saved.current==='카드 자랑'&&saved.showcaseTab==='binders'?'바인더 자랑':saved.current||'전체';
 popularMode=saved.popularMode||'popular';
 pendingListScroll=Number(saved.scroll)||0;
 rememberedBinderPages=Math.max(1,Number(saved.pages)||1);
 if(current==='바인더 자랑'){
  binderBrowseState.purpose=saved.purpose||'all';
  binderBrowseState.view=saved.binderView==='list'?'list':'grid';
 }
 return true;
}

let pendingArtReviewPost='';
const homeTalkIntentKey='funypin:talk:pending-tab:v1';
function consumeHomeTalkIntent(){let value;try{const raw=localStorage.getItem(homeTalkIntentKey);if(!raw)return '';localStorage.removeItem(homeTalkIntentKey);value=JSON.parse(raw)}catch(_){return ''}const age=Date.now()-Number(value?.at);if(!Number.isFinite(age)||age<0||age>60000||!['all','binders'].includes(value?.tab))return '';if(/^[0-9a-f-]{36}$/i.test(value.postId||''))pendingArtReviewPost=value.postId;return value.tab}
const homeTab=consumeHomeTalkIntent(),binderReturn=takeBinderReturn();
// The entry URL describes how TALK opened, not the tab the user left.
if(homeTab||!restoreTalkList(binderReturn)){
 const tab=homeTab||(binderReturn?'binders':entryParams.get('tab'));
 current=tab==='binders'?'바인더 자랑':'전체';
 pendingListScroll=0;
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 window.scrollTo(0,0);
}
async function applyHomeTalkIntent(){takeBinderReturn();const tab=consumeHomeTalkIntent();if(!tab)return;if(currentPost)exitAppPostPage();if(location.hash.startsWith('#/post/'))history.replaceState(null,'',location.pathname+location.search);current=tab==='binders'?'바인더 자랑':'전체';pendingListScroll=0;rememberedBinderPages=1;rememberTalkList();openPendingArtReview();await refresh();}
window.addEventListener('pageshow',()=>{void applyHomeTalkIntent()});window.addEventListener('focus',()=>{void applyHomeTalkIntent()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)void applyHomeTalkIntent()});

function openPendingArtReview(){if(!pendingArtReviewPost)return;const id=pendingArtReviewPost;pendingArtReviewPost='';const base=location.pathname+location.search;history.replaceState(null,'',base);history.pushState(null,'',base+'#/post/'+encodeURIComponent(id));}
function rememberTalkList(){if(document.documentElement.classList.contains('funy-talk-post-mode'))return;try{const value=JSON.stringify({current,popularMode,scroll:window.scrollY||0,pages:rememberedBinderPages,purpose:binderBrowseState.purpose,binderView:binderBrowseState.view,at:Date.now()});sessionStorage.setItem(talkStateKey,value);localStorage.setItem(talkStateKey,value);history.replaceState({...history.state,funyTalkList:JSON.parse(value)},'',location.href);}catch(_){}}
function restoreTalkScroll(){if(pendingListScroll===null)return;const y=pendingListScroll;pendingListScroll=null;requestAnimationFrame(()=>window.scrollTo(0,y));}
// The app handles touchend/click at document capture and stops propagation.
const coverLink='.talk-binder-cover,.talk-binder-cover-link';
function rememberCover(e){if(e.target.closest?.(coverLink))rememberTalkList();}
window.addEventListener('click',rememberCover,true);
window.addEventListener('touchend',rememberCover,{capture:true,passive:true});
window.addEventListener('pagehide',()=>{
 // Chromium can reflow the grid at pagehide. Keep the position saved on
 // activation instead of overwriting it after the scrollbar disappears.
 if(!document.activeElement?.closest?.(coverLink))rememberTalkList();
});
window.addEventListener('pageshow',event=>{if(event.persisted){pendingListScroll=window.scrollY||0;refresh().catch(()=>{});}});

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const linkify=s=>{
  const raw=String(s??'');
  const re=/https?:\/\/[^\s<>"']+/gi;
  let out='',last=0,m;
  while((m=re.exec(raw))){
    out+=esc(raw.slice(last,m.index));
    let url=m[0],trail='';
    while(/[),.!?;:]$/.test(url)){trail=url.slice(-1)+trail;url=url.slice(0,-1)}
    out+='<a class="talk-outlink" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" data-funy-link-mode="external">'+esc(url)+'</a>'+esc(trail);
    last=m.index+m[0].length;
  }
  return out+esc(raw.slice(last));
};
const ago=s=>{if(!s)return'-';const d=new Date(s);if(Number.isNaN(d.getTime()))return'-';const m=Math.max(0,Math.floor((Date.now()-d.getTime())/60000));if(m<1)return'방금 전';if(m<60)return m+'분 전';if(m<1440)return Math.floor(m/60)+'시간 전';if(m<10080)return Math.floor(m/1440)+'일 전';return d.toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})};
const token=()=>String(window.__FUNY_ACCESS_TOKEN||window.FUNY_WEB_AUTH?.session?.access_token||'');
const uid=()=>{const webId=window.FUNY_WEB_AUTH?.session?.user?.id;if(webId)return String(webId);try{const raw=token().split('.')[1];if(!raw)return'';const n=raw.replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(decodeURIComponent(Array.from(atob(n.padEnd(Math.ceil(n.length/4)*4,'='))).map(c=>'%'+c.charCodeAt(0).toString(16).padStart(2,'0')).join(''))).sub||''}catch(_){return''}};
const headers=(auth=false)=>{const h={apikey:KEY,'Content-Type':'application/json'};if(auth&&token())h.Authorization='Bearer '+token();return h};
const requestLogin=message=>{alert(message);if(document.documentElement.classList.contains('app-shell')||new URLSearchParams(location.search).get('app')==='1'||window.ReactNativeWebView){try{window.ReactNativeWebView?.postMessage(JSON.stringify({type:'OPEN_NATIVE',route:'/login?next=talk'}))}catch(_){};return}if(window.FUNY_WEB_AUTH?.goLogin){window.FUNY_WEB_AUTH.goLogin(location.href);return}location.href='/login.html'};
async function uploadPostImage(file,postId,index){
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=uid()+'/'+postId+'/fp1-'+Date.now()+'-'+crypto.randomUUID()+'-'+index+'.'+ext;
 const send=(name,body)=>fetch(SB+'/storage/v1/object/community-posts/'+name,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':body.type,'Cache-Control':'max-age=31536000','x-upsert':'false'},body});
 const original=await send(path,file);if(!original.ok)throw Error('이미지 업로드에 실패했습니다.');
 try{const thumb=await window.FUNY_EFFICIENCY?.imageVariant(file,640,.85);if(thumb)await send(path+'.thumb.webp',thumb);}catch(_){}
 return path;
}
const publicImage=path=>`${SB}/storage/v1/object/public/community-posts/${String(path||'').split('/').map(encodeURIComponent).join('/')}`;
const shortShopName=value=>{const chars=Array.from(String(value||'').trim());return chars.length>10?chars.slice(0,10).join('')+'...':chars.join('')};
let talkShopOptions=null,talkShopPromise=null;
const shopOptionLabel=s=>{const area=String(s.area||s.city||'').trim();return String(s.name||s.id)+(area?' · '+area:'')};
async function loadTalkShopOptions(){if(talkShopOptions)return talkShopOptions;if(talkShopPromise)return talkShopPromise;talkShopPromise=fetch(SB+'/rest/v1/shops?select=id,name,country_code,area,city&is_active=eq.true&order=country_code.asc,name.asc',{headers:headers(false),cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('카드샵 목록을 불러오지 못했습니다.');const rows=await r.json();talkShopOptions=Array.isArray(rows)?rows:[];return talkShopOptions}).finally(()=>{talkShopPromise=null});return talkShopPromise;}
async function fillShopSelect(select,selected='',locked=false){if(!select)return;select.disabled=true;select.innerHTML='<option value="">카드샵을 불러오는 중...</option>';try{const rows=await loadTalkShopOptions();select.replaceChildren(new Option('카드샵을 선택해주세요',''));for(const [code,label] of [['KR','한국'],['JP','일본']]){const group=document.createElement('optgroup');group.label=label;for(const shop of rows.filter(x=>String(x.country_code||'').toUpperCase()===code||String(x.id||'').startsWith(code+'-')).sort((a,b)=>shopOptionLabel(a).localeCompare(shopOptionLabel(b),'ko')))group.append(new Option(shopOptionLabel(shop),shop.id));if(group.children.length)select.append(group)}if(selected)select.value=selected;if(locked&&selected){select.disabled=true;select.dataset.locked='1'}else select.disabled=false}catch(e){select.innerHTML='<option value="">카드샵 목록을 불러오지 못했습니다.</option>';select.disabled=true}}
function syncShopField(el,categoryId,fieldId,selectId){const category=el.querySelector('#'+categoryId),field=el.querySelector('#'+fieldId),select=el.querySelector('#'+selectId);if(!category||!field||!select)return;const on=category.value==='카드샵 후기';field.hidden=!on;select.required=on;if(!on&&select.dataset.locked!=='1')select.value=''}
let talkFormOverlayOpen=false;
const syncTalkFormOverlay=open=>{open=!!open;if(talkFormOverlayOpen===open)return;talkFormOverlayOpen=open;try{window.ReactNativeWebView?.postMessage(JSON.stringify({type:'TALK_FORM_OVERLAY_STATE',open}))}catch(_){}};window.__FUNY_TALK_FORM_OVERLAY_SYNC=syncTalkFormOverlay;window.addEventListener('pagehide',()=>syncTalkFormOverlay(false));
const style=document.createElement('style');style.textContent=`
#talkCommentList>.talk-comment{border-top:1px solid #f1edf3}#talkCommentList>.talk-comment:first-child{border-top:0}.talk-comment-content{position:relative}.talk-comment-replies>.talk-comment{border-top:0}.talk-comment-replies>.talk-comment>.talk-comment-content:before{content:"";position:absolute;left:-14px;top:0;bottom:0;width:2px;background:#eee8f4}.talk-comment-head{display:flex;align-items:center;gap:10px}.talk-comment-head .talk-author-avatar{width:34px;height:34px}.talk-comment-identity{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.talk-comment-identity b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.talk-comment-identity time{font-size:10px;color:#a198a7}.talk-comment-head .talk-comment-more{position:static!important;margin-left:auto;flex:0 0 34px;width:34px;height:36px;padding:0}.talk-comment-social{display:flex;gap:14px;margin-top:10px}.talk-comment-social button{border:0;background:none;padding:4px 0;font:inherit;font-size:11px;color:#9a90a1}.talk-comment-social button[aria-pressed=true]{color:#7951bc}.talk-comment-replies{margin:12px 0 0 18px;padding-left:12px;border-left:0}#talkReplyTarget{display:flex;justify-content:space-between;font-size:11px;color:#7951bc;padding-bottom:8px}#talkReplyTarget[hidden]{display:none}#talkReplyTarget button{border:0;background:none;color:inherit;font-size:18px}.funy-source{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:999px;margin-right:5px;font-size:9px;font-weight:850}.funy-source.funy{background:#eee8fb;color:#704fc5}.funy-source.pokamo{background:#fff0e5;color:#d86418}.funy-category{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:999px;background:#f5f3f7;color:#756e7b;font-size:9px;font-weight:750}.funy-shop-chip{display:inline-flex;align-items:center;max-width:132px;height:20px;margin-left:5px;padding:0 7px;border-radius:999px;background:#f5f3f7;color:#756e7b;font-size:9px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.funy-post-card{cursor:pointer}.card{align-items:center}.thumb-stack{align-self:center}.funy-post-card .thumb-stack{width:88px;height:88px;position:relative;align-self:center}.funy-post-card .thumb-count{position:absolute;right:5px;bottom:5px;padding:2px 6px;border-radius:999px;background:rgba(20,18,24,.72);color:#fff;font-size:9px;font-weight:800}.pokamo-fab{background:linear-gradient(135deg,#8063d7,#6446bd)!important;box-shadow:0 8px 24px rgba(103,74,190,.24)!important;width:132px!important;min-width:46px!important;transition:width .3s cubic-bezier(.22,1,.36,1),min-width .3s cubic-bezier(.22,1,.36,1),padding .3s cubic-bezier(.22,1,.36,1),border-radius .3s ease!important}.pokamo-fab .fab-full{transition:opacity .12s ease,transform .18s ease!important}.pokamo-fab .fab-plus{transition:opacity .12s ease,transform .18s ease!important}.talk-community-modal{position:fixed;inset:0;z-index:10000;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,16,24,.38);overscroll-behavior:contain;touch-action:none}html.funy-talk-overlay-open,html.funy-talk-overlay-open body{overflow:hidden!important}html.app-shell.funy-web-overlay-open.funy-talk-form-open::before{display:none!important;content:none!important}html.app-shell body .talk-community-modal[data-funy-single-dim="1"]{background:rgba(20,16,24,.38)!important}.talk-community-sheet{position:relative;width:min(100%,420px);max-height:92dvh;overflow:auto;background:#fff;border-radius:24px 24px 0 0;padding:10px 16px calc(24px + env(safe-area-inset-bottom));box-shadow:0 -18px 45px rgba(32,24,44,.18);overscroll-behavior:contain;touch-action:pan-y}.talk-community-handle{width:42px;height:5px;border-radius:99px;background:#d8d2dd;margin:0 auto 9px}.talk-community-head{position:sticky;top:-10px;z-index:6;display:flex;align-items:center;justify-content:space-between;height:52px;margin:0 -16px;padding:10px 16px 0;background:#fff;border-bottom:1px solid #f1edf3}.talk-form-sheet{padding-bottom:calc(56px + env(safe-area-inset-bottom))}.talk-form-sheet .talk-community-top{position:sticky;top:0;z-index:8;margin:-10px -16px 0;padding:10px 16px 0;background:#fff;border-radius:24px 24px 0 0}.talk-form-sheet .talk-community-handle{margin:0 auto 4px}.talk-form-sheet .talk-community-head{position:relative;top:auto;z-index:auto;height:48px;margin:0 -16px;padding:0 16px;border-bottom:0}.talk-community-head strong{font-size:17px}.talk-community-close{width:36px;height:36px;border:0;background:transparent;font-size:26px;color:#777}.talk-field{margin-top:14px}.talk-field label{display:block;margin-bottom:7px;font-size:11px;font-weight:800;color:#5b5560}.talk-field select,.talk-field input,.talk-field textarea{width:100%;border:1px solid #e2dde7;border-radius:13px;background:#fff;color:#29252e;font:650 14px 'Pretendard Variable',Pretendard,sans-serif;outline:0}.talk-field select,.talk-field input{height:46px;padding:0 13px}.talk-field textarea{height:170px;padding:12px 13px;resize:none;line-height:1.55}.talk-photo-hint{margin:0 1px 9px;color:#aaa3af;font-size:10px;line-height:1.5}.talk-photo-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.talk-photo-add{position:relative;aspect-ratio:1/1;border:1px dashed #cfc7d7;border-radius:13px;background:#faf9fb;display:flex;align-items:center;justify-content:center;text-align:center;color:#918996;font-size:10px;line-height:1.4;overflow:hidden;cursor:pointer}.talk-field .talk-photo-add{display:flex;margin-bottom:0;align-items:center;justify-content:center}.talk-photo-add>span{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-align:center}.talk-photo-add .talk-photo-plus{display:block;margin:0;color:#8062d8;font-size:21px;font-weight:500;line-height:1}.talk-photo-input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.talk-photo-item{position:relative;aspect-ratio:1/1;border-radius:13px;overflow:hidden;background:#f5f3f7}.talk-photo-item img{display:block;width:100%;height:100%;object-fit:cover}.talk-photo-item button{position:absolute;right:5px;top:5px;width:23px;height:23px;border:0;border-radius:50%;background:rgba(40,35,46,.82);color:#fff;font-size:15px;line-height:23px;padding:0}.talk-submit{width:100%;height:50px;margin-top:20px;border:0;border-radius:14px;background:#684bbf;color:#fff;font-size:13px;font-weight:900}.talk-policy{margin-top:9px;color:#9b94a0;font-size:10px;line-height:1.5}.talk-detail-body{min-width:0;max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-size:13px;line-height:1.65;color:#514b56;margin:13px 0 18px}.talk-detail-body .talk-outlink{color:#5f4bb6;text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere;word-break:break-word}.talk-detail-images{display:grid;gap:8px}.talk-detail-images img{display:block;width:100%;border-radius:13px}.talk-detail-meta{margin-top:5px;font-size:10.5px;color:#9b94a0}.talk-report{margin:18px auto 0;display:block;border:0;background:transparent;color:#a19aa6;font-size:11px;text-decoration:underline}.talk-report-options{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px}.talk-report-options button{height:42px;border:1px solid #e2dde7;border-radius:11px;background:#fff;color:#5d5661;font-size:11px}.talk-empty-note{padding:45px 20px;text-align:center;color:#999;font-size:13px}.talk-post-page{min-width:0;max-width:100%;overflow-x:hidden;padding:18px 2px 120px}.talk-post-page h1{margin:13px 0 7px;font-size:22px;line-height:1.35;letter-spacing:-.04em;color:#201d24}.talk-post-stats{display:flex;align-items:center;gap:12px;margin:14px 0 4px;color:#8f8794;font-size:11px}.talk-like-btn{height:38px;padding:0 14px;border:1px solid #e2dce9;border-radius:19px;background:#fff;color:#655f69;font:800 12px Pretendard,sans-serif}.talk-like-btn.is-on{background:#f2edfb;border-color:#d8cdf0;color:#684bbf}.talk-comments{margin-top:28px;padding-top:18px;border-top:1px solid #eeeaf2}.talk-comments h3{margin:0 0 12px;font-size:15px}.talk-comment-form{display:flex;gap:8px;margin-bottom:16px}.talk-comment-input{flex:1;min-height:42px;max-height:96px;padding:10px 12px;border:1px solid #e2dce8;border-radius:12px;resize:none;font:650 16px Pretendard,sans-serif}.talk-comment-submit{width:58px;border:0;border-radius:12px;background:#684bbf;color:#fff;font-size:12px;font-weight:850}.talk-comment{position:relative;padding:12px 0;border-top:1px solid #f1edf3}.talk-comment:first-child{border-top:0}.talk-comment-head{display:flex;align-items:center;gap:7px;color:#8f8794;font-size:10px}.talk-comment-head b{color:#4e4854;font-size:11.5px}.talk-comment-body{min-width:0;max-width:100%;margin-top:5px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;color:#4b4550;font-size:12.5px;line-height:1.55}.talk-comment-more{position:absolute;right:0;top:8px;width:32px;height:32px;border:0;background:transparent;color:#554e59;font-size:24px;font-weight:900;line-height:28px}.talk-inline-menu{position:fixed;z-index:2147483600;min-width:116px;padding:5px;border:1px solid #e6e0ea;border-radius:11px;background:#fff;box-shadow:0 9px 24px rgba(27,22,33,.16)}.talk-inline-menu button{display:block;width:100%;height:38px;padding:0 11px;border:0;border-radius:8px;background:#fff;text-align:left;color:#4e4853;font-size:11.5px;font-weight:800}.talk-inline-menu button:active{background:#f6f2fa}.talk-inline-menu button.danger{color:#d24a57}.talk-action-list{display:grid;gap:6px;margin-top:4px}.talk-action-list button{height:46px;border:1px solid #e6e0ea;border-radius:12px;background:#fff;color:#4f4854;font-size:12px;font-weight:800}.talk-action-list button.danger{color:#d24a57}.funy-talk-post-mode .pokamo-fab{display:none!important}.funy-talk-post-mode .popular-sort,.funy-talk-post-mode .filters{display:none!important}
html.funy-talk-post-mode:not(.app-shell) .portal-header,html.funy-talk-post-mode:not(.app-shell) .portal-bottom-nav{display:none!important}
html.funy-talk-post-mode:not(.app-shell) .portal-shell{background:#fff!important}
html.funy-talk-post-mode:not(.app-shell) main{padding-top:0!important}
html.funy-talk-post-mode:not(.app-shell) .talk-body{padding:0!important}
html.funy-talk-post-mode:not(.app-shell) #feed{padding:0!important}
.talk-post-web-header{position:sticky;top:0;z-index:80;height:54px;padding:0 14px;display:grid;grid-template-columns:36px 1fr 38px;align-items:center;background:rgba(255,255,255,.97);border-bottom:0;box-shadow:none}
.talk-post-web-header button{width:36px;height:36px;border:0;background:transparent;color:#181720;display:grid;place-items:center;padding:0;cursor:pointer}
.talk-post-web-header #talkPostBack{font:400 28px/30px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.talk-post-web-header #talkPostMore{width:40px;height:40px;font:900 26px/30px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:0}
.talk-post-web-header strong{text-align:left;padding-left:4px;font:800 19px/24px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.35px;color:#181720}
.talk-post-web-menu-wrap{position:relative;justify-self:end;overflow:visible}
.talk-post-web-menu{display:block;position:absolute;right:0;top:42px;min-width:118px;padding:5px;border:1px solid #e4dfe7;border-radius:12px;background:#fff;box-shadow:0 10px 26px rgba(30,24,38,.16);z-index:2147482000}
.talk-post-web-menu[hidden]{display:none!important}
.talk-post-web-menu button{display:block;width:100%;height:38px;padding:0 12px;border:0;border-radius:8px;background:#fff;text-align:left;color:#504a54;font:750 11.5px Pretendard,sans-serif}
.talk-post-web-menu button:active{background:#f1ecfb;color:#684bbf}
.talk-post-web-menu button.danger{color:#d24a57}
html.funy-talk-post-mode:not(.app-shell) .talk-post-page{padding:18px 16px 64px;max-width:420px;margin:0 auto}

/* Form sheet: fixed chrome + independent scroll body */
.talk-form-sheet{
  padding:0!important;
  overflow:hidden!important;
  display:flex!important;
  flex-direction:column!important;
  max-height:92dvh!important
}
.talk-form-sheet .talk-community-top{
  position:relative!important;
  top:auto!important;
  z-index:8!important;
  flex:0 0 auto!important;
  margin:0!important;
  padding:0 16px!important;
  background:#fff!important;
  border-radius:24px 24px 0 0!important;
  box-shadow:none!important
}
.talk-form-sheet .talk-community-handle{
  width:38px!important;
  height:4px!important;
  min-width:38px!important;
  min-height:4px!important;
  max-width:38px!important;
  max-height:4px!important;
  margin:9px auto 10px!important;
  border-radius:999px!important;
  background:#d9d5dd!important
}
.talk-form-sheet .talk-community-head{
  position:relative!important;
  top:auto!important;
  z-index:auto!important;
  height:48px!important;
  margin:0!important;
  padding:0!important;
  border-bottom:0!important;
  background:#fff!important
}
.talk-form-sheet .talk-form-scroll{
  flex:1 1 auto!important;
  min-height:0!important;
  overflow-y:auto!important;
  overflow-x:hidden!important;
  overscroll-behavior:contain!important;
  -webkit-overflow-scrolling:touch!important;
  padding:0 16px calc(56px + env(safe-area-inset-bottom))!important;
  background:#fff!important
}

/* TALK form handle lock: spacing belongs to fixed chrome, never to the handle itself */
.talk-form-sheet .talk-community-top{
  padding:9px 16px 0!important;
  overflow:hidden!important
}
.talk-form-sheet .talk-community-handle{
  margin:0 auto 10px!important;
  transform:none!important;
  translate:none!important;
  flex:0 0 4px!important
}
.talk-form-sheet .talk-form-scroll{
  padding:0 16px 16px!important
}
.talk-form-sheet .talk-form-footer{
  position:relative!important;
  z-index:12!important;
  flex:0 0 auto!important;
  padding:10px 16px calc(max(env(safe-area-inset-bottom,0px),16px) + 8px)!important;
  background:#fff!important;
  border-top:1px solid #f1edf3!important;
  box-shadow:0 -8px 22px rgba(32,24,44,.06)!important
}
.talk-form-sheet .talk-form-footer .talk-submit{
  width:100%!important;
  margin:0!important
}
html.app-shell .talk-form-sheet .talk-form-footer{
  padding-bottom:calc(max(var(--funy-native-safe-bottom,0px),env(safe-area-inset-bottom,0px),40px) + 8px)!important
}
`;document.head.appendChild(style);

const shopReviewFilterStyle=document.createElement('style');shopReviewFilterStyle.textContent=`
.talk-shop-review-filter-bar{display:flex;justify-content:flex-start;align-items:center;padding:0 14px 10px;background:#fff}
.talk-shop-review-filter-bar[hidden]{display:none!important}
.talk-shop-review-filter{position:relative;display:inline-flex;align-items:center;justify-content:flex-start;gap:4px;flex:0 1 auto;width:max-content;max-width:138px;min-width:0;height:37px;padding:0 3px 0 2px;border:0;border-radius:7px;background:transparent}
.talk-shop-review-filter:focus-within{outline:2px solid #8568d9;outline-offset:2px}
.talk-shop-review-filter>svg{position:static;flex:0 0 17px;width:17px;height:17px;color:#8162d6;pointer-events:none}
.talk-shop-review-filter>span{display:block;flex:0 1 auto;max-width:105px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#504658;font-size:11px;font-weight:780;pointer-events:none}
.talk-shop-review-filter:after{content:"";display:block;position:static;flex:0 0 6px;width:6px;height:6px;margin:0 2px 3px 1px;border-right:1.6px solid #7f7885;border-bottom:1.6px solid #7f7885;transform:rotate(45deg);pointer-events:none}
.talk-shop-review-filter select{position:absolute;inset:0;z-index:1;display:block;width:100%;height:100%;margin:0;padding:0;border:0;outline:0;background:transparent;opacity:0;appearance:none;-webkit-appearance:none;cursor:pointer}
`;document.head.appendChild(shopReviewFilterStyle);

let talkToastTimer;
function talkToast(message){let el=document.getElementById('talkToast');if(!el){el=document.createElement('div');el.id='talkToast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el);}el.textContent=message;el.classList.add('show');clearTimeout(talkToastTimer);talkToastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
const detailStyle=document.createElement('style');detailStyle.textContent=`
.card .talk-card-counts{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;color:#9a919f;font-size:10px;margin-top:-4px}.card .talk-card-counts>span:last-child{width:88px;flex:none;text-align:right}.card .thumb-stack{grid-column:2;grid-row:1;align-self:center}.talk-thumb-empty{grid-column:2;grid-row:1}.talk-detail-category-row{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:2px 0 10px}.talk-detail-category-row .funy-category{height:24px;padding:0 9px;font-size:10px}.talk-detail-category-row .funy-shop-chip{height:24px;margin-left:0;padding:0 9px;font-size:10px}.talk-post-author{display:flex;align-items:center;gap:10px;margin:0 0 22px}.talk-author-avatar{width:38px;height:38px;border-radius:50%;object-fit:cover;flex:none;background:#eee9f3}.talk-avatar-default{position:relative;overflow:hidden}.talk-avatar-default:before{content:'';position:absolute;left:14px;top:8px;width:10px;height:10px;border-radius:50%;background:#bbb3c3}.talk-avatar-default:after{content:'';position:absolute;left:8px;bottom:5px;width:22px;height:13px;border-radius:14px 14px 5px 5px;background:#bbb3c3}.talk-post-author>div{display:flex;flex-direction:column;gap:5px;min-width:0}.talk-post-author b{font-size:13px;color:#403749}.talk-post-author time{font-size:11px;color:#9a919f}.talk-post-page .talk-engagement{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:18px 0 0;padding:12px 0 16px;border-bottom:1px solid #eeeaf2;font-size:12px}.talk-engagement>div{display:flex;align-items:center;gap:16px}.talk-engagement .talk-like-btn{border:0;background:none;padding:0;height:36px;font-size:12px;color:#8f8794;border-radius:0}.talk-engagement .talk-like-btn.is-on{background:none;color:#7961ab}.talk-post-page .talk-comments{margin-top:0;border-top:0}#talkToast{position:fixed;z-index:2147483600;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content;max-width:calc(100% - 40px);padding:12px 18px;border-radius:12px;background:#302838ed;color:white;font-size:12px;opacity:0;pointer-events:none;transition:opacity .2s}#talkToast.show{opacity:1}

.talk-list-author{display:flex;align-items:center;gap:4px}.talk-list-author svg{width:13px;height:13px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.talk-card-counts .talk-count-left{display:flex;gap:14px}.talk-count-left>span{display:inline-flex;align-items:center;gap:4px}.talk-count-left svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}html.funy-talk-post-mode #talkCommentForm{position:fixed;left:50%;transform:translateX(-50%);bottom:var(--talk-keyboard-offset,0px);width:min(100%,420px);padding:12px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #eeeaf2;background:white;z-index:85}.talk-post-page #talkCommentForm .talk-comment-form{margin:0;align-items:center}.talk-post-page .talk-comment-input{height:44px;min-height:44px;max-height:96px;line-height:22px;background:white}.talk-post-page .talk-comment-submit{height:44px;flex:none}.talk-post-page .talk-comments{padding-bottom:calc(100px + env(safe-area-inset-bottom))}.talk-comments-empty{text-align:center;padding:24px 0;color:#99909f;font-size:12px}.talk-comments-empty p{margin:0 0 12px}.talk-comments-empty button{display:block;margin:auto;min-height:40px;border:0;border-radius:11px;background:#f0ebf7;color:#7456ad;font-size:12px;font-weight:650;padding:10px 16px}
`;document.head.appendChild(detailStyle);

function syncTalkKeyboard(){const v=window.visualViewport;const offset=v&&document.activeElement?.id==='talkCommentInput'?Math.max(0,window.innerHeight-v.height-v.offsetTop):0;document.documentElement.style.setProperty('--talk-keyboard-offset',offset+'px');}
window.visualViewport?.addEventListener('resize',syncTalkKeyboard);window.visualViewport?.addEventListener('scroll',syncTalkKeyboard);document.addEventListener('focusin',syncTalkKeyboard);document.addEventListener('focusout',()=>setTimeout(syncTalkKeyboard,0));
function modalShell(id,title,body){document.getElementById(id)?.remove();const el=document.createElement('div');el.id=id;el.className='talk-community-modal';const singleDim=id==='funyTalkEditor'||id==='funyTalkPostEdit';if(singleDim){el.dataset.funySingleDim='1';document.documentElement.classList.add('funy-talk-form-open')}const top=`<div class="talk-community-top"><div class="talk-community-handle"></div><div class="talk-community-head"><strong>${esc(title)}</strong><button class="talk-community-close" type="button">×</button></div></div>`;const regularTop=`<div class="talk-community-handle"></div><div class="talk-community-head"><strong>${esc(title)}</strong><button class="talk-community-close" type="button">×</button></div>`;el.innerHTML=`<div class="talk-community-sheet${singleDim?' talk-form-sheet':''}">${singleDim?top+'<div class="talk-form-scroll">'+body+'</div>':regularTop+body}</div>`;if(singleDim){const sheet=el.querySelector('.talk-form-sheet'),scroll=el.querySelector('.talk-form-scroll'),submit=scroll?.querySelector('.talk-submit');if(sheet&&submit){const footer=document.createElement('div');footer.className='talk-form-footer';footer.appendChild(submit);sheet.appendChild(footer)}}const syncAfterClose=()=>{const anyOpen=!!document.querySelector('.talk-community-modal');if(!anyOpen)document.documentElement.classList.remove('funy-talk-overlay-open');if(!singleDim)return;const stillOpen=!!document.querySelector('.talk-community-modal[data-funy-single-dim="1"]');if(!stillOpen)document.documentElement.classList.remove('funy-talk-form-open');syncTalkFormOverlay(stillOpen)};const close=()=>{el.remove();syncAfterClose();if(new URLSearchParams(location.search).get('embedComposer')==='1')parent.postMessage({type:'funy-box-review-close'},location.origin)};el.querySelector('.talk-community-close').onclick=close;el.addEventListener('click',e=>{if(e.target===el)close()});document.body.appendChild(el);document.documentElement.classList.add('funy-talk-overlay-open');if(singleDim)syncTalkFormOverlay(true);return el}
async function loadFuny(){await ensureBoxNames();return window.FUNY_TALK_SHARED.loadPosts()}
async function loadBlockedOwners(){blockedOwners=new Set();if(!uid()||!token())return;try{const r=await fetch(SB+'/rest/v1/community_user_blocks?select=blocked_user_id&blocker_user_id=eq.'+encodeURIComponent(uid()),{headers:headers(true),cache:'no-store'});if(!r.ok)return;const rows=await r.json();blockedOwners=new Set((rows||[]).map(x=>String(x.blocked_user_id||''))) }catch(_){}}
async function loadReviewShopFilterOptions(){if(reviewShopOptionsLoaded)return;if(reviewShopOptionsLoading)return reviewShopOptionsLoading;reviewShopOptionsLoading=(async()=>{try{const q='select=shop_id,shops(name)&status=eq.published&category=eq.'+encodeURIComponent('카드샵 후기')+'&shop_id=not.is.null&order=created_at.desc&limit=1000',r=await fetch(SB+'/rest/v1/community_posts?'+q,{headers:headers(false),cache:'no-store'});if(!r.ok)throw Error('shop review filter '+r.status);const rows=await r.json(),unique=new Map();for(const row of rows||[]){const id=String(row.shop_id||'');if(!id||unique.has(id))continue;unique.set(id,String(row.shops?.name||id))}if(shopReviewFilter){shopReviewFilter.innerHTML='<option value="">전체</option>'+[...unique].map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('');if(talkReviewShopFilter&&unique.has(talkReviewShopFilter))shopReviewFilter.value=talkReviewShopFilter;else{talkReviewShopFilter='';shopReviewFilter.value=''}}reviewShopOptionsLoaded=true;syncReviewShopFilterLabel()}catch(_){if(shopReviewFilter)shopReviewFilter.innerHTML='<option value="">전체</option>'}finally{reviewShopOptionsLoading=null}})();return reviewShopOptionsLoading}
function syncReviewShopFilterLabel(){if(!shopReviewFilterLabel)return;const opt=shopReviewFilter?.options?.[shopReviewFilter.selectedIndex];shopReviewFilterLabel.textContent=opt?.textContent||'전체'}
async function loadBoxReviewFilter(){if(!boxReviewFilter)return;try{const [catalog,posts]=await Promise.all([fetch('/data/box-products-v1.json').then(r=>r.json()),fetch(SB+'/rest/v1/community_posts?select=product_id&category=eq.'+encodeURIComponent('카드깡 후기')+'&status=eq.published&product_id=not.is.null&limit=1000',{headers:headers(false),cache:'no-store'}).then(r=>r.json())]);const ids=new Set((posts||[]).map(x=>x.product_id));boxReviewFilter.replaceChildren(new Option('전체',''));for(const p of (catalog.products||[]).filter(p=>ids.has(p.id)).sort((a,b)=>(a.tcg_type==='pokemon'?0:1)-(b.tcg_type==='pokemon'?0:1)||(b.release_date||'').localeCompare(a.release_date||''))){boxReviewFilter.add(new Option(boxLabel(p.id)||p.name_short_ko||p.name,p.id))}if(talkBoxReviewFilter)boxReviewFilter.value=talkBoxReviewFilter;boxFilterLoaded=true}catch(e){console.warn('box filter',e)}}
function syncReviewShopFilter(){if(shopReviewFilterBar)shopReviewFilterBar.hidden=current!=='카드샵 후기';if(boxReviewFilterBar)boxReviewFilterBar.hidden=current!=='카드깡 후기';if(current==='카드샵 후기')void loadReviewShopFilterOptions();if(current==='카드깡 후기')void loadBoxReviewFilter()}
if(boxReviewFilter)boxReviewFilter.onchange=()=>{talkBoxReviewFilter=boxReviewFilter.value;boxReviewFilterLabel.textContent=boxReviewFilter.selectedOptions[0]?.textContent||'전체';render()};if(shopReviewFilter)shopReviewFilter.onchange=()=>{talkReviewShopFilter=String(shopReviewFilter.value||'');syncReviewShopFilterLabel();render()};
function selectedList(){const visible=mixed.filter(x=>x.source!=='funy'||!blockedOwners.has(String(x.ownerUserId||'')));if(current==='인기')return window.FUNY_TALK_SHARED.rankPosts(visible,popularMode,10);if(current==='전체')return visible;const rows=visible.filter(x=>x.category===current);return current==='카드깡 후기'&&talkBoxReviewFilter?rows.filter(x=>x.source==='funy'&&String(x.productId||'')===talkBoxReviewFilter):current==='카드샵 후기'&&talkReviewShopFilter?rows.filter(x=>x.source==='funy'&&String(x.shopId||'')===talkReviewShopFilter):rows}
const talkPersonIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.7-4 3.1-6 6.5-6s5.8 2 6.5 6"/></svg>',talkHeartIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',talkCommentIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2Z"/></svg>';
// Use the same public, listed publications for both views. Never load page
// photos, trade settings or private shelf data just to draw a list.
async function showcaseRows(db,live,forFeed=false){
 const fields='id,user_id,title,cover,cover_color,published_at,author_nickname,description,is_public,is_listed,hidden,binder_likes(count),binder_comments(count),binder_views(count)'+
  (forFeed?'':',tcg_types,avatar_url,updated_at');
 const rows=new Map(),size=100;
 const timeout=forFeed&&window.AbortSignal?.timeout?.(5000);
 for(let offset=0;offset<5000&&live();offset+=size){
  const query=db.from('binder_publications').select(fields)
   .eq('is_public',true).eq('is_listed',true).eq('hidden',false)
   .order('published_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+size-1);
  const result=await (timeout?query.abortSignal(timeout):query);
  if(result.error)throw result.error;
  if(!live())return [];
  const batch=result.data||[];
  for(const b of batch){
   if(b.is_public!==true||b.is_listed!==true||b.hidden!==false)continue;
   if(b.id&&!blockedOwners.has(String(b.user_id)))rows.set(b.id,b);
  }
  if(batch.length<size)break;
 }
 return [...rows.values()];
}
function binderDetailLink(id){
 const back=current==='바인더 자랑'?'/talk.html?tab=binders':'/talk.html';
 return '/binder.html?view=detail&amp;id='+encodeURIComponent(id)+'&amp;returnTo='+encodeURIComponent(back);
}
function binderFeedRow(b){
 return {source:'binder',id:b.id,category:'바인더 자랑',title:b.title,excerpt:b.description||'',
  author:b.author_nickname||'수집가',publishedAt:b.published_at,cover:b.cover,
  color:/^#[0-9a-f]{6}$/i.test(b.cover_color)?b.cover_color:'#b9a6ca',
  likes:b.binder_likes?.[0]?.count||0,comments:b.binder_comments?.[0]?.count||0,views:b.binder_views?.[0]?.count||0};
}
function binderThumbnail(x){
 return '<div class="thumb-stack talk-binder-thumb" aria-hidden="true"><div class="binder-cover-depth" style="--cover-color:'+x.color+'"><b>'+esc(x.title)+'</b></div></div>';
}
function cardHtml(x){const source='',shopChip=x.source==='funy'&&x.category==='카드샵 후기'&&x.shopName?'<span class="funy-shop-chip">📍 '+esc(shortShopName(x.shopName))+'</span>':'',tags=source+'<span class="funy-category">'+esc(x.category)+'</span>'+shopChip+(x.category==='카드깡 후기'&&x.productId&&boxLabel(x.productId)?'<span class="funy-shop-chip">'+esc(boxLabel(x.productId))+'</span>':''),image=x.source==='binder'?binderThumbnail(x):x.image?'<div class="thumb-stack"><img class="thumb" src="'+esc(x.image)+'" data-original-src="'+esc(x.image)+'" alt="" loading="lazy">'+(x.images?.length>1?'<span class="thumb-count">+'+(x.images.length-1)+'</span>':'')+'</div>':'<div class="talk-thumb-empty"></div>';
 const stat=n=>Number.isFinite(Number(n))?Math.max(0,Number(n)):'—';
 const body='<div class="talk-card-copy"><div>'+tags+'</div><h2>'+esc(x.title)+'</h2><div class="excerpt">'+esc(x.excerpt)+'</div><div class="meta talk-list-author">'+talkPersonIcon+'<b>'+esc(x.author)+'</b>'+' · '+ago(x.publishedAt)+'</div></div>'+image+'<div class="talk-card-counts"><span class="talk-count-left"><span aria-label="좋아요 '+stat(x.likes)+'">'+talkHeartIcon+stat(x.likes)+'</span><span aria-label="댓글 '+stat(x.comments)+'">'+talkCommentIcon+stat(x.comments)+'</span></span><span>조회 '+stat(x.views)+'</span></div>';
 if(x.source==='binder')return '<a class="card talk-binder-cover-link" data-talk-binder="'+esc(x.id)+'" href="'+binderDetailLink(x.id)+'" data-funy-link-mode="inapp" data-funy-inapp-presentation="page" data-funy-native-title-visible="true" aria-label="'+esc(x.title)+' 바인더 보기">'+body+'</a>';
 return x.source==='funy'?'<article class="card funy-post-card" data-funy-post="'+esc(x.id)+'">'+body+'</article>':'<a class="card" href="'+esc(x.url)+'" '+pokamoLinkAttrs()+'>'+body+'</a>';
}

function openBinderShowcase(){current='바인더 자랑';rememberedBinderPages=1;pendingListScroll=0;rememberTalkList();render();}
function binderRailHTML(){return window.FUNY_TALK_SHARED.binderRailHTML()}
function loadBinderCover(client,path,target,title,live){
 const load=()=>{if(!live()||!target.isConnected)return;const task=window.FUNY_EFFICIENCY?window.FUNY_EFFICIENCY.privateImage(client,uid(),path):client.storage.from('binders').download(path).then(r=>{if(r.error)throw r.error;return r.data});
 task.then(blob=>{if(!live()||!target.isConnected)return;const url=URL.createObjectURL(blob);binderURLs.add(url);const image=document.createElement('img');image.src=url;image.alt=title;target.appendChild(image);}).catch(()=>{});};
 if(window.FUNY_EFFICIENCY)window.FUNY_EFFICIENCY.lazy(target,load);else load();
}
window.addEventListener('pagehide',()=>{binderURLs.forEach(url=>URL.revokeObjectURL(url));binderURLs.clear();});
async function renderBinderRail(epoch){const rail=document.getElementById('talkBinderRail');return window.FUNY_TALK_SHARED.renderBinderRail({rail,live:()=>epoch===binderEpoch&&!!rail?.isConnected&&current==='전체',uid,requestLogin,rememberTalkList,openBinderShowcase,binderURLs})}

function syncTalkFilters(){
 syncReviewShopFilter();
 const filters=[...document.querySelectorAll('.filter')];filters.forEach(b=>b.classList.toggle('active',b.dataset.cat===current));
 const active=filters.find(b=>b.dataset.cat===current),track=active?.closest('.filters');
 if(!track?.clientWidth)return;
 const left=active.offsetLeft,right=left+active.offsetWidth;
 if(left<track.scrollLeft+14)track.scrollLeft=Math.max(0,left-14);else if(right>track.scrollLeft+track.clientWidth-14)track.scrollLeft=right-track.clientWidth+14;
}
function render(){
 syncTalkFilters();
 popularSort?.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.sort===popularMode));
 const epoch=++binderEpoch;
 binderURLs.forEach(u=>URL.revokeObjectURL(u));binderURLs.clear();
 document.getElementById('talkBinderFilterBar')?.remove();
 const binders=current==='바인더 자랑';
 document.documentElement.classList.toggle('talk-binder-mode',binders);
 popularSort?.classList.toggle('show',current==='인기');
 if(binders){void renderBinders(epoch);return;}
 binderBrowseState.view='grid';
 if(current==='전체'){void renderAll(epoch);return;}
 renderCards(selectedList());
}
async function renderAll(epoch){
 const live=()=>epoch===binderEpoch&&current==='전체'&&!currentPost;
 feed.innerHTML='<div class="loading">최신 이야기를 불러오는 중...</div>';
 const auth=window.FUNY_WEB_AUTH;
 let books=[];
 try{
  await auth?.init();if(!live())return;
  const viewer=auth?.session?.user?.id;
  if(viewer){
   const sameViewer=()=>live()&&auth.session?.user?.id===viewer;
   const rows=await showcaseRows(auth.client,sameViewer,true);
   if(sameViewer())books=rows.map(binderFeedRow);
  }
 }catch(_){/* Binder lookup failures must not hide community posts. */}
 if(!live())return;
 // Keep the post index, popular ranking and other categories post-only.
 const list=selectedList().concat(books).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 renderCards(list);
 const byId=new Map(books.map(b=>[String(b.id),b]));
 for(const link of feed.querySelectorAll('[data-talk-binder]')){
  const book=byId.get(link.dataset.talkBinder);
  if(book?.cover)loadBinderCover(auth.client,book.cover,link.querySelector('.binder-cover-depth'),book.title+' 표지',live);
 }
 void renderBinderRail(epoch);
}
function renderCards(list){
 feed.innerHTML=list.length?list.map((x,i)=>cardHtml(x)+(current==='전체'&&i===Math.min(9,list.length-1)?binderRailHTML():'')).join(''):'<div class="talk-empty-note">해당 카테고리의 게시글이 없습니다.</div>';
 feed.querySelectorAll('[data-funy-post]').forEach(el=>el.onclick=()=>openDetail(el.dataset.funyPost));
 restoreTalkScroll();
}

const binderStyle=document.createElement('style');binderStyle.textContent=`
html.talk-binder-mode #pokamoFab{display:none!important}.talk-binder-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px 16px;padding:14px 0 30px}.talk-binder-cover{aspect-ratio:3/4;background:linear-gradient(110deg,#0000000c,#ffffff25),var(--cover-color);border-radius:4px 12px 12px 4px;box-shadow:0 6px 16px #37274617;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;text-decoration:none;padding:18px;color:white;text-align:center}.talk-binder-cover:before{content:'';position:absolute;left:8px;top:0;bottom:0;border-left:1px solid #ffffff50}.talk-binder-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.talk-binder-cover b{font-size:17px;overflow-wrap:anywhere}.talk-binder-author{display:flex;align-items:center;gap:6px;margin-top:12px;font-size:11px;min-width:0}.talk-binder-identity{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.talk-binder-published{display:block;white-space:nowrap;font-size:8px;letter-spacing:-.35px;color:#aaa1af;font-variant-numeric:tabular-nums}.talk-binder-author img,.talk-binder-avatar{width:30px;height:30px;border-radius:50%;background:#eee9f3;object-fit:cover;flex:none}.talk-binder-author span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.talk-binder-more{margin-left:auto;flex:0 0 22px;padding:0;background:none;border:0;min-width:22px;min-height:36px;font-size:24px;color:#82748d}.talk-binder-more{position:relative;display:grid;place-items:center}.talk-binder-more select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}.talk-binder-more:focus-within{outline:2px solid #7456ad;border-radius:6px}.talk-binder-meta{font-size:10px;color:#aaa1af;margin-top:5px;line-height:1.6}.talk-binder-retry{border:1px solid #e5dfeb;border-radius:10px;background:white;padding:10px 16px;color:#7456ad}

.talk-binder-layout{margin-left:auto;display:inline-flex;align-items:center;flex:none;background:#f2f0f6;border-radius:11px;padding:3px;gap:2px}
.talk-binder-layout button{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:31px;min-width:59px;padding:0 9px;background:transparent;color:#766f80;border:0;border-radius:8px;font:inherit;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;cursor:pointer;touch-action:manipulation}
.talk-binder-layout button[aria-pressed="true"]{background:#fff;color:#6749bd;box-shadow:0 1px 4px #2f1c551e}
.talk-binder-layout button:focus-visible{outline:2px solid #8568d9;outline-offset:1px}
.talk-binder-layout svg{width:15px;height:15px;flex:none;pointer-events:none}
.talk-binder-grid .binder-list-badges{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}
.talk-binder-grid .binder-list-badge{display:inline-flex;gap:3px;max-width:100%;align-items:center;padding:4px 7px;border-radius:7px;font-size:10px;line-height:1.35;font-weight:650;overflow-wrap:anywhere}
.talk-binder-grid .binder-list-badge b{font-size:9px;opacity:.8}
.talk-binder-grid .binder-type-badge{background:#f3f2f6;color:#675f70}
.talk-binder-grid .binder-purpose-badge{background:#f1ebf9;color:#7052a0}
.talk-binder-empty{grid-column:1/-1;text-align:center;padding:38px 12px;font-size:12px;line-height:1.7;color:#8a8195}
.card .talk-binder-thumb{width:88px;height:88px;display:grid;place-items:center;background:#f6f4f9;border-radius:11px}
.talk-binder-thumb .binder-cover-depth{position:relative;display:grid;place-items:center;overflow:hidden;width:57px;height:76px;border-radius:2px 6px 6px 2px;padding:6px 4px 6px 8px;background:linear-gradient(120deg,#ffffff12,#0001),var(--cover-color)}
.talk-binder-thumb .binder-cover-depth:before{left:4px;width:3px}
.talk-binder-thumb b{color:white;font-size:9px;line-height:1.35;text-align:center;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-shadow:0 1px 3px #34224866}
.talk-binder-thumb img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover}
@media(max-width:360px){.talk-binder-grid .binder-list-badge{font-size:9px;padding:3px 5px}}
`;document.head.appendChild(binderStyle);
async function renderBinders(epoch){
 const live=()=>epoch===binderEpoch&&current==='바인더 자랑'&&!currentPost;
 feed.innerHTML='<div class="loading">바인더를 불러오는 중...</div>';
 try{
  const auth=window.FUNY_WEB_AUTH;await auth?.init();if(!live())return;
  if(!auth?.session){
   feed.innerHTML='<div class="talk-empty-note">로그인하고 수집가들의 바인더를 만나보세요.<br><br><button class="talk-binder-retry" id="binderLogin">로그인</button></div>';
   document.getElementById('binderLogin').onclick=()=>requestLogin('바인더는 로그인 후 볼 수 있어요.');return;
  }
  const db=auth.client;
  const {binderListOptions,binderListBadges,filterSortBinders}=await import('./binder-list-utils.mjs?v=20261218-hideunset3');
  if(!live())return;
  const {purposes}=binderListOptions();
  if(!purposes.some(([key])=>key===binderBrowseState.purpose))binderBrowseState.purpose='all';
  const opts=list=>list.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
  const rows=await showcaseRows(db,live);if(!live())return;
  const byPurpose=new Map();
  for(let i=0;i<rows.length&&live();i+=40){
   const r=await db.rpc('binder_public_trade_purposes',{p_binders:rows.slice(i,i+40).map(b=>b.id)});
   if(r.error)throw r.error;
   for(const value of r.data||[])if(value.binder_id)byPurpose.set(value.binder_id,value.purpose);
  }
  if(!live())return;
  // Match review tabs: same sticky host, label, hidden select and CSS chevron.
  boxReviewFilterBar.insertAdjacentHTML('afterend','<div id="talkBinderFilterBar" class="talk-shop-review-filter-bar talk-binder-controls">'+
   '<label class="talk-shop-review-filter"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>'+
   '<span id="talkBinderPurposeFilterLabel">전체</span>'+
   '<select id="talkBinderPurposeFilter" aria-label="바인더 이용 목적 선택">'+opts([['all','전체'],...purposes])+'</select></label>'+
   '<div class="talk-binder-layout" role="group" aria-label="바인더 보기 방식">'+
   '<button type="button" data-binder-view="grid" aria-label="커버 보기" aria-controls="talkBinderGrid"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="6" height="6" rx="1.4"/><rect x="9" y="1" width="6" height="6" rx="1.4"/><rect x="1" y="9" width="6" height="6" rx="1.4"/><rect x="9" y="9" width="6" height="6" rx="1.4"/></svg>커버</button>'+
   '<button type="button" data-binder-view="list" aria-label="목록 보기" aria-controls="talkBinderGrid"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="3" r="1.2"/><circle cx="2" cy="8" r="1.2"/><circle cx="2" cy="13" r="1.2"/><path d="M5.5 3h9M5.5 8h9M5.5 13h9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>목록</button>'+
   '</div></div>');
  feed.innerHTML='<div class="talk-binder-grid" id="talkBinderGrid"></div><div id="talkBinderMore"></div>';
  document.getElementById('talkBinderPurposeFilter').value=binderBrowseState.purpose;
  document.getElementById('talkBinderPurposeFilterLabel').textContent=document.getElementById('talkBinderPurposeFilter').selectedOptions[0]?.textContent||'전체';

  const grid=document.getElementById('talkBinderGrid'),more=document.getElementById('talkBinderMore');
  const bar=document.getElementById('talkBinderFilterBar'),viewButtons=bar.querySelectorAll('[data-binder-view]');
  const draw=()=>{
   if(!live()||!grid.isConnected)return;
   const list=binderBrowseState.view==='list';
   viewButtons.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.binderView===binderBrowseState.view)));
   grid.className=list?'talk-binder-list':'talk-binder-grid';
   binderURLs.forEach(url=>URL.revokeObjectURL(url));binderURLs.clear();
   const sorted=filterSortBinders(rows,byPurpose,{purpose:binderBrowseState.purpose,sort:'recent',type:'all',mine:false});
   grid.innerHTML='';const visible=sorted.slice(0,rememberedBinderPages*20);
   for(const b of visible){
    if(list){
     grid.insertAdjacentHTML('beforeend',cardHtml(binderFeedRow(b)));
     if(b.cover)loadBinderCover(db,b.cover,grid.lastElementChild.querySelector('.binder-cover-depth'),b.title+' 표지',live);
     continue;
    }
    const card=document.createElement('article');
    const color=/^#[0-9a-fA-F]{6}$/.test(b.cover_color)?b.cover_color:'#b9a6ca';
    card.innerHTML='<a class="talk-binder-cover binder-cover-depth" data-funy-link-mode="inapp" data-funy-inapp-presentation="page" data-funy-native-title-visible="true" style="--cover-color:'+color+'" href="'+binderDetailLink(b.id)+'" aria-label="'+esc(b.title)+' 보기"><b>'+esc(b.title)+'</b></a>'+
     '<div class="talk-binder-author">'+(/^https:\/\//.test(b.avatar_url||'')?'<img src="'+esc(b.avatar_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<i class="talk-binder-avatar"></i>')+
     '<div class="talk-binder-identity"><span>'+esc(b.author_nickname||'수집가')+'</span><time class="talk-binder-published" datetime="'+esc(b.updated_at||b.published_at)+'">'+esc(ago(b.updated_at||b.published_at))+'</time></div></div>'+
     binderListBadges(b,byPurpose.get(b.id))+
     '<div class="talk-binder-meta">좋아요 '+(b.binder_likes?.[0]?.count||0)+' · 댓글 '+(b.binder_comments?.[0]?.count||0)+' · 조회 '+(b.binder_views?.[0]?.count||0)+'</div>';
    grid.appendChild(card);
    if(b.cover)loadBinderCover(db,b.cover,card.querySelector('a'),b.title+' 표지',live);
   }
   if(!sorted.length){
    grid.innerHTML='<div class="talk-binder-empty">'+(rows.length?'선택한 조건에 맞는 바인더가 없어요.':'아직 공개된 바인더가 없어요.<br>보관함에서 자랑하기를 선택하면 이곳에 보여요.')+'</div>';
   }
   more.innerHTML=sorted.length>visible.length?'<button type="button" class="talk-binder-retry" id="talkBinderLoadMore">더 보기</button>':'';
   more.querySelector('button')?.addEventListener('click',()=>{rememberedBinderPages++;rememberTalkList();draw();});
  };
  viewButtons.forEach(button=>button.onclick=()=>{
   const next=button.dataset.binderView;
   if(!live()||next===binderBrowseState.view)return;
   // Keep the first visible binder in view even deep in a paginated list.
   const top=bar.getBoundingClientRect().bottom;
   const index=window.scrollY>0?[...grid.children].findIndex(el=>el.getBoundingClientRect().bottom>top+8):-1;
   binderBrowseState.view=next;
   draw();
   const anchor=grid.children[index];
   if(anchor)window.scrollBy(0,anchor.getBoundingClientRect().top-top);
   rememberTalkList();
  });
  document.getElementById('talkBinderPurposeFilter').onchange=e=>{
   binderBrowseState.purpose=e.target.value;
   document.getElementById('talkBinderPurposeFilterLabel').textContent=e.target.selectedOptions[0]?.textContent||'전체';
   rememberedBinderPages=1;rememberTalkList();draw();
  };
  draw();if(live())restoreTalkScroll();
 }catch(e){
  if(live()){
   document.getElementById('talkBinderFilterBar')?.remove();
   feed.innerHTML='<div class="talk-empty-note">바인더를 불러오지 못했어요.<br><button class="talk-binder-retry">다시 시도</button></div>';
   feed.querySelector('button').onclick=()=>render();
  }
 }
}
function bindFilters(){document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{document.querySelectorAll('.filter').forEach(x=>x.classList.remove('active'));b.classList.add('active');const next=b.dataset.cat||'전체';if(next==='카드샵 후기'&&current!==next){talkReviewShopFilter='';if(shopReviewFilter)shopReviewFilter.value='';syncReviewShopFilterLabel()}current=next;rememberedBinderPages=1;rememberTalkList();render()});popularSort?.querySelectorAll('button').forEach(b=>b.onclick=()=>{popularSort.querySelectorAll('button').forEach(x=>x.classList.remove('active'));b.classList.add('active');popularMode=b.dataset.sort||'popular';rememberTalkList();render()})}

const isAppShell=()=>document.documentElement.classList.contains('app-shell')||new URLSearchParams(location.search).get('app')==='1'||!!window.ReactNativeWebView;
let currentPost=null;const viewedPosts=new Set();
function renderAppPostPage(x,pushHash=true){
  if(!x)return;
  if(x.source==='funy'&&blockedOwners.has(String(x.ownerUserId||''))){
    currentPost=null;
    document.documentElement.classList.remove('funy-talk-post-mode');
    if(fab)fab.style.removeProperty('display');
    document.querySelector('.filters')?.removeAttribute('hidden');
    if(popularSort)popularSort.hidden=false;
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    render();
    return;
  }
  if(currentPost?.id!==x.id){talkReplyParent=null;talkOpenReplies.clear();}currentPost=x;
  try{window.ReactNativeWebView?.postMessage(JSON.stringify({type:'TALK_POST_CONTEXT',postId:x.id,mine:x.ownerUserId===uid()}))}catch(_){}
  if(pushHash&&location.hash!=='#/post/'+x.id)location.hash='#/post/'+x.id;
  document.documentElement.classList.add('funy-talk-post-mode');
  if(fab)fab.style.setProperty('display','none','important');
  document.querySelector('.filters')?.setAttribute('hidden','');
  shopReviewFilterBar?.setAttribute('hidden','');
  document.getElementById('talkBinderFilterBar')?.remove();
  if(popularSort)popularSort.hidden=true;
  const imgs=(x.images||[]).map(src=>'<img src="'+esc(src)+'" alt="">').join('');
  const mine=x.ownerUserId===uid();const webHead=!isAppShell()?'<header class="talk-post-web-header"><button id="talkPostBack" type="button" aria-label="뒤로가기">‹</button><span></span><div class="talk-post-web-menu-wrap"><button id="talkPostMore" type="button" aria-label="더보기">⋮</button><div id="talkPostMenu" class="talk-post-web-menu" hidden><button type="button" data-action="share">공유하기</button>'+(mine?'<button type="button" data-action="edit">수정하기</button><button class="danger" type="button" data-action="delete">삭제하기</button>':'<button class="danger" type="button" data-action="report">신고하기</button><button class="danger" type="button" data-action="block">차단하기</button>')+'</div></div></header>':'';
  const authorTime=ago(x.publishedAt);
  const avatar=/^https:\/\//.test(x.avatarUrl||'')?'<img class="talk-author-avatar" src="'+esc(x.avatarUrl)+'" alt="" referrerpolicy="no-referrer">':'<span class="talk-author-avatar talk-avatar-default" aria-hidden="true"></span>';
  feed.innerHTML=webHead+'<article class="talk-post-page"><div class="talk-detail-category-row"><span class="funy-category">'+esc(normalizeCategory(x.category))+'</span>'+(x.category==='카드샵 후기'&&x.shopName?'<span class="funy-shop-chip">📍 '+esc(shortShopName(x.shopName))+'</span>':'')+(x.category==='카드깡 후기'&&x.productId&&boxLabel(x.productId)?'<span class="funy-shop-chip">'+esc(boxLabel(x.productId))+'</span>':'')+'</div><div class="talk-post-author">'+avatar+'<div><b>'+esc(x.author)+'</b><time datetime="'+esc(x.publishedAt)+'">'+esc(authorTime)+'</time></div></div><h1>'+esc(x.title)+'</h1><div class="talk-detail-body">'+linkify(x.body)+'</div>'+(imgs?'<div class="talk-detail-images">'+imgs+'</div>':'')+'<div class="talk-post-stats talk-engagement"><div><button id="talkLikeBtn" class="talk-like-btn" type="button" aria-pressed="false"><span id="talkLikeIcon" aria-hidden="true">♡</span> <span id="talkLikeCount">좋아요 '+Number(x.likes||0)+'</span></button><span id="talkCommentCount">댓글 '+Number(x.comments||0)+'</span></div><span id="talkViewCount">조회 '+Number(x.views||0)+'</span></div><section class="talk-comments"><h3>댓글</h3><div id="talkCommentForm"></div><div id="talkCommentList"><div class="loading">댓글을 불러오는 중...</div></div></section></article>';
  if(!isAppShell()){
    document.getElementById('talkPostBack')?.addEventListener('click',()=>{if(new URLSearchParams(location.search).get('from')==='card-art'){location.replace('/talk.html');return;}if(location.hash)history.back();else exitAppPostPage()});
    const more=document.getElementById('talkPostMore'),menu=document.getElementById('talkPostMenu');
    more?.addEventListener('click',e=>{e.stopPropagation();if(menu)menu.hidden=!menu.hidden});
    menu?.addEventListener('click',e=>{e.stopPropagation();const btn=e.target.closest('[data-action]');if(!btn)return;menu.hidden=true;const action=btn.dataset.action;if(action==='share'){if(navigator.share)navigator.share({title:x.title,url:location.href}).catch(()=>{});else navigator.clipboard?.writeText(location.href).then(()=>alert('링크를 복사했습니다.')).catch(()=>{});return}if(action==='edit'){openPostEdit();return}if(action==='delete'){deleteCurrentPost();return}if(action==='report'){openReportSheet(x.id);return}if(action==='block'){if(window.FUNY_TALK_BLOCK_POST)window.FUNY_TALK_BLOCK_POST(x.id)}});
    const closeMenu=()=>{if(menu)menu.hidden=true};setTimeout(()=>document.addEventListener('click',closeMenu,{once:true}),0);
  }
  window.scrollTo(0,0);
  hydratePostDetail(x);
  maybeOpenRequestedPostEdit(x);
}
function maybeOpenRequestedPostEdit(x){
  try{
    const u=new URL(location.href),editId=u.searchParams.get('editPost');
    if(!editId||String(editId)!==String(x?.id)||String(x?.ownerUserId||'')!==String(uid()||''))return;
    u.searchParams.delete('editPost');
    history.replaceState(null,'',u.pathname+(u.searchParams.toString()?'?'+u.searchParams.toString():'')+u.hash);
    setTimeout(()=>openPostEdit(),0);
  }catch(_){}
}
function exitAppPostPage(){
  currentPost=null;
  document.documentElement.classList.remove('funy-talk-post-mode');
  if(fab)fab.style.removeProperty('display');
  document.querySelector('.filters')?.removeAttribute('hidden');
  if(popularSort)popularSort.hidden=false;
  render();
}
async function fetchPostStats(postId){
  try{const r=await fetch(SB+'/rest/v1/community_posts?select=view_count,like_count,comment_count&id=eq.'+encodeURIComponent(postId)+'&limit=1',{headers:headers(!!token()),cache:'no-store'});if(!r.ok)return null;const rows=await r.json();return rows[0]||null}catch(_){return null}
}
function applyPostStats(stats){
  if(!stats||!currentPost)return;
  currentPost.views=Number(stats.view_count??currentPost.views??0);currentPost.likes=Number(stats.like_count??currentPost.likes??0);currentPost.comments=Number(stats.comment_count??currentPost.comments??0);
  const v=document.getElementById('talkViewCount'),l=document.getElementById('talkLikeCount'),c=document.getElementById('talkCommentCount');
  if(v)v.textContent='조회 '+currentPost.views;if(l)l.textContent='좋아요 '+currentPost.likes;if(c)c.textContent='댓글 '+currentPost.comments;
}

let talkReplyParent=null;const talkOpenReplies=new Set();
function setTalkReply(c){talkReplyParent=c;let target=document.getElementById('talkReplyTarget');if(!target){target=document.createElement('div');target.id='talkReplyTarget';document.getElementById('talkCommentForm')?.prepend(target);}target.hidden=!c;target.innerHTML=c?'<span>'+esc(c.author_nickname)+'님에게 답글 작성 중</span><button type="button" aria-label="답글 취소">×</button>':'';target.querySelector('button')?.addEventListener('click',()=>setTalkReply(null));}
async function commentRequest(path,options={}){const r=await fetch(SB+'/rest/v1/'+path,{...options,headers:{...headers(true),...options.headers},cache:'no-store'});if(!r.ok)throw Error('댓글 요청을 처리하지 못했어요.');const body=await r.text();return body?JSON.parse(body):null;}
async function loadComments(postId){
 const list=document.getElementById('talkCommentList');if(!list)return;
 try{
 const rows=await commentRequest('community_comments?select=id,user_id,author_nickname,author_avatar_url,parent_id,body,created_at,updated_at&post_id=eq.'+encodeURIComponent(postId)+'&status=eq.published&order=created_at.asc');
 const stats=[];for(let i=0;i<rows.length;i+=100)stats.push(...await commentRequest('rpc/community_comment_stats',{method:'POST',body:JSON.stringify({ids:rows.slice(i,i+100).map(c=>c.id)})}));
 if(currentPost?.id!==postId||!list.isConnected)return;
 const byId=new Map(stats.map(x=>[x.comment_id,x]));
 const html=c=>{const st=byId.get(c.id)||{},avatar=/^https:\/\//.test(c.author_avatar_url||'')?'<img class="talk-author-avatar" src="'+esc(c.author_avatar_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="talk-author-avatar talk-avatar-default" aria-hidden="true"></span>';
 return '<article class="talk-comment" data-comment="'+esc(c.id)+'"><div class="talk-comment-content"><div class="talk-comment-head">'+avatar+'<div class="talk-comment-identity"><b>'+esc(c.author_nickname)+'</b><time datetime="'+esc(c.created_at)+'">'+ago(c.created_at)+'</time></div><button class="talk-comment-more" type="button" data-comment-menu="'+esc(c.id)+'" aria-label="댓글 더보기">⋮</button></div><div class="talk-comment-body">'+esc(c.body)+'</div><div class="talk-comment-social"><button type="button" data-comment-like="'+esc(c.id)+'" aria-pressed="'+!!st.liked+'"><span data-funy-heart-glyph>'+(st.liked?'♥':'♡')+'</span> 좋아요 '+Number(st.like_count||0)+'</button><button type="button" data-comment-reply="'+esc(c.parent_id||c.id)+'">댓글 '+Number(st.reply_count||0)+'</button></div></div>'+(!c.parent_id&&talkOpenReplies.has(c.id)?'<div class="talk-comment-replies">'+rows.filter(r=>r.parent_id===c.id).map(html).join('')+'</div>':'')+'</article>';};
 list.innerHTML=rows.length?rows.filter(c=>!c.parent_id).map(html).join(''):'<div class="talk-comments-empty"><p>첫 댓글을 남겨보세요.</p><button type="button" id="talkWriteFirst">댓글 쓰기</button></div>';
 list.querySelector('#talkWriteFirst')?.addEventListener('click',()=>document.getElementById('talkCommentInput')?.focus());
 list.querySelectorAll('[data-comment-menu]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();openCommentMenu(rows.find(x=>x.id===btn.dataset.commentMenu),btn)});
 list.querySelectorAll('[data-comment-reply]').forEach(btn=>btn.onclick=async()=>{const c=rows.find(x=>x.id===btn.dataset.commentReply);talkOpenReplies.add(c.id);setTalkReply(c);await loadComments(postId);document.getElementById('talkCommentInput')?.focus();});
 list.querySelectorAll('[data-comment-like]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;const on=btn.getAttribute('aria-pressed')==='true';try{await commentRequest('community_comment_likes'+(on?'?comment_id=eq.'+encodeURIComponent(btn.dataset.commentLike)+'&user_id=eq.'+encodeURIComponent(uid()):''),{method:on?'DELETE':'POST',headers:{Prefer:'return=minimal'},...(on?{}:{body:JSON.stringify({comment_id:btn.dataset.commentLike,user_id:uid()})})});btn.setAttribute('aria-pressed',String(!on));const glyph=btn.querySelector('[data-funy-heart-glyph]');if(glyph)glyph.textContent=on?'♡':'♥';window.FUNY_HEART_MOTION?.play(btn,!on);talkToast(on?'좋아요를 취소했어요.':'좋아요를 눌렀어요.');if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)await new Promise(done=>setTimeout(done,on?160:400));await loadComments(postId);}catch(e){talkToast(e.message);btn.disabled=false;}});
 if(talkReplyParent&&!rows.some(c=>c.id===talkReplyParent.id))setTalkReply(null);
 }catch(_){list.innerHTML='<div class="talk-empty-note" style="padding:18px 0">댓글을 불러오지 못했어요.</div>';}
}
async function refreshPostInteraction(){
  if(!currentPost)return;
  const stats=await fetchPostStats(currentPost.id);applyPostStats(stats);await loadComments(currentPost.id);
}
async function hydratePostDetail(x){
  if(!viewedPosts.has(x.id)){viewedPosts.add(x.id);try{const r=await fetch(SB+'/rest/v1/rpc/increment_community_post_view',{method:'POST',headers:headers(!!token()),body:JSON.stringify({p_post_id:x.id})});if(r.ok){const n=await r.json();x.views=Number(n||x.views||0)}}catch(_){}}
  const likeBtn=document.getElementById('talkLikeBtn'),form=document.getElementById('talkCommentForm');
  let liked=false;
  if(uid()){try{const r=await fetch(SB+'/rest/v1/community_post_likes?select=post_id&post_id=eq.'+encodeURIComponent(x.id)+'&user_id=eq.'+encodeURIComponent(uid())+'&limit=1',{headers:headers(true),cache:'no-store'});liked=r.ok&&(await r.json()).length>0}catch(_){}}
  const drawLike=()=>{if(!likeBtn)return;likeBtn.classList.toggle('is-on',liked);likeBtn.setAttribute('aria-pressed',String(liked));const icon=likeBtn.querySelector('#talkLikeIcon');if(icon)icon.textContent=liked?'♥':'♡'};
  drawLike();
  if(likeBtn)likeBtn.onclick=async()=>{if(!uid()){requestLogin('좋아요는 로그인 후 이용할 수 있어요.');return}likeBtn.disabled=true;try{if(liked){const r=await fetch(SB+'/rest/v1/community_post_likes?post_id=eq.'+encodeURIComponent(x.id)+'&user_id=eq.'+encodeURIComponent(uid()),{method:'DELETE',headers:{...headers(true),Prefer:'return=minimal'}});if(!r.ok)throw Error();liked=false}else{const r=await fetch(SB+'/rest/v1/community_post_likes',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:x.id,user_id:uid()})});if(!r.ok&&r.status!==409)throw Error();liked=true}drawLike();window.FUNY_HEART_MOTION?.play(likeBtn,liked);talkToast(liked?'좋아요를 눌렀어요.':'좋아요를 취소했어요.');await refreshPostInteraction();try{window.FUNY_TRACK?.('talk_post_like',{post_id:x.id,like_state:liked?'on':'off'})}catch(_){}}catch(_){alert('좋아요 처리에 실패했어요.')}finally{likeBtn.disabled=false}};
  if(form){form.innerHTML=uid()?'<div class="talk-comment-form"><textarea id="talkCommentInput" class="talk-comment-input" maxlength="1200" placeholder="댓글을 입력해주세요"></textarea><button id="talkCommentSubmit" class="talk-comment-submit" type="button">등록</button></div>':'<button id="talkCommentLogin" class="talk-like-btn" type="button">로그인 후 댓글 작성</button>';form.querySelector('#talkCommentLogin')?.addEventListener('click',()=>requestLogin('댓글 작성은 로그인 후 이용할 수 있어요.'));const submit=form.querySelector('#talkCommentSubmit');if(submit)submit.onclick=async()=>{const input=form.querySelector('#talkCommentInput'),body=input.value.trim();if(!body)return;submit.disabled=true;try{const r=await fetch(SB+'/rest/v1/community_comments',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:x.id,user_id:uid(),body,parent_id:talkReplyParent?.id||null})});if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.message||'댓글 등록 실패')}input.value='';setTalkReply(null);talkToast('댓글을 등록했어요.');await refreshPostInteraction();try{window.FUNY_TRACK?.('talk_comment_create',{post_id:x.id})}catch(_){}}catch(e){alert(e.message||String(e))}finally{submit.disabled=false}}}
  await refreshPostInteraction();
}
function nativeShareCurrent(){try{window.ReactNativeWebView?.postMessage(JSON.stringify({type:'SHARE_URL',url:location.href,title:currentPost?.title||'FUNY TALK'}))}catch(_){}}
function openPostEdit(){
  if(!currentPost||currentPost.ownerUserId!==uid())return;
  const rows=(currentPost.imageRows||[]).map((r,i)=>({...r,url:currentPost.images?.[i]||publicImage(r.storage_path),removed:false}));let files=[];
  const el=modalShell('funyTalkPostEdit','게시물 수정',
    '<div class="talk-field"><label>게시판</label><select id="editPostCategory">'+CATS.map(x=>'<option '+(x===currentPost.category?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div>'+
    '<div class="talk-field" id="editPostShopField" hidden><label>카드샵</label><select id="editPostShop"><option value="">카드샵을 불러오는 중...</option></select></div>'+
    '<div class="talk-field"><label>제목</label><input id="editPostTitle" maxlength="80" value="'+esc(currentPost.title)+'"></div>'+
    '<div class="talk-field"><label>내용</label><textarea id="editPostBody" maxlength="3000">'+esc(currentPost.body)+'</textarea></div>'+
    '<div class="talk-field"><label>사진 <small>(최대 3장 · 장당 5MB)</small></label><div class="talk-photo-grid" id="editPhotoGrid"><label class="talk-photo-add" id="editPostPhotoBtn" for="editPostPhotos"><span><b class="talk-photo-plus">+</b>사진 추가</span><input class="talk-photo-input" id="editPostPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div></div>'+
    '<div class="talk-policy">카드 거래 게시물은 FUNY PIN 자체 게시판에서 지원하지 않습니다.</div><button id="editPostSave" class="talk-submit" type="button">수정 완료</button>');
  const editCategory=el.querySelector('#editPostCategory'),editShop=el.querySelector('#editPostShop');
  editCategory.onchange=()=>syncShopField(el,'editPostCategory','editPostShopField','editPostShop');
  syncShopField(el,'editPostCategory','editPostShopField','editPostShop');void fillShopSelect(editShop,currentPost.shopId||'',false);
  const input=el.querySelector('#editPostPhotos'),grid=el.querySelector('#editPhotoGrid'),photoBtn=el.querySelector('#editPostPhotoBtn');
  const activeRows=()=>rows.filter(r=>!r.removed);
  const draw=()=>{const total=activeRows().length+files.length;grid.querySelectorAll('.talk-photo-item').forEach(x=>x.remove());activeRows().forEach((r,i)=>{const d=document.createElement('div');d.className='talk-photo-item';d.innerHTML='<img src="'+esc(r.url)+'" alt=""><button type="button" data-old="'+i+'" aria-label="사진 삭제">×</button>';grid.insertBefore(d,photoBtn)});files.forEach((file,i)=>{const d=document.createElement('div');d.className='talk-photo-item';d.innerHTML='<img alt=""><button type="button" data-new="'+i+'" aria-label="사진 삭제">×</button>';d.querySelector('img').src=URL.createObjectURL(file);grid.insertBefore(d,photoBtn)});photoBtn.style.display=total>=3?'none':'flex';grid.querySelectorAll('[data-old]').forEach(b=>b.onclick=()=>{activeRows()[Number(b.dataset.old)].removed=true;draw()});grid.querySelectorAll('[data-new]').forEach(b=>b.onclick=()=>{files.splice(Number(b.dataset.new),1);draw()})};
  input.onchange=()=>{for(const file of [...input.files]){if(activeRows().length+files.length>=3)break;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){alert('JPG, PNG, WebP 이미지만 첨부할 수 있어요.');continue}if(file.size>5*1024*1024){alert('이미지는 장당 5MB 이하만 첨부할 수 있어요.');continue}files.push(file)}input.value='';draw()};draw();
  el.querySelector('#editPostSave').onclick=async e=>{const btn=e.currentTarget,category=el.querySelector('#editPostCategory').value,shopId=category==='카드샵 후기'?el.querySelector('#editPostShop').value:'',title=el.querySelector('#editPostTitle').value.trim(),body=el.querySelector('#editPostBody').value.trim();if(!title||!body){alert('제목과 내용을 입력해주세요.');return}if(category==='카드샵 후기'&&!shopId){alert('후기를 등록할 카드샵을 선택해주세요.');return}btn.disabled=true;btn.textContent='수정 중…';try{
    const pr=await fetch(SB+'/rest/v1/community_posts?id=eq.'+encodeURIComponent(currentPost.id)+'&user_id=eq.'+encodeURIComponent(uid()),{method:'PATCH',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({category,shop_id:shopId||null,title,body,updated_at:new Date().toISOString()})});if(!pr.ok){const er=await pr.json().catch(()=>({}));throw Error(er.message||'수정에 실패했습니다.')}
    for(const row of rows.filter(r=>r.removed)){await fetch(SB+'/rest/v1/community_post_images?post_id=eq.'+encodeURIComponent(currentPost.id)+'&storage_path=eq.'+encodeURIComponent(row.storage_path),{method:'DELETE',headers:{...headers(true),Prefer:'return=minimal'}})}
    let order=activeRows().length;
    for(let i=0;i<files.length;i++){const path=await uploadPostImage(files[i],currentPost.id,i);const ir=await fetch(SB+'/rest/v1/community_post_images',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:currentPost.id,user_id:uid(),storage_path:path,sort_order:order++})});if(!ir.ok)throw Error('이미지 정보를 저장하지 못했습니다.')}
    el.remove();await refresh();
  }catch(err){alert(err.message||String(err))}finally{btn.disabled=false;btn.textContent='수정 완료'}};
}
async function deleteCurrentPost(){
  if(!currentPost||currentPost.ownerUserId!==uid())return;if(!confirm('게시물을 삭제할까요?'))return;
  try{const id=currentPost.id,r=await fetch(SB+'/rest/v1/community_posts?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(uid()),{method:'PATCH',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({status:'deleted',updated_at:new Date().toISOString()})});if(!r.ok)throw Error('삭제에 실패했습니다.');mixed=mixed.filter(v=>v.id!==id);location.hash='';exitAppPostPage();try{window.FUNY_TRACK?.('talk_post_delete',{post_id:id})}catch(_){}}catch(e){alert(e.message||String(e))}
}
function openPostMenu(){
  if(!currentPost)return;const mine=currentPost.ownerUserId===uid(),el=modalShell('funyTalkPostMenu','더보기','<div class="talk-action-list"><button type="button" data-action="share">공유하기</button>'+(mine?'<button type="button" data-action="edit">수정하기</button><button class="danger" type="button" data-action="delete">삭제하기</button>':'<button class="danger" type="button" data-action="report">신고하기</button>')+'</div>');
  el.querySelector('[data-action="share"]').onclick=()=>{el.remove();nativeShareCurrent()};el.querySelector('[data-action="edit"]')?.addEventListener('click',()=>{el.remove();openPostEdit()});el.querySelector('[data-action="delete"]')?.addEventListener('click',()=>{el.remove();deleteCurrentPost()});el.querySelector('[data-action="report"]')?.addEventListener('click',()=>{el.remove();openReportSheet(currentPost.id)});
}
function closeInlineMenus(){document.querySelectorAll('.talk-inline-menu').forEach(x=>x.remove())}
function openInlineMenu(anchor,items){
  closeInlineMenus();const r=anchor.getBoundingClientRect(),menu=document.createElement('div');menu.className='talk-inline-menu';
  menu.innerHTML=items.map((x,i)=>'<button type="button" data-i="'+i+'" class="'+(x.danger?'danger':'')+'">'+esc(x.label)+'</button>').join('');
  document.body.appendChild(menu);const mw=menu.offsetWidth||116,mh=menu.offsetHeight||80;menu.style.left=Math.max(8,Math.min(window.innerWidth-mw-8,r.right-mw))+'px';menu.style.top=Math.max(8,Math.min(window.innerHeight-mh-8,r.bottom+4))+'px';
  menu.querySelectorAll('[data-i]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();const item=items[Number(btn.dataset.i)];menu.remove();item?.run?.()});
  const close=e=>{if(!menu.contains(e.target)&&e.target!==anchor){menu.remove();document.removeEventListener('click',close,true)}};setTimeout(()=>document.addEventListener('click',close,true),0);
}
function openCommentMenu(comment,anchor){
  if(!comment||!anchor)return;const mine=comment.user_id===uid(),items=mine?[
    {label:'수정하기',run:()=>openCommentEdit(comment)},
    {label:'삭제하기',danger:true,run:async()=>{if(!confirm('댓글을 삭제할까요? 작성된 답글도 함께 삭제됩니다.'))return;const r=await fetch(SB+'/rest/v1/community_comments?id=eq.'+encodeURIComponent(comment.id)+'&user_id=eq.'+encodeURIComponent(uid()),{method:'DELETE',headers:{...headers(true),Prefer:'return=minimal'}});if(r.ok){talkToast('댓글을 삭제했어요.');await refreshPostInteraction();}else talkToast('댓글 삭제에 실패했습니다.')}}
  ]:[{label:'신고하기',danger:true,run:()=>openCommentReport(comment.id)}];
  openInlineMenu(anchor,items);
}
function openCommentEdit(comment){
  const el=modalShell('funyCommentEdit','댓글 수정','<div class="talk-field"><textarea id="editCommentBody" maxlength="1200">'+esc(comment.body)+'</textarea></div><button id="editCommentSave" class="talk-submit" type="button">수정 완료</button>');
  el.querySelector('#editCommentSave').onclick=async e=>{const body=el.querySelector('#editCommentBody').value.trim();if(!body)return;e.currentTarget.disabled=true;try{const r=await fetch(SB+'/rest/v1/community_comments?id=eq.'+encodeURIComponent(comment.id)+'&user_id=eq.'+encodeURIComponent(uid()),{method:'PATCH',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({body})});if(!r.ok)throw Error();el.remove();refreshPostInteraction()}catch(_){alert('댓글 수정에 실패했습니다.')}finally{e.currentTarget.disabled=false}};
}
function openCommentReport(commentId){
  if(!uid()){requestLogin('댓글 신고는 로그인 후 이용할 수 있어요.');return}const reasons=[['spam','도배 · 광고'],['abuse','욕설 · 괴롭힘'],['inappropriate','부적절한 콘텐츠'],['privacy','개인정보 노출'],['other','기타']],el=modalShell('funyCommentReport','댓글 신고','<p class="talk-policy">신고 사유를 선택해주세요.</p><div class="talk-report-options">'+reasons.map(([v,l])=>'<button type="button" data-reason="'+v+'">'+l+'</button>').join('')+'</div>');el.querySelectorAll('[data-reason]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const r=await fetch(SB+'/rest/v1/community_comment_reports',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({comment_id:commentId,reporter_user_id:uid(),reason:btn.dataset.reason})});if(!r.ok){if(r.status===409)throw Error('이미 신고한 댓글이에요.');throw Error('신고 처리에 실패했습니다.')}el.remove();alert('신고가 접수되었습니다.');try{window.FUNY_TRACK?.('talk_comment_report',{comment_id:commentId,reason:btn.dataset.reason})}catch(_){}}catch(e){alert(e.message||String(e))}finally{btn.disabled=false}});
}

window.addEventListener('funy:native-talk-edit',()=>openPostEdit());
window.addEventListener('funy:native-talk-delete',()=>deleteCurrentPost());
window.addEventListener('funy:native-talk-report',()=>{if(currentPost?.id)openReportSheet(currentPost.id)});
window.addEventListener('funy:native-talk-block',(e)=>{const postId=String(e?.detail?.postId||currentPost?.id||'');if(postId&&window.FUNY_TALK_BLOCK_POST)window.FUNY_TALK_BLOCK_POST(postId)});
function handleBlockedOwner(owner,postId=''){
  owner=String(owner||'');postId=String(postId||'');if(!owner)return;
  blockedOwners.add(owner);
  const viewingBlocked=currentPost&&(String(currentPost.ownerUserId||'')===owner||(postId&&String(currentPost.id||'')===postId));
  if(viewingBlocked){
    try{history.replaceState(null,'',location.pathname+location.search.replace(/([?&])editPost=[^&]*&?/,'$1').replace(/[?&]$/,''))}catch(_){if(location.hash)location.hash=''}
    exitAppPostPage();
    window.scrollTo(0,0);
    return;
  }
  render();
}
window.FUNY_TALK_HANDLE_BLOCKED_OWNER=handleBlockedOwner;
window.addEventListener('funy:native-talk-blocked',e=>handleBlockedOwner(e?.detail?.ownerId,e?.detail?.postId));/* funy:native-talk-blocked-feed */
function openReportSheet(postId){
  if(!token()||!uid()){requestLogin('게시물 신고는 로그인 후 이용할 수 있어요.');return}
  const reasons=[['spam','도배 · 광고'],['abuse','욕설 · 괴롭힘'],['inappropriate','부적절한 콘텐츠'],['privacy','개인정보 노출'],['other','기타']];
  const el=modalShell('funyTalkReportSheet','게시물 신고',`<p class="talk-policy">신고 사유를 선택해주세요. 신고 내용은 LIVE PIN 신고와 별도로 관리됩니다.</p><div class="talk-report-options">${reasons.map(([v,l])=>'<button type="button" data-reason="'+v+'">'+l+'</button>').join('')}</div>`);
  el.querySelectorAll('[data-reason]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const r=await fetch(SB+'/rest/v1/community_post_reports',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:postId,reporter_user_id:uid(),reason:btn.dataset.reason})});if(!r.ok){const e=await r.json().catch(()=>({}));if(r.status===409)throw Error('이미 신고한 게시물이에요.');throw Error(e.message||'신고 처리에 실패했습니다.')}try{(window.FUNY_TRACK||((n,p)=>window.gtag?.('event',n,p)))('talk_post_report',{reason:btn.dataset.reason,post_id:postId})}catch(_){}el.remove();alert('신고가 접수되었습니다.')}catch(e){alert(e.message||String(e))}finally{btn.disabled=false}})
}
window.addEventListener('hashchange',()=>{const m=location.hash.match(/^#\/post\/([^/?#]+)/);if(m){const x=mixed.find(v=>String(v.id)===decodeURIComponent(m[1])&&v.source==='funy');if(x)renderAppPostPage(x,false)}else if(currentPost)exitAppPostPage()});
async function openDetail(id){const x=mixed.find(v=>v.source==='funy'&&v.id===id);if(!x)return;if(window.FUNY_WEB_AUTH&&!isAppShell())try{await window.FUNY_WEB_AUTH.init()}catch(_){}if(!uid()||!token()){requestLogin('게시물 상세보기는 로그인 후 이용할 수 있어요.');return}renderAppPostPage(x,true);try{window.FUNY_TRACK?.('talk_post_open',{post_id:x.id,detail_mode:'page'})}catch(_){}}
function openReport(postId,parent){if(!token()||!uid()){requestLogin('게시물 신고는 로그인 후 이용할 수 있어요.');return}const reasons=[['spam','도배 · 광고'],['abuse','욕설 · 괴롭힘'],['inappropriate','부적절한 콘텐츠'],['privacy','개인정보 노출'],['other','기타']],wrap=document.createElement('div');wrap.className='talk-report-options';wrap.innerHTML=reasons.map(([v,l])=>`<button type="button" data-reason="${v}">${l}</button>`).join('');parent.querySelector('.talk-report-options')?.remove();parent.querySelector('.talk-community-sheet').appendChild(wrap);wrap.querySelectorAll('button').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const r=await fetch(SB+'/rest/v1/community_post_reports',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:postId,reporter_user_id:uid(),reason:btn.dataset.reason})});if(!r.ok){const e=await r.json().catch(()=>({}));if(r.status===409)throw Error('이미 신고한 게시물이에요.');throw Error(e.message||'신고 처리에 실패했습니다.')}alert('신고가 접수되었습니다.');wrap.remove()}catch(e){alert(e.message||String(e))}finally{btn.disabled=false}})}
async function fillBoxProductOptions(select,preset=''){try{const r=await fetch('/data/box-products-v1.json',{cache:'no-store'});const d=await r.json();const resp=await fetch('https://wdttzpbmqavaqfcbaywj.supabase.co/functions/v1/box-price-public',{cache:'no-store'});if(!resp.ok)throw Error('product policy');const policy=await resp.json();const visible=new Set((policy.products||[]).filter(p=>p.is_active===true).map(p=>p.product_id));const rows=(d.products||[]).filter(p=>p.id&&p.name&&visible.has(p.id));const byDate=(a,b)=>(b.release_date||'0000-00-00').localeCompare(a.release_date||'0000-00-00')||(a.name_short_ko||a.name).localeCompare(b.name_short_ko||b.name,'ko');select.replaceChildren(new Option('상품을 선택해주세요',''));for(const [type,label] of [['pokemon','포켓몬'],['one_piece','원피스']]){const group=document.createElement('optgroup');group.label=label;for(const p of rows.filter(p=>(p.tcg_type||(p.id.startsWith('op_')?'one_piece':'pokemon'))===type).sort(byDate))group.append(new Option(String(p.name_short_ko||p.name).replace(/^\s*(?:포켓몬\s*TCG|원피스\s*카드게임)\s*/i,'').trim(),p.id));if(group.children.length)select.append(group)}if(preset)select.value=preset}catch(e){select.replaceChildren(new Option('상품 목록을 불러오지 못했습니다',''))}}
function openEditor(options={}){if(!token()||!uid()){requestLogin('게시물 등록은 로그인 후 이용할 수 있어요.');return}const presetCategory=String(options.category||''),presetShopId=String(options.shopId||''),presetProductId=String(options.productId||'');const el=modalShell('funyTalkEditor','게시물 등록',`<div class="talk-field"><label>게시판</label><select id="funyPostCategory">${CATS.map(x=>`<option ${x===presetCategory?'selected':''}>${x}</option>`).join('')}</select></div><div class="talk-field" id="funyPostShopField" hidden><label>카드샵</label><select id="funyPostShop"><option value="">카드샵을 불러오는 중...</option></select></div><div class="talk-field" id="funyPostProductField" hidden><label>상품</label><select id="funyPostProduct"><option value="">상품을 불러오는 중...</option></select></div><div class="talk-field"><label>제목</label><input id="funyPostTitle" maxlength="80" placeholder="제목을 입력해주세요"></div><div class="talk-field"><label>내용</label><textarea id="funyPostBody" maxlength="3000" placeholder="함께 나누고 싶은 이야기를 적어주세요"></textarea></div><div class="talk-field"><label>사진 <small>(최대 3장 · 장당 5MB)</small></label><div class="talk-photo-grid" id="funyPhotoGrid"><label class="talk-photo-add" id="funyPostPhotoBtn" for="funyPostPhotos"><span><b class="talk-photo-plus">+</b>사진 추가</span><input class="talk-photo-input" id="funyPostPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div></div><div class="talk-policy">도배 방지를 위해 1분에 1개, 시간당 최대 5개까지 등록할 수 있어요. 카드 거래 게시물은 FUNY PIN 자체 게시판에서 지원하지 않습니다.</div><button class="talk-submit" id="funyPostSubmit" type="button">등록하기</button>`);const categorySelect=el.querySelector('#funyPostCategory'),shopSelect=el.querySelector('#funyPostShop');const productField=el.querySelector('#funyPostProductField'),productSelect=el.querySelector('#funyPostProduct');const syncProduct=()=>{const on=categorySelect.value==='카드깡 후기';productField.hidden=!on;productSelect.required=on;if(!on)productSelect.value=''};categorySelect.onchange=()=>{syncShopField(el,'funyPostCategory','funyPostShopField','funyPostShop');syncProduct()};syncShopField(el,'funyPostCategory','funyPostShopField','funyPostShop');syncProduct();void fillBoxProductOptions(productSelect,presetProductId);void fillShopSelect(shopSelect,presetShopId,false);const input=el.querySelector('#funyPostPhotos'),grid=el.querySelector('#funyPhotoGrid'),photoBtn=el.querySelector('#funyPostPhotoBtn');let files=[];const draw=()=>{grid.querySelectorAll('.talk-photo-item').forEach(x=>x.remove());files.forEach((file,i)=>{const d=document.createElement('div');d.className='talk-photo-item';d.innerHTML='<img alt=""><button type="button" data-i="'+i+'" aria-label="사진 삭제">×</button>';d.querySelector('img').src=URL.createObjectURL(file);grid.insertBefore(d,photoBtn)});photoBtn.style.display=files.length>=3?'none':'flex';grid.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{files.splice(Number(b.dataset.i),1);draw()})};input.onchange=()=>{for(const f of [...input.files]){if(files.length>=3)break;if(!['image/jpeg','image/png','image/webp'].includes(f.type)){alert('JPG, PNG, WebP 이미지만 첨부할 수 있어요.');continue}if(f.size>5*1024*1024){alert('이미지는 장당 5MB 이하만 첨부할 수 있어요.');continue}files.push(f)}draw();input.value=''};el.querySelector('#funyPostSubmit').onclick=async e=>{const btn=e.currentTarget,category=categorySelect.value,shopId=category==='카드샵 후기'?shopSelect.value:'',title=el.querySelector('#funyPostTitle').value.trim(),body=el.querySelector('#funyPostBody').value.trim();if(!title||!body){alert('제목과 내용을 입력해주세요.');return}if(category==='카드샵 후기'&&!shopId){alert('후기를 등록할 카드샵을 선택해주세요.');return}const productId=category==='카드깡 후기'?productSelect.value:null;if(category==='카드깡 후기'&&!productId){alert('후기를 등록할 상품을 선택해주세요.');return}btn.disabled=true;btn.textContent='등록 중…';try{const r=await fetch(SB+'/rest/v1/community_posts',{method:'POST',headers:{...headers(true),Prefer:'return=representation'},body:JSON.stringify({user_id:uid(),author_nickname:'-',category,shop_id:shopId||null,product_id:productId,title,body})}),data=await r.json().catch(()=>[]);if(!r.ok){const msg=String(data.message||'');if(msg.includes('POST_RATE_LIMIT_HOURLY'))throw Error('시간당 최대 5개의 게시물을 등록할 수 있어요.');if(msg.includes('POST_RATE_LIMIT_SHORT'))throw Error('게시물은 1분 간격으로 등록할 수 있어요.');throw Error(msg||'게시물 등록에 실패했습니다.')}const post=Array.isArray(data)?data[0]:data;if(!post?.id)throw Error('게시물 등록 결과를 확인하지 못했습니다.');for(let i=0;i<files.length;i++){const path=await uploadPostImage(files[i],post.id,i);const ir=await fetch(SB+'/rest/v1/community_post_images',{method:'POST',headers:{...headers(true),Prefer:'return=minimal'},body:JSON.stringify({post_id:post.id,user_id:uid(),storage_path:path,sort_order:i})});if(!ir.ok)throw Error('이미지 정보를 저장하지 못했습니다.')}el.remove();if(new URLSearchParams(location.search).get('embedComposer')==='1')parent.postMessage({type:'funy-box-review-saved'},location.origin);reviewShopOptionsLoaded=false;boxFilterLoaded=false;current='전체';document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.cat==='전체'));await refresh();window.scrollTo({top:0,behavior:'smooth'});try{(window.FUNY_TRACK||((n,p)=>window.gtag?.('event',n,p)))('talk_post_create',{category,shop_id:shopId||undefined,has_images:files.length>0,image_count:files.length})}catch(_){}alert('게시물이 등록되었습니다.')}catch(err){alert(err.message||String(err))}finally{btn.disabled=false;btn.textContent='등록하기'}}}
let refreshEpoch=0;
async function refresh(){const request=++refreshEpoch;++binderEpoch;boxFilterLoaded=false;if(!currentPost&&pendingListScroll===null&&feed.querySelector('#talkBinderGrid'))pendingListScroll=window.scrollY||0;feed.innerHTML='<div class="loading">최신 이야기를 불러오는 중...</div>';await loadBlockedOwners();const funy=await loadFuny().catch(()=>[]);if(request!==refreshEpoch)return;mixed=[...funy].sort((a,b)=>new Date(b.publishedAt)-new Date(a.publishedAt));if(current==='카드깡 후기')await loadBoxReviewFilter();const m=location.hash.match(/^#\/post\/([^/?#]+)/);if(m){const x=mixed.find(v=>String(v.id)===decodeURIComponent(m[1])&&v.source==='funy');if(x){if(window.FUNY_WEB_AUTH&&!isAppShell())try{await window.FUNY_WEB_AUTH.init()}catch(_){}if(!uid()||!token()){requestLogin('게시물 상세보기는 로그인 후 이용할 수 있어요.');return}renderAppPostPage(x,false);return}}render()}
if(fab){fab.removeAttribute('href');fab.removeAttribute('target');fab.removeAttribute('rel');fab.removeAttribute('data-funy-link-mode');fab.removeAttribute('data-funy-link-source');fab.setAttribute('role','button');fab.setAttribute('tabindex','0');fab.setAttribute('aria-label','게시물 등록');const full=fab.querySelector('.fab-full'),mini=fab.querySelector('.fab-plus');if(full)full.textContent='+ 게시물 등록';if(mini)mini.textContent='+';fab.onclick=e=>{e.preventDefault();try{(window.FUNY_TRACK||((n,p)=>window.gtag?.('event',n,p)))('floating_action_click',{action_name:'talk_post_create'})}catch(_){}openEditor()}}
let reloadingTalk=false;
async function reloadTalk(){if(reloadingTalk)return;reloadingTalk=true;try{if(currentPost)exitAppPostPage();if(location.hash.startsWith('#/post/'))history.replaceState(null,'',location.pathname+location.search);document.querySelectorAll('.talk-community-modal').forEach(el=>el.remove());document.querySelectorAll('.filters,.popular-sort').forEach(el=>el.classList.remove('is-hidden'));current='전체';popularMode='popular';pendingListScroll=0;rememberedBinderPages=1;window.scrollTo(0,0);rememberTalkList();render();await refresh();window.scrollTo(0,0);}finally{reloadingTalk=false;}}
window.addEventListener('funy:talk-reselect',reloadTalk);
document.querySelector('.portal-bottom-nav a[href="talk.html"]')?.addEventListener('click',e=>{if(currentPost)return;e.preventDefault();e.stopPropagation();void reloadTalk();});
bindFilters();openPendingArtReview();refresh();
const composeParams=new URLSearchParams(location.search);if(composeParams.get('compose')==='box-review'&&composeParams.get('product')){const start=()=>{if(document.getElementById('funyTalkEditor'))return true;if(!uid()||!token())return false;openEditor({category:'카드깡 후기',productId:composeParams.get('product')});return true};if(!start()){setTimeout(start,300);setTimeout(start,900)}}if(composeParams.get('compose')==='shop-review'&&composeParams.get('shop')){const launchCompose=()=>{if(document.getElementById('funyTalkEditor'))return true;if(!uid()||!token())return false;openEditor({category:'카드샵 후기',shopId:composeParams.get('shop')});try{const u=new URL(location.href);u.searchParams.delete('compose');u.searchParams.delete('shop');u.searchParams.delete('lockShop');history.replaceState(history.state,'',u.pathname+(u.searchParams.toString()?'?'+u.searchParams.toString():'')+u.hash)}catch(_){}return true};if(!launchCompose()){if(window.FUNY_WEB_AUTH&&!isAppShell())window.FUNY_WEB_AUTH.init().then(()=>{if(!launchCompose())requestLogin('게시물 등록은 로그인 후 이용할 수 있어요.')}).catch(()=>requestLogin('게시물 등록은 로그인 후 이용할 수 있어요.'));else{setTimeout(launchCompose,250);setTimeout(()=>{if(!launchCompose())requestLogin('게시물 등록은 로그인 후 이용할 수 있어요.')},900)}}}
if(window.FUNY_WEB_AUTH&&!isAppShell()){
  window.FUNY_WEB_AUTH.init().then(()=>refresh()).catch(()=>{});
  window.FUNY_WEB_AUTH.onChange(()=>refresh());
}
})();

window.addEventListener('funy:native-overlay-dismiss',()=>{const overlays=[...document.querySelectorAll('.talk-community-modal')];const top=overlays[overlays.length-1];top?.querySelector('.talk-community-close')?.click();});
new MutationObserver(()=>{const anyOpen=!!document.querySelector('.talk-community-modal'),formOpen=!!document.querySelector('.talk-community-modal[data-funy-single-dim="1"]');document.documentElement.classList.toggle('funy-talk-overlay-open',anyOpen);if(!formOpen){document.documentElement.classList.remove('funy-talk-form-open');try{window.FUNY_WEB_SAFE_AREA_REFRESH?.()}catch(_){}}try{window.__FUNY_TALK_FORM_OVERLAY_SYNC?.(formOpen)}catch(_){}}).observe(document.body,{childList:true,subtree:false});

