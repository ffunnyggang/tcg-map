/* The business-card preview uses the same basemaps and public shop view as TCG MAP. */
const STORES = {
  ios: 'https://apps.apple.com/us/app/funy-pin/id6817652126',
  android: 'https://play.google.com/store/apps/details?id=kr.funypin.app'
};
const NAVER_SDK = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=zi1ymjvxt9';
const API = 'https://wdttzpbmqavaqfcbaywj.supabase.co/rest/v1/v_app_shops';
const PUBLIC_KEY = 'sb_publishable__wrSzngSE-JbGnyE7PZX9w_2QaW8bpq';
const SHOP_ID = /^(KR|JP)-[A-Z]{3}-\d{3}$/;
const GOOGLE_KEY = "AIzaSyDBSPRs1jnfePKN9ZvZuyUWvlreMeAXYmw";
const HOME = {KR:[37.552,126.982,10],JP:[35.698683,139.773148,11]};

export function platform(navigator) {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'web';
}
export function mapLinks(from, shop, country='KR') {
  const base = new URLSearchParams({country:country==='JP'?'JP':'KR', from});
  // Native builds accept country/from; exact pin focus is currently supported on the web.
  const app = 'funypin://map?' + base.toString();
  if (SHOP_ID.test(shop || '') && shop.startsWith(base.get('country')+'-')) {base.set('focus','shop'); base.set('shopId',shop);}
  return {app, web:'/shops.html?' + base.toString(),
    android:app.replace(/^funypin:/,'intent:') + '#Intent;scheme=funypin;package=kr.funypin.app;S.browser_fallback_url=' + encodeURIComponent(STORES.android) + ';end'};
}
export function handoff(os, links, win, doc) {
  if (os === 'android') {win.location.href = links.android; return;}
  if (os !== 'ios') return;
  let timer;
  const stop = () => {
    win.clearTimeout(timer);
    win.removeEventListener('pagehide',stop);
    doc.removeEventListener('visibilitychange',notice);
  };
  const notice = () => { if (doc.hidden) stop(); };
  win.addEventListener('pagehide',stop,{once:true});
  doc.addEventListener('visibilitychange',notice);
  timer = win.setTimeout(() => {stop(); if (!doc.hidden) win.location.replace(STORES.ios);},1500);
  win.location.href = links.app;
  return stop;
}


const scriptJobs = new Map();
function loadScript(url, read, callbackName) {
  const loaded=read();
  if(loaded) return Promise.resolve(loaded);
  if(scriptJobs.has(url)) return scriptJobs.get(url);
  const job=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const timer=setTimeout(()=>finish(null),10000);
    function finish(value){
      clearTimeout(timer);
      if(callbackName) delete window[callbackName];
      script.onload=script.onerror=null;
      if(value)resolve(value);else{script.remove();reject(new Error('지도 서비스 연결 실패'));}
    }
    if(callbackName)window[callbackName]=()=>finish(read());
    else script.onload=()=>finish(read());
    script.async=true;script.src=url;script.onerror=()=>finish(null);
    document.head.append(script);
  });
  scriptJobs.set(url,job);
  job.catch(()=>scriptJobs.delete(url));
  return job;
}
const googleUrl='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(GOOGLE_KEY)+'&v=weekly&language=ko&region=JP&loading=async&callback=funyQrGoogleReady';

