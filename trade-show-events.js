/* Beta-only photo wall and event counter. Render only the visitor's own atlas, never a map screenshot. */
(() => {
  'use strict';
  // Supply an event ID only after enabling and checking a public Garapon event.
  // Even with a configured ID, never join automatically or rely on tester privileges.
  const GARAPON_EVENT_ID='';
  const $=id=>document.getElementById(id);
  const element=(tag,cls,label)=>{
    const node=document.createElement(tag);node.className=cls;
    if(label!==undefined)node.textContent=label;
    if(tag==='button')node.type='button';
    return node;
  };
  let revision=0,previewUrl='';
  function reset(){
    revision++;
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl='';
  }
  const valid=token=>revision===token&&$('booth-dialog').open;
  async function image(url){
    const img=new Image();img.src=url;
    await img.decode();return img;
  }
  // Local characters never join the realtime roster or participate in physics.
  function mountCast({openBoard,walkToTrade,canTalk,layout,screenDirection,styleGuide}){
    const guide=$('show-guide'),shuffle=$('show-shuffle'),heart=$('show-heart');
    const trigger=$('show-talk'),picker=$('picker'),booth=$('booth-dialog');
    const deck=shuffle.querySelector('.cast-deck'),panel=$('table-panel');
    let queued=false,byPhoto=false,entered=false,latest=0,lastPeer=0;
    const feedback=element('div','cast-feedback');
    feedback.setAttribute('role','status');feedback.hidden=true;
    const mini=deck.cloneNode(true);mini.setAttribute('aria-hidden','true');
    feedback.append(mini,element('span','','바인더를 공유했어요!'));
    $('picker-status').after(feedback);
    const sprite=trigger.querySelector('.cast-guide-sprite');
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const hover=window.matchMedia('(hover: hover) and (pointer: fine)');
    const walkers=[guide,shuffle,heart].map(node=>{
      const id=node.id.slice(5);
      const patrol=layout.castRoute(id);
      const pet=node.querySelector('.cast-pet');
      const base={x:parseFloat(node.style.left),y:parseFloat(node.style.top)};
      return Object.assign(patrol,{node,pet,id,base,face:1});
    });
    const [host,raccoon,bunny]=walkers;
    let pressed=false,waiting=false,depthTime=0,changed=false,quiet=false;
    const guideNear=pos=>Math.hypot(pos.x-host.at.x,pos.y-host.at.y)<=58;
    const legs=['0%','50%','100%','50%'];
    const rows={down:'0%',right:'33.3333%',up:'66.6667%',left:'100%'};
    trigger.addEventListener('pointerdown',()=>{pressed=true;});
    for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave','blur']){
      trigger.addEventListener(type,()=>{pressed=false;});
    }
    function guidePose(direction,frame){
      if(guide.dataset.direction!==direction){
        guide.dataset.direction=direction;sprite.style.setProperty('--atlas-y',rows[direction]);
      }
      if(host.frame!==frame){
        host.frame=frame;sprite.style.setProperty('--atlas-frame',legs[frame]);
      }
    }
    function place(w){
      const x=w.point.x-w.base.x,y=w.point.y-w.base.y;
      w.node.style.transform='translate(-50%,-100%) translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
    }
    function pose(w,pos){
      const {node,pet,moving,phase}=w;
      node.classList.toggle('cast-walk',moving);
      if(w===host){
        const dir=moving?screenDirection(w.from,w.to):waiting?screenDirection(w.at,pos,guide.dataset.direction):'down';
        guidePose(dir,moving?Math.floor(phase*4):0);
        return;
      }
      if(!moving){
        pet.style.transform='scaleX('+w.face+')';
        node.style.removeProperty('--cast-shadow');
        return;
      }
      // The pets face left in the source art. Flip the body, never the ground shadow.
      const dx=layout.project(w.to).x-layout.project(w.from).x;
      if(Math.abs(dx)>4)w.face=dx>0?-1:1;
      const beat=Math.sin(phase*2*Math.PI);
      const lift=w===bunny?10*Math.sin(phase*Math.PI)**2:3.4*Math.abs(beat);
      const squash=w===bunny?1+.008*lift-.073*Math.max(0,1-lift/2):1+.02*beat;
      pet.style.transform='translateY(-'+lift.toFixed(2)+'px) scale('+w.face+','+squash.toFixed(3)+') rotate('+(beat*3.8).toFixed(2)+'deg)';
      node.style.setProperty('--cast-shadow',String(1-.035*lift));
      if(w===raccoon){
        pet.style.setProperty('--paw-left',(-Math.max(0,beat)*3).toFixed(2)+'px');
        pet.style.setProperty('--paw-right',(-Math.max(0,-beat)*3).toFixed(2)+'px');
      }else{
        pet.style.setProperty('--ear-angle',(-beat*8).toFixed(2)+'deg');
      }
    }
    function home(){
      pressed=waiting=changed=false;depthTime=0;
      for(const w of walkers){
        w.reset();w.face=1;place(w);pose(w,w.at);w.node.classList.remove('cast-behind');
      }
    }
    function fade(pos){
      for(const w of walkers)w.node.classList.toggle('cast-behind',
        Math.abs(pos.x-w.at.x)<27&&Math.abs(pos.y-w.at.y)<28);
    }
    // Reuse the room's clock. No extra RAF, network movement or roster entries.
    function tick(dt,pos){
      if(!entered||document.hidden||!dt)return false;
      if(motion.matches){
        if(quiet)return false;
        quiet=true;home();fade(pos);return true;
      }
      if(quiet){deck.classList.remove('is-shuffling');heart.classList.remove('is-hopping');quiet=false;}
      const near=guideNear(pos);
      waiting=near||(waiting&&Math.hypot(pos.x-host.at.x,pos.y-host.at.y)<69);
      const pinned=pressed||(trigger===document.activeElement&&document.documentElement.classList.contains('keyboard-navigation'))||(hover.matches&&trigger.matches(':hover'));
      for(const w of walkers){
        const hold=w===host?(waiting||pinned||booth.open||$('show-board').open):
          w===raccoon?deck.classList.contains('is-shuffling'):heart.classList.contains('is-hopping');
        const moving=w.moving;
        w.advance(dt,hold);
        if(moving||w.moving){place(w);changed=true;}
        if(moving||w.moving||w===host)pose(w,pos);
      }
      depthTime+=dt;
      // Sort only when needed, never rebuild player UI just for a footstep.
      if(changed&&(depthTime>=.1||near!==guideNear(pos))){
        depthTime=0;changed=false;fade(pos);return true;
      }
      return false;
    }
    deck.addEventListener('animationend',e=>{
      if(e.animationName==='cast-pounce')deck.classList.remove('is-shuffling');
    });
    heart.addEventListener('animationend',e=>{
      if(e.animationName==='cast-hop')heart.classList.remove('is-hopping');
    });
    function restart(node,cls){
      node.classList.remove(cls);
      void node.offsetWidth;
      node.classList.add(cls);
    }
    function arrive(){
      if(entered)return;
      entered=true;home();
      if(!sprite.dataset.atlas)styleGuide(sprite);
      for(const w of [raccoon,bunny])w.pet.style.setProperty('--cast-art','url("'+w.pet.querySelector('img').dataset.castSrc+'")');
      for(const img of document.querySelectorAll('img[data-cast-src]')){
        if(!img.hasAttribute('src'))img.src=img.dataset.castSrc;
      }
      restart(guide,'is-waving');
    }
    function stop(){
      queued=byPhoto=entered=false;lastPeer=0;home();
      clearTimeout(latest);feedback.hidden=true;
      guide.classList.remove('is-waving');heart.classList.remove('is-hopping');
      for(const d of [deck,mini])d.classList.remove('is-shuffling');
    }
    function nearby(pos,inPhoto){
      if(inPhoto&&!byPhoto)restart(heart,'is-hopping');
      byPhoto=inPhoto;
      fade(pos);
    }
    function flush(){
      if(!entered||!queued||picker.open||!panel.hidden||document.hidden)return;
      queued=false;restart(deck,'is-shuffling');
    }
    function shared(){
      if(!entered)return;
      queued=true;
      if(picker.open){
        clearTimeout(latest);feedback.hidden=false;restart(mini,'is-shuffling');
        latest=setTimeout(()=>{feedback.hidden=true;},1900);
      }
      flush();
    }
    function unshared(){
      queued=false;clearTimeout(latest);feedback.hidden=true;
      deck.classList.remove('is-shuffling');
    }
    function peerShared(){
      const now=performance.now();
      if(!entered||document.hidden||picker.open||!panel.hidden||now-lastPeer<2600)return;
      lastPeer=now;restart(deck,'is-shuffling');
    }
    picker.addEventListener('close',()=>{feedback.hidden=true;flush();});
    function talk(){
      if(!entered||!canTalk()||booth.open)return;
      reset();
      $('booth-kicker').textContent='FUNY PIN · 안내';
      $('booth-title').textContent='핀 가이드';
      const wrap=element('section','cast-help');
      const greeting=element('div','cast-welcome');
      greeting.append(element('span','cast-guide-art'),element('p','','어서 오세요! 무엇이 궁금하세요?'));
      wrap.append(greeting);
      const topics=[
        ['게시판','공지사항에서 행사 소식을 확인해요. 판매해요 · 구매해요에서는 사진 1~3장과 제목, 내용, 가격, 카카오톡 오픈채팅 링크를 넣어 글을 쓸 수 있어요.','게시판 열기',openBoard],
        ['바인더 공유','보라색 러그 위에서 트레이딩 존 → 내 바인더 공유를 누르고 보여 줄 바인더만 ON으로 바꿔요. 같은 존에 있는 사람끼리만 볼 수 있어요.','트레이드존으로 이동',walkToTrade]
      ];
      for(const [heading,copy,label,act] of topics){
        const section=element('section','cast-topic');
        const next=element('button','show-button primary',label);
        next.onclick=()=>{booth.close();act();};
        section.append(element('h3','',heading),element('p','',copy),next);
        wrap.append(section);
      }
      $('booth-content').replaceChildren(wrap);
      booth.showModal();booth.scrollTop=0;
    }
    trigger.addEventListener('click',e=>{e.stopPropagation();talk();});
    return {walkers,tick,guideNear,arrive,stop,nearby,shared,unshared,flush,peerShared,talk};
  }
  // Both approved 4:5 templates contain only event artwork. The avatar,
  // optional Hatring and opt-in display name are rendered locally per visitor.
  const photoBackgrounds={light:'./show-photo-light-v1.webp',dark:'./show-photo-dark-v1.webp'};
  const heartPosition={light:[729,1073,226],dark:[754,1072,305]};
  function drawCutout(ctx,img,frame,x,bottom,size,border=0,angle=0){
    const tile=frame===null?img.naturalWidth:img.naturalWidth/3;
    const layer=document.createElement('canvas'),pad=border+6;
    layer.width=layer.height=size+2*pad;
    const d=layer.getContext('2d');
    d.imageSmoothingEnabled=frame===null;
    const draw=(dx=0,dy=0)=>d.drawImage(img,(frame||0)*tile,0,tile,tile,pad+dx,pad+dy,size,size);
    if(border){
      for(let a=0;a<Math.PI*2;a+=.15)draw(Math.cos(a)*border,Math.sin(a)*border);
      d.globalCompositeOperation='source-in';d.fillStyle='#fff';d.fillRect(0,0,layer.width,layer.height);
      d.globalCompositeOperation='source-over';
    }
    draw();
    ctx.save();ctx.translate(x,bottom-size*.43);ctx.rotate(angle);
    if(border){ctx.shadowColor='#3d17694a';ctx.shadowBlur=27;ctx.shadowOffsetY=18;}
    ctx.drawImage(layer,-layer.width/2,-layer.height/2);ctx.restore();
    layer.width=layer.height=1;
  }
  function drawPhotoName(ctx,name,light){
    if(!name)return;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 57px "Noto Sans CJK KR","Apple SD Gothic Neo",system-ui,sans-serif';
    if('letterSpacing' in ctx)ctx.letterSpacing='-1px';
    const fitted=Math.min(700,ctx.measureText(name).width);
    if(light){
      const half=Math.max(216,Math.ceil(fitted/2)+82);
      ctx.translate(540,1144);ctx.rotate(-.048);
      ctx.beginPath();ctx.moveTo(54-half,-54);
      ctx.arc(half-54,0,54,-Math.PI/2,Math.PI/2);
      ctx.arc(54-half,0,54,Math.PI/2,Math.PI*1.5);
      ctx.closePath();ctx.fillStyle='#2b1458';ctx.fill();
      ctx.lineWidth=10;ctx.strokeStyle='white';ctx.stroke();
      for(const x of [50-half,half-50]){
        ctx.beginPath();ctx.moveTo(x,-16);
        for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])ctx.quadraticCurveTo(x,0,x+a*16,b*16);
        ctx.fillStyle='#a6fce5';ctx.fill();
      }
      ctx.fillStyle='#fff';ctx.fillText(name,0,-2,700);
    }else{
      ctx.lineJoin='round';ctx.lineWidth=9;ctx.strokeStyle='#22164a';
      ctx.strokeText(name,540,1161,820);ctx.fillStyle='#fff';ctx.fillText(name,540,1161,820);
    }
    ctx.restore();
  }
  function renderCard(avatar,background,nickname,theme,companion){
    const canvas=document.createElement('canvas'),w=1080,h=1350;
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d'),light=theme==='light';
    ctx.drawImage(background,0,0,w,h);
    if(light)drawCutout(ctx,avatar,1,companion?451:520,1039,companion?736:772,18,-.05);
    else drawCutout(ctx,avatar,0,companion?454:540,1068,759);
    if(light){
      // Lift the sticker heart clear of Hatring's ears in the two-shot.
      ctx.save();ctx.translate(772,companion?741:846);ctx.rotate(.14);
      const rows=['01100110','11111111','11111111','01111110','00111100','00011000'];
      for(const front of [false,true])rows.forEach((row,y)=>[...row].forEach((cell,x)=>{
        if(cell!=='1')return;
        ctx.fillStyle=front?(y<2?'#ff8aca':'#ff43a2'):'#fff';
        const pad=front?0:9;ctx.fillRect(x*15-pad,y*15-pad,16+2*pad,16+2*pad);
      }));
      ctx.fillStyle='#ffe6fd';ctx.fillRect(15,15,15,15);ctx.restore();
    }
    if(companion)drawCutout(ctx,companion,null,...heartPosition[theme],light?8:0);
    drawPhotoName(ctx,nickname,light);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
      canvas.width=canvas.height=1;
      if(blob)resolve(blob);else reject(Error('PNG'));
    },'image/png'));
  }
  function photo(me,getAtlas){
    reset();const token=revision,host=$('booth-content');
    const group=element('div','show-wall'),bar=element('div','show-formats');
    const light=element('button','','밝은버전'),dark=element('button','','다크버전');
    bar.setAttribute('role','group');bar.setAttribute('aria-label','포토월 디자인 선택');
    bar.append(light,dark);
    const picture=element('img','show-picture');picture.alt='내 아바타로 만든 퍼니카드쇼 참석 이미지';picture.hidden=true;
    const check=element('input','');check.type='checkbox';check.checked=false;
    const name=element('label','show-nickname');name.append(check,document.createTextNode('내 닉네임 표시'));name.hidden=!me?.name;
    const together=element('input','');together.type='checkbox';together.checked=false;together.id='show-together';
    const heartOption=element('label','show-nickname cast-choice');
    const icon=element('img','');icon.src=$('show-heart').querySelector('img').dataset.castSrc;icon.alt='';
    heartOption.append(together,icon,document.createTextNode('하트링과 같이 찍기'));
    const options=element('div','cast-photo-options');options.append(heartOption,name);
    const box=element('div','cast-preview');box.append(picture);
    const actions=element('div','show-photo-actions'),save=element('a','show-button','이미지 저장'),share=element('button','show-button','공유하기');
    const hint=element('p','hint','이미지를 만들고 있어요.');hint.setAttribute('role','status');
    actions.append(save,share);actions.hidden=true;
    group.append(bar,box,options,actions,hint);host.replaceChildren(group);
    let theme='light',renderId=0,photoFile;
    const companionChoice={light:false,dark:true};
    const backgrounds=new Map();
    const avatarImage=getAtlas().then(image);
    function loadBackground(style){
      if(!backgrounds.has(style))backgrounds.set(style,image(photoBackgrounds[style]).catch(err=>{
        backgrounds.delete(style);throw err;
      }));
      return backgrounds.get(style);
    }
    async function refresh(hop=false){
      const id=++renderId,style=theme,withHeart=together.checked;
      box.querySelector('.cast-arrival')?.remove();
      const wasSolo=picture.dataset.solo==='true'&&!picture.hidden;
      const jumping=hop===true&&withHeart&&wasSolo&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      light.setAttribute('aria-pressed',String(style==='light'));dark.setAttribute('aria-pressed',String(style==='dark'));
      actions.hidden=true;picture.hidden=!jumping;photoFile=null;save.removeAttribute('href');hint.textContent='이미지를 만들고 있어요.';
      try{
        const [avatar,background]=await Promise.all([avatarImage,loadBackground(style)]);
        if(!valid(token)||renderId!==id)return;
        if(withHeart){
          try{await icon.decode();}catch{
            if(valid(token)&&renderId===id){
              together.checked=false;together.disabled=true;
              await refresh();
              if(valid(token)&&together.disabled)hint.textContent='하트링 이미지를 불러오지 못해 혼자 찍기로 바꿨어요.';
            }
            return;
          }
        }
        if(!valid(token)||renderId!==id)return;
        const blob=await renderCard(avatar,background,check.checked?me.name:'',style,withHeart?icon:null);
        if(!valid(token)||renderId!==id)return;
        if(jumping){
          const guest=element('img','cast-arrival');guest.alt='';guest.src=icon.src;
          const [x,bottom,size]=heartPosition[style];
          guest.style.left=((x-size/2)/1080*100)+'%';
          guest.style.top=((bottom-size*.93)/1350*100)+'%';
          guest.style.width=(size/1080*100)+'%';box.append(guest);
          const bounce=guest.animate?.([{transform:'translate(38%,-30%) scale(.6)',opacity:0},{transform:'translate(16%,-42%) scale(1.05)',opacity:1,offset:.4},{transform:'translate(0,4%) scale(1.03,.94)',offset:.82},{transform:'none',opacity:1}],{duration:440,easing:'ease-out'});
          if(bounce)await bounce.finished.catch(()=>{});
          guest.remove();
        }
        if(!valid(token)||renderId!==id)return;
        if(previewUrl)URL.revokeObjectURL(previewUrl);
        previewUrl=URL.createObjectURL(blob);picture.src=previewUrl;
        picture.dataset.solo=String(!withHeart);picture.alt=withHeart?'내 아바타와 하트링의 퍼니카드쇼 기념사진':'내 아바타로 만든 퍼니카드쇼 참석 이미지';
        const fileName='FUNY-CARD-SHOW-'+style+(withHeart?'-hatring':'')+'.png';
        save.href=previewUrl;save.download=fileName;
        try{photoFile=new File([blob],fileName,{type:'image/png'});
          share.hidden=!(navigator.share&&navigator.canShare?.({files:[photoFile]}));
        }catch{share.hidden=true;}
        picture.hidden=false;actions.hidden=false;
        hint.textContent=withHeart?'하트링과 함께 찍었어요. 다른 참가자는 사진에 담기지 않아요.':'내 아바타만 담겨요. 저장이 안 되면 이미지를 길게 눌러 주세요.';
      }catch{if(valid(token)&&renderId===id)hint.textContent='이미지를 만들지 못했어요. 창을 닫고 다시 시도해 주세요.';}
    }
    function select(style){
      if(theme===style&&picture.src&&!picture.hidden)return;
      theme=style;together.checked=!together.disabled&&companionChoice[theme];
      void refresh();
    }
    light.onclick=()=>select('light');dark.onclick=()=>select('dark');
    check.onchange=()=>void refresh();
    together.onchange=()=>{companionChoice[theme]=together.checked;void refresh(together.checked);};
    share.onclick=async()=>{
      if(!photoFile||!valid(token))return;
      try{await navigator.share({files:[photoFile]});}
      catch(e){if(valid(token)&&e.name!=='AbortError')hint.textContent='이미지를 저장한 뒤 인스타그램에서 올려 주세요.';}
    };
    void refresh();
  }
  async function garapon(client){
    reset();const token=revision,host=$('booth-content');
    const empty=element('div','show-event');
    empty.append(element('strong','','이벤트 준비 중'),element('p','hint','이벤트가 열리면 여기서 갸라폰에 참여할 수 있어요.'));
    host.replaceChildren(empty);
    if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(GARAPON_EVENT_ID))return;
    try{
      const {data,error}=await client.rpc('garapon_get_event_state',{p_event_id:GARAPON_EVENT_ID});
      if(!valid(token)||error||!data?.ok||data.event?.status!=='active'||data.is_tester)return;
      const visit=element('a','show-button','이벤트 보러 가기');
      visit.href='/garapon-event-test.html?event='+encodeURIComponent(GARAPON_EVENT_ID);
      visit.target='_blank';visit.rel='noopener noreferrer';
      empty.replaceChildren(element('strong','',data.event.title||'갸라폰 이벤트'),visit);
    }catch{/* Keep the counter in its unavailable state. */}
  }
  window.FUNY_SHOW_EVENTS={photo,garapon,reset,mountCast};
})();
