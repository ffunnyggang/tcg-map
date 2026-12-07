import {artText,translateArtMarkup} from './card-art-i18n.mjs?v=20261111-pdf1';
import {adjustMatrix,coversCard,renderManual,IDENTITY_WIDE} from './card-overlay-manual.mjs?v=20261108-cardfit1';
import {drawCutGuide} from './card-art-geometry.mjs?v=20261107-flow3';
// Preview-only blend: exported output and the alignment matrix are unaffected.
export function joinComparisonPreview(art,source,cutRect,compare){
 const g=art.getContext('2d'),x=cutRect.x*16,y=cutRect.y*16,w=cutRect.w*16,h=cutRect.h*16;
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.globalAlpha=compare?.5:1;g.drawImage(source,0,0,1008,1408);g.restore();
 if(!compare){g.fillStyle='#25143655';g.fillRect(x,y,w,h);}return art;
}
// Width is measured on the 1008×1408 card canvas, not in screen CSS pixels.
const projectedWidth=(m,w,h)=>Math.abs(m[0])*w+Math.abs(m[2])*h;
export function pixelZoomMatrix(m,w,h,delta,origin=[504,704],constrain){
 const width=projectedWidth(m,w,h);
 if(!Number.isFinite(width)||width<=Math.abs(delta))return null;
 const scale=(width+delta)/width;
 const candidate=adjustMatrix(m,{scale},...origin);
 const next=constrain?constrain(candidate).matrix:candidate;
 return Math.abs(projectedWidth(next,w,h)-width-delta)<1e-6?next:null;
}
export function reviewMobileAlignment({source,image,cutRect,initial=IDENTITY_WIDE,current,canvas,renderArtwork,canApply,showPreparedArtwork=false,constrainArtwork,zoomStep,zoomOrigin,enablePixelZoom=false}){return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.className='sheet tune-sheet';dialog.setAttribute('aria-labelledby','joinTitle');
 dialog.innerHTML=`<div class="handle"></div><div class="sheet-head"><h2 id="joinTitle">일러스트 연결 맞추기</h2><button data-close class="icon-button" aria-label="연결 조절 닫기">×</button></div><div class="tune-viewport" data-stage><div class="join-image" data-image><button type="button" class="join-compare" data-compare aria-pressed="false">반투명 비교 <span data-state>OFF</span></button></div></div><div class="segmented"><button data-edit="position" aria-pressed="true">위치</button><button data-edit="size" aria-pressed="false">크기</button></div>${enablePixelZoom?'<div data-zoom-modes hidden><div class="segmented" role="group" aria-label="크기 조절 단위"><button type="button" data-zoom-mode="normal" aria-pressed="true">기본</button><button type="button" data-zoom-mode="pixel" aria-pressed="false">1px 미세 조정</button></div></div>':''}<div class="nudge-pad" data-pad></div><p data-status class="small-note" role="status"></p><div class="sheet-actions"><button data-reset class="secondary">기본값 복원</button><button data-apply class="primary">이 위치로 적용</button></div>`;
 translateArtMarkup(dialog);
 document.body.append(dialog);const q=s=>dialog.querySelector(s),view=canvas(1008,1408),g=view.getContext('2d');view.setAttribute('aria-label',artText('원본 영역을 고정한 일러스트 연결 미리보기'));view.style.cssText='width:100%;display:block;touch-action:none';q('[data-image]').prepend(view);const compareButton=q('[data-compare]');compareButton.style.top=`calc(${cutRect.y/88*100}% + 6px)`;compareButton.style.right=`calc(${(63-cutRect.x-cutRect.w)/63*100}% + 6px)`;
 let base=[...(current||initial)],state={scale:1,x:0,y:0},camera={scale:1,x:0,y:0},edit='position',done=false,compare=false,pixelZoom=false,fineButtons=[];const pointers=new Map();const matrix=()=>adjustMatrix(base,state), covers=isCovered=>canApply ? canApply(isCovered) : coversCard(isCovered,image.width,image.height);
 const constrain=()=>{if(constrainArtwork){base=constrainArtwork(matrix()).matrix;state={scale:1,x:0,y:0};}};
 const fineStep=(m,delta)=>{
  const next=pixelZoomMatrix(m,image.width,image.height,delta,zoomOrigin||undefined,constrainArtwork);
  return next&&(!covers(m)||covers(next))?next:null;
 };
 function draw(){g.resetTransform();g.clearRect(0,0,1008,1408);g.translate(504+camera.x,704+camera.y);g.scale(camera.scale,camera.scale);g.translate(-504,-704);const adjusted=matrix();const prepared=renderArtwork ? renderArtwork(adjusted,compare) : renderManual(image,adjusted,canvas);const art=showPreparedArtwork&&!compare ? prepared : joinComparisonPreview(prepared,source,cutRect,compare);g.drawImage(art,0,0);drawCutGuide(g,cutRect,1008,1408,.3/camera.scale);g.resetTransform();const covered=covers(adjusted),limit=covered&&!compare&&constrainArtwork?constrainArtwork(adjusted):null;q('[data-apply]').disabled=!covered;
 for(const [button,delta] of fineButtons)button.disabled=!fineStep(adjusted,delta);
 const status=limit?'바깥 일러스트 '+limit.percent+'%'+(limit.min?' · 인쇄 영역을 채우는 최소 크기예요.':limit.max?' · 원본 창과 인쇄 영역을 유지하는 최대 크기예요.':' · 창 안 원본은 고정돼요.'):covered?(compare?artText('원본과 확장 아트를 반투명으로 겹쳐 보고 있어요. 경계의 그림을 맞춰 주세요.'):showPreparedArtwork?'적용 후 도안과 같은 일러스트예요. 반투명 비교로 원본을 겹쳐 볼 수 있어요.':artText('어두운 영역은 실제 카드가 보이는 부분입니다. 경계의 그림을 맞춰 주세요.')):artText(canApply?'재단 영역에 빈 공간이 없도록 이미지를 키우거나 이동해 주세요.':'빈 공간이 없도록 이미지를 키우거나 이동해 주세요.');
 q('[data-status]').textContent=fineButtons.length?'가로폭 '+projectedWidth(adjusted,image.width,image.height).toFixed(1)+'px · 1px 단위 (도안 기준) · '+status:status;
 }
 compareButton.onclick=()=>{compare=!compare;compareButton.setAttribute('aria-pressed',String(compare));q('[data-state]').textContent=compare?'ON':'OFF';draw();};
 function controls(){
 const pad=q('[data-pad]'),modes=q('[data-zoom-modes]');
 if(modes)modes.hidden=edit!=='size';
 fineButtons=[];pad.replaceChildren();pad.classList.toggle('size-controls',edit==='size');
 if(edit==='size'&&pixelZoom){
  for(const delta of [-1,1]){
   const b=document.createElement('button');b.type='button';b.textContent=delta<0?'축소 −1px':'확대 +1px';
   b.onclick=()=>{const next=fineStep(matrix(),delta);if(next){base=next;state={scale:1,x:0,y:0};}draw();};
   fineButtons.push([b,delta]);pad.append(b);
  }return;
 }
 const opts=edit==='position'?[['←',-1.6,0],['→',1.6,0],['↑',0,-1.6],['↓',0,1.6]]:[[artText('축소 −'),0,0,zoomStep?1/zoomStep:.998],[artText('확대 +'),0,0,zoomStep||1.002]];for(const [label,x,y,buttonScale] of opts){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',({'←':artText('왼쪽'),'→':artText('오른쪽'),'↑':artText('위쪽'),'↓':artText('아래쪽')})[label]||label);b.onclick=()=>{let scale=buttonScale;state.x+=x;state.y+=y;if(scale){if(constrainArtwork){const before=matrix(),scaleOnly=[...before];scaleOnly[0]*=scale;scale=constrainArtwork(scaleOnly).matrix[0]/before[0];if(scale===1)return draw();}if(zoomOrigin){state.x+=(zoomOrigin[0]-504)*(1-scale);state.y+=(zoomOrigin[1]-704)*(1-scale);}state.scale=Math.max(.25,Math.min(4,state.scale*scale));}constrain();draw();};q('[data-pad]').append(b);}}
 dialog.querySelectorAll('[data-zoom-mode]').forEach(b=>b.onclick=()=>{
  pixelZoom=b.dataset.zoomMode==='pixel';dialog.querySelectorAll('[data-zoom-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  controls();draw();
 });
 dialog.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{edit=b.dataset.edit;dialog.querySelectorAll('[data-edit]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));controls();if(enablePixelZoom)draw();});
 const point=e=>{const r=view.getBoundingClientRect();return{x:(e.clientX-r.left)*1008/r.width,y:(e.clientY-r.top)*1408/r.height};};const geometry=()=>{const p=[...pointers.values()];return {mid:p.length===1?p[0]:{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2},distance:p.length>1?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0};};
 view.onpointerdown=e=>{if(pointers.size>=2)return;view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));};view.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const a=geometry();pointers.set(e.pointerId,point(e));const b=geometry();state.x+=(b.mid.x-a.mid.x)/camera.scale;state.y+=(b.mid.y-a.mid.y)/camera.scale;if(a.distance>1&&b.distance>1){const next=Math.max(.25,Math.min(4,state.scale*b.distance/a.distance)),f=next/state.scale,px=(a.mid.x-504-camera.x)/camera.scale,py=(a.mid.y-704-camera.y)/camera.scale;state.x=px-f*(px-state.x);state.y=py-f*(py-state.y);state.scale=next;}constrain();draw();};view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>pointers.delete(e.pointerId);
 q('[data-reset]').onclick=()=>{base=[...initial];state={scale:1,x:0,y:0};camera={scale:1,x:0,y:0};draw();};function finish(value){if(done)return;done=true;dialog.close();dialog.remove();resolve(value);}q('[data-close]').onclick=()=>finish(null);dialog.oncancel=e=>{e.preventDefault();finish(null);};q('[data-apply]').onclick=()=>{const adjusted=matrix();if(covers(adjusted))finish({matrix:adjusted});};controls();draw();dialog.showModal();
});}
