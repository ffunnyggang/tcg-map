/* The business-card preview uses the same Korea basemap and public shop view as TCG MAP. */
const STORES = {
  ios: 'https://apps.apple.com/us/app/funy-pin/id6817652126',
  android: 'https://play.google.com/store/apps/details?id=kr.funypin.app'
};
const NAVER_SDK = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=zi1ymjvxt9';
const API = 'https://wdttzpbmqavaqfcbaywj.supabase.co/rest/v1/v_app_shops';
const PUBLIC_KEY = 'sb_publishable__wrSzngSE-JbGnyE7PZX9w_2QaW8bpq';
const SHOP_ID = /^KR-SEO-\d{3}$/;
const CENTER = [37.552, 126.982];
const ZOOM = 11;

export function platform(navigator) {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'web';
}
export function mapLinks(from, shop) {
  const base = new URLSearchParams({country:'KR', from});
  // Native builds accept country/from; exact pin focus is currently supported on the web.
  const app = 'funypin://map?' + base.toString();
  if (SHOP_ID.test(shop || '')) {base.set('focus','shop'); base.set('shopId',shop);}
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

function loadMaps() {
  return new Promise((resolve,reject) => {
    if (window.naver?.maps?.Map) return resolve(window.naver.maps);
    const script = document.createElement('script');
    const timeout = setTimeout(() => done(null),6500);
    const done = maps => {
      clearTimeout(timeout);
      script.onload = script.onerror = null;
      maps?.Map ? resolve(maps) : reject(new Error('map unavailable'));
    };
    script.async = true;
    script.src = NAVER_SDK;
    script.onload = () => done(window.naver?.maps);
    script.onerror = () => done(null);
    document.head.append(script);
  });
}

async function loadShops() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),5500);
  try {
    const query = new URLSearchParams({select:'id,name,latitude,longitude',id:'like.KR-SEO-*',order:'id.asc'});
    const response = await fetch(API+'?'+query,{headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+PUBLIC_KEY},signal:controller.signal,credentials:'omit'});
    if (!response.ok) throw new Error('shops unavailable');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('invalid shops');
    return rows.filter(s => s && SHOP_ID.test(s.id) && typeof s.name === 'string' && s.name.trim() &&
      s.latitude != null && s.longitude != null && Number.isFinite(+s.latitude) && Number.isFinite(+s.longitude));
  } finally {clearTimeout(timer);}
}

