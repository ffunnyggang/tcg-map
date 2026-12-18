import {esc,layouts} from './binder-core.mjs';
export const PURPOSES={collection:'컬렉션',sale:'판매',trade:'교환',both:'판매·교환'};
export const STATUSES={collection:'소장 중',sale:'판매 가능',trade:'교환 희망',both:'판매·교환 가능',done:'거래 완료'};
export const money=n=>Number(n).toLocaleString('ko-KR')+'원';
export const compactMoney=n=>n>=100000&&n%10000===0?(n/10000)+'만원':n>=10000&&n%1000===0?(n/10000)+'만원':money(n);
const defaults=()=>({purpose:'collection',price_public:false});
export class BinderTrade {
 constructor({client,user,binder,showModal,closeModal,loadImages,toast}) {
  Object.assign(this,{client,user,binder,showModal,closeModal,loadImages,toast});
  this.reset();
 }
 reset(){this.settings=defaults();this.cards=new Map();this.publicData={...defaults(),cards:[]};this.showPrices=false;this.editPage=null;this.editSlot=1;}
 key(page,slot){return page+':'+slot;}
 currentEntry(page,slot){
  const entry=this.cards.get(this.key(page.id,slot));
  return entry?.image_path===page.path?entry:null;
 }
 async loadOwner(id){
  this.reset();
  const [s,c]=await Promise.all([
   this.client().from('binder_trade_settings').select('purpose,price_public').eq('binder_id',id).maybeSingle(),
   this.client().from('binder_card_entries').select('*').eq('binder_id',id)
  ]);
  if(s.error)throw s.error;if(c.error)throw c.error;
  if(s.data)this.settings={purpose:s.data.purpose,price_public:!!s.data.price_public};
  for(const entry of c.data||[])this.cards.set(this.key(entry.page_id,entry.slot),entry);
 }
 async saveSettings(){
  const b=this.binder(),uid=this.user();
  if(!b?.id||!uid)return;
  const result=await this.client().from('binder_trade_settings').upsert({
   binder_id:b.id,user_id:uid,purpose:this.settings.purpose,
   price_public:!!this.settings.price_public,updated_at:new Date().toISOString()
  },{onConflict:'binder_id'});
  if(result.error)throw result.error;
 }
 async loadPublic(id){
  this.publicData={...defaults(),cards:[]};this.showPrices=false;
  const result=await this.client().rpc('binder_public_trade',{p_binder:id});
  if(result.error){console.warn('[binder trade] public data unavailable',result.error);return;}
  if(result.data&&typeof result.data==='object'){
   this.publicData={...defaults(),...result.data,cards:Array.isArray(result.data.cards)?result.data.cards:[]};
  }
 }
 purposeControls(){
  return '<fieldset class="binder-trade-purpose"><legend>바인더 이용 목적</legend><div class="binder-trade-choices">'+Object.entries(PURPOSES).map(([value,label])=>
   '<button type="button" data-act="trade-purpose" data-purpose="'+value+'" class="'+(this.settings.purpose===value?'selected':'')+'" aria-pressed="'+(this.settings.purpose===value)+'">'+label+'</button>'
  ).join('')+'</div></fieldset>'+
  '<label class="binder-showcase-toggle"><span class="binder-showcase-copy"><span class="binder-showcase-label">카드 가격 공개</span><small>개별 카드에서 공개한 가격만 표시해요.</small></span><input id="binderTradePricePublic" class="binder-switch-input" type="checkbox" role="switch" aria-label="카드 가격 공개" '+(this.settings.price_public?'checked':'')+'><span class="binder-switch-track" aria-hidden="true"></span></label>';
 }
 pageButton(page){
  if(!page?.path)return '';
  const count=[...this.cards.values()].filter(x=>x.page_id===page.id&&x.image_path===page.path).length;
  return '<button type="button" class="binder-trade-edit" data-act="trade-edit-page" data-page="'+esc(page.id)+'">카드 정보 설정'+(count?' · '+count+'장':'')+'</button>';
 }
 pageGridHTML(page){
  const layout=layouts[this.binder().pockets];if(!layout)return '';
  return '<div class="binder-trade-photo"><img data-path="'+esc(page.path)+'" alt="바인더 사진"><div class="binder-trade-grid" style="--trade-cols:'+layout.cols+';--trade-rows:'+layout.rows+'">'+
   Array.from({length:this.binder().pockets},(_,i)=>{const n=i+1,e=this.currentEntry(page,n);return '<button type="button" data-act="trade-open-card" data-slot="'+n+'" class="'+(e?'filled':'')+'" aria-label="'+n+'번 카드 정보 입력"><span>'+n+'</span></button>';}).join('')+
   '</div></div>';
 }
 openPage(pageId){
  const page=this.binder()?.pages?.find(p=>p.id===pageId&&p.path);
  if(!page)return;
  this.editPage=page.id;
  const number=this.binder().pages.findIndex(p=>p.id===pageId)+1;
  this.showModal('<div class="modal-head"><h2>카드 정보 설정</h2><button type="button" class="icon" data-act="close" aria-label="닫기">×</button></div><p class="hint">'+number+'페이지 · 정보를 입력할 카드를 선택하세요.</p>'+
   this.pageGridHTML(page)+'<p class="hint binder-trade-guide">보라색 번호는 정보를 등록한 카드예요.</p><button type="button" class="btn wide" data-act="close">완료</button>');
  this.loadImages();
 }
 cardPreview(pageId,slot){
  const page=this.publicPages?.find(p=>p.id===pageId&&p.path)||this.binder()?.pages?.find(p=>p.id===pageId&&p.path);
  const pockets=this.publicPockets||this.binder()?.pockets;
  const layout=layouts[pockets];
  if(!page||!layout||!Number.isInteger(slot)||slot<1||slot>pockets)return '';
  const col=((slot-1)%layout.cols)+1,row=Math.floor((slot-1)/layout.cols)+1;
  return '<div class="binder-trade-card-photo" style="aspect-ratio:'+(layout.ratio*layout.rows/layout.cols)+'" role="img" aria-label="'+slot+'번 카드 사진"><img data-path="'+esc(page.path)+'" style="width:'+(layout.cols*100)+'%;height:'+(layout.rows*100)+'%;left:-'+((col-1)*100)+'%;top:-'+((row-1)*100)+'%" alt="" loading="lazy"></div>';
 }
 openSlot(slot){
  const b=this.binder(),page=b?.pages?.find(p=>p.id===this.editPage&&p.path);
  if(!page||!Number.isInteger(slot)||slot<1||slot>b.pockets)return;
  this.editSlot=slot;
  const e=this.currentEntry(page,slot)||{};
  const number=b.pages.findIndex(p=>p.id===page.id)+1;
  this.showModal('<div class="modal-head"><h2>카드 정보</h2><button type="button" class="icon" data-act="trade-back-grid" aria-label="카드 목록으로">×</button></div>'+
   '<p class="hint">'+number+'페이지 · '+slot+'번 카드</p>'+this.cardPreview(page.id,slot)+'<div class="binder-trade-form" id="binderTradeForm">'+
   '<label>희망 가격 (원)<input inputmode="numeric" type="text" id="tradePrice" maxlength="13" placeholder="예: 85000" value="'+(e.price_krw===null||e.price_krw===undefined?'':Number(e.price_krw).toLocaleString('ko-KR'))+'"></label>'+
   '<label class="binder-trade-small-toggle">가격 공개 <input id="tradeVisible" type="checkbox" role="switch" '+(e.price_visible?'checked':'')+'></label>'+
   '<fieldset><legend>거래 상태</legend><div class="binder-trade-choices">'+Object.entries(STATUSES).map(([k,v])=>
    '<label class="binder-trade-status"><input type="radio" name="tradeStatus" value="'+k+'" '+((e.status||'collection')===k?'checked':'')+'><span>'+v+'</span></label>').join('')+'</div></fieldset>'+
   '<label>카드 메모 (선택)<textarea id="tradeNote" maxlength="200" placeholder="카드 상태 또는 거래 참고사항">'+esc(e.note||'')+'</textarea></label>'+
   '<p class="hint">거래 상태와 메모는 공개 바인더에서 보입니다. 희망 가격은 공개 설정에 따라 표시됩니다.</p>'+
   '<div class="binder-trade-actions"><button class="btn" type="button" data-act="trade-back-grid">취소</button><button class="btn primary" type="button" data-act="trade-save-card">저장하기</button><button class="btn" type="button" data-act="trade-save-next">저장 후 다음 →</button></div></div>');
  this.loadImages();
  const priceInput=document.getElementById('tradePrice');if(priceInput)priceInput.addEventListener('input',()=>{const n=priceInput.value.replace(/[^0-9]/g,'').slice(0,10);priceInput.value=n?n.replace(/\B(?=(\d{3})+(?!\d))/g,','):'';});
 }
 async saveCard(next=false){
  const b=this.binder(),uid=this.user(),page=b?.pages?.find(p=>p.id===this.editPage&&p.path);if(!page||!uid)return;
  const raw=document.getElementById('tradePrice')?.value.replace(/[^0-9]/g,'')||'';
  const price=raw===''?null:Number(raw);
  if(price!==null&&(!Number.isSafeInteger(price)||price>1000000000))throw Error('가격은 10억 원 이하로 입력해주세요.');
  const status=document.querySelector('input[name="tradeStatus"]:checked')?.value||'collection';
  const note=(document.getElementById('tradeNote')?.value||'').trim();
  const visible=!!document.getElementById('tradeVisible')?.checked;
  const slot=this.editSlot;
  const entry={binder_id:b.id,user_id:uid,page_id:page.id,image_path:page.path,slot,
   price_krw:price,price_visible:visible,status,note,updated_at:new Date().toISOString()};
  const empty=price===null&&status==='collection'&&!note;
  const q=empty?this.client().from('binder_card_entries').delete().eq('binder_id',b.id).eq('page_id',page.id).eq('slot',slot):
   this.client().from('binder_card_entries').upsert(entry,{onConflict:'binder_id,page_id,slot'});
  const result=await q;if(result.error)throw result.error;
  if(empty)this.cards.delete(this.key(page.id,slot));else this.cards.set(this.key(page.id,slot),entry);
  this.toast('카드 정보를 저장했어요.');
  if(next&&slot<b.pockets)this.openSlot(slot+1);else this.openPage(page.id);
 }
 overlay(page,showPrices){
  if(!page?.path)return '';
  const b=this.publicData,cards=b.cards.filter(c=>c.page_id===page.id&&((showPrices&&c.price_krw!==null&&c.price_krw!==undefined)||c.status!=='collection'||!!c.note));
  const layout=layouts[this.publicPockets];if(!cards.length||!layout)return '';
  return '<div class="binder-trade-overlay" style="--trade-cols:'+layout.cols+';--trade-rows:'+layout.rows+'">'+cards.map(c=>{
   const col=((c.slot-1)%layout.cols)+1,row=Math.floor((c.slot-1)/layout.cols)+1;
   const hasPrice=c.price_krw!==null&&c.price_krw!==undefined;
   const label=showPrices&&hasPrice?compactMoney(c.price_krw):(c.status!=='collection'?STATUSES[c.status]||'정보':'카드 정보');
   return '<button class="binder-trade-marker" type="button" data-act="trade-public-card" data-page="'+esc(c.page_id)+'" data-slot="'+c.slot+'" style="grid-column:'+col+';grid-row:'+row+'" aria-label="'+c.slot+'번 카드 정보"><span>'+esc(label)+'</span></button>';
  }).join('')+'</div>';
 }
 publicHeader(){
  return this.publicData.purpose!=='collection'?'<span class="binder-purpose-badge">'+esc(PURPOSES[this.publicData.purpose]||'컬렉션')+'</span>':'';
 }
 hasPublicPrices(){return this.publicData.cards.some(c=>c.price_krw!==null&&c.price_krw!==undefined);}
 showPublicCard(pageId,slot,commentAction){
  const c=this.publicData.cards.find(x=>x.page_id===pageId&&x.slot===slot);if(!c)return;
  const price=c.price_krw!==null&&c.price_krw!==undefined?'<strong>'+money(c.price_krw)+'</strong>':'<span>가격 비공개</span>';
  this.showModal('<div class="modal-head"><h2>카드 정보</h2><button class="icon" type="button" data-act="close" aria-label="닫기">×</button></div>'+
   '<p class="hint">카드 위치 · '+(this.publicPages.findIndex(p=>p.id===pageId)+1)+'페이지 · '+slot+'번</p>'+this.cardPreview(pageId,slot)+
   '<div class="binder-trade-public-detail"><p>희망 가격</p>'+price+'<p>거래 상태</p><b>'+esc(STATUSES[c.status]||'소장 중')+'</b>'+
   (c.note?'<p>카드 메모</p><div>'+esc(c.note)+'</div>':'')+
   '<small>가격은 바인더 소유자가 입력한 희망 금액입니다. 실제 거래 조건은 당사자와 확인해주세요.</small></div>'+
   '<button class="btn primary wide" type="button" data-act="trade-comment" data-page="'+esc(pageId)+'" data-slot="'+slot+'">이 카드에 댓글 남기기</button>');
  this.loadImages();
 }
}