export function normalizeShop(s) {
  if(!s || !SHOP_ID.test(s.id) || typeof s.name!=='string' || !s.name.trim()) return null;
  const lat=Number(s.latitude),lng=Number(s.longitude);
  if(s.latitude==null || s.longitude==null || !Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||(!lat&&!lng))return null;
  const region=[s.city,s.area].map(v=>typeof v==='string'?v.trim():'').filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ');
  return {id:s.id,name:s.name.trim(),lat,lng,region,country:s.id.slice(0,2),
    index:[s.name,s.name_en,s.city,s.area,s.city_en,s.area_en,s.nearest_station,s.nearest_station_en,s.address,s.address_en].filter(v=>typeof v==='string').join(' ').normalize('NFKC').toLowerCase()};
}
export async function loadShops(fetcher=fetch) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8500);
  const rows=new Map(), page=100;
  try {
    for(let offset=0;;offset+=page){
      const query=new URLSearchParams({select:'id,name,name_en,latitude,longitude,city,area,city_en,area_en,nearest_station,nearest_station_en,address,address_en',order:'id.asc',offset:String(offset),limit:String(page)});
      const response=await fetcher(API+'?'+query,{headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+PUBLIC_KEY},signal:controller.signal,credentials:'omit'});
      if(!response.ok)throw new Error('카드샵 목록 연결 실패');
      const batch=await response.json();
      if(!Array.isArray(batch))throw new Error('카드샵 목록 응답 오류');
      for(const item of batch){const row=normalizeShop(item);if(row)rows.set(row.id,row);}
      if(batch.length<page) break;
    }
    if(!rows.size)throw new Error('카드샵 데이터 없음');
    return [...rows.values()];
  }finally{clearTimeout(timer);}
}
export function findShops(shops,country,query) {
  const parts=String(query||'').normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return shops.filter(s=>s.country===country && parts.every(part=>s.index.includes(part)));
}
export function groupShops(rows,project,width,height,zoom){
  const cell=zoom<14?50:zoom<18?43:36;
  const buckets=new Map();
  for(const row of rows){
    const p=project(row);
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>width||p.y>height)continue;
    const key=Math.floor(p.x/cell)+':'+Math.floor(p.y/cell);
    const group=buckets.get(key)??{rows:[],x:0,y:0};
    group.rows.push(row);group.x+=p.x;group.y+=p.y;buckets.set(key,group);
  }
  return [...buckets.values()].map(g=>({rows:g.rows,x:g.x/g.rows.length,y:g.y/g.rows.length}));
}
async function provider(country,node,callbacks) {
  const [lat,lng,zoom]=HOME[country];
  const start={lat,lng};
  if(country==='KR'){
    const n=await loadScript(NAVER_SDK,()=>window.naver?.maps?.Map?window.naver.maps:null);
    const pos=({lat,lng})=>new n.LatLng(lat,lng);
    const map=new n.Map(node,{center:pos(start),zoom,minZoom:5,maxZoom:19,scrollWheel:false,draggable:false,pinchZoom:false,keyboardShortcuts:false,scaleControl:false,zoomControl:false});
    const off=[];
    const on=(name,fn)=>off.push(n.Event.addListener(map,name,fn));
    on('click',callbacks.click);
    on('dragstart',callbacks.move);
    on('bounds_changed',callbacks.draw);
    on('idle',callbacks.draw);
    const ready=()=>{
      if([...node.querySelectorAll('img')].some(img=>img.complete&&img.naturalWidth>=128&&img.naturalHeight>=128))callbacks.ready();
    };
    node.addEventListener('load',ready,true);
    on('idle',ready);ready();
    return {project:r=>map.getProjection()?.fromCoordToOffset(pos(r)),zoom:()=>map.getZoom(),setZoom:z=>map.setZoom(Math.min(19,Math.max(5,z))),
      center:r=>map.setCenter(pos(r)), start:()=>{map.setCenter(pos(start));map.setZoom(zoom);},
      fit(rows){ const bounds=new n.LatLngBounds();rows.forEach(r=>bounds.extend(pos(r)));map.fitBounds(bounds,{top:38,right:40,bottom:45,left:40}); },
      enable:b=>map.setOptions({draggable:b,pinchZoom:b,disableDoubleTapZoom:!b,disableDoubleClickZoom:!b,disableTwoFingerTapZoom:!b}),
      resize:()=>{ n.Event.trigger(map,'resize');callbacks.draw(); },
      destroy(){node.removeEventListener('load',ready,true);off.forEach(x=>n.Event.removeListener(x));map.destroy?.();}};
  }
  const g=await loadScript(googleUrl,()=>window.google?.maps?.Map?window.google.maps:null,'funyQrGoogleReady');
  const map=new g.Map(node,{center:start,zoom,minZoom:5,maxZoom:19,disableDefaultUI:true,clickableIcons:false,keyboardShortcuts:false,gestureHandling:'none'});
  const overlay=new g.OverlayView();
  overlay.onAdd=()=>{};
  overlay.draw=callbacks.draw;
  overlay.onRemove=()=>{};
  overlay.setMap(map);
  const projection=()=>overlay.getProjection();
  const off=[map.addListener('click',callbacks.click),map.addListener('dragstart',callbacks.move),
    map.addListener('idle',callbacks.draw),map.addListener('tilesloaded',callbacks.ready)];
  return {project:r=>projection()?.fromLatLngToContainerPixel(new g.LatLng(r.lat,r.lng)),
    zoom:()=>map.getZoom(),setZoom:z=>map.setZoom(Math.min(19,Math.max(5,z))),center:r=>map.setCenter({lat:r.lat,lng:r.lng}),
    start:()=>{map.setCenter(start);map.setZoom(zoom);},
    fit(rows){const bounds=new g.LatLngBounds();rows.forEach(r=>bounds.extend({lat:r.lat,lng:r.lng}));map.fitBounds(bounds,{top:38,right:40,bottom:45,left:40});},
    enable:b=>map.setOptions({gestureHandling:b?'greedy':'none',scrollwheel:false,disableDoubleClickZoom:!b}),
    resize:()=>{g.event.trigger(map,'resize');callbacks.draw();},
    destroy(){off.forEach(x=>x.remove());overlay.setMap(null);g.event.clearInstanceListeners(map);}};
}
function setup(root,from,os){
  const get=s=>root.querySelector(s), mapStage=get('[data-map-stage]'), pins=get('[data-map-pins]'),
    hint=get('[data-map-status]'), query=get('[data-map-query]'), form=get('[data-map-form]'), list=get('[data-map-list]'),
    listToggle=get('[data-map-list-toggle]'), drag=get('[data-map-drag]'), reset=get('[data-map-reset]'),
    overall=get('[data-map-scope]'), trigger=get('[data-map-trigger]'), bubble=get('[data-map-bubble]'),
    title=bubble.querySelector('strong'), primary=bubble.querySelector('[data-map-open]'), secondary=bubble.querySelector('[data-map-web]'),
    bubbleClose=bubble.querySelector('button'), countries=[...root.querySelectorAll('[data-map-country]')];
  const touch=window.matchMedia('(pointer:coarse)').matches;
  let country='KR', map, loadingTicket=0, shops=[], rows=[], loadError=false, ready=false, mapFailed=false, dragActive=!touch,
    listOpen=false, active, chosen, stopHandoff, frame=0, lastPin=0;
  const pinEls=new Map();

  function show(shop,anchor=trigger,moveFocus=true) {
    dismiss(false);
    active=anchor;
    active.setAttribute('aria-expanded','true');
    chosen=mapLinks(from,shop?.id,country);
    title.textContent=shop?.name || '퍼니핀 TCG MAP';
    primary.href=chosen.web;
    primary.querySelector('span').textContent=os==='web'?'웹 지도 보기':'앱에서 지도 열기';
    secondary.href=chosen.web;
    secondary.hidden=os==='web';
    bubble.hidden=false;
    if(moveFocus)primary.focus({preventScroll:true});
  }
  function dismiss(focus=false){
    bubble.hidden=true;
    active?.setAttribute('aria-expanded','false');
    if(focus)(active?.isConnected?active:trigger).focus({preventScroll:true});
    active=null;
  }
  function scheduleDraw(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
  }
  function draw(){
    if(!map||!ready)return;
    const width=pins.clientWidth,height=pins.clientHeight;
    const groups=groupShops(rows,row=>map.project(row),width,height,map.zoom());
    const retained=new Set();
    for(const g of groups){
      const ids=g.rows.map(r=>r.id).sort().join('|');
      retained.add(ids);
      let button=pinEls.get(ids);
      if(!button){
        button=document.createElement('button');button.type='button';button.className='hub-trial-pin'+(g.rows.length>1?' is-cluster':'');
        button.setAttribute('aria-label',g.rows.length>1?'카드샵 '+g.rows.length+'곳 묶음':g.rows[0].name+' 카드샵');
        button.setAttribute('aria-controls',g.rows.length>1?list.id:bubble.id);
        button.setAttribute('aria-expanded','false');
        const span=document.createElement('span');
        span.setAttribute('aria-hidden','true');
        if(g.rows.length>1)span.textContent=String(g.rows.length);
        button.append(span);
        button.addEventListener('click',e=>{
          e.stopPropagation();lastPin=Date.now();
          if(g.rows.length===1){show(g.rows[0],button);return;}
          dismiss();
          const first=g.rows[0], amount=map.zoom();
          const same=g.rows.every(x=>Math.abs(x.lat-first.lat)<0.00001&&Math.abs(x.lng-first.lng)<0.00001);
          if(same||amount>=18){openList(g.rows,true);return;}
          map.center(first);map.setZoom(amount+2);
        });
        pins.append(button);pinEls.set(ids,button);
      }
      button.style.left=Math.max(17,Math.min(width-17,g.x))+'px';
      button.style.top=Math.max(17,Math.min(height-17,g.y))+'px';
    }
    for(const [id,pin] of pinEls)if(!retained.has(id)){if(active===pin)dismiss();pin.remove();pinEls.delete(id);}
  }
  function message(){
    hint.textContent=loadError?'카드샵 목록을 불러오지 못했어요. 전체 지도를 이용해 주세요.':
      mapFailed?'지도를 불러오지 못했어요. 매장 목록은 계속 이용할 수 있어요.':
      !shops.length?'카드샵 목록을 불러오는 중이에요.':
      (country==='KR'?'한국':'일본')+' 카드샵 '+rows.length+'곳'+(query.value.trim()?' 검색됨':' · 멀리서는 핀이 숫자로 묶여요');
  }
  function updateRows(){
    rows=findShops(shops,country,query.value);
    message();scheduleDraw();
    if(listOpen)openList(null,false);
  }
  function openList(group=null,scroll=false){
    listOpen=true;list.hidden=false;listToggle.setAttribute('aria-expanded','true');
    listToggle.textContent='목록 닫기';
    list.replaceChildren();
    const head=document.createElement('p');
    head.className='hub-trial-list-title';
    head.textContent=group?'이 위치의 카드샵 '+group.length+'곳':rows.length?'카드샵 '+rows.length+'곳':'표시할 카드샵이 없어요.';
    list.append(head);
    const items=document.createElement('ul');
    for(const shop of group||rows){
      const li=document.createElement('li'), button=document.createElement('button'), label=document.createElement('strong'), detail=document.createElement('span');
      button.type='button';label.textContent=shop.name;detail.textContent=shop.region||'지도에서 보기';
      button.setAttribute('aria-controls',bubble.id);button.setAttribute('aria-expanded','false');
      button.append(label,detail);li.append(button);items.append(li);
      button.addEventListener('click',()=>{
        if(map&&ready){map.center(shop);map.setZoom(16);}
        show(shop,button);
        mapStage.scrollIntoView({block:'nearest'});
      });
    }
    list.append(items);
    if(scroll){list.scrollIntoView({block:'nearest'});items.querySelector('button')?.focus({preventScroll:true});}
  }
  function closeList(){
    listOpen=false;list.hidden=true;
    listToggle.setAttribute('aria-expanded','false');listToggle.textContent='매장 목록';
  }
  function applyDrag(enabled){
    dragActive=enabled;root.classList.toggle('is-exploring',enabled);
    drag.setAttribute('aria-pressed',String(enabled));drag.textContent=enabled?'이동 종료':'지도 이동';
    map?.enable(enabled);
  }
  function setMapControls(enabled){
    for(const b of [drag,reset,overall,...root.querySelectorAll('[data-map-zoom]')])b.disabled=!enabled;
  }
  async function changeCountry(next){
    const token=++loadingTicket;
    country=next;ready=false;mapFailed=false;setMapControls(false);
    dismiss();closeList();
    countries.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapCountry===country)));
    root.dataset.state='loading';
    query.value='';
    get('[data-map-fallback]').textContent='TCG MAP을 불러오는 중이에요';
    const old=map;map=null;old?.destroy();
    for(const b of pinEls.values())b.remove();
    pinEls.clear();
    const target=document.createElement('div');
    target.className='hub-live-map-canvas';
    target.setAttribute('aria-label',(next==='KR'?'한국':'일본')+' 카드샵 지도');
    mapStage.querySelector('[data-map-host]').replaceChildren(target);
    updateRows();
    const fail=()=>{
      if(token!==loadingTicket||ready)return;
      mapFailed=true;root.dataset.state='fallback';
      get('[data-map-fallback]').textContent='지도 열기';
      message();
    };
    let connected=false, tiles=false, timer;
    const renderReady=()=>{
      if(token!==loadingTicket||!connected||!tiles)return;
      ready=true;mapFailed=false;clearTimeout(timer);root.dataset.state='ready';
      setMapControls(true);message();scheduleDraw();
    };
    timer=setTimeout(fail,12500);
    try{
      const p=await provider(next,target,{draw:scheduleDraw,move:()=>dismiss(),click:()=>{
        if(token===loadingTicket&&ready&&Date.now()-lastPin>140)show(undefined,trigger,false);
      },ready:()=>{tiles=true;renderReady();}});
      if(token!==loadingTicket){clearTimeout(timer);p.destroy();return;}
      map=p;applyDrag(!touch);connected=true;renderReady();
    }catch(_){clearTimeout(timer);fail();}
  }
  countries.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.mapCountry!==country)changeCountry(b.dataset.mapCountry);}));
  form.addEventListener('submit',e=>{
    e.preventDefault();updateRows();
    if(rows.length===1&&ready){map.center(rows[0]);map.setZoom(16);}
    openList(null,false);
  });
  query.addEventListener('input',()=>{dismiss();updateRows();});
  listToggle.addEventListener('click',()=>listOpen?closeList():openList());
  drag.addEventListener('click',()=>applyDrag(!dragActive));
  if(!touch) drag.hidden=true;
  reset.addEventListener('click',()=>{dismiss();map?.start();});
  overall.addEventListener('click',()=>{
    dismiss();
    if(rows.length===1){map?.center(rows[0]);map?.setZoom(16);}
    else if(rows.length)map?.fit(rows);
  });
  for(const b of root.querySelectorAll('[data-map-zoom]'))b.addEventListener('click',()=>{dismiss();if(map)map.setZoom(map.zoom()+Number(b.dataset.mapZoom));});
  trigger.addEventListener('click',()=>bubble.hidden?show():dismiss(true));
  get('[data-map-fallback]').addEventListener('click',()=>show());
  bubbleClose.addEventListener('click',()=>dismiss(true));
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!bubble.hidden){e.preventDefault();dismiss(true);}});
  document.addEventListener('click',e=>{if(!bubble.hidden&&!root.contains(e.target))dismiss();});
  primary.addEventListener('click',e=>{
    if(os==='web'||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();stopHandoff?.();stopHandoff=handoff(os,chosen,window,document);
  });
  if(window.ResizeObserver)new ResizeObserver(()=>map?.resize()).observe(mapStage);
  changeCountry('KR');
  loadShops().then(data=>{shops=data;updateRows();}).catch(()=>{loadError=true;message();});
}
const root=typeof document==='undefined'?null:document.getElementById('hubLiveMap');
if(root&&!document.getElementById('brandHub').hidden) setup(root,new URLSearchParams(location.search).get('from')||'business-card',platform(navigator));