function setup(root, from, os) {
  const mapNode = root.querySelector('[data-map]');
  const trigger = root.querySelector('[data-map-trigger]');
  const fallback = root.querySelector('[data-map-fallback]');
  const bubble = root.querySelector('[data-map-bubble]');
  const title = bubble.querySelector('strong');
  const primary = bubble.querySelector('[data-map-open]');
  const secondary = bubble.querySelector('[data-map-web]');
  const close = bubble.querySelector('button');
  let active, chosen, recentPin = 0, stopHandoff;
  const show = (shop, anchor=trigger) => {
    active?.setAttribute('aria-expanded','false');
    active = anchor;
    active.setAttribute('aria-expanded','true');
    chosen = mapLinks(from,shop?.id);
    title.textContent = shop?.name || '퍼니핀 TCG MAP';
    primary.href = chosen.web;
    primary.querySelector('span').textContent = os === 'web' ? '웹 지도 보기' : '앱에서 지도 열기';
    secondary.href = chosen.web;
    secondary.hidden = os === 'web';
    bubble.hidden = false;
    primary.focus({preventScroll:true});
  };
  const dismiss = (restore=false) => {
    bubble.hidden = true;
    active?.setAttribute('aria-expanded','false');
    if (restore) (active?.isConnected && !active.hidden ? active : trigger).focus({preventScroll:true});
    active = null;
  };
  trigger.addEventListener('click',() => bubble.hidden ? show() : dismiss(true));
  close.addEventListener('click',() => dismiss(true));
  fallback.addEventListener('click',() => show(undefined,fallback));
  root.addEventListener('keydown',e => { if (e.key==='Escape' && !bubble.hidden) {e.preventDefault();dismiss(true);} });
  document.addEventListener('click',e => {if (!bubble.hidden && !root.contains(e.target)) dismiss();});
  primary.addEventListener('click',e => {
    if (os === 'web' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    stopHandoff?.();
    stopHandoff = handoff(os,chosen,window,document);
  });
  const showFallback = () => {
    fallback.hidden = false;
    root.dataset.state = 'fallback';
    fallback.textContent = '미리보기를 불러오지 못했어요. TCG MAP을 열어보세요.';
  };
  const shopRequest = loadShops().catch(() => null);
  loadMaps().then(async n => {
    const map = new n.Map(mapNode,{center:new n.LatLng(...CENTER),zoom:ZOOM,minZoom:ZOOM,maxZoom:ZOOM,
      draggable:false,pinchZoom:false,scrollWheel:false,keyboardShortcuts:false,disableDoubleTapZoom:true,
      disableDoubleClickZoom:true,disableTwoFingerTapZoom:true,scaleControl:false,zoomControl:false});
    n.Event.addListener(map,'click',() => {if (Date.now()-recentPin > 180) show();});
    let layer;
    const timeout = setTimeout(() => {if (root.dataset.state === 'loading') showFallback();},6500);
    const setReady = () => {
      // Require at least one loaded basemap tile, not just SDK initialization.
      if (![...mapNode.querySelectorAll('img')].some(img => img.complete && img.naturalWidth>=128 && img.naturalHeight>=128)) return;
      if (root.dataset.state !== 'ready') {
        clearTimeout(timeout);
        root.dataset.state = 'ready';
        fallback.hidden = true;
        layer?.();
      }
    };
    mapNode.addEventListener('load',setReady,true);
    n.Event.addListener(map,'idle',setReady);
    setReady();
    const shops = await shopRequest;
    if (!shops?.length) return;
    const entries = new Map();
    const redraw = () => {
      if (root.dataset.state!=='ready') return;
      const projection = map.getProjection();
      const occupied = [], seen = new Set(), width=mapNode.clientWidth, height=mapNode.clientHeight;
      const candidates = shops.map(shop => {
        const position = new n.LatLng(+shop.latitude,+shop.longitude);
        const pt = projection.fromCoordToOffset(position);
        return {shop,position,pt};
      }).filter(({pt}) => pt && pt.x>=21 && pt.x<=width-21 && pt.y>=40 && pt.y<=height-19 && !(pt.x<115 && pt.y<70))
        .sort((a,b) => Math.hypot(a.pt.x-width/2,a.pt.y-height/2)-Math.hypot(b.pt.x-width/2,b.pt.y-height/2));
      for (const {shop,position,pt} of candidates) {
        if (occupied.some(p=>Math.abs(p.x-pt.x)<42 && Math.abs(p.y-pt.y)<36)) continue;
        occupied.push(pt);
        seen.add(shop.id);
        if (entries.has(shop.id)) {entries.get(shop.id).setMap(map);continue;}
        const button=document.createElement('button');
        button.type='button'; button.className='hub-map-pin';
        button.setAttribute('aria-label',shop.name+' 카드샵');
        button.setAttribute('aria-controls',bubble.id);
        button.setAttribute('aria-expanded','false');
        const mark=document.createElement('span');mark.setAttribute('aria-hidden','true');button.append(mark);
        const select=() => {recentPin=Date.now();show(shop,button);};
        button.addEventListener('click',e=>{e.stopPropagation();select();});
        const marker=new n.Marker({map,position,title:shop.name,icon:{content:button,size:new n.Size(42,42),anchor:new n.Point(21,34)}});
        n.Event.addListener(marker,'click',select);
        entries.set(shop.id,marker);
      }
      for (const [id,marker] of entries) if (!seen.has(id)) marker.setMap(null);
    };
    layer=redraw;
    n.Event.addListener(map,'idle',redraw);
    redraw();
  }).catch(showFallback);
}
const root = typeof document === 'undefined' ? null : document.getElementById('hubLiveMap');
if (root && !document.getElementById('brandHub').hidden) setup(root,new URLSearchParams(location.search).get('from') || 'business-card',platform(navigator));
