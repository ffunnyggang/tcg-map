(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ROOM = 'metamon-20261227';
  const DEFAULT_TITLE = '메타몽천재 가상 라운지';
  const SPAWN = {x:130,y:150};
  const edges = {left:380,right:760,top:290,bottom:530};
  const keyDirections = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
  const vectors = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  const stage={width:1140,height:780};
  const project=({x,y})=>({x:333+.76*x-.43*y,y:130+.27*x+.56*y});
  const unprojectVector=(x,y)=>[(.56*x+.43*y)/.5417,(-.27*x+.76*y)/.5417];
  const obstacles=[[246,87,457,167],[639,90,856,174],[82,363,207,433],[861,350,968,422],[506,369,644,432]];
  const clear=({x,y})=>!obstacles.some(([a,b,c,d])=>x>a-7&&x<c+7&&y>b-7&&y<d+7);
  const bounded=(x,y)=>({x:clamp(x,20,980),y:clamp(y,48,568)});
  let target=null, moving=false, facing='right';
  function walk(dx,dy){
    if(!dx&&!dy)return false;
    const all=bounded(pos.x+dx,pos.y+dy), horizontal=bounded(pos.x+dx,pos.y), vertical=bounded(pos.x,pos.y+dy);
    const next=clear(all)?all:clear(horizontal)&&horizontal.x!==pos.x?horizontal:clear(vertical)?vertical:pos;
    const changed=next.x!==pos.x||next.y!==pos.y;
    const x=.76*(next.x-pos.x)-.43*(next.y-pos.y);
    if(Math.abs(x)>1)facing=x<0?'left':'right';
    pos=next;return changed;
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const cleanText = (value,max,fallback='') => typeof value === 'string' ? value.slice(0,max) || fallback : fallback;
  const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
  const inTable = ({x,y}) => x >= edges.left && x <= edges.right && y >= edges.top && y <= edges.bottom;
  const make = (tag,cls,content) => {const element=document.createElement(tag); if(cls) element.className=cls; if(content!==undefined) element.textContent=content; return element;};
  const list = value => Array.isArray(value) ? value : [];
  let generation=0, client, self, pos={...SPAWN}, members=[], messages=new Map(), playing=false, reportedPos=null, lastChat=0;
  let actionPending=false, syncing=false, lastSync=0, frame=0, then=0, errorSince=0, rosterKey='', viewSerial=0, pickerSerial=0;
  let pages=[], pageIndex=0, viewerUser=null, viewerRevision=null, imageURL=null, sharedBinder=null;
  const held=new Set(), muted=new Set(), actors=new Map();
  const joystick=$('joystick'), knob=$('joystick-knob');
  let dragPointer=null, analog=[0,0];
  function stopJoystick(){
    const id=dragPointer;dragPointer=null;analog=[0,0];
    joystick.dataset.active='false';
    knob.style.setProperty('--joy-x','0px');knob.style.setProperty('--joy-y','0px');
    if(id!==null&&joystick.hasPointerCapture?.(id))joystick.releasePointerCapture(id);
  }
  function updateJoystick(event){
    const rect=joystick.getBoundingClientRect(), radius=rect.width*.31;
    if(!radius)return;
    const dx=event.clientX-(rect.left+rect.width/2),dy=event.clientY-(rect.top+rect.height/2);
    const dist=Math.hypot(dx,dy),limit=Math.min(dist,radius), length=dist||1;
    knob.style.setProperty('--joy-x',dx/length*limit+'px');
    knob.style.setProperty('--joy-y',dy/length*limit+'px');
    const amount=clamp((dist/radius-.13)/.87,0,1);
    analog=[amount*dx/length,amount*dy/length];
  }
  joystick.addEventListener('pointerdown',event=>{
    if(!playing||dragPointer!==null||event.button!==0||$('leave').disabled||$('viewer').open||$('picker').open)return;
    event.preventDefault();dragPointer=event.pointerId;target=null;held.clear();
    joystick.setPointerCapture(event.pointerId);
    joystick.dataset.active='true';updateJoystick(event);
  });
  joystick.addEventListener('pointermove',event=>{if(event.pointerId===dragPointer)updateJoystick(event);});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    joystick.addEventListener(type,event=>{if(event.pointerId===dragPointer)stopJoystick();});
  }
  const status = (message,error=false) => {$('status').textContent=message; $('status').classList.toggle('error',error);};
  const onTable = () => playing && inTable(pos);
  const sharing = () => sharedBinder!==null;
  async function rpc(action,payload={}) {
    if(!client || typeof client.rpc !== 'function') throw Error('라운지에 연결할 수 없어요.');
    const result=await client.rpc('metamon_lounge',{p_room:ROOM,p_action:action,p_payload:payload});
    if(result.error) throw result.error;
    return result.data;
  }
  const errorText = (error,fallback) => {
    const token=String(error?.message||'').toLowerCase();
    if(/rejoin_required|not_joined|not joined|membership_required|join_required|session_expired|expired/.test(token)) return '입장 연결이 끝났어요. 다시 입장해 주세요.';
    if(/outside_window|room_closed|closed|not open/.test(token)) return '지금은 라운지 입장 시간이 아니에요.';
    if(/bad_code|invalid_code|invalid code|wrong.code/.test(token)) return '초대로 받은 입장 코드를 확인해 주세요.';
    if(token.includes('room_full')) return '라운지가 꽉 찼어요. 잠시 후 다시 입장해 주세요.';
    if(token.includes('login_required')) return '퍼니핀 로그인이 필요해요.';
    if(token.includes('access_denied')) return '이 라운지에 입장할 수 없어요.';
    if(token.includes('table_required')) return '트레이딩 존 위에서 다시 시도해 주세요.';
    if(token.includes('bad_message')) return '연락처나 링크 없이 60자 이내로 입력해 주세요.';
    if(/chat_slow_down|rate_limit|too fast|cooldown/.test(token)) return '잠시 기다렸다가 다시 시도해 주세요.';
    return fallback;
  };
  const membershipLost = error => /access_denied|rejoin_required|login_required|not_joined|not joined|membership_required|join_required|session_expired|expired|room_closed/.test(String(error?.message||'').toLowerCase());
  function readState(data,{joining=false}={}) {
    if(!data||!uuid.test(data.self||'')) throw Error('invalid room state');
    self=data.self;
    sharedBinder=uuid.test(data.shared_binder||'')?data.shared_binder:null;
    members=list(data.people).filter(p=>uuid.test(p?.id||'')&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,100).map(p=>({
      id:p.id,name:cleanText(p.name,40,'참가자'),avatar:Number.isInteger(p.avatar)?clamp(p.avatar,0,3):0,
      x:clamp(p.x,0,1000),y:clamp(p.y,0,600),shared:p.shared===true,revision:cleanText(p.binder_revision,130)||null
    }));
    const own=members.find(person=>person.id===self);
    if(own) {reportedPos={x:own.x,y:own.y};if(joining)pos={...reportedPos};}
    messages=new Map(list(data.bubbles).filter(b=>uuid.test(b?.id||'')&&typeof b.body==='string').slice(0,100).map(b=>[b.id,cleanText(b.body,120)]));
    $('room-title').textContent=cleanText(data.room_title,90,DEFAULT_TITLE);
    if(viewerUser&&!members.some(p=>p.id===viewerUser&&p.shared&&inTable(p)&&p.revision===viewerRevision)) closeViewer('공유가 끝났거나 상대가 테이블을 나갔어요.');
    render();
  }
  // Camera only changes presentation. RPC and the trading zone use the unchanged 1000 × 600 coordinates.
  let camera={w:0,h:0};
  const world=$('world'), map=$('map');
  const scenery=[...document.querySelectorAll('.scene-prop')].map(node=>{
    const [x,y,w,h]=node.dataset.bounds.split(',').map(Number);
    const low=project({x,y:y+h}), high=project({x:x+w,y});
    return {node,right:x+w,front:y+h,minX:low.x,maxX:high.x,depth:project({x:x+w/2,y:y+h/2}).y};
  });
  function orderWorld(){
    const people=members.map(person=>{
      const at=person.id===self?pos:person, point=project(at);
      return {node:actors.get(person.id)?.node,at,point,depth:point.y};
    }).filter(person=>person.node);
    const layers=[...scenery,...people].sort((a,b)=>a.depth-b.depth);
    const incoming=new Map(layers.map(layer=>[layer,0])), outgoing=new Map(layers.map(layer=>[layer,[]]));
    for(const person of people)for(const prop of scenery){
      if(person.point.x<prop.minX-19||person.point.x>prop.maxX+19)continue;
      const inFront=person.at.x>prop.right||person.at.y>prop.front;
      const [below,above]=inFront?[prop,person]:[person,prop];
      incoming.set(above,incoming.get(above)+1);
      outgoing.get(below).push(above);
    }
    for(let z=10;layers.length;z++){
      const i=layers.findIndex(layer=>!incoming.get(layer));
      const [layer]=layers.splice(i<0?0:i,1);
      if(layer.node.style.zIndex!==String(z))layer.node.style.zIndex=String(z);
      for(const above of outgoing.get(layer))incoming.set(above,incoming.get(above)-1);
    }
  }
  function positionWorld(){
    if(!playing||!camera.w||!camera.h) return;
    const {w,h}=camera, at=project(pos), scale=Math.max(w/stage.width,h/stage.height,.83);
    const x=clamp(w/2-at.x*scale,Math.min(0,w-stage.width*scale),0);
    const y=clamp(h*.54-at.y*scale,Math.min(0,h-stage.height*scale),0);
    world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  }
  function resizeWorld(){camera={w:map.clientWidth,h:map.clientHeight};positionWorld();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeWorld).observe(map);
  window.addEventListener('resize',resizeWorld);
  map.addEventListener('click',event=>{
    if(!playing||$('leave').disabled||$('viewer').open||$('picker').open||typeof event.clientX!=='number')return;
    const rect=world.getBoundingClientRect(), sc=rect.width/stage.width;
    if(!sc)return;
    const [x,y]=unprojectVector((event.clientX-rect.left)/sc-333,(event.clientY-rect.top)/sc-130);
    if(x<18||x>982||y<44||y>575)return;
    if(clear(bounded(x,y))){target=bounded(x,y);held.clear();}
    map.focus({preventScroll:true});
  });
  const keyboard=navigator.virtualKeyboard;
  if(keyboard?.addEventListener){
    try{keyboard.overlaysContent=true;}catch{/* VisualViewport remains the fallback. */}
    keyboard.addEventListener('geometrychange',()=>fitKeyboard());
  }
  let lockedHeight=0;
  function fitKeyboard(){
    const shell=$('shell'), viewport=window.visualViewport;
    if(!playing||!lockedHeight)return;
    const focused=document.activeElement===$('chat');
    const usable=viewport&&(viewport.scale??1)<1.05;
    const nativeHeight=keyboard?.boundingRect?.height||0;
    const inset=Math.max(0,nativeHeight,usable?lockedHeight-viewport.height:0);
    const open=inset>90;
    const pan=usable&&open?Math.max(0,viewport.offsetTop||0):0;
    shell.style.setProperty('--keyboard-inset',open?inset+'px':'0px');
    shell.style.setProperty('--scene-pan',pan+'px');
    $('game').classList.toggle('typing',open);
    if(!focused&&!open){
      lockedHeight=0;
      shell.style.removeProperty('--scene-height');
      shell.style.removeProperty('--keyboard-inset');
      shell.style.removeProperty('--scene-pan');
    }
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  $('chat').addEventListener('focus',()=>{
    if(!playing)return;
    if(!lockedHeight){
      lockedHeight=$('shell').clientHeight;
      $('shell').style.setProperty('--scene-height',lockedHeight+'px');
    }
    fitKeyboard();
  });
  $('chat').addEventListener('blur',()=>{fitKeyboard();});
  window.addEventListener('orientationchange',()=>{if(playing&&document.activeElement===$('chat'))$('chat').blur();});
  function tablePanel(open){
    $('table-panel').hidden=!open;
    $('table-toggle').setAttribute('aria-expanded',String(open));
    if(!open&&playing)$('table-toggle').focus({preventScroll:true});
  }
  $('table-toggle').addEventListener('click',()=>tablePanel($('table-panel').hidden));
  $('table-close').addEventListener('click',()=>tablePanel(false));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&playing&&!$('table-panel').hidden&&!$('viewer').open&&!$('picker').open){event.preventDefault();tablePanel(false);}
  });
  function drawActor(person) {
    let actor=actors.get(person.id);
    if(!actor) {
      const node=make('div','actor'), sprite=make('span','sprite'),label=make('span','actor-label'),bubble=make('span','bubble');
      const anchor=make('div','bubble-anchor');
      node.setAttribute('aria-hidden','true'); node.append(sprite,label); $('avatars').append(node);
      anchor.append(bubble);$('bubbles').append(anchor);
      actor={node,sprite,label,bubble,anchor}; actors.set(person.id,actor);
    }
    const mine=person.id===self, at=mine?pos:person;
    const screen=project(at);
    actor.node.style.left=screen.x+'px';
    actor.node.style.top=screen.y+'px';
    actor.node.classList.toggle('self',mine);
    actor.anchor.style.left=screen.x+'px';
    actor.anchor.style.top=screen.y+'px';
    actor.anchor.classList.toggle('edge-left',at.x<205);actor.anchor.classList.toggle('edge-right',at.x>795);
    actor.sprite.className='sprite a'+String(person.avatar);
    if(mine){actor.node.classList.toggle('walking',moving);actor.node.classList.toggle('face-left',facing==='left');}
    actor.label.textContent=mine?'나':person.name;
    actor.bubble.textContent=!muted.has(person.id)?messages.get(person.id)||'':'';
    actor.bubble.hidden=!actor.bubble.textContent;
    actor.anchor.hidden=actor.bubble.hidden;
  }
  function render() {
    if(!playing) return;
    positionWorld();
    const found=new Set();
    for(const person of members){found.add(person.id);drawActor(person);}
    for(const [id,actor] of actors){if(!found.has(id)){actor.node.remove();actor.anchor.remove();actors.delete(id);}}
    orderWorld();
    // Keep simultaneous nearby messages readable without shifting players or world coordinates.
    const placed=[];
    for(const person of [...members].sort((a,b)=>Number(b.id===self)-Number(a.id===self)||a.y-b.y)){
      const actor=actors.get(person.id);
      if(!actor||actor.bubble.hidden)continue;
      const at=project(person.id===self?pos:person);
      let lift=0;
      while(lift<216&&placed.some(p=>Math.abs(p.x-at.x)<175&&Math.abs(p.y-(at.y-lift))<66))lift+=72;
      actor.bubble.style.setProperty('--lift',lift+'px');
      actor.anchor.style.zIndex=String(Math.max(1,200-placed.length));
      placed.push({x:at.x,y:at.y-lift});
    }
    const here=onTable(), confirmedHere=here&&reportedPos&&inTable(reportedPos), same=here?members.filter(p=>p.id!==self&&inTable(p)):[];
    $('count').textContent=members.filter(inTable).length+'명';
    $('zone-label').textContent=here?'트레이딩 존 안':'자유 이동 · 보라색 러그';
    if($('table-toggle').dataset.inside!==String(here))$('table-toggle').dataset.inside=String(here);
    $('table-status').textContent=here?(confirmedHere?(same.length?'같은 테이블의 참가자예요.':'테이블에서 다른 참가자를 기다리고 있어요.'):'테이블 입장을 확인하고 있어요.'):'보라색 러그 위로 이동해 주세요.';
    $('chat').disabled=!reportedPos||!!errorSince;
    $('send').disabled=$('chat').disabled||actionPending;
    $('binders').disabled=actionPending;
    $('withdraw').hidden=!sharing();
    $('withdraw').disabled=actionPending;
    if(viewerUser&&!here) closeViewer('테이블을 나가서 보기를 닫았어요.');
    const key=JSON.stringify([!!confirmedHere,same.map(p=>[p.id,p.name,p.shared,muted.has(p.id)])]);
    if(key===rosterKey) return;
    rosterKey=key;
    $('people').replaceChildren();
    for(const person of same){
      const item=make('li'), name=make('span','',person.name);item.append(name);
      if(person.shared){
        const see=make('button','','바인더 보기');
        see.type='button';see.disabled=!confirmedHere;see.addEventListener('click',()=>openViewer(person.id));item.append(see);
      }
      const mute=make('button','',muted.has(person.id)?'말풍선 표시':'말풍선 숨기기');
      mute.type='button';mute.dataset.muteId=person.id;mute.setAttribute('aria-label',person.name+' '+mute.textContent);
      mute.addEventListener('click',()=>{if(!muted.delete(person.id))muted.add(person.id); const id=person.id;render(); const replacement=[...$('people').querySelectorAll('button')].find(b=>b.dataset.muteId===id);replacement?.focus();});
      item.append(mute);$('people').append(item);
    }
  }
  function resetRoom(message,error=false) {
    stopJoystick();generation++; target=null;moving=false;facing='right';self=null; playing=false; sharedBinder=null; actionPending=false; syncing=false; reportedPos=null; held.clear(); actors.clear(); muted.clear(); members=[]; messages.clear(); rosterKey=''; pos={...SPAWN}; errorSince=0; lastChat=0; then=0;
    $('avatars').replaceChildren();$('bubbles').replaceChildren(); $('people').replaceChildren(); $('chat').value=''; $('share-note').textContent=''; $('chat-note').textContent='말풍선은 가까운 사람에게만 잠시 보여요.';
    tablePanel(false);$('shell').classList.remove('playing');$('game').classList.remove('typing');lockedHeight=0;for(const name of ['--keyboard-inset','--scene-height','--scene-pan'])$('shell').style.removeProperty(name);
    $('game').hidden=true; $('leave').hidden=true; $('welcome').hidden=false; $('room-title').textContent=DEFAULT_TITLE;
    $('join-button').disabled=false; $('leave').disabled=false;
    closeViewer(); closePicker();
    if(frame) cancelAnimationFrame(frame); frame=0;
    status(message,error);
  }
  async function authenticate() {
    $('retry').hidden=true; $('login').hidden=true; $('join').hidden=true;
    status('로그인 상태를 확인하고 있어요.');
    const auth=window.FUNY_WEB_AUTH;
    try {
      if(!auth?.init||!auth?.getSession) throw Error();
      await auth.init();
      client=auth.client;
      const session=await auth.getSession();
      if(!session){ $('login').hidden=false; status('퍼니핀 계정으로 로그인한 뒤 입장할 수 있어요.'); return; }
      if(!client?.rpc) throw Error();
      $('join').hidden=false;status('입장 코드와 아바타를 선택해 주세요.');
    } catch { $('retry').hidden=false;status('연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',true); }
  }
  $('login').addEventListener('click',()=>window.FUNY_WEB_AUTH?.goLogin?.(location.href));
  $('retry').addEventListener('click',authenticate);
  $('join').addEventListener('submit',async event=>{
    event.preventDefault(); if($('join-button').disabled||playing) return;
    const code=$('code').value.trim(), avatar=Number(new FormData(event.currentTarget).get('avatar'));
    if(!/^[A-Za-z0-9_-]{16,80}$/.test(code)) {status('입장 코드를 입력해 주세요.',true);return;}
    const version=++generation;
    $('join-button').disabled=true;status('라운지 입장 중이에요.');
    try{
      const data=await rpc('join',{code,avatar});
      if(generation!==version) return;
      playing=true;pos={...SPAWN};readState(data,{joining:true});reportedPos={...pos};
      $('code').value='';$('welcome').hidden=true;$('game').hidden=false;$('leave').hidden=false;$('shell').classList.add('playing');resizeWorld();
      lastSync=performance.now();status('입장했어요. 트레이딩 존에서 만나요!');render();
      $('map').focus({preventScroll:true});
      frame=requestAnimationFrame(tick);
    }catch(error){if(generation===version) {
        resetRoom(errorText(error,'입장하지 못했어요. 연결 상태와 입장 코드를 확인해 주세요.'),true);
        if(String(error?.message||'').toLowerCase().includes('login_required')){$('join').hidden=true;$('login').hidden=false;}
      }}
    finally{if(generation===version)$('join-button').disabled=false;}
  });
  $('leave').addEventListener('click',async()=>{
    if(!playing||$('leave').disabled) return;
    $('leave').disabled=true;held.clear();stopJoystick();
    const version=generation;
    try{await rpc('leave'); if(version===generation){resetRoom('라운지에서 나왔어요.');$('code').focus();}}
    catch(error){if(version===generation){$('leave').disabled=false;status(errorText(error,'아직 나가지 못했어요. 연결을 확인해 주세요.'),true);}}
  });
  async function sync(now) {
    if(!playing||actionPending||syncing||$('leave').disabled||!navigator.onLine) return;
    const changed=!reportedPos||Math.hypot(pos.x-reportedPos.x,pos.y-reportedPos.y)>=2;
    if(now-lastSync<(changed?360:1700)) return;
    const own={x:Math.round(pos.x),y:Math.round(pos.y)}, version=generation;
    syncing=true; lastSync=now;
    try{
      const data=await rpc('sync',own);
      if(version!==generation||!playing||$('leave').disabled) return;
      reportedPos=own;
      readState(data);
      if(errorSince){errorSince=0;status('라운지에 다시 연결됐어요.');render();}
    }catch(error){
      if(version!==generation) return;
      if(membershipLost(error)) {resetRoom(errorText(error,'입장 연결이 끝났어요.'),true);return;}
      if(!errorSince){errorSince=performance.now();status('연결이 끊겼어요. 다시 연결하는 중이에요.',true);closeViewer();render();}
    }finally{if(version===generation)syncing=false;}
  }
  function tick(now) {
    if(!playing) return;
    const dt=then?Math.min(0.05,(now-then)/1000):0;
    then=now;
    const wasMoving=moving;
    moving=false;
    if(!$('leave').disabled&&!$('viewer').open&&!$('picker').open){
      if(held.size){
        target=null;
        const dirs=[...new Set([...held].map(key=>key.split(':').at(-1)))], delta=dirs.reduce(([x,y],dir)=>[x+vectors[dir][0],y+vectors[dir][1]],[0,0]);
        const norm=Math.hypot(...delta)||1;
        const [dx,dy]=unprojectVector(delta[0]*166*dt/norm,delta[1]*166*dt/norm);
        moving=walk(dx,dy);
      }else if(dragPointer!==null){
        const [dx,dy]=unprojectVector(analog[0]*166*dt,analog[1]*166*dt);
        moving=walk(dx,dy);
      }else if(target&&dt){
        const to=project(target), from=project(pos), dist=Math.hypot(to.x-from.x,to.y-from.y);
        const ratio=dist?Math.min(1,166*dt/dist):1;
        moving=walk((target.x-pos.x)*ratio,(target.y-pos.y)*ratio);
        if(!moving||ratio===1)target=null;
      }
    }
    if(moving||wasMoving)render();
    sync(now);
    frame=requestAnimationFrame(tick);
  }
  function motionKey(event) { return keyDirections[event.key] || keyDirections[event.key.toLowerCase()]; }
  window.addEventListener('keydown',event=>{
    const dir=motionKey(event);
    if(!playing||!dir||event.ctrlKey||event.metaKey||event.altKey||$('picker').open||$('viewer').open||event.target?.closest('input,textarea,button,[contenteditable],select,a'))return;
    event.preventDefault();target=null;held.add('key:'+dir);
  });
  window.addEventListener('keyup',event=>{const dir=motionKey(event);if(dir)held.delete('key:'+dir);});
  window.addEventListener('blur',()=>{held.clear();target=null;stopJoystick();});
  window.addEventListener('offline',()=>{if(playing){errorSince=performance.now();status('인터넷이 끊겼어요. 연결되면 자동으로 다시 연결해요.',true);closeViewer();render();}});
  window.addEventListener('online',()=>{if(playing)lastSync=0;});
  document.addEventListener('visibilitychange',()=>{
    held.clear();target=null;stopJoystick();
    if(!document.hidden&&playing){lastSync=0;sync(performance.now());}
  });
  async function roomAction(action,payload) {
    if(!playing||actionPending||$('leave').disabled)return false;
    const version=generation;
    actionPending=true;render();
    try{
      // Drain any poll with older state before sending a change.
      while(syncing&&version===generation)await new Promise(resolve=>setTimeout(resolve,30));
      if(version!==generation||!playing||$('leave').disabled)return false;
      const data=await rpc(action,payload);
      if(version!==generation||!playing||$('leave').disabled)return false;
      readState(data);return true;
    }catch(error){
      if(version!==generation)return false;
      if(membershipLost(error)){resetRoom(errorText(error,'입장 연결이 끝났어요.'),true);return false;}
      throw error;
    }finally{if(version===generation){actionPending=false;render();}}
  }
  $('chat-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const input=$('chat'), body=input.value.trim();
    if(!playing||!reportedPos||errorSince||!body||actionPending)return;
    if(Date.now()-lastChat<2000){$('chat-note').textContent='2초에 한 번씩 보낼 수 있어요.';return;}
    try{
      if(await roomAction('chat',{text:body})){lastChat=Date.now();if(input.value.trim()===body)input.value='';$('chat-note').textContent='보냈어요. 말풍선은 가까운 사람에게만 잠시 보여요.';}
    }catch(error){$('chat-note').textContent=errorText(error,'메시지를 보내지 못했어요. 잠시 후 다시 시도해 주세요.');}
  });
  const closePicker=()=>{pickerSerial++; if($('picker').open)$('picker').close();};
  $('picker').addEventListener('close',()=>{if(!$('picker').open)pickerSerial++;});
  $('binders').addEventListener('click',async()=>{
    if(!playing||$('picker').open)return;
    held.clear();target=null;stopJoystick();
    const rid=++pickerSerial, version=generation;
    $('binder-options').replaceChildren();$('picker-status').textContent='공개 바인더를 불러오는 중이에요.';$('picker').showModal();
    try{
      const data=await rpc('mine');
      if(rid!==pickerSerial||version!==generation||!$('picker').open)return;
      const binders=list(data?.binders).filter(b=>uuid.test(b?.id||'')).slice(0,100);
      if(typeof data?.shared_binder!=='undefined'){sharedBinder=uuid.test(data.shared_binder||'')?data.shared_binder:null; render();}
      $('picker-status').textContent=binders.length?'트레이딩 존의 다른 참가자가 볼 수 있어요.':'공개 중인 바인더가 없어요. 퍼니핀에서 먼저 공개한 뒤 다시 와 주세요.';
      for(const binder of binders){
        const item=make('li'),button=make('button','','공유');
        button.type='button';button.setAttribute('aria-label',cleanText(binder.title,90,'이름 없는 바인더')+' 공유');
        button.addEventListener('click',async()=>{
          if(actionPending)return;
          button.disabled=true;
          try{
            if(await roomAction('share',{binder_id:binder.id})){closePicker();$('share-note').textContent='이 라운지의 테이블에 바인더를 공유했어요.';}
          }catch(error){$('picker-status').textContent=errorText(error,'이 바인더를 공유할 수 없어요. 공개 상태를 확인해 주세요.');}
          finally{button.disabled=false;}
        });
        item.append(make('span','',cleanText(binder.title,90,'이름 없는 바인더')),button);$('binder-options').append(item);
      }
    }catch(error){
      if(rid===pickerSerial&&version===generation&&$('picker').open){if(membershipLost(error))resetRoom(errorText(error,'입장 연결이 끝났어요.'),true);else $('picker-status').textContent=errorText(error,'바인더 목록을 불러오지 못했어요.');}
    }
  });
  $('withdraw').addEventListener('click',async()=>{
    try{if(await roomAction('share',{binder_id:null})) $('share-note').textContent='라운지 공유를 해제했어요.';}
    catch(error){$('share-note').textContent=errorText(error,'공유 해제를 하지 못했어요. 다시 시도해 주세요.');}
  });
  function clearImage(){
    $('page-img').hidden=true;$('page-img').removeAttribute('src');
    if(imageURL){URL.revokeObjectURL(imageURL);imageURL=null;}
  }
  function closeViewer(message){
    viewSerial++;viewerUser=null;pages=[];clearImage();
    if($('viewer').open)$('viewer').close();
    viewerRevision=null;
    if(message&&playing)$('chat-note').textContent=message;
  }
  $('viewer').addEventListener('close',()=>{if(!$('viewer').open){viewSerial++;viewerUser=null;viewerRevision=null;pages=[];clearImage();}});
  for(const button of document.querySelectorAll('[data-close]')){
    button.addEventListener('click',button.dataset.close==='picker'?closePicker:()=>closeViewer());
  }
  function showPageCount(){
    $('page-no').textContent=pages.length?(pageIndex+1)+' / '+pages.length:'';
    $('prev').disabled=pageIndex<=0||!pages.length;$('next').disabled=pageIndex>=pages.length-1;
  }
  function validatePath(path) {
    return typeof path==='string'&&path.length>0&&path.length<600&&!path.startsWith('/')&&!/[\\?#%\x00-\x1F]/.test(path)&&path.split('/').every(token=>token!=='.'&&token!=='..'&&token.length);
  }
  async function loadPage(){
    const page=pages[pageIndex], rid=++viewSerial;
    clearImage();showPageCount();
    if(!page){$('viewer-status').textContent='볼 수 있는 페이지가 없어요.';return;}
    $('viewer-status').textContent='페이지를 불러오는 중이에요.';
    try{
      const {data,error}=await client.storage.from('binders').download(page.path);
      if(rid!==viewSerial||!$('viewer').open)return;
      if(error||!(data instanceof Blob)||!/^image\/(?:avif|webp|jpeg|png|gif|heic|heif)$/i.test(data.type))throw Error();
      imageURL=URL.createObjectURL(data);const img=$('page-img');
      img.alt=(pageIndex+1)+'번째 바인더 페이지';
      img.onerror=()=>{if(viewSerial===rid){clearImage();$('viewer-status').textContent='이 페이지의 이미지를 표시할 수 없어요.';}};
      img.src=imageURL;img.hidden=false;$('viewer-status').textContent='읽기 전용';
    }catch{
      if(rid===viewSerial&&$('viewer').open)$('viewer-status').textContent='이 페이지를 불러올 수 없어요.';
    }
  }
  async function openViewer(id) {
    if(!onTable()||!reportedPos||!inTable(reportedPos)||$('viewer').open)return;
    const peer=members.find(p=>p.id===id&&p.shared&&inTable(p));if(!peer)return;
    const rid=++viewSerial,version=generation;
    held.clear();target=null;stopJoystick();viewerUser=id;viewerRevision=peer.revision;pageIndex=0;pages=[];clearImage();showPageCount();$('viewer-title').textContent='공개 바인더';$('viewer-status').textContent='바인더를 불러오는 중이에요.';$('viewer').showModal();
    try{
      const data=await rpc('view',{user_id:id});
      if(rid!==viewSerial||version!==generation||!$('viewer').open)return;
      pages=list(data?.pages).filter(page=>validatePath(page?.path)).slice(0,100);
      $('viewer-title').textContent=cleanText(data?.title,90,'공개 바인더');
      await loadPage();
    }catch(error){
      if(rid===viewSerial&&version===generation&&$('viewer').open)$('viewer-status').textContent=errorText(error,'현재 바인더를 볼 수 없어요. 공유 상태를 다시 확인해 주세요.');
    }
  }
  $('prev').addEventListener('click',()=>{if(pageIndex>0){pageIndex--;loadPage();}});
  $('next').addEventListener('click',()=>{if(pageIndex<pages.length-1){pageIndex++;loadPage();}});
  authenticate();
})();
