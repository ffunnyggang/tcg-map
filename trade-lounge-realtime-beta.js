(() => {
  'use strict';
  // Retired invitation URLs must not resume a session even with a cached HTML shell.
  if(/^\/trade-lounge-realtime-beta(?:\.html)?\/?$/i.test(location.pathname)){
    document.title='사용 종료된 링크';
    document.body.textContent='더 이상 사용할 수 없는 링크입니다.';
    return;
  }
  const SHOW_PATH='/funycardshow';
  if(location.pathname===SHOW_PATH+'.html'){
    history.replaceState(history.state,'',SHOW_PATH+location.search+location.hash);
  }
  // Programmatic dialog autofocus must not paint a touch-mode focus ring.
  const setKeyboardNavigation=enabled=>document.documentElement.classList.toggle('keyboard-navigation',enabled);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')setKeyboardNavigation(true);},true);
  document.addEventListener('pointerdown',()=>setKeyboardNavigation(false),true);
  document.addEventListener('touchstart',()=>setKeyboardNavigation(false),{capture:true,passive:true});
  const $ = id => document.getElementById(id);
  const ROOM = 'trade-realtime-beta';
  const DEFAULT_TITLE = '퍼니카드쇼';
  const legacyTitles = new Set(['퍼니핀 트레이드 라운지 · 실시간 베타','퍼니카드쇼 · 실시간 베타']);
  const layout=window.FUNY_SHOW_LAYOUT;
  const {spawn:SPAWN,project,unprojectVector,bounded,clear,toWire,fromWire}=layout;
  const inTable = layout.inTrade;
  const keyDirections = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
  const vectors = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  const stage={width:1460,height:1040};
  let route=[],arrival=false,zoomUntil=0;
  function settleCamera(){
    if(!arrival)return;
    arrival=false;$('show-arrival').hidden=true;
    zoomUntil=performance.now()+(window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:360);
  }
  let target=null, moving=false, facing='down', stride=0;
  function screenDirection(before,after,previous='down'){
    const a=project(before),b=project(after),dx=b.x-a.x,dy=b.y-a.y;
    if(Math.hypot(dx,dy)<.7)return previous;
    const leaningHorizontal=previous==='left'||previous==='right';
    const horizontal=Math.abs(dx)>Math.abs(dy)*(leaningHorizontal?.82:1.22);
    return horizontal?(dx<0?'left':'right'):(dy<0?'up':'down');
  }
  function walk(dx,dy){
    if(!dx&&!dy)return false;
    const all=bounded(pos.x+dx,pos.y+dy), horizontal=bounded(pos.x+dx,pos.y), vertical=bounded(pos.x,pos.y+dy);
    const next=clear(all)?all:clear(horizontal)&&horizontal.x!==pos.x?horizontal:clear(vertical)?vertical:pos;
    const changed=next.x!==pos.x||next.y!==pos.y;
    if(changed){
      settleCamera();
      facing=screenDirection(pos,next,facing);
      const before=project(pos),after=project(next);
      stride=(stride+Math.hypot(after.x-before.x,after.y-before.y))%56;
    }
    pos=next;return changed;
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const cleanText = (value,max,fallback='') => typeof value === 'string' ? value.slice(0,max) || fallback : fallback;
  const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
  const make = (tag,cls,content) => {const element=document.createElement(tag); if(cls) element.className=cls; if(content!==undefined) element.textContent=content; return element;};
  // The original TCG MAP sprite atlases are reused for the four map presets.
  // New modular codes append to, rather than reinterpret, server-side legacy IDs.
  const STOCK=768, CUSTOM=772;
  const presets=['male1','male2','female1','female2'];
  const tabs=['성별','머리','얼굴','의상'];
  const hairSets=[
    [['인디고 스파이크',null,0],['퍼플 볼캡',null,1],['초코 스파이크','#9b624f',0],['민트 스파이크','#4daf9a',0],['실버 볼캡','#a2a5c6',1],['코퍼 볼캡','#d38b67',1]],
    [['로즈 보브',null,0],['라벤더 포니',null,1],['초코 보브','#9a583f',0],['민트 포니','#5bb79d',1],['실버 보브','#a4aaca',0],['코퍼 포니','#dd8764',1]]
  ];
  const faces=[['기본'],['로즈 볼터치'],['둥근 안경'],['따뜻한 얼굴빛']];
  const tops=[['지도 기본',null],['크림','#e8c693'],['민트','#4dc9aa'],['로즈','#e46e97'],['네이비','#5777d5'],['캐러멜','#bd7550']];
  const bottoms=[['지도 기본',null],['슬레이트','#5974a9'],['라벤더','#b47cf0'],['샌드','#bf9666'],['민트','#4da591']];
  // Compact numeric IDs use 3 independent style/color groups of 20.
  const STUDIO=2212, MAX_AVATAR=STUDIO+16000-1;
  const studioNames=[
    ['남자','여자'],
    ['숏 크롭컷','아이비리그컷','가르마','내추럴 펌','볼캡'],
    ['기본','볼터치','둥근 안경','미소','주근깨'],
    ['티셔츠','맨투맨','후디','데님 셔츠','카디건']
  ];
  const palettes=[
    [],
    [['먹색','#4c3e56'],['초콜릿','#805343'],['애쉬','#a8aac2'],['라벤더','#8963c5']],
    [['밝은 톤','#ffe1bf'],['피치 톤','#eeb187'],['웜 톤','#c78660'],['딥 톤','#9b6250']],
    [['바이올렛','#a582de'],['민트','#63c9b3'],['코랄','#e38696'],['네이비','#6681bf']]
  ];
  const packStudio=([sex,h,hc,f,fc,o,oc])=>STUDIO+(((sex*20+h*4+hc)*20+f*4+fc)*20+o*4+oc);
  const unpackStudio=id=>{
    const k=id-STUDIO,h=Math.floor(k/400)%20,f=Math.floor(k/20)%20,o=k%20;
    return [Math.floor(k/8000),Math.floor(h/4),h%4,Math.floor(f/4),f%4,Math.floor(o/4),o%4];
  };
  const fromPrevious=id=>{
    if(id>=STUDIO)return unpackStudio(id);
    if(id>=STOCK&&id<CUSTOM){const i=id-STOCK;return [i>>1,i%2,i%2?3:0,0,0,0,0];}
    const [g,h,f,t]=unpack(id);
    return [g,[0,1,0,2,1,1][h],[0,3,1,2,2,1][h],f===3?0:f,f===3?2:0,0,[0,2,1,2,3,2][t]];
  };
  const mapFrames=new Map(), atlasCache=new Map();
  const tile=88;
  const pack=([sex,hair,face,top,bottom])=>CUSTOM+((((sex*6+hair)*4+face)*6+top)*5+bottom);
  function unpack(code){
    if(code>=CUSTOM){
      const k=code-CUSTOM;
      return [Math.floor(k/720),Math.floor(k/120)%6,Math.floor(k/30)%4,Math.floor(k/5)%6,k%5];
    }
    const style=code%8, coat=Math.floor(code/8)%12, head=Math.floor(code/96);
    return [Number(style>=4),head?head%6:style%4,style===3?2:0,coat%6,0];
  }
  const colorKeys=['hair','face','outfit'];
  const validColor=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
  const cleanColors=value=>Object.fromEntries(colorKeys.filter(key=>validColor(value?.[key])).map(key=>[key,value[key].toLowerCase()]));
  const appearanceKey=(code,colors)=>[code,...colorKeys.map(key=>colors[key]||'')].join(':');
  const parseColor=hex=>hex?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):null;
  // The 844 × 1125 sources have uneven gutters. Measure each sprite, not a 3 × 4 grid.
  const sourceBounds=[
    [[90,28,263,281],[337,28,510,281],[587,28,762,281],
     [86,303,269,549],[337,303,525,548],[582,300,772,548],
     [84,567,256,817],[337,566,509,817],[589,563,761,818],
     [70,845,256,1093],[322,845,509,1093],[587,845,762,1093]],
    [[85,26,267,282],[336,26,515,281],[588,25,768,281],
     [81,300,267,553],[331,300,516,553],[590,300,775,553],
     [82,570,260,820],[338,572,512,820],[586,570,763,819],
     [72,833,261,1093],[331,833,517,1093],[586,833,772,1093]],
    [[67,32,263,288],[323,32,520,288],[585,32,782,288],
     [77,296,261,549],[336,296,515,548],[595,296,778,551],
     [71,563,255,813],[325,563,517,813],[590,564,781,811],
     [71,821,253,1078],[331,821,512,1080],[595,821,776,1078]],
    [[83,26,293,285],[329,26,539,285],[577,26,787,285],
     [57,299,270,553],[311,298,528,551],[569,301,783,551],
     [57,577,252,815],[314,579,511,815],[572,577,768,816],
     [73,841,283,1093],[322,840,536,1093],[580,840,789,1093]],
  ];
  const atlasURL=index=>'./assets/location/'+presets[index]+'.png';
  const canvasFor=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  function loadFrames(index){
    if(mapFrames.has(index))return mapFrames.get(index);
    const pending=new Promise((resolve,reject)=>{
      const img=new Image();
      img.onerror=()=>reject(Error('Image unavailable'));
      img.onload=()=>{try{
        const atlas=canvasFor(tile*3,tile*4),out=atlas.getContext('2d',{willReadFrequently:true}),frames=[];
        out.imageSmoothingEnabled=false;
        const known=img.naturalWidth===844&&img.naturalHeight===1125;
        const bounds=known?sourceBounds[index]:Array.from({length:12},(_,i)=>{
          const c=i%3,r=Math.floor(i/3);
          return [Math.round(c*img.naturalWidth/3),Math.round(r*img.naturalHeight/4),
            Math.round((c+1)*img.naturalWidth/3),Math.round((r+1)*img.naturalHeight/4)];
        });
        // Use one scale for all directions/steps of this avatar. Reserve top space
        // for the native hair as well as the custom silhouette; pin feet to a baseline.
        const longest=Math.max(...bounds.map(b=>b[3]-b[1]));
        const widest=Math.max(...bounds.map(b=>b[2]-b[0]));
        const scale=Math.min((tile-14)/longest,(tile-12)/widest);
        for(let r=0;r<4;r++)for(let c=0;c<3;c++){
          const [x0,y0,x1,y1]=bounds[r*3+c];
          const left=c*tile,y=r*tile,foot=tile-5;
          const w=Math.round((x1-x0)*scale),h=Math.round((y1-y0)*scale);
          const pad=known?2:0, edge=known?1:0;
          const baseX=left+Math.round((tile-w)/2), top=foot-h;
          out.save();out.beginPath();out.rect(left,y,tile,tile);out.clip();
          out.drawImage(img,x0-pad,y0-pad,x1-x0+2*pad,y1-y0+2*pad,
            baseX-edge,y+top-edge,w+2*edge,h+2*edge);
          out.restore();
          frames.push({left,y,top,foot,row:r});
        }
        resolve({data:out.getImageData(0,0,atlas.width,atlas.height),frames});
      }catch(e){reject(e)}};
      img.src=atlasURL(index);
    }).catch(e=>{mapFrames.delete(index);throw e});
    mapFrames.set(index,pending);return pending;
  }
  function spread(rgb,r,g,b,weight){
    const lum=(r*.30+g*.57+b*.13)/255;
    const high=Math.min(1,Math.max(0,(lum-.45)*.83));
    const low=Math.min(1,lum/.52);
    return rgb.map((v,i)=>Math.round(([r,g,b][i])*(1-weight)+(v*low+(255-v)*high)*weight));
  }
  // Existing map presets still use their original sprite sheets.
  function renderFrame(ctx,frame,skinMode,hair,top,bottom,base){
    const px=ctx.getImageData(frame.left,frame.y,tile,tile), p=px.data;
    const isBack=frame.row===2, isFront=frame.row===0;
    const skinXs=[],skinYs=[];
    for(let i=0;i<p.length;i+=4){
      if(p[i+3]<40)continue;
      const x=(i/4)%tile,y=Math.floor(i/4/tile), height=(y-frame.top)/Math.max(1,frame.foot-frame.top);
      const r=p[i],g=p[i+1],b=p[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
      if(hi<57)continue; // keep the original outline and dark folds
      const skin=r>145&&g>80&&r>g+8&&g>b+9&&r-b>32;
      if(!isBack&&skin&&height>.32&&height<.57){skinXs.push(x);skinYs.push(y);}
      let changed=null;
      const hairLimit=isBack?.60:(base===1?.42:base===3?.59:.50);
      if(hair&&height<hairLimit&&!skin&&(hi-lo>21||hi<126)){
        changed=spread(hair,r,g,b,.83);
      }else if(skin&&!isBack&&height>.36&&height<.58){
        if(skinMode===1&&x%3<2)changed=[Math.min(255,r+9),Math.max(0,g-11),Math.max(0,b-6)];
        if(skinMode===3)changed=[Math.max(0,r-21),Math.max(0,g-29),Math.max(0,b-38)];
      }else if(top&&height>=.55&&height<.76&&!skin){
        changed=spread(top,r,g,b,.78);
      }else if(bottom&&height>=.74&&height<.89&&!skin){
        changed=spread(bottom,r,g,b,.79);
      }
      if(changed)[p[i],p[i+1],p[i+2]]=changed;
    }
    ctx.putImageData(px,frame.left,frame.y);
    if(isBack||skinXs.length<20||skinMode!==2)return;
    skinXs.sort((a,b)=>a-b);skinYs.sort((a,b)=>a-b);
    const min=skinXs[Math.floor(skinXs.length*.09)],max=skinXs[Math.floor(skinXs.length*.91)];
    const y=frame.y+skinYs[Math.floor(skinYs.length*(isFront?.29:.33))];
    const cx=frame.left+(min+max)/2,radius=Math.max(2.5,Math.min(4.2,(max-min)*.17));
    const offset=isFront?radius*1.4:0;
    ctx.save();ctx.lineWidth=1.1;ctx.strokeStyle='#372746';ctx.fillStyle='#d0d9ff60';
    for(const x of isFront?[cx-offset,cx+offset]:[cx+(frame.row===1?1.2:-1.2)]){
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.82,0,0,2*Math.PI);ctx.fill();ctx.stroke();
    }
    if(isFront){ctx.beginPath();ctx.moveTo(cx-offset+radius,y);ctx.lineTo(cx+offset-radius,y);ctx.stroke();}
    ctx.restore();
  }
  // Daily look: 88 px tiles; feet stay at y=82, chin at 50. This uses the
  // stored sex / hair / face / clothes indexes, never a flattened costume ID.
  const naturalHair=[['#30283d','#704638','#332b3c','#594039','#342939'],
    ['#684435','#2e273d','#795142','#624237','#644032']];
  const casualTops=['#faf9fc','#a8b494','#474155','#93afdb','#e2c8ac'];
  function swatches(tab,parts){
    if(tab!==1&&tab!==3)return palettes[tab];
    const base=tab===1?naturalHair[parts[0]][parts[1]]:casualTops[parts[5]];
    return [['기본',base],...palettes[tab].slice(1)];
  }
  // Lightweight vector fallback for a missing lookbook asset.
  const studioPaths=new Map();
  function dailyAtlas(kit,colors){
    const [girl,h,hc,face,fc,outfit,oc]=kit;
    const sheet=canvasFor(tile*3,tile*4),c=sheet.getContext('2d');
    const mix=(p,q,k)=>p.map((v,i)=>Math.round(v+(q[i]-v)*k));
    const rgb=p=>'rgb('+p.join(',')+')';
    const ink='#1a1329',ivory='#fffaff',shoeGrey='#c3c2d8',line='#33273e';
    const hair=parseColor(colors.hair||swatches(1,kit)[hc][1]);
    const cloth=parseColor(colors.outfit||swatches(3,kit)[oc][1]);
    const skin=parseColor(colors.face||palettes[2][fc][1]);
    const dark=[21,13,35],light=[255,243,231];
    const tone=(base,k)=>rgb(mix(base,k<0?dark:light,Math.abs(k)));
    const H=tone(hair,.025),D=tone(hair,-.38),B=tone(hair,-.64),L=tone(hair,.13),G=tone(hair,.25);
    const C=rgb(cloth),S=tone(cloth,-.21),K=tone(cloth,-.5),A=tone(cloth,.29);
    const skinBase=rgb(skin),warm=rgb(mix(skin,[205,94,71],.32)),blush=rgb(mix(skin,[245,83,101],.58));
    const jean=['#53588a','#e1c9af','#3d4269','#333041','#4d4656'][outfit];
    const denim=['#34395f','#b49583','#292b4a','#232131','#332d43'][outfit];
    const seam=['#7b81b1','#f7e5cc','#525981','#494356','#706679'][outfit];
    const at=(x,y,dir,fn)=>{c.save();c.translate(x,y);c.scale(dir,1);fn();c.restore()};
    const path=s=>{
      if(!studioPaths.has(s))studioPaths.set(s,new Path2D(s));
      return studioPaths.get(s);
    };
    function draw(s,color,border=ink,width=2){
      const p=path(s);
      if(color){c.fillStyle=color;c.fill(p);}
      if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke(p);}
    }
    const fill=(s,col)=>draw(s,col,null);
    const stroke=(s,col,w=1.5)=>draw(s,null,col,w);
    function rect(x,y,w,z,col){c.fillStyle=col;c.fillRect(x,y,w,z)}
    function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
    // Feet swing about the pelvis. A slight stagger in the idle stance avoids
    // changing the silhouette or the ground contact when the player stops.
    function leg(dir,beat,side){
      const step=beat*dir;
      const x=side?dir*(beat?9:1.5)* (beat||1):dir*5.8;
      const y=side?(step?79:dir>0?82:81):step?(step>0?82:78):dir>0?82:81;
      at(x,y,side?1:dir,()=>{
        c.save();c.translate(0,-4);
        if(side){
          c.rotate(-Math.atan2(x,y-68));c.scale(1,Math.hypot(x,y-68)/13);
        }else c.scale(1,(y-68)/14);
        draw('M-5 -13L5 -13 5.5 -5 4 0H-4L-5 -3Z',jean);
        fill('M-4 -9H4V-6L-2 -4 -2 -1H-4Z',denim);
        rect(1,-7,3,1.5,seam);
        rect(-4,-3,8,2,seam);
        c.restore();
        if(side&&step)c.rotate(step>0?-.29:.54);
        draw(side?'M-5 -5L-3 -6H2L4 -5 8 -4 9 -2 8 0H-5Z':'M-5 -4L-3 -6H2L5 -4 6 -1 4 0H-4L-5 -1Z',ivory);
        fill(side?'M-4 -4H-1V-2H8L7 -1H-4Z':'M-4 -4L-1 -5 -2 -2H5L4 -1H-4Z',shoeGrey);
        rect(-1,-5,3,1,ivory);
      });
    }
    function sleeve(dir,beat,side){
      const tee=outfit===0;
      const swing=side?beat*dir:0;
      const x=side?(dir<0?4:-1):dir*11.4;
      const y=side?52:52+dir*beat;
      at(x,y,side?1:dir,()=>{
        c.rotate(side?swing*.87:-.24+.15*beat*dir);
        // Round cuffs, mitten hands and a single highlight on the thumb.
        draw('M-3 6H3L4 9V12L2 14H-2L-4 12V9Z',skinBase);
        fill('M-3 9L-1 10 -1 12 3 12 2 13H-2L-3 12Z',warm);
        rect(1,9,2,1.5,tone(skin,.38));
        if(tee){
          draw('M-4 -2Q1 -4 4 0L5 5 -4 6Z',C);
          fill('M-3 -1L0 1 -1 4 4 3 4 4 -3 5Z',S);
          stroke('M-3 5L4 4',S,1);
        }else{
          draw('M-4 -2Q1 -4 4 0L5 6 4 9 3.5 10H-4L-5 7Z',C);
          fill('M-4 0L-1 3 -1 7 4 6 3 9H-4Z',S);
          stroke('M1 0L3 3',A,1.6);
          stroke('M-4 7L4 7',K,1.25);
          rect(-3,8,6,1.4,outfit===3?A:S);
        }
      });
    }
    function jacket(side,back){
      c.save();if(side)c.scale(.77,1);
      const open=outfit===3||outfit===4;
      const hem=outfit===2?68:66;
      draw('M-10 61H10L10 70H4L0 69 -4 70H-10Z',jean,denim,1);
      fill('M-9 64H9V67H2L0 70 -2 67H-9Z',denim);
      stroke('M0 67V70',line,1.7);
      draw(outfit===2?'M-7 48Q-15 49 -13 57L-13 65 -11 68H11L13 65 13 57Q15 49 7 48Z':
        'M-6 48Q-12 48 -13 54L-11 59 -12 64 -10 66H10L12 64 11 59 13 54Q12 48 6 48Z',C);
      fill('M-11 55L-7 58 -7 62 -3 64 10 63 9 65H-10Z',S);
      fill('M-10 51L-6 49H7L10 51 6 53 -5 54Z',S);
      stroke('M-5 51Q0 55 5 51',K,1.4);
      if(outfit===1||outfit===2||outfit===4){
        rect(-10,hem-3,20,2,S);stroke(outfit===2?'M-10 65H10':'M-10 63H10',K,1.1);
      }
      if(outfit===0){stroke('M-8 64H7',S,1);stroke('M-7 56L-7 60',A,1.3)}
      if(outfit===1){stroke('M-5 51Q0 57 5 51',S,1.4);stroke('M-7 61L-4 60',S,1.4)}
      if(outfit===2){
        if(back){
          draw('M-12 48Q-16 55 -6 59L0 61 6 59Q15 55 12 48Z',S,ink,1.7);
          stroke('M-9 53Q0 60 9 53',C,2);
        }else if(side){
          draw('M-14 47Q-23 49 -17 56L-11 58 2 51 0 48Z',S);
          stroke('M-15 52L-11 54',A);
        }else{
          draw('M-13 48Q-16 52 -5 55L0 52 5 55Q16 52 13 48Z',S,ink,1.65);
          stroke('M-4 53V59M4 53V58',ink,1.8);
          stroke('M-7 63L-4 60H4L7 63',K,1.15);
        }
      }
      if(open&&!back){
        const denimJacket=outfit===3;
        draw(denimJacket?'M-5 50H5L3 65H-3Z':'M-7 50H7L0 59Z',ivory,K,1.4);
        if(denimJacket){
          draw('M-9 49L-5 56 -2 51 0 50 3 51 5 56 10 49Z',A,K,1.35);
          rect(-9,57,4,4,S);rect(5,57,4,4,S);rect(4,56,5,1.5,K);rect(-9,56,5,1.5,K);
          stroke('M-4 55V65M4 55V65',K,1);
        }else{
          stroke('M-7 50L0 59 7 50M0 59V65',K,1.3);
          dot(0,59,1.15,line);dot(0,63,1.1,line);
          stroke('M-8 60H-5M5 60H8',S,1.5);
        }
      }else if(outfit===3&&back)stroke('M-9 55H9M-6 56V63M6 56V63',S,1.6);
      c.restore();
    }
    function body(side,back,beat,bob){
      if(side){leg(-1,beat,true);leg(1,beat,true);}
      else{leg(-1,beat,false);leg(1,beat,false);}
      at(0,bob,1,()=>{
        if(side)sleeve(-1,beat,true);
        jacket(side,back);
        if(!side)sleeve(-1,beat,false);
        sleeve(1,beat,side);
        if(!side){
          // Blend sleeves into the shoulder seam, not separate cylinders.
          for(const d of [-1,1])at(0,0,d,()=>{
            fill('M6 51L9 50 13 53 11 57 9 59 8 55Z',C);
            stroke('M10 56L10 59',S,1.4);
          });
        }
      });
    }
    function faceLayer(side,back){
      if(back)return;
      at(side?6:0,0,1,()=>{
        if(side)c.scale(.84,1);
        for(const d of side?[-1]:[-1,1]){
          at(17*d,39,d,()=>{
            draw('M-2 -3Q5 -6 5 1Q4 5 -1 5Z',skinBase);
            fill('M0 -1Q3 -2 3 1L0 3Z',warm);
          });
        }
        draw('M-17 32Q-15 23 0 23Q16 23 17 33V40Q17 47 7 49L4 50H-5L-11 48 -15 45 -17 41Z',skinBase);
        fill('M-16 32V41L-14 44 -10 47 -4 49H4L8 48 -4 47 -11 44 -13 40 -13 32Z',warm);
        const eyeY=39;
        for(const dx of side?[9]:[-9,9]){
          at(dx,eyeY,1,()=>{
            if(face===3){
              stroke('M-2 1Q0 -3 2 1',ink,2);
            }else{
              fill('M-2.5 -3L-1 -4H2L2.6 -2V3L1 4H-2L-2.5 2Z',ink);
              rect(-1,1,3,2,'#47334c');rect(-1.5,-3,1.7,1.9,ivory);
              if(girl)stroke('M-3 -3L2 -3 3 -4',ink,1.3);
            }
            if(face===1||girl||face===3){
              rect(-3,4,6,face===1?2.7:1.3,face===1?blush:warm);
            }
            if(face===4){
              rect(-3,4,1,1,'#99544e');rect(0,5,1,1,'#99544e');rect(2,4,1,1,'#99544e');
            }
          });
        }
        if(face===2){
          for(const x of side?[9]:[-9,9]){
            c.beginPath();c.ellipse(x,39,6.2,5.6,0,0,Math.PI*2);c.fillStyle='#cbddfa44';c.fill();
            c.strokeStyle=line;c.lineWidth=1.8;c.stroke();
          }
          stroke(side?'M-7 37L3 38':'M-3 38H3M-18 37H-15M15 37H18',line);
        }
        at(side?15:0,0,1,()=>{
          if(face===3){fill('M-3 44H3Q2 50 -3 44Z','#a64545');rect(-1,46,3,1,'#ff8390')}
          else stroke('M-2 45Q0 47 2 45','#c16652',1.25);
        });
      });
    }
    function longHair(side,back,beat){
      if(!girl)return;
      if(h===4){
        at(side?-12:0,0,1,()=>{
          draw('M-10 16L-11 11 -8 6 -3 4H5L10 8 11 14 9 18Z',H);
          stroke('M-7 10L-3 7 3 7',L,2);
          stroke('M-5 15L0 11 6 10',D,2);
        });
      }
      if(h===3){
        const x=back?0:side?-23:21;
        at(x,36,side?-1:1,()=>{
          c.rotate(beat*.12);
          draw('M-5 3Q5 -4 11 3L14 11 12 17 7 21 0 22 3 18Q-4 18 -5 10Z',H);
          fill('M-4 6L2 11 7 10 5 15 11 15 4 19 1 21 2 18 -4 15Z',D);
          stroke('M5 3Q10 5 10 10',L,2.6);
        });
      }
      if(h>2)return;
      const forms=[
        'M-20 23L-24 37 -26 43 -24 47 -19 46 -17 49 -11 48H14L18 49 21 46 25 46 23 34 19 23Z',
        'M-21 22L-23 36 -23 53 -20 55 -14 53 -10 54H11L16 53 22 55 23 46 21 20Z',
        'M-21 21L-24 36 -23 42 -28 52 -27 57 -24 61 -22 57 -19 60 -15 56 -8 57 2 58 14 56 18 59 21 57 24 61 27 55 24 43 23 33 19 20Z'
      ];
      at(side?-3:0,0,1,()=>{
        if(side)c.scale(.84,1);
        draw(forms[h],D);
        if(h===0)fill('M-20 27L-21 40 -23 44 -20 43 -17 47 -15 39 -11 36 -12 28Z',H);
        if(h===1)stroke('M-19 32L-20 48M18 30L19 50',H,3);
        if(h===2)stroke('M-19 33Q-16 39 -23 52M17 31Q15 38 22 51',H,3.5);
      });
    }
    function crown(side,back){
      // The short crop stops above the brows; the regent exposes the
      // forehead, with a lifted, swept quiff and closely tapered temples.
      if(!girl&&h===0){
        draw('M-20 39L-22 33V24L-20 20 -19 17 -16 17 -14 14 -9 14 -7 12 -2 13 1 11 6 13 11 13 13 15 17 16 17 19 20 20 21 25 21 33 19 39 14 42 -16 42Z',H);
        fill('M-21 25L-16 26 -14 35H14L17 26 20 24V34L17 40 -17 41 -21 32Z',D);
        fill('M-16 20L-13 17 -7 16 -8 19 -2 16 4 16 2 18 11 16 15 20 9 20 6 22 1 20 -4 22 -8 20Z',L);
        if(!back){
          stroke('M-17 29V34M17 29V34',L,2);
          stroke('M-9 18L-7 17M1 16L4 16',G,1.4);
        }
      }else if(!girl&&h===1){
        draw('M-19 39L-20 28 -18 22 -19 20 -16 18 -11 14 -6 14 1 11 10 11 15 13 19 13 19 16 21 18 18 23 20 29 18 40 14 43 -16 42Z',H);
        fill('M-21 24L-12 21Q10 23 20 15L17 24 20 27 19 35 16 40H-17Z',D);
        fill('M-15 21Q-3 12 10 13L6 15 15 14Q8 19 -5 19L-1 17Z',L);
        stroke('M-4 16L2 14H7',G,1.9);
      }else{
        const top=girl?
          'M-22 39L-23 29 -21 22 -18 16 -13 13 -7 11 -2 12 4 10 12 12 18 17 22 24 23 33 20 41 8 47H-9Z':
          h===3?'M-23 41L-24 35 -26 30 -24 26 -25 22 -20 19 -18 14 -14 14 -9 10 -6 11 -2 8 4 10 9 9 14 12 18 13 18 17 23 19 22 23 25 27 23 31 24 36 20 43 8 46H-11Z':
          'M-22 39L-24 29 -23 24 -20 22 -19 17 -14 13 -8 11 -2 12 3 10 10 11 17 15 21 21 23 29 22 39 14 44H-14Z';
        draw(top,H);
        fill('M-21 25L-16 28 -15 32 13 30 20 23 21 34 18 41 8 45H-13L-20 39Z',D);
        fill('M-19 24Q-14 14 -5 14L-2 16 5 13 14 16 18 22 11 19 9 17 0 20 -7 18 -12 21 -14 19Z',L);
        if(h!==4)stroke('M-15 19L-11 16M7 15L11 16',G,1.5);
      }
      if(back){
        if(!girl||h>2){
          fill('M-20 35L-19 40 -15 45 -10 44 -7 47 -1 46 5 47 10 44 14 46 19 40 20 33Z',D);
          stroke('M-19 38L-16 43 -10 43 -6 46 0 45 6 46 11 43 15 44 19 38',ink,2);
        }else{
          fill('M-21 25Q-12 34 0 31L21 24 20 41 14 45 8 40 -3 46 -6 42 -17 45 -20 42Z',H);
          stroke('M-16 28L-17 36M-8 37L-9 42M10 28L12 38',L,2);
        }
        if(h===3&&girl){
          draw('M-6 37Q-10 46 -4 52L-4 57Q10 54 8 43L4 37Z',H);
          stroke('M-4 38H5',B,3);
        }
      }
    }
    function fringe(side){
      if(side){
        // Right profile: keep the eye at x=14 clear, even with full bangs.
        fill('M-18 24Q-22 35 -14 43L-6 45 0 40 3 35 6 39 8 33 15 29 19 32 19 23 12 17 0 15Z',H);
        fill('M-19 27L-14 36 -13 32 -7 41 -3 42 -9 45 -17 41Z',D);
        if(!girl&&h===0){
          fill('M-8 21H19L20 28 16 27 15 29 12 27 11 29 8 28 6 34 0 33Z',H);
          stroke('M-13 30L3 29 6 30',D,2.6);
          stroke('M10 34L15 33',D,1.4);
        }else if(!girl&&h===1){
          fill('M-9 20L0 16 18 15 19 20 14 23 9 23 6 29 4 36 -2 35Z',H);
          stroke('M-10 21Q3 17 16 15',L,3);
          stroke('M-6 25Q8 22 18 20M10 34L16 33',D,1.5);
        }else if(!girl&&h===3){
          draw('M5 21Q16 16 20 22L24 29 21 28 22 34 17 31 15 34 13 30 9 33 4 29',H,D,1.3);
          stroke('M-3 25L3 22 8 24M11 22L16 23',L,2.3);
        }else{
          draw('M3 22Q17 15 21 25L23 33 18 31 17 34 12 29 13 33 9 31 7 36 4 31',H,D,1.1);
          stroke('M0 23L6 20 12 23',L,2.5);
        }
        if(!girl||h>=3){
          draw('M-4 36Q-9 35 -7 41L-4 43 -1 41',skinBase,ink,1.5);
          dot(-4,39,1.4,warm);
        }else{
          fill('M-9 24L1 26 5 35 6 44 1 48 -10 46Z',H);
          stroke('M3 35L5 43 3 46',D);
        }
        return;
      }
      if(!girl&&h===0){
        // Blunt micro-fringe and faded sides.
        fill('M-19 24L-15 22 -8 23 1 21 17 23 19 30 16 36 14 34 13 29 9 30 8 28 4 30 3 28 -1 30 -5 28 -9 30 -10 28 -14 30 -15 36 -18 34Z',H);
        stroke('M-16 35L-14 29 -10 28 -9 30 -5 28 -1 30 3 28 4 30 8 28 9 30 13 29 16 35',B,1.6);
        stroke('M-11 33L-6 32M6 32L11 33',D,1.5);
      }else if(!girl&&h===1){
        // Swept quiff and exposed hairline.
        fill('M-18 24L-14 18 -10 18 5 15 17 15 18 19 14 24 17 28 16 36 13 31 12 24 4 25 -5 22 -10 23 -14 27 -16 35 -19 30Z',H);
        stroke('M-16 35L-14 27 -10 23 -5 22Q12 28 18 18',B,2);
        stroke('M-11 21Q0 16 13 16',L,2.7);
        stroke('M-6 19L1 17 6 17',G,1.5);
        stroke('M-12 33L-7 31M6 31L11 32',D,1.4);
      }else if(!girl&&h===3){
        draw('M-20 21L-14 18 -8 17 -4 19 4 15 17 19 21 24 23 30 19 29 17 39 13 32 8 34 5 31 1 35 -3 30 -8 35 -9 31 -15 34 -16 39 -20 34 -23 31 -20 30Z',H,D,1);
        fill('M-19 25L-12 20 -7 21 -11 23 -15 29 -14 25Z M-6 26Q2 15 8 20L3 21 5 23 0 22Z M10 22L14 23 17 28 14 26Z',L);
        stroke('M-16 36L-14 32 -10 30M-7 33L-4 29M3 33L5 30M10 33L14 30',D,1.5);
      }else if(girl&&h===1){
        draw('M-20 21L-11 16 1 17 15 18 21 22 19 42 16 45 13 30 11 33 8 26 9 34 3 34 0 23 0 35 -6 35 -7 28 -11 35 -14 30 -16 42 -19 45Z',H,D,1.25);
        stroke('M-15 22L-16 27M-6 20L-7 25M5 21L6 26M14 23L15 28',L,2.4);
      }else{
        // Falling curtain fringe; the different lengths sit behind the face.
        const part=girl&&h!==4?-2:0;
        at(part,0,1,()=>{
          fill('M-17 22L-9 16 0 18 9 15 18 21 20 38 14 34 9 33 3 29 0 23 -3 29 -9 33 -13 31 -16 40 -18 34Z',H);
          fill('M-15 24Q-13 18 -5 19L-8 21 -6 21 -14 28Z M4 19L11 18 16 24 9 22 12 26Z',L);
          stroke('M-17 37L-14 32 -10 31M-9 33Q-1 31 0 22Q3 32 12 33L14 32 17 38',B,1.5);
          if(girl){
            fill('M-3 22Q-1 31 4 34L7 34Q1 26 3 19Z',H);
            stroke('M-2 26Q0 34 6 34',D,1.25);
          }
        });
        if(girl)for(const dir of [-1,1])at(0,0,dir,()=>{
          fill('M13 24L18 23 21 28 20 42 18 48 15 43Q18 35 13 24Z',H);
          stroke('M15 32L16 39 15 43',D,1.1);
        });
      }
    }
    function cap(side,back){
      if(girl||h!==4)return;
      draw('M-23 28Q-22 9 -3 9H4Q22 12 23 29L14 31H-14Z','#445279');
      fill('M-21 23Q-18 15 -7 13L-12 18 -15 24Z','#7087ae');
      stroke('M1 11Q-4 16 -3 25M14 15L17 24','#2b3354',1.4);
      if(back)draw('M-7 30V27Q0 19 7 27V30Z',H);
      else if(side)draw('M-9 25Q21 20 29 27L30 30 26 31 14 29 6 31 -10 32Z','#455887');
      else draw('M-22 28Q0 17 22 28L24 32 21 34Q0 25 -21 34L-24 32Z','#536794');
      if(!back)stroke(side?'M3 25Q18 24 24 26':'M-16 27Q-4 23 8 25','#889cca',1.5);
    }
    for(let row=0;row<4;row++)for(let col=0;col<3;col++){
      const side=row===1||row===3,back=row===2,beat=[0,1,-1][col],bob=beat?-1:0;
      c.save();c.beginPath();c.rect(col*tile,row*tile,tile,tile);c.clip();
      c.translate(col*tile+44,row*tile);c.scale(row===3?-1:1,1);
      c.lineCap='round';c.lineJoin='round';
      at(0,bob,1,()=>longHair(side,back,beat));
      body(side,back,beat,bob);
      c.translate(0,bob);c.scale(side?1.01:1.065,1);
      crown(side,back);faceLayer(side,back);
      if(!back)fringe(side);
      cap(side,back);
      c.restore();
    }
    return sheet;
  }
  // The original lookbook heads and outfits share a neck anchor. The atlas has
  // 6 rows of 220x224 heads (front, profile, rear × 2), then 5 rows
  // of 220x120 outfits (front, profile, rear, two independent strides).
  const fittingCache=new Map();
  let lookbook;
  function loadLookbook(){
    if(!lookbook){
      const img=new Image();
      lookbook=new Promise((resolve,reject)=>{
        img.onerror=()=>reject(Error('Wardrobe unavailable'));
        img.onload=()=>img.naturalWidth===1100&&img.naturalHeight===1944?
          resolve(img):reject(Error('Unexpected wardrobe dimensions'));
        img.src='./show-look-parts-v2.webp';
      }).catch(err=>{lookbook=null;throw err;});
    }
    return lookbook;
  }
  // Change material value relative to its local midtone. Ink, highlights,
  // facial details, shoes, jeans and white undershirts retain their own colours.
  function dye(data,i,rgb,value,mid){
    const light=value>mid?(value-mid)/(mid<140?210-mid:Math.max(40,255-mid)):0;
    const dark=Math.min(1,Math.max(0,(value-13)/(mid-13)));
    for(let j=0;j<3;j++){
      const c=rgb[j];
      data[i+j]=light?c+(255-c)*Math.min(.82,light):c*dark+[11,5,25][j]*(1-dark);
    }
  }
  const fabricCache=new Map();
  function lookLayer(texture,kit,colors,row,head){
    const [sex,h,hc,face,fc,o,oc]=kit;
    const idx=head?h:o;
    const tint=head?(colors.hair||hc&&palettes[1][hc][1]):(colors.outfit||oc&&palettes[3][oc][1]);
    const skin=colors.face||fc&&palettes[2][fc][1];
    const key=[head?sex+':'+face:'b',idx,row,tint,skin].join('|');
    if(fabricCache.has(key))return fabricCache.get(key);
    const height=head?224:120, top=head?(2*row+sex)*224:1344+row*120;
    const part=canvasFor(220,height),c=part.getContext('2d',{willReadFrequently:true});
    c.drawImage(texture,idx*220,top,220,height,0,0,220,height);
    if(tint||skin){
      const pixels=c.getImageData(0,0,220,height),data=pixels.data;
      const chosen=parseColor(tint),complexion=parseColor(skin);
      const lightHair=sex?h!==1:h===1||h===3;
      const mid=head?((lightHair?128:68)+(row?9:0)):[250,176,77,157,220][o];
      const hem=[[44,48,51,54,54],[45,50,53,54,55],[46,52,54,55,55],[45,49,50,50,50],[44,49,50,50,50]][row][o];
      const skinMask=new Uint8Array(height*220);
      // Include the one-pixel shaded edge around the skin, but not the
      // chestnut highlights. This also keeps fringe colour out of the eyes.
      for(let j=0;j<skinMask.length;j++){
        const k=j*4;
        if(data[k+3]&&data[k]>212&&data[k]>data[k+1]+12&&data[k+1]>data[k+2]+7){
          skinMask[j]=skinMask[j-1]=skinMask[j+1]=skinMask[j-220]=skinMask[j+220]=1;
        }
      }
      for(let y=0;y<height;y++)for(let x=0;x<220;x++){
        const i=4*(220*y+x);
        if(!data[i+3])continue;
        const r=data[i],g=data[i+1],b=data[i+2],v=(r+2*g+b)/4,dx=x-110,dy=y-(head?160:12);
        if(v<20)continue;
        const warm=r>186&&r>g+10&&g>b+6;
        if(head){
          const short=!sex&&h<2;
          const cheek=row===0?dy>=-77&&Math.abs(dx)<(short?65:63):
            row===1?dy>=-76&&dx>-40:dy>=-36&&(Math.abs(dx)>36||short&&dy>=-9);
          if(cheek&&(skinMask[i/4]||warm&&r>215)){
            if(r<g+6||g<=b+3||r<84)continue;
            if(complexion&&!(row===0&&Math.abs(dx)<10&&dy>-20&&dy<-8&&g<171))dye(data,i,complexion,v,224);
            continue;
          }
          if(row===2&&dy>=-6&&Math.abs(dx)<35&&!sex)continue;
          if(row===1&&dy>=-8&&dx>-29&&dx<15)continue;
          if(!chosen||v>200||(!sex&&h===4&&b>r+26))continue;
          if(row===0&&dy>-49&&dy<-15&&Math.abs(Math.abs(dx)-22)<9&&v<53)continue;
          if(row===1&&dy>-50&&dy<-16&&Math.abs(dx-33)<10&&v<53)continue;
        }else{
          const reach=row===1?(dx<-12||dx>32):Math.abs(dx)>(row>=3?31:33);
          const wrist=[31,29,30,20,16][row];
          const hand=reach&&(o!==4?dy>17:dy>wrist&&(row<3||Math.abs(dx)>38));
          if((hand||dy<7&&Math.abs(dx)<15&&row!==2)&&warm){
            if(complexion)dye(data,i,complexion,v,220);
            continue;
          }
          if(!chosen||dy>=hem||v<29)continue;
          if(o===3&&(v>205||b-r<12))continue;
          if(o===4&&(b>g||v<84))continue;
          if(o===1&&r>g+14)continue;
        }
        dye(data,i,chosen,v,mid);
      }
      c.putImageData(pixels,0,0);
    }
    if(head&&row!==2&&face)lookExpression(c,face,row===1,sex,h);
    if(fabricCache.size>=56)fabricCache.delete(fabricCache.keys().next().value);
    fabricCache.set(key,part);
    return part;
  }
  function lookExpression(c,face,side,sex,h){
    const eye=side?[[35,35,33,35,39,33,31,36,35,39][5*sex+h]]:[-22,22];
    c.save();c.translate(110,side?127:sex?130:129);c.lineCap='round';
    if(face===2){
      c.lineWidth=3.8;c.strokeStyle='#301e39';c.fillStyle='#d4eaff2e';
      for(const x of eye){
        c.beginPath();c.ellipse(x,1,19,16.5,0,0,2*Math.PI);c.fill();c.stroke();
        c.beginPath();c.moveTo(x+(side?-18:Math.sign(x)*18),-4);
        c.lineTo(side?-5:Math.sign(x)*48,-7);c.stroke();
      }
      if(!side){c.beginPath();c.moveTo(-4,-1);c.lineTo(4,-1);c.stroke();}
    }else if(face===3){
      c.translate(side?43:0,side?20:17);
      c.fillStyle='#6c333e';c.beginPath();c.moveTo(-8,-2);c.quadraticCurveTo(0,1,8,-2);
      c.bezierCurveTo(7,11,-7,11,-8,-2);c.fill();c.fillStyle='#f5847d';
      c.beginPath();c.ellipse(0,4,4.8,2,0,0,Math.PI*2);c.fill();
    }else for(const x of side?[18]:[-28,28]){
      if(face===1){
        c.fillStyle='#ff7c878c';c.beginPath();c.ellipse(x,13,9,4,0,0,2*Math.PI);c.fill();
      }else{
        c.fillStyle='#a5604e';for(const [i,j]of [[-5,12],[4,12],[0,16]])c.fillRect(x+i-1,j-1,2.6,2.5);
      }
    }
    c.restore();
  }
  function portraitAtlas(texture,kit,colors,large){
    const size=large?264:tile;
    const sheet=canvasFor(size*3,size*4),ctx=sheet.getContext('2d');
    ctx.imageSmoothingQuality='high';
    const heads=[0,1,2].map(i=>lookLayer(texture,kit,colors,i,true));
    const clothes=[0,1,2,3,4].map(i=>lookLayer(texture,kit,colors,i,false));
    // The profile steps are separate drawings, not mirrored faces. Only the
    // feet swap on the return stride in front/rear; the part stays on its side.
    for(let row=0;row<4;row++)for(let frame=0;frame<3;frame++){
      const side=row%2,back=row===2,angle=side?1:row;
      const stride=frame===1?1:frame===2?-1:0;
      const body=clothes[side&&stride?frame+2:angle],head=heads[angle];
      const bob=stride?3:0;
      ctx.save();ctx.translate(size*(frame+.5),size*row);
      ctx.scale((row===3?-1:1)*size/264,size/264);ctx.translate(0,147-bob);
      if(side||!stride)ctx.drawImage(body,-110,-12);
      else{
        const split=70;
        ctx.drawImage(body,0,0,220,split,-110,-12,220,split);
        ctx.save();
        if(!back&&stride===1)ctx.scale(-1,1);
        for(const sign of [-1,1]){
          const lift=back?sign===stride:sign===-1;
          const x=sign<0?0:110;
          ctx.drawImage(body,x,split,110,120-split,x-110,split-12,110,120-split+(lift?-4:3));
        }
        ctx.restore();
      }
      ctx.drawImage(head,-110,-160);
      ctx.restore();
    }
    return sheet;
  }
  function generatedAtlas(code,base,variant,colors,key,large=false){
    const cache=large&&code>=STUDIO?fittingCache:atlasCache;
    if(cache.has(key))return cache.get(key);
    const pending=code>=STUDIO?loadLookbook().then(texture=>{
      const sheet=portraitAtlas(texture,unpackStudio(code),colors,large);
      const uri='url("'+sheet.toDataURL('image/png')+'")';
      sheet.width=sheet.height=1;
      return uri;
    }).catch(()=>{
      // Keep the same choices playable on a transient texture download failure.
      if(cache.get(key)===resolved)cache.delete(key);
      const sheet=dailyAtlas(unpackStudio(code),colors);
      return 'url("'+sheet.toDataURL('image/png')+'")';
    }):loadFrames(base).then(({data,frames})=>{
      const sheet=canvasFor(tile*3,tile*4),ctx=sheet.getContext('2d',{willReadFrequently:!!variant});
      ctx.putImageData(data,0,0);
      if(variant){
        const [sex,h,f,t,b]=variant;
        const hair=parseColor(hairSets[sex][h][1]),top=parseColor(tops[t][1]),bottom=parseColor(bottoms[b][1]);
        if(f||hair||top||bottom)for(const frame of frames)renderFrame(ctx,frame,f,hair,top,bottom,base);
      }
      return 'url("'+sheet.toDataURL('image/png')+'")';
    });
    const resolved=pending.catch(()=>null);
    if(cache.size>=(large?3:48))cache.delete(cache.keys().next().value);
    cache.set(key,resolved);
    return resolved;
  }
  function avatarParts(code,colors={}){
    const key=appearanceKey(code,colors);
    const preset=code>=STOCK&&code<CUSTOM;
    const variant=preset||code>=STUDIO?null:unpack(code);
    const kit=code>=STUDIO?unpackStudio(code):null;
    const base=kit?kit[0]*2+(kit[1]===1?1:0):preset?code-STOCK:variant[0]*2+hairSets[variant[0]][variant[1]][2];
    return {base,variant,key};
  }
  function styleSprite(sprite,code,colors={}){
    const {base,variant,key}=avatarParts(code,colors);
    sprite.dataset.avatar=String(code);sprite.dataset.appearance=key;
    sprite.dataset.atlas='true';
    sprite.dataset.normalized='false';
    if(code<STUDIO)sprite.style.setProperty('--avatar','url("'+atlasURL(base)+'")');
    if(typeof Image==='undefined')return;
    sprite.dataset.daily=String(code>=STUDIO);
    generatedAtlas(code,base,variant,colors,key,sprite.id==='avatar-preview').then(uri=>{
      if(sprite.dataset.appearance!==key)return;
      if(uri){sprite.style.setProperty('--avatar',uri);sprite.dataset.normalized='true';}
      else sprite.style.setProperty('--avatar','url("'+atlasURL(base)+'")');
    });
  }
  // Labels follow the atlas, never re-map the stored part or colour IDs.
  const femaleHairNames=['단발','중단발','긴 머리','로우 포니','번 헤어'];
  const styleTitles=['성별','헤어스타일','얼굴 스타일','의상 스타일'];
  const colorTitles=['','머리 색상','피부 톤','의상 색상'];
  let parts=[0,0,0,0,0,0,0], pickerTab=1, draftColors={}, savedColors={};
  const preview=$('avatar-preview'),studio=$('avatar-dialog'),walkToggle=$('avatar-walk');
  let previewDirection=0;
  function facePreview(turn){
    previewDirection=(previewDirection+turn+4)%4;
    preview.style.setProperty('--atlas-y',['0%','33.33333%','66.66667%','100%'][previewDirection]);
    preview.setAttribute('aria-label','아바타 '+['앞모습','오른쪽 모습','뒷모습','왼쪽 모습'][previewDirection]);
  }
  function walkPreview(on){
    preview.classList.toggle('av-moving',on);
    walkToggle.setAttribute('aria-pressed',String(on));
    walkToggle.children[0].hidden=on;walkToggle.children[1].hidden=!on;
  }
  $('avatar-prev').addEventListener('click',()=>facePreview(-1));
  $('avatar-next').addEventListener('click',()=>facePreview(1));
  walkToggle.addEventListener('click',()=>walkPreview(!preview.classList.contains('av-moving')));
  studio.addEventListener('close',()=>walkPreview(false));
  function studioNotice(text,error=false){
    $('avatar-status').textContent=text;$('avatar-status').classList.toggle('error',error);
  }
  const selectedAvatar=()=>packStudio(parts);
  const styleSlots=[0,1,3,5];
  const tabButtons=tabs.map((name,index)=>{
    const button=make('button','avatar-tab',name);
    button.type='button';
    button.addEventListener('click',()=>{pickerTab=index;paintPicker();$('avatar-builder').scrollTop=0;});
    $('avatar-tabs').append(button);
    return button;
  });
  function paintPicker(focusType='',focusIndex=0){
    styleSprite($('avatar-preview'),selectedAvatar(),draftColors);
    $('avatar-sheet').dataset.part=String(pickerTab);
    $('avatar-style-title').textContent=styleTitles[pickerTab];
    $('avatar-color-title').textContent=colorTitles[pickerTab];
    $('avatar-colors').hidden=pickerTab===0;
    tabButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===pickerTab)));
    const slot=styleSlots[pickerTab], optionList=$('avatar-options'), palette=$('avatar-palette');
    optionList.dataset.gender=String(pickerTab===0);
    const names=pickerTab===1&&parts[0]===1?femaleHairNames:studioNames[pickerTab];
    const options=names.map((label,index)=>{
      const button=make('button','avatar-part'),sprite=make('span','sprite'),demo=[...parts];
      button.type='button';
      button.setAttribute('aria-pressed',String(parts[slot]===index));
      sprite.setAttribute('aria-hidden','true');demo[slot]=index;styleSprite(sprite,packStudio(demo),draftColors);
      const crop=make('span','av-crop');crop.append(sprite);
      button.append(crop,make('span','avatar-name',label));
      button.addEventListener('click',()=>{parts[slot]=index;paintPicker('style',index);});
      return button;
    });
    optionList.replaceChildren(...options);
    palette.hidden=pickerTab===0;
    const colorKey=colorKeys[pickerTab-1];
    const freeRow=$('custom-color-row');freeRow.hidden=!colorKey;
    freeRow.dataset.active=String(!!draftColors[colorKey]);
    if(colorKey){
      const input=$('avatar-custom-color');
      input.value=draftColors[colorKey]||swatches(pickerTab,parts)[parts[slot+1]][1];
      input.setAttribute('aria-label',colorTitles[pickerTab]+' 직접 선택');
      freeRow.style.setProperty('--picked',input.value);
    }
    const colors=swatches(pickerTab,parts).map(([label,hex],index)=>{
      const b=make('button','avatar-color'),chip=make('span');
      b.type='button';b.setAttribute('aria-pressed',String(!draftColors[colorKey]&&parts[slot+1]===index));
      chip.style.setProperty('--swatch',hex);chip.setAttribute('aria-hidden','true');b.append(chip,make('b',null,label));
      b.addEventListener('click',()=>{parts[slot+1]=index;delete draftColors[colorKey];paintPicker('color',index);});
      return b;
    });
    palette.replaceChildren(...colors);
    if(focusType)(focusType==='color'?colors:options)[focusIndex]?.focus({preventScroll:true});
  }
  $('avatar-custom-color').addEventListener('input',event=>{
    const key=colorKeys[pickerTab-1], value=event.currentTarget.value;
    if(!key||!validColor(value))return;
    draftColors={...draftColors,[key]:value.toLowerCase()};
    $('custom-color-row').dataset.active='true';
    $('custom-color-row').style.setProperty('--picked',draftColors[key]);
    for(const button of $('avatar-palette').children)button.setAttribute('aria-pressed','false');
    styleSprite($('avatar-preview'),selectedAvatar(),draftColors);
  });
  $('avatar-custom-color').addEventListener('change',event=>{
    const key=colorKeys[pickerTab-1], value=event.currentTarget.value;
    if(key&&validColor(value))draftColors[key]=value.toLowerCase();
    paintPicker();
  });
  $('entry-close').addEventListener('click',event=>{
    if(!document.referrer||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    try{
      const prev=new URL(document.referrer);
      if(prev.origin===location.origin&&prev.pathname!==location.pathname&&history.length>1){
        event.preventDefault();history.back();
      }
    }catch{}
  });
  const posterDialog=$('poster-dialog'), posterOpen=$('poster-open'), posterFull=$('poster-full');
  posterOpen.addEventListener('click',()=>{
    if(!posterFull.hasAttribute('src'))posterFull.src=posterOpen.querySelector('img').src;
    posterDialog.showModal();
  });
  $('poster-close').addEventListener('click',()=>posterDialog.close());
  const linkDialog=$('entry-share-dialog'), linkInput=$('entry-share-url');
  $('entry-share-close').addEventListener('click',()=>linkDialog.close());
  let shareNoticeTimeout=0;
  $('entry-share').addEventListener('click',async()=>{
    const url=new URL(SHOW_PATH,location.origin).href;
    try{
      if(typeof navigator.share==='function'){
        await navigator.share({title:'퍼니카드쇼 | FUNY PIN',url});
        return;
      }
    }catch(error){if(error?.name==='AbortError')return;}
    try{
      await navigator.clipboard.writeText(url);
      const notice=$('entry-share-notice');
      notice.textContent='라운지 링크를 복사했어요.';
      notice.hidden=false;
      clearTimeout(shareNoticeTimeout);
      shareNoticeTimeout=setTimeout(()=>{notice.hidden=true;},2600);
    }catch{
      linkInput.value=url;
      linkDialog.showModal();
      linkInput.focus();
      linkInput.select();
    }
  });
  let savedAvatar=null, lobbyReady=false, entrySerial=0;
  function restoreAvatar(code){parts=fromPrevious(code);draftColors={...savedColors};}
  const entryName=window.FUNY_TRADE_NICKNAME;
  function paintOwnProfile(data){
    entryName.profile(data?.nickname);
    const image=$('profile-img'), raw=data?.avatar_url;
    let src='';
    try{if(typeof raw==='string'&&raw.trim()&&raw.length<=2048){const u=new URL(raw,location.href);if(u.protocol==='https:'||u.origin===location.origin)src=u.href;}}catch{}
    if(!src){image.hidden=true;image.removeAttribute('src');}
    else if(image.getAttribute('src')!==src){image.hidden=false;image.setAttribute('src',src);}
  }
  $('profile-img').addEventListener('error',()=>{$('profile-img').hidden=true;});
  async function refreshEntry({initialize=false}={}){
    const request=++entrySerial;
    const data=await rpc('entry');
    if(request!==entrySerial||playing||$('invite-dialog').open||$('show-entry-guide').open)return;
    if(!Number.isInteger(data?.count)||!Number.isInteger(data?.capacity)||
       !Number.isInteger(data?.avatar)||data.avatar<STOCK||data.avatar>MAX_AVATAR) throw Error('invalid entry');
    $('entry-count').textContent='접속 중 '+data.count+' / '+data.capacity+'명';
    paintOwnProfile(data.profile);
    const avatar=data.avatar<CUSTOM?packStudio(fromPrevious(data.avatar)):data.avatar;
    const colors=cleanColors(data.colors);
    if(initialize||appearanceKey(avatar,colors)!==appearanceKey(savedAvatar,savedColors)&&!$('avatar-dialog').open){
      savedAvatar=avatar;savedColors=colors;
      restoreAvatar(savedAvatar);
      styleSprite($('avatar-compact'),savedAvatar,savedColors);
    }
  }
  function resetStudio(){
    restoreAvatar(savedAvatar);facePreview(-previewDirection);walkPreview(false);
    studioNotice('');paintPicker();$('avatar-builder').scrollTop=0;
  }
  $('avatar-reset').addEventListener('click',()=>{
    if(savedAvatar!==null&&!$('save-avatar').disabled)resetStudio();
  });
  $('edit-avatar').addEventListener('click',()=>{
    if(savedAvatar===null||studio.open)return;
    pickerTab=1;resetStudio();studio.showModal();
  });
  $('cancel-avatar').addEventListener('click',()=>{if(!$('save-avatar').disabled)$('avatar-dialog').close();});
  $('avatar-dialog').addEventListener('cancel',event=>{if($('save-avatar').disabled)event.preventDefault();});
  $('save-avatar').addEventListener('click',async()=>{
    const button=$('save-avatar'), avatar=selectedAvatar(), colors=cleanColors(draftColors);
    if(button.disabled)return;
    const accountVersion=entryAuthSerial;
    const controls=[button,$('avatar-builder'),$('avatar-reset'),$('cancel-avatar')];
    for(const control of controls)control.disabled=true;
    ++entrySerial;studioNotice('저장 중이에요.');
    try{
      const result=await rpc('save_avatar',{avatar,colors});
      if(accountVersion!==entryAuthSerial||!studio.open)return;
      if(result?.avatar!==avatar||appearanceKey(avatar,cleanColors(result.colors))!==appearanceKey(avatar,colors))throw Error('bad avatar receipt');
      savedAvatar=avatar;savedColors=colors;styleSprite($('avatar-compact'),avatar,savedColors);
      $('avatar-dialog').close();status('아바타를 저장했어요.');
    }catch{if(accountVersion===entryAuthSerial&&studio.open)studioNotice('저장하지 못했어요. 다시 시도해 주세요.',true);}
    finally{for(const control of controls)control.disabled=false;}
  });
  function updateLobby(){
    if(lobbyReady&&!playing&&!$('invite-dialog').open&&!$('show-entry-guide').open&&!document.hidden&&!$('save-avatar').disabled)refreshEntry().catch(()=>{});
  }
  setInterval(updateLobby,15000);
  window.addEventListener('pageshow',updateLobby);
  window.addEventListener('focus',updateLobby);
  const list = value => Array.isArray(value) ? value : [];
  let generation=0, client, self, pos={...SPAWN}, members=[], messages=new Map(), playing=false, reportedPos=null, lastChat=0;
  let actionPending=false, syncing=false, lastSync=0, frame=0, then=0, errorSince=0, rosterKey='', viewSerial=0, pickerSerial=0;
  let boothView=null,boothTimer=0;
  let pages=[], pageIndex=0, viewerUser=null, viewerRevision=null, sharedBinder=null, shareIds=[];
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
    if(!playing||dragPointer!==null||event.button!==0||$('leave').disabled||boothDialog.open||boardDialog.open||chatUI?.modalOpen()||$('viewer').open||$('picker').open)return;
    event.preventDefault();dragPointer=event.pointerId;target=null;held.clear();
    joystick.setPointerCapture(event.pointerId);
    joystick.dataset.active='true';updateJoystick(event);
  });
  joystick.addEventListener('pointermove',event=>{if(event.pointerId===dragPointer)updateJoystick(event);});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    joystick.addEventListener(type,event=>{if(event.pointerId===dragPointer)stopJoystick();});
  }
  const status = (message,error=false) => { for(const id of ['status','entry-status']){const node=$(id);node.textContent=message;node.classList.toggle('error',error);} };
  const onTable = () => playing && inTable(pos);
  const sharing=()=>shareIds.length>0;
  const validShareIds=value=>[...new Set(list(value).filter(id=>typeof id==='string'&&uuid.test(id)))].slice(0,30);
  // Existing backend remains the source of room membership, chat, and binder permissions.
  const WS_ENDPOINT='wss://funypin-lounge-realtime-beta.donghwan0419.workers.dev/room/'+ROOM;
  const visualPeers=new Map(), pendingRealtime=new Map();
  const routedActions=new Set(['chat','share','mine','view','leave']);
  // Respect the realtime service's 250 ms action spacing after an instant shelf response.
  let lastWireAction=-Infinity;
  async function spaceBinderAction(){
    const gap=rtReady?260-(performance.now()-lastWireAction):0;
    if(gap>0)await new Promise(resolve=>setTimeout(resolve,gap));
  }
  let rt=null,rtReady=false,rtOpening=false,rtRetry=0,rtSeq=0,rtReq=0,rtSent=0,rtLastPos=null,rtLastMessage=0;
  function closeRealtime(){
    const socket=rt;rt=null;rtReady=false;rtOpening=false;rtLastPos=null;rtSent=0;rtLastMessage=0;visualPeers.clear();
    for(const item of pendingRealtime.values()){clearTimeout(item.timer);item.reject(Error('REALTIME_DISCONNECTED'));}pendingRealtime.clear();
    if(socket)try{socket.close()}catch{}
  }
  function callRealtime(action,payload){
    return new Promise((resolve,reject)=>{
      if(!rtReady||rt?.readyState!==WebSocket.OPEN){reject(Error('REALTIME_DISCONNECTED'));return;}
      lastWireAction=performance.now();
      const req=++rtReq,timer=setTimeout(()=>{pendingRealtime.delete(req);reject(Error('REALTIME_TIMEOUT'));},10000);
      pendingRealtime.set(req,{resolve,reject,timer});
      try{rt.send(JSON.stringify({t:'action',req,action,payload}));}catch(e){clearTimeout(timer);pendingRealtime.delete(req);reject(e);}
    });
  }
  async function connectRealtime(){
    if(!playing||document.hidden||rt||rtOpening||Date.now()<rtRetry||!reportedPos||!clear(reportedPos))return;
    rtOpening=true;const version=generation;
    try{
      const session=await window.FUNY_WEB_AUTH?.getSession?.();
      if(version!==generation||!playing||document.hidden||!session?.access_token){rtRetry=Date.now()+3000;return;}
      const socket=new WebSocket(WS_ENDPOINT);rt=socket;
      socket.onopen=()=>{if(rt===socket)socket.send(JSON.stringify({t:'hello',token:session.access_token}));};
      socket.onmessage=event=>{
        if(rt!==socket||version!==generation||!playing||document.hidden)return;
        let m;try{m=JSON.parse(event.data)}catch{return}
        rtLastMessage=performance.now();
        if(m.t==='ready'){
          if(!m.data||m.data.self!==self){closeRealtime();return;}
          rtReady=true;rtSeq=0;readState(m.data,{joining:true});rtLastPos={...pos};status('실시간 연결됐어요.');return;
        }
        if(m.t==='state'&&rtReady){if(m.data?.self===self)readState(m.data);return;}
        if(m.t==='motion'&&rtReady&&Array.isArray(m.players)){
          const ids=new Set(members.map(p=>p.id)), seen=new Set();let dirty=false;
          for(const p of m.players){
            if(!Array.isArray(p)||!ids.has(p[0])||p[0]===self||!Number.isFinite(p[1])||!Number.isFinite(p[2]))continue;
            seen.add(p[0]);const next=fromWire(p[1],p[2]),old=visualPeers.get(p[0]);
            if(!old||old.x!==next.x||old.y!==next.y){visualPeers.set(p[0],next);dirty=true;}
          }
          if(m.full)for(const id of visualPeers.keys())if(!seen.has(id)){visualPeers.delete(id);dirty=true;}
          if(dirty)render();return;
        }
        if(m.t==='correct'&&rtReady&&m.pos&&Number.isFinite(m.pos.x)&&Number.isFinite(m.pos.y)){const corrected=fromWire(m.pos.x,m.pos.y);pos=clear(corrected)?corrected:{...SPAWN};target=null;rtLastPos=null;render();return;}
        if(m.t==='result'){
          const item=pendingRealtime.get(m.req);if(!item)return;pendingRealtime.delete(m.req);clearTimeout(item.timer);
          if(m.error)item.reject(Error(m.error));else item.resolve(m.data);
        }
      };
      socket.onerror=()=>{if(rt===socket)socket.close()};
      socket.onclose=()=>{
        if(rt!==socket)return;closeRealtime();rtRetry=Date.now()+3000;lastSync=0;
        if(playing){closeViewer('연결 상태를 다시 확인하고 있어요.');if($('picker').open)closePicker();status('기본 연결 방식으로 전환했어요.');render();}
      };
    }catch{rtRetry=Date.now()+3000;}finally{rtOpening=false;}
  }
  function sendRealtime(now){
    if(!rtReady||rt?.readyState!==WebSocket.OPEN)return false;
    if(rtLastMessage&&now-rtLastMessage>4000){closeRealtime();rtRetry=Date.now()+3000;lastSync=0;closeViewer();if($('picker').open)closePicker();status('기본 연결 방식으로 전환했어요.');return false;}
    if(now-rtSent>=200&&(!rtLastPos||Math.hypot(pos.x-rtLastPos.x,pos.y-rtLastPos.y)>=1||now-rtSent>=1800)){
      rtSent=now;rtLastPos={...pos};try{rt.send(JSON.stringify({t:'move',seq:++rtSeq,...toWire(pos)}));}
      catch{closeRealtime();rtRetry=Date.now()+3000;return false;}
    }
    return true;
  }
  const displayAt=person=>person.id===self?pos:(visualPeers.get(person.id)||person);
  async function rpc(action,payload={}) {
    if(rtReady&&routedActions.has(action))return callRealtime(action,payload);
    if(!client || typeof client.rpc !== 'function') throw Error('라운지에 연결할 수 없어요.');
    const result=await client.rpc('metamon_lounge',{p_room:ROOM,p_action:action,p_payload:payload});
    if(result.error) throw result.error;
    return result.data;
  }
  const errorText = (error,fallback) => {
    const token=String(error?.message||'').toLowerCase();
    if(/rejoin_required|not_joined|not joined|membership_required|join_required|session_expired|expired/.test(token)) return '입장 연결이 끝났어요. 다시 입장해 주세요.';
    if(/outside_window|room_closed|closed|not open/.test(token)) return '지금은 라운지 입장 시간이 아니에요.';
    if(token.includes('join_rate_limited')) return '입장코드를 여러 번 시도했어요. 잠시 후 다시 시도해 주세요.';
    if(/bad_code|invalid_code|invalid code|wrong.code/.test(token)) return '초대로 받은 입장 코드를 확인해 주세요.';
    if(token.includes('bad_avatar')) return '아바타 설정을 불러오지 못했어요. 페이지를 새로고침해 주세요.';
    if(token.includes('room_full')) return '라운지가 꽉 찼어요. 잠시 후 다시 입장해 주세요.';
    if(token.includes('nickname_required'))return '닉네임을 설정하고 다시 입장해 주세요.';
    if(token.includes('login_required')) return '퍼니핀 로그인이 필요해요.';
    if(token.includes('access_denied')) return '이 라운지에 입장할 수 없어요.';
    if(token.includes('table_required')) return '트레이딩 존 위에서 다시 시도해 주세요.';
    if(token.includes('bad_message')) return '연락처나 링크 없이 60자 이내로 입력해 주세요.';
    if(/chat_slow_down|rate_limit|too fast|cooldown/.test(token)) return '잠시 기다렸다가 다시 시도해 주세요.';
    return fallback;
  };
  const membershipLost = error => /nickname_required|access_denied|rejoin_required|login_required|not_joined|not joined|membership_required|join_required|session_expired|expired|room_closed/.test(String(error?.message||'').toLowerCase());
  function readState(data,{joining=false}={}) {
    if(!data||!uuid.test(data.self||'')) throw Error('invalid room state');
    self=data.self;
    sharedBinder=uuid.test(data.shared_binder||'')?data.shared_binder:null;
    shareIds=Array.isArray(data.share_ids)?validShareIds(data.share_ids):(sharedBinder?[sharedBinder]:[]);
    hosts.update(data.booth_hosts);
    const previousMembers=members;
    members=list(data.people).filter(p=>uuid.test(p?.id||'')&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,100).map(p=>({
      id:p.id,name:cleanText(p.name,40,'참가자'),avatar:Number.isInteger(p.avatar)&&p.avatar>=0&&p.avatar<=MAX_AVATAR?p.avatar:0,
      colors:cleanColors(p.colors),...fromWire(p.x,p.y),shared:p.shared===true,binderCount:Number.isInteger(p.binder_count)?p.binder_count:(p.shared?1:0),revision:cleanText(p.binder_revision,130)||null
    }));
    if(!joining&&onTable()&&previousMembers.length){
      const counts=new Map(previousMembers.filter(inTable).map(p=>[p.id,p.binderCount]));
      if(members.some(p=>p.id!==self&&p.shared&&inTable(p)&&counts.has(p.id)&&p.binderCount>counts.get(p.id)))cast.peerShared();
    }
    const liveIds=new Set(members.map(person=>person.id));for(const id of visualPeers.keys())if(!liveIds.has(id))visualPeers.delete(id);
    const own=members.find(person=>person.id===self);
    if(own){
      reportedPos={x:own.x,y:own.y};
      if(joining){
        const previous=data.people.find(p=>p.id===self);
        pos=clear(reportedPos)&&previous.x>=148&&previous.y>=100?{...reportedPos}:{...SPAWN};
      }
    }
    messages=new Map(list(data.bubbles).filter(b=>uuid.test(b?.id||'')&&typeof b.body==='string').slice(0,100).map(b=>[b.id,cleanText(b.body,120)]));
    const roomTitle=cleanText(data.room_title,90,DEFAULT_TITLE);
    $('room-title').textContent=legacyTitles.has(roomTitle)?DEFAULT_TITLE:roomTitle;
    if(viewerUser&&!members.some(p=>p.id===viewerUser&&p.shared&&inTable(p)&&inTable(displayAt(p))&&p.revision===viewerRevision)) closeViewer('공유가 끝났거나 상대가 테이블을 나갔어요.');
    render();
  }
  // World art and collision geometry use the expanded 1320 × 660 floor.
  let camera={w:0,h:0};
  const world=$('world'), map=$('map');
  const scenery=[...document.querySelectorAll('.scene-prop:not(.show-cast)')].map(node=>{
    const [x,y,w,h]=node.dataset.bounds.split(',').map(Number);
    const low=project({x,y:y+h}), high=project({x:x+w,y});
    return {node,right:x+w,front:y+h,minX:low.x,maxX:high.x,depth:project({x:x+w/2,y:y+h/2}).y};
  });
  const specials=window.FUNY_SHOW_EVENTS;
  const boothDialog=$('booth-dialog');
  const boardDialog=$('show-board');
  const board=window.FUNY_SHOW_BOARD?.mount({dialog:boardDialog,client:()=>client,isPlaying:()=>playing,media:window.FUNY_TRADE_VENDOR?.media});
  function openBoard(){
    if(!playing||!board||$('leave').disabled||boardDialog.open||boothDialog.open)return;
    held.clear();target=null;route=[];stopJoystick();
    if(!$('table-panel').hidden)tablePanel(false);
    board.open();paintBooths();
  }
  $('board-open').hidden=!board;
  $('board-open').addEventListener('click',openBoard);
  boardDialog.addEventListener('close',paintBooths);
  const booths=scenery.filter(p=>p.node.dataset.booth||p.node.dataset.board).map(({node})=>{
    const [x,y,w,h]=node.dataset.bounds.split(',').map(Number);
    return {id:node.dataset.boothId,name:node.dataset.booth||node.dataset.board,defaultName:node.dataset.booth||node.dataset.board,sign:node.querySelector('[data-booth-sign]'),side:node.dataset.side,x,y,w,h};
  });
  // Local presentation only: server sends just the offline booth numbers and
  // their looks. These walkers never become people, targets or chat actors.
  const hosts=(()=>{
    const byBooth=new Map(),motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const rows={down:'0%',right:'33.3333%',up:'66.6667%',left:'100%'};
    let depthTime=0;
    function draw(w){
      const {node,sprite,point}=w;
      node.style.transform='translate3d('+point.x.toFixed(2)+'px,'+point.y.toFixed(2)+'px,0) translate(-50%,-100%)';
      const dir=w.moving?screenDirection(w.from,w.to):w.face;
      if(dir!==node.dataset.direction){
        node.dataset.direction=dir;sprite.style.setProperty('--atlas-y',rows[dir]);
      }
      const frame=w.moving?(sprite.dataset.daily==='true'?[0,1,0,2]:[0,1,2,1])[Math.floor(w.phase*4)]:0;
      if(frame!==w.frame){w.frame=frame;sprite.style.setProperty('--atlas-frame',frame*50+'%');}
      node.classList.toggle('host-walk',w.moving);
    }
    function create(booth){
      const node=make('div','booth-host'),sprite=make('span','sprite');
      node.dataset.host=booth.id;node.dataset.side=booth.side;node.style.pointerEvents='none';
      node.setAttribute('aria-hidden','true');
      const tag=make('span','host-tag');
      node.append(sprite,tag);
      const w=Object.assign(layout.boothRoute(booth),{node,sprite,tag,face:booth.side==='east'?'right':'down'});
      byBooth.set(booth.id,w);draw(w);world.append(node);return w;
    }
    // Booth 07 has a house character, not a member account. Do not add it
    // to room presence or require a personal avatar in the host roster.
    function update(offline){
      if(!layout.boothRoute)return;
      const shop=booths.find(b=>b.id==='07');
      if(playing&&shop&&!byBooth.has(shop.id)){
        const w=create(shop);
        w.sprite.dataset.atlas='true';
        w.sprite.style.setProperty('--avatar','url("./assets/location/gold-host.png?v=20270102-goldhood2")');
        w.tag.textContent='용산골드카드';
      }else if(!playing&&byBooth.has('07')){
        byBooth.get('07').node.remove();byBooth.delete('07');
      }
      for(const booth of booths){
        if(!/^0[1-6]$/.test(booth.id))continue;
        const look=offline?.[booth.id];
        let w=byBooth.get(booth.id);
        if(!Number.isInteger(look?.avatar)||look.avatar<0||look.avatar>MAX_AVATAR){
          if(w){w.node.remove();byBooth.delete(booth.id);}
          continue;
        }
        if(!w)w=create(booth);
        const name=cleanText(look.name,40).trim();
        if(w.tag.textContent!==name)w.tag.textContent=name;
        const colors=cleanColors(look.colors),key=appearanceKey(look.avatar,colors);
        if(w.sprite.dataset.appearance!==key)styleSprite(w.sprite,look.avatar,colors);
      }
    }
    function tick(dt){
      if(!dt||!byBooth.size||document.hidden)return false;
      let moved=false;
      for(const w of byBooth.values()){
        const was=w.moving;
        if(motion.matches){
          if(!w.quiet){w.quiet=true;w.reset();draw(w);moved=true;}
          continue;
        }
        w.quiet=false;
        w.advance(dt);
        if(was||w.moving){draw(w);moved=true;}
      }
      depthTime+=dt;
      if(moved&&depthTime>=.12){depthTime=0;return true;}
      return false;
    }
    return {update,tick,walkers:()=>byBooth.values()};
  })();
  function applyVendorNames(names={}) {
    for(const b of booths){if(!Object.prototype.hasOwnProperty.call(names,b.id))continue;
      const name=(typeof names[b.id]==='string'?Array.from(names[b.id]).slice(0,10).join(''):'')||b.id;b.name=name===b.id?b.defaultName:name;
      if(b.sign){b.sign.textContent=name;b.sign.removeAttribute('textLength');b.sign.removeAttribute('lengthAdjust');
        try{if(b.sign.getComputedTextLength()>61){b.sign.setAttribute('textLength','61');b.sign.setAttribute('lengthAdjust','spacingAndGlyphs');}}catch(_){}
      }
    }paintBooths();
  }
  const vendor=window.FUNY_TRADE_VENDOR?.mount({client:()=>client,isPlaying:()=>playing,onNames:applyVendorNames,openBoothBinder});
  const cast=specials.mountCast({
    openBoard,layout,screenDirection,styleGuide:sprite=>styleSprite(sprite,STOCK+3),
    canTalk:()=>{
      if(!playing||$('leave').disabled||boothDialog.open||boardDialog.open||chatUI?.modalOpen()||$('viewer').open||$('picker').open)return false;
      held.clear();route=[];target=null;stopJoystick();
      if(!$('table-panel').hidden)tablePanel(false);
      return true;
    },
    walkToTrade:()=>{
      if(!playing)return;
      route=layout.path(pos,{x:575,y:476});target=route.shift()||null;
      map.focus({preventScroll:true});
    }
  });
  function nearbyBooth(){
    if(!playing||boothDialog.open||boardDialog.open||$('game').classList.contains?.('typing')||!$('table-panel').hidden)return null;
    if(layout.inPhoto(pos))return {id:'photo',name:'포토월'};
    const close=booths.map(b=>{
      const east=b.side==='east',dx=pos.x-(b.x+(east?b.w:b.w/2)),dy=pos.y-(b.y+(east?b.h/2:b.h));
      const outward=east?dx:dy, lateral=east?dy:dx, span=(east?b.h:b.w)/2;
      return {b,outward,lateral,span,distance:Math.hypot(dx,dy)};
    }).filter(p=>p.outward>=7&&p.outward<=54&&Math.abs(p.lateral)<=p.span+12);
    return close.sort((a,b)=>a.distance-b.distance)[0]?.b||(cast.guideNear(pos)?{id:'guide',name:'핀 가이드'}:null);
  }
  function paintBooths(){
    const booth=nearbyBooth();
    $('booth-prompt').hidden=!booth;
    if(booth){
      $('booth-prompt-name').textContent=booth.name;
      $('booth-open').textContent=booth.id==='guide'?'말 걸기':booth.id==='board'?'열기':booth.id==='photo'?'기념사진 찍기':booth.id==='garapon'?'이벤트 안내':'자세히 보기';
    }
  }
  $('booth-open').addEventListener('click',()=>{
    const booth=nearbyBooth();if(!booth)return;
    if(booth.id==='guide'){cast.talk();return;}
    if(booth.id==='board'){openBoard();return;}
    held.clear();target=null;stopJoystick();
    $('booth-title').textContent=booth.name;
    $('booth-content').replaceChildren(make('p','hint','아직 등록된 부스 정보가 없어요.'));
    boothDialog.showModal();
    const special=booth.id==='photo'||booth.id==='garapon';
    $('booth-kicker').textContent=booth.id==='07'?'FUNY PIN · 카드샵':special?'FUNY PIN · 이벤트':'FUNY PIN · 부스';
    if(booth.id==='photo'){
      const me=members.find(p=>p.id===self);
      specials.photo(me,async()=>{
        const {base,variant,key}=avatarParts(me.avatar,me.colors);
        const url=await generatedAtlas(me.avatar,base,variant,me.colors,key,true);
        if(!url)throw Error('AVATAR_NOT_READY');
        return url.slice(5,-2);
      });
    }else if(booth.id==='garapon')specials.garapon(client);
    else if(vendor)void vendor.open(booth.id);
    paintBooths();
  });
  $('booth-close').addEventListener('click',()=>boothDialog.close());
  boothDialog.addEventListener('close',()=>{specials.reset();if(!boothDialog.open&&boothView)closeViewer();paintBooths();if(!$('booth-prompt').hidden)$('booth-open').focus({preventScroll:true});});
  function orderWorld(){
    const people=members.map(person=>{
      const at=displayAt(person), point=project(at);
      return {node:actors.get(person.id)?.node,at,point,depth:point.y};
    }).filter(person=>person.node);
    people.push(...cast.walkers,...hosts.walkers());
    const layers=[...scenery,...people].sort((a,b)=>a.depth-b.depth);
    const incoming=new Map(layers.map(layer=>[layer,0])), outgoing=new Map(layers.map(layer=>[layer,[]]));
    for(const person of people)for(const prop of scenery){
      if(person.point.x<prop.minX-24||person.point.x>prop.maxX+24)continue;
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
    const {w,h}=camera, at=project(pos);
    const normal=Math.max(w/stage.width,h/stage.height,.83);
    let scale=normal;
    const t=arrival?1:clamp((zoomUntil-performance.now())/360,0,1);
    const blend=t*t*(3-2*t);
    const wideScreen=w>=820&&w>h;
    const wide=wideScreen?Math.min(w/stage.width,h/stage.height):Math.min(normal,w/668,h/880);
    scale+=(wide-normal)*blend;
    const screenX=w*(.5-.105*blend),screenY=h*(.54+.105*blend);
    const x=clamp(screenX-at.x*scale,Math.min(0,w-stage.width*scale),0);
    const y=screenY-at.y*scale;
    // Pad the short sides of the hall instead of hiding the player under the HUD or joystick.
    const yPos=clamp(y,Math.min(h*.18,h-stage.height*scale-h*.09),Math.max(h*.18,h-stage.height*scale));
    const tx=wideScreen?x*(1-blend)+(w-stage.width*scale)*.5*blend:x;
    const ty=wideScreen?yPos*(1-blend)+(h-stage.height*scale)*.5*blend:yPos;
    world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
  }
  function resizeWorld(){camera={w:map.clientWidth,h:map.clientHeight};positionWorld();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeWorld).observe(map);
  window.addEventListener('resize',resizeWorld);
  map.addEventListener('click',event=>{
    if(!playing||$('leave').disabled||boothDialog.open||boardDialog.open||chatUI?.modalOpen()||$('viewer').open||$('picker').open||typeof event.clientX!=='number')return;
    const rect=world.getBoundingClientRect(), sc=rect.width/stage.width;
    if(!sc)return;
    const [x,y]=unprojectVector((event.clientX-rect.left)/sc-485,(event.clientY-rect.top)/sc-245);
    // A tap on the visible top or front walks to the counter rather than its rear.
    const booth=booths.find(b=>{
      const height=b.id==='board'?96:b.id==='garapon'?72:b.id==='07'?56:48;
      // Raising the tap plane moves the inverse point along both positive axes.
      const low=Math.max(0,(b.x-x-4)*.59587/.473,(b.y-y-4)*.59587/.76);
      const high=Math.min(height,(b.x+b.w-x+4)*.59587/.473,(b.y+b.h-y+4)*.59587/.76);
      return low<=high;
    });
    if(!booth&&(x< -120||x>1200||y<0||y>660))return;
    const goal=booth?(booth.side==='east'?{x:booth.x+booth.w+32,y:booth.y+booth.h/2}:{x:booth.x+booth.w/2,y:booth.y+booth.h+32}):bounded(x,y);
    route=layout.path(pos,goal);target=route.shift()||null;held.clear();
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
    chatUI?.scheduleLayout?.();
    if(open){held.clear();target=null;stopJoystick();}
    if(!focused&&!open){
      lockedHeight=0;
      shell.style.removeProperty('--scene-height');
      shell.style.removeProperty('--keyboard-inset');
      shell.style.removeProperty('--scene-pan');
      shell.style.removeProperty('--rest-dock-height');
    }
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  $('chat').addEventListener('focus',()=>{
    if(!playing)return;
    if(!lockedHeight){
      lockedHeight=$('shell').clientHeight;
      $('shell').style.setProperty('--scene-height',lockedHeight+'px');
      $('shell').style.setProperty('--rest-dock-height',$('chat-dock').getBoundingClientRect().height+'px');
    }
    fitKeyboard();
  });
  $('chat').addEventListener('blur',()=>{fitKeyboard();});
  $('keyboard-close').addEventListener('click',()=>{$('chat').blur();});
  window.addEventListener('orientationchange',()=>{if(playing&&document.activeElement===$('chat'))$('chat').blur();});
  function tablePanel(open){if(open)tradeZone.show();else tradeZone.close();}
  $('table-toggle').addEventListener('click',()=>tablePanel(!$('picker').open));
  function drawActor(person) {
    let actor=actors.get(person.id);
    if(!actor) {
      const node=make('div','actor'), sprite=make('span','sprite'),label=make('span','actor-label'),bubble=make('span','bubble');
      const anchor=make('div','bubble-anchor');
      node.setAttribute('aria-hidden','true'); node.append(sprite,label); $('avatars').append(node);
      anchor.append(bubble);$('bubbles').append(anchor);
      actor={node,sprite,label,bubble,anchor}; actors.set(person.id,actor);
    }
    const mine=person.id===self, at=displayAt(person);
    const screen=project(at);
    actor.node.style.left=screen.x+'px';
    actor.node.style.top=screen.y+'px';
    actor.node.classList.toggle('self',mine);
    actor.anchor.style.left=screen.x+'px';
    actor.anchor.style.top=screen.y+'px';
    actor.anchor.classList.toggle('edge-left',at.x<205);actor.anchor.classList.toggle('edge-right',at.x>795);
    const look=appearanceKey(person.avatar,person.colors);
    if(actor.appearance!==look){
      styleSprite(actor.sprite,person.avatar,person.colors);
      actor.appearance=look;
    }
    const moved=!!actor.last&&(at.x!==actor.last.x||at.y!==actor.last.y);
    if(mine||moved||!actor.last){
      actor.direction=mine?facing:screenDirection(actor.last||at,at,actor.direction);
      actor.node.dataset.direction=actor.direction;
      actor.node.classList.toggle('face-left',actor.direction==='left');
    }
    if(mine){
      const frame=moving?(person.avatar>=STUDIO?[0,1,0,2]:[0,1,2,1])[Math.floor(stride/14)]:0;
      if(frame!==actor.spriteFrame){actor.spriteFrame=frame;actor.sprite.style.setProperty('--atlas-frame',frame*50+'%');}
      actor.node.classList.toggle('walking',moving);
    }else if(moved){
      actor.node.classList.add('remote-walking');
      clearTimeout(actor.stepUntil);
      actor.stepUntil=setTimeout(()=>actor.node.classList.remove('remote-walking'),340);
    }
    actor.last=at;
    const n=zoneReady()?(mine?shareIds.length:zoneBooks(person)):0;
    const label=mine?'나':person.name;
    if(actor.name!==label||actor.bookCount!==n){
      actor.name=label;actor.bookCount=n;
      actor.label.replaceChildren(make('span','tz-name',label));
      if(n){
        const badge=make('span','tz-badge');
        badge.append($('table-toggle').querySelector('svg').cloneNode(true),document.createTextNode(String(n)));
        actor.label.append(badge);
      }
    }
    actor.bubble.textContent=!muted.has(person.id)?messages.get(person.id)||'':'';
    actor.bubble.hidden=!actor.bubble.textContent;
    actor.anchor.hidden=actor.bubble.hidden;
  }
  function render() {
    paintBooths();
    if(!playing) return;
    cast.nearby(pos,layout.inPhoto(pos));
    positionWorld();
    const found=new Set();
    for(const person of members){found.add(person.id);drawActor(person);}
    for(const [id,actor] of actors){if(!found.has(id)){clearTimeout(actor.stepUntil);actor.node.remove();actor.anchor.remove();actors.delete(id);}}
    orderWorld();
    // Keep simultaneous nearby messages readable without shifting players or world coordinates.
    const placed=[];
    for(const person of [...members].sort((a,b)=>Number(b.id===self)-Number(a.id===self)||a.y-b.y)){
      const actor=actors.get(person.id);
      if(!actor||actor.bubble.hidden)continue;
      const at=project(displayAt(person));
      let lift=0;
      while(lift<216&&placed.some(p=>Math.abs(p.x-at.x)<175&&Math.abs(p.y-(at.y-lift))<66))lift+=72;
      actor.bubble.style.setProperty('--lift',lift+'px');
      actor.anchor.style.zIndex=String(Math.max(1,200-placed.length));
      placed.push({x:at.x,y:at.y-lift});
    }
    const inside=zoneReady();
    $('chat').disabled=!reportedPos||!!errorSince;
    if(!chatUI)$('send').disabled=$('chat').disabled||actionPending;
    chatUI?.update();
    if(viewerUser&&(!inside||!members.some(p=>p.id===viewerUser&&zoneBooks(p)&&p.revision===viewerRevision))){
      closeViewer('공유가 끝났거나 트레이딩 존을 벗어났어요.');
    }
    tradeZone.update(onTable(),inside);
  }
  function resetRoom(message,error=false) {
    closeRealtime();stopJoystick();generation++; target=null;moving=false;facing='down';stride=0;self=null; playing=false; sharedBinder=null; shareIds=[]; actionPending=false; syncing=false; reportedPos=null; held.clear(); actors.clear(); muted.clear(); chatUI?.reset(); members=[]; messages.clear(); rosterKey=''; pos={...SPAWN}; errorSince=0; lastChat=0; then=0;
    $('avatars').replaceChildren();$('bubbles').replaceChildren(); $('people').replaceChildren(); $('chat').value=''; $('share-note').textContent=''; $('chat-note').textContent='말풍선은 가까운 사람에게만 잠시 보여요.';
    tradeZone.reset();$('shell').classList.remove('playing');$('game').classList.remove('typing');lockedHeight=0;for(const name of ['--keyboard-inset','--scene-height','--scene-pan','--rest-dock-height'])$('shell').style.removeProperty(name);
    $('game').hidden=true; $('leave').hidden=true; $('welcome').hidden=false; $('room-title').textContent=DEFAULT_TITLE;
    $('join-button').disabled=false; $('leave').disabled=false;
    closeViewer();
    hosts.update(null);cast.stop();board?.reset();if(boothDialog.open)boothDialog.close();vendor?.reset();vendor?.clearWalls();applyVendorNames(Object.fromEntries(booths.map(b=>[b.id,b.id])));paintBooths();
    if(frame) cancelAnimationFrame(frame); frame=0;
    status(message,error);updateLobby();
  }
  let resumeTask=null;
  const canResumeError=error=>/rejoin_required/i.test(String(error?.message||''));
  function enterWorld(data,message,{focus=true,fresh=false}={}){
    if(!data||!uuid.test(data.self||''))throw Error('invalid room state');
    playing=true;pos={...SPAWN};readState(data,{joining:true});if(fresh||!clear(pos))pos={...SPAWN};
    route=[];zoomUntil=0;
    arrival=(fresh||Math.hypot(pos.x-SPAWN.x,pos.y-SPAWN.y)<6)&&(window.innerWidth>=820||window.innerHeight>window.innerWidth);
    $('show-arrival').hidden=!arrival;
    dismissInvite();$('welcome').hidden=true;$('game').hidden=false;$('leave').hidden=false;
    $('shell').classList.add('playing');cast.arrive();resizeWorld();lastSync=performance.now();
    errorSince=0;status(message);render();void vendor?.refreshNames();if(focus)$('map').focus({preventScroll:true});
    if(!frame){then=0;frame=requestAnimationFrame(tick);}
  }
  async function resumePlaying(){
    if(!playing||document.hidden||$('leave').disabled||!navigator.onLine)return false;
    if(resumeTask)return resumeTask;
    closeRealtime();closeViewer();
    const version=generation;
    resumeTask=(async()=>{
      try{
        const data=await rpc('resume');
        if(version!==generation||!playing||$('leave').disabled)return false;
        readState(data,{joining:true});if(!clear(pos))pos={...SPAWN};
        lastSync=performance.now();errorSince=0;status('라운지에 다시 연결됐어요.');render();void vendor?.refreshNames();void chatUI?.refreshStatus();
        return true;
      }catch(error){
        if(version!==generation||!playing||$('leave').disabled)return false;
        if(membershipLost(error)||/room_full/i.test(String(error?.message||''))){
          resetRoom(errorText(error,'라운지에 다시 입장해 주세요.'),true);
        }else {
          lastSync=0;
          if(!errorSince){errorSince=performance.now();status('연결을 확인하는 중이에요.',true);closeViewer();render();}
        }
        return false;
      }
    })();
    try{return await resumeTask;}finally{resumeTask=null;}
  }
  let entrySignedIn=false,entryLogoutBusy=false,entryAuthSerial=0;
  function showSignedOut(message=''){
    entryAuthSerial++;entrySerial++;entrySignedIn=false;lobbyReady=false;
    resetRoom(message);
    dismissInvite();if($('avatar-dialog').open)$('avatar-dialog').close();
    entryName.setAccount(null);paintOwnProfile(null);savedAvatar=null;savedColors={};$('avatar-compact').replaceChildren();
    $('entry-login-help').hidden=false;$('entry-count').textContent='정원 100명';
    $('join').hidden=$('join-button').hidden=true;
    $('entry-logout').hidden=true;$('entry-logout').disabled=false;$('entry-logout').textContent='로그아웃';
    $('login').hidden=false;$('retry').hidden=true;$('edit-avatar').disabled=true;
  }
  async function authenticate() {
    const authAttempt=++entryAuthSerial;
    $('entry-login-help').hidden=true;
    entrySignedIn=false;lobbyReady=false; $('retry').hidden=true; $('login').hidden=true; $('join').hidden=$('join-button').hidden=true;$('entry-logout').hidden=true;
    status('로그인 상태를 확인하고 있어요.');
    const auth=window.FUNY_WEB_AUTH;
    try {
      if(!auth?.init||!auth?.getSession) throw Error();
      await auth.init();if(authAttempt!==entryAuthSerial)return;
      client=auth.client;
      const session=await auth.getSession();if(authAttempt!==entryAuthSerial)return;
      if(!session){ showSignedOut();return; }
      entrySignedIn=true;
      if(!client?.rpc) throw Error();
      entryName.setAccount(session.user?.id);
      await refreshEntry({initialize:true});if(authAttempt!==entryAuthSerial)return;
      let notice='';
      if(entryName.ready)try{
        const data=await rpc('resume');if(authAttempt!==entryAuthSerial)return;
        enterWorld(data,'라운지로 돌아왔어요.',{focus:false});
      }catch(error){if(authAttempt!==entryAuthSerial)return;if(/nickname_required/i.test(String(error?.message||'')))entryName.profile('');if(/room_full/i.test(String(error?.message||'')))notice=errorText(error,'다시 입장해 주세요.');}
      lobbyReady=true;$('join').hidden=$('join-button').hidden=false;$('entry-logout').hidden=false;$('edit-avatar').disabled=false;
      if(!playing)status(notice,!!notice);
    } catch { if(authAttempt!==entryAuthSerial)return;$('retry').hidden=false;if(entrySignedIn){$('join').hidden=false;$('entry-logout').hidden=false;$('edit-avatar').disabled=savedAvatar===null;}status('연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',true); }
  }
  async function logoutEntry(){
    if(playing||!entrySignedIn||entryLogoutBusy||$('entry-logout').hidden)return;
    const auth=window.FUNY_WEB_AUTH;
    if(typeof auth?.signOut!=='function'){status('로그아웃 기능을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.',true);return;}
    if(!window.confirm('퍼니핀에서 로그아웃할까요? 저장한 바인더와 활동은 계정에 유지돼요.'))return;
    const wasReady=lobbyReady;entryLogoutBusy=true;lobbyReady=false;entryAuthSerial++;entrySerial++;
    $('entry-logout').disabled=true;$('entry-logout').textContent='처리 중';$('join-button').disabled=true;$('edit-avatar').disabled=true;$('retry').disabled=true;
    try{await auth.signOut();showSignedOut('로그아웃했어요. 다른 계정으로 로그인할 수 있어요.');$('login').focus();}
    catch(error){lobbyReady=wasReady;status('로그아웃하지 못했어요. 다시 시도해 주세요.',true);}
    finally{entryLogoutBusy=false;$('entry-logout').textContent='로그아웃';$('entry-logout').disabled=false;$('join-button').disabled=false;$('edit-avatar').disabled=savedAvatar===null;$('retry').disabled=false;}
  }
  $('entry-logout').addEventListener('click',()=>void logoutEntry());
  window.FUNY_WEB_AUTH?.onChange?.(session=>{if(!session&&entrySignedIn&&!entryLogoutBusy)showSignedOut('로그인 세션이 종료됐어요. 다시 로그인해 주세요.');});
  $('login').addEventListener('click',()=>window.FUNY_WEB_AUTH?.goLogin?.(location.href));
  $('retry').addEventListener('click',authenticate);
  const inviteDialog=$('invite-dialog'), inviteCode=$('code'), inviteSubmit=$('invite-submit');
  // Acknowledge for a single entry attempt, never as a persistent dismissal.
  // A failed code can be corrected in the same sheet; a new entry starts unchecked.
  const guide=$('show-entry-guide'),guideCheck=$('show-entry-guide-check'),guideNext=$('show-entry-guide-continue');
  let acknowledgedFor=null;
  function resetGuide(){
    acknowledgedFor=null;
    guideCheck.checked=false;guideNext.disabled=true;
    if(guide.open)guide.close();
  }
  $('show-entry-guide-close').addEventListener('click',resetGuide);
  guide.addEventListener('cancel',event=>{event.preventDefault();resetGuide();});
  guideCheck.addEventListener('change',()=>{guideNext.disabled=!guideCheck.checked;});
  function inviteStatus(message,error=false){
    $('invite-status').textContent=message;
    $('invite-status').classList.toggle('error',error);
  }
  function dismissInvite(){
    resetGuide();
    if(inviteDialog.open)inviteDialog.close();
    entryName.clear();inviteCode.value='';inviteCode.removeAttribute('aria-invalid');inviteStatus('');
  }
  function toggleInviteBusy(busy){
    inviteSubmit.disabled=busy;inviteCode.readOnly=busy;entryName.busy(busy);
    $('invite-close').disabled=busy;$('join-button').disabled=busy;
  }
  $('join-button').addEventListener('click',()=>{
    if(!lobbyReady||playing||inviteDialog.open||guide.open)return;
    ++entrySerial;status('');inviteStatus('');
    resetGuide();guide.showModal();guide.scrollTop=0;
  });
  guideNext.addEventListener('click',()=>{
    if(!guide.open||!guideCheck.checked||guideNext.disabled||!lobbyReady||playing||inviteDialog.open)return;
    resetGuide();acknowledgedFor=entryAuthSerial;
    const initialFocus=entryName.prepare();inviteDialog.showModal();initialFocus.focus();
  });
  $('invite-close').addEventListener('click',()=>{if(!inviteSubmit.disabled)dismissInvite();});
  inviteDialog.addEventListener('cancel',event=>{
    event.preventDefault();if(!inviteSubmit.disabled)dismissInvite();
  });
  inviteCode.addEventListener('input',()=>{if(!inviteSubmit.disabled){inviteCode.removeAttribute('aria-invalid');inviteStatus('');}});
  $('invite-form').addEventListener('submit',async event=>{
    event.preventDefault(); if(inviteSubmit.disabled||playing||!inviteDialog.open||!lobbyReady) return;
    if(acknowledgedFor!==entryAuthSerial){dismissInvite();return;}
    const nicknameFields=entryName.fields();if(!nicknameFields)return;
    const code=inviteCode.value.trim(), avatar=savedAvatar;
    if(!/^(?:[0-9]{6}|[A-Za-z0-9_-]{16,80})$/.test(code)){
      inviteCode.setAttribute('aria-invalid','true');inviteStatus('초대받은 입장코드를 확인해 주세요.',true);inviteCode.focus();return;
    }
    const version=++generation;
    toggleInviteBusy(true);inviteStatus('라운지 입장 중이에요.');
    try{
      const data=await rpc('join',{code,avatar,...nicknameFields});
      if(data?.join_error==='BAD_CODE'||data?.join_error==='JOIN_RATE_LIMITED') throw Error(data.join_error);
      if(generation!==version) return;
      if(nicknameFields.initial_nickname)entryName.profile(data?.people?.find(person=>person.id===data.self)?.name||nicknameFields.initial_nickname);
      enterWorld(data,'입장했어요. 트레이딩 존에서 만나요!',{fresh:true});
    }catch(error){if(generation===version) {
        const token=String(error?.message||''), message=errorText(error,'입장하지 못했어요. 연결 상태와 입장코드를 확인해 주세요.');
        resetRoom('',false);
        if(entryName.onError(token))return;
        if(/login_required/i.test(token)){
          dismissInvite();showSignedOut(message);
        }else {
          if(/bad_code|invalid_code/i.test(token))inviteCode.setAttribute('aria-invalid','true');
          inviteStatus(message,true);inviteCode.focus();
        }
      }}
    finally{toggleInviteBusy(false);}
  });
  $('leave').addEventListener('click',async()=>{
    if(!playing||$('leave').disabled) return;
    $('leave').disabled=true;held.clear();stopJoystick();
    const version=generation;
    try{await rpc('leave'); if(version===generation){resetRoom('라운지에서 나왔어요.');$('join-button').focus();}}
    catch(error){if(version===generation){$('leave').disabled=false;status(errorText(error,'아직 나가지 못했어요. 연결을 확인해 주세요.'),true);}}
  });
  async function sync(now) {
    if(!playing||document.hidden||resumeTask||$('leave').disabled||!navigator.onLine) return;
    if(sendRealtime(now))return;
    if(reportedPos&&clear(reportedPos)&&Math.hypot(pos.x-reportedPos.x,pos.y-reportedPos.y)<8)void connectRealtime();
    if(actionPending||syncing)return;
    const changed=!reportedPos||Math.hypot(pos.x-reportedPos.x,pos.y-reportedPos.y)>=2;
    if(now-lastSync<(changed?360:1700)) return;
    const own=toWire(pos), version=generation;
    syncing=true; lastSync=now;
    try{
      const data=await rpc('sync',own);
      if(version!==generation||!playing||$('leave').disabled) return;
      reportedPos=fromWire(own.x,own.y);
      readState(data);
      if(errorSince){errorSince=0;status('라운지에 다시 연결됐어요.');render();}
    }catch(error){
      if(version!==generation) return;
      if(canResumeError(error)){await resumePlaying();return;}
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
    if(!$('leave').disabled&&!boothDialog.open&&!boardDialog.open&&!chatUI?.modalOpen()&&!$('viewer').open&&!$('picker').open){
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
        if(!moving||ratio===1)target=ratio===1?route.shift()||null:null;
      }
    }
    if(!moving&&wasMoving)stride=0;
    const castMoved=cast.tick(dt,pos),hostsMoved=hosts.tick(dt);
    if(moving||wasMoving)render();
    else{
      if(castMoved||hostsMoved)orderWorld();
      if(castMoved)paintBooths();
      if(zoomUntil){positionWorld();if(now>=zoomUntil)zoomUntil=0;}
    }
    sync(now);
    frame=requestAnimationFrame(tick);
  }
  function motionKey(event) { return keyDirections[event.key] || keyDirections[event.key.toLowerCase()]; }
  window.addEventListener('keydown',event=>{
    const dir=motionKey(event);
    if(!playing||!dir||event.ctrlKey||event.metaKey||event.altKey||boothDialog.open||boardDialog.open||chatUI?.modalOpen()||$('picker').open||$('viewer').open||event.target?.closest('input,textarea,button,[contenteditable],select,a'))return;
    event.preventDefault();target=null;held.add('key:'+dir);
  });
  window.addEventListener('keyup',event=>{const dir=motionKey(event);if(dir)held.delete('key:'+dir);});
  window.addEventListener('blur',()=>{held.clear();target=null;stopJoystick();});
  window.addEventListener('offline',()=>{if(playing){closeRealtime();errorSince=performance.now();status('인터넷이 끊겼어요. 연결되면 자동으로 다시 연결해요.',true);closeViewer();render();}});
  window.addEventListener('online',()=>{if(playing)void resumePlaying();});
  window.addEventListener('pageshow',event=>{if(event.persisted&&playing)void resumePlaying();});
  document.addEventListener('visibilitychange',()=>{
    held.clear();target=null;stopJoystick();
    if(document.hidden){closeRealtime();closeViewer();}
    else if(playing)void resumePlaying();
  });
  async function roomAction(action,payload) {
    if(!playing||actionPending||$('leave').disabled)return false;
    const version=generation;
    actionPending=true;render();
    try{
      // Drain any poll with older state before sending a change.
      while((syncing||resumeTask)&&version===generation)await new Promise(resolve=>setTimeout(resolve,30));
      if(version!==generation||!playing||$('leave').disabled)return false;
      if(action==='share'){
        await spaceBinderAction();
        if(version!==generation||!playing||$('leave').disabled||(payload.enabled&&!zoneReady()))return false;
      }
      const data=await rpc(action,payload);
      if(version!==generation||!playing||$('leave').disabled)return false;
      readState(data);return true;
    }catch(error){
      if(version!==generation)return false;
      if(canResumeError(error)){await resumePlaying();return false;}
      if(membershipLost(error)){resetRoom(errorText(error,'입장 연결이 끝났어요.'),true);return false;}
      throw error;
    }finally{if(version===generation){actionPending=false;render();}}
  }
  function chatSpeaker(id){
    const peer=members.find(p=>p.id===id);
    if(!peer)return null;
    return {
      look:appearanceKey(peer.avatar,peer.colors),
      paint:sprite=>styleSprite(sprite,peer.avatar,peer.colors),
      canView:playing&&onTable()&&!!reportedPos&&inTable(reportedPos)&&!errorSince&&!document.hidden&&navigator.onLine!==false&&
        id!==self&&!muted.has(id)&&peer.shared&&inTable(peer)&&inTable(displayAt(peer))
    };
  }
  const chatUI=window.FUNY_TRADE_CHAT?.mount({onHistoryOpen:stopJoystick,speaker:chatSpeaker,openBinder:id=>{if(chatSpeaker(id)?.canView)tradeZone.pick(id);},getClient:()=>client,isPlaying:()=>playing,canSend:()=>playing&&!!reportedPos&&!errorSince&&!actionPending&&!$('leave').disabled,sendMessage:(body,scope)=>roomAction('chat',{text:body,scope}),muted,onMuteChange:()=>{rosterKey='';render();},onModal:()=>{held.clear();target=null;stopJoystick();}});
  if(!chatUI){
  $('chat-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const input=$('chat'), body=input.value.trim();
    if(!playing||!reportedPos||errorSince||!body||actionPending)return;
    if(Date.now()-lastChat<2000){$('chat-note').textContent='2초에 한 번씩 보낼 수 있어요.';return;}
    try{
      if(await roomAction('chat',{text:body})){lastChat=Date.now();if(input.value.trim()===body)input.value='';$('chat-note').textContent='보냈어요. 말풍선은 가까운 사람에게만 잠시 보여요.';}
    }catch(error){$('chat-note').textContent=errorText(error,'메시지를 보내지 못했어요. 잠시 후 다시 시도해 주세요.');}
  });
  }
  // The map and all three sheet states use the same confirmed, visible positions.
  const zoneReady=()=>playing&&onTable()&&!!reportedPos&&inTable(reportedPos)&&!errorSince&&navigator.onLine!==false&&!document.hidden;
  const zoneMember=p=>inTable(p)&&inTable(displayAt(p));
  const zoneBooks=p=>p.shared&&zoneMember(p)?Math.max(1,Math.min(30,p.binderCount||1)):0;
  const tradeZone=(()=>{
    const sheet=$('picker'),panel=$('table-panel'),hud=$('table-toggle'),toast=$('tz-toast');
    const say=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
    const mineList=$('binder-options'),people=$('people'),covers=$('tz-covers');
    let tab='roster',peer=null,more='',lastMap='',ownState='',lastInside=false,toastTimer=0;
    let release=()=>{},loading=false,loadError=false,sharedInPanel=false;
    const activePeer=id=>zoneReady()&&members.find(p=>p.id===id&&id!==self&&zoneBooks(p)>0);
    function validPeer(){
      if(!peer)return true;
      const p=activePeer(peer.id);
      return !!p&&p.revision===peer.revision;
    }
    const stop=()=>{held.clear();target=null;route=[];stopJoystick();};
    function hideToast(){clearTimeout(toastTimer);toast.hidden=true;}
    function notify(title,body){
      hideToast();
      if(sheet.open||!playing||document.hidden)return;
      toast.firstElementChild.textContent=title;toast.lastElementChild.textContent=body;
      toast.hidden=false;toastTimer=setTimeout(hideToast,3000);
    }
    function buttons(which){
      const mine=which==='mine',books=which==='covers';
      $('tz-tabs').hidden=books;$('tz-back').hidden=!books;
      $('tz-roster').hidden=mine||books;$('tz-personal').hidden=!mine;$('tz-shelf').hidden=!books;
      for(const id of ['tz-browse','tz-mine']){
        const selected=mine===(id==='tz-mine');
        $(id).setAttribute('aria-selected',String(selected));$(id).tabIndex=selected?0:-1;
      }
      $('tz-confirm').hidden=true;$('withdraw').parentElement.hidden=false;
      $('share-note').textContent='';more='';rosterKey='';
    }
    function clearList(){
      pickerSerial++;release();release=()=>{};peer=null;loading=false;loadError=false;
      covers.replaceChildren();mineList.replaceChildren();
    }
    function clean(){
      clearList();panel.hidden=true;hud.setAttribute('aria-expanded','false');
      people.replaceChildren();tab='roster';buttons(tab);cast.flush();
      if(sharedInPanel&&zoneReady()&&sharing())notify('내 바인더 '+shareIds.length+'권 공유 중','존을 나가면 공유가 멈춰요.');
      sharedInPanel=false;
    }
    function close(){
      if(sheet.open)sheet.close();
      clean();paintBooths();
    }
    function reset(){close();hideToast();lastMap='';ownState='';lastInside=false;}
    function show(which='roster',person=null){
      if(!playing||$('leave').disabled||$('viewer').open)return;
      stop();hideToast();clearList();tab=which;
      peer=person?{id:person.id,name:person.name,revision:person.revision,count:zoneBooks(person)}:null;
      panel.hidden=false;buttons(tab);
      if(which!=='roster')loading=true;
      if(!sheet.open)sheet.showModal();
      hud.setAttribute('aria-expanded','true');
      render();paintBooths();
      if(which!=='roster'&&tab===which)void load(which);
      if(which==='covers')$('tz-back').focus({preventScroll:true});
    }
    function pick(id){
      const p=activePeer(id);if(!p)return;
      if(zoneBooks(p)>1)show('covers',p);
      else void openViewer(id);
    }
    function cover(b,mini){
      const card=make('span','binder-cover-depth tz-cover'+(mini?' tz-mini':''));
      card.style.setProperty('--cover-color',/^#[0-9a-f]{6}$/i.test(b.color||'')?b.color:'#9578ca');
      card.setAttribute('aria-hidden','true');card.append(make('b','',cleanText(b.title,90,'바인더')));
      return card;
    }
    // Download from the private bucket only for visible covers, bounded to three at once.
    function images(jobs,live){
      const queue=[],urls=new Set();let obs=null,active=0;
      const revoke=url=>{if(urls.delete(url))URL.revokeObjectURL(url);};
      async function read(node,path){
        try{
          const {data,error}=await client.storage.from('binders').download(path);
          if(!live()||error||!node.isConnected||!(data instanceof Blob))return;
          const img=make('img'),url=URL.createObjectURL(data);urls.add(url);img.alt='';img.decoding='async';
          img.onload=()=>{revoke(url);if(live())node.classList.add('tz-loaded');};
          img.onerror=()=>{revoke(url);img.remove();};
          img.src=url;node.append(img);
        }catch{/* The colored title is also the fallback when access changes. */}
        finally{active--;pump();}
      }
      function pump(){while(live()&&queue.length&&active<3){active++;void read(...queue.shift());}}
      if(window.IntersectionObserver)obs=new IntersectionObserver(entries=>{
        for(const e of entries)if(e.isIntersecting&&jobs.has(e.target)){
          obs.unobserve(e.target);queue.push([e.target,jobs.get(e.target)]);jobs.delete(e.target);
        }
        pump();
      },{rootMargin:'80px'});
      release=()=>{obs?.disconnect();jobs.clear();queue.length=0;for(const u of urls)revoke(u);};
      for(const [node,path] of jobs){if(obs)obs.observe(node);else queue.push([node,path]);}
      pump();
    }
    async function load(which){
      const own=which==='mine',rid=++pickerSerial,version=generation,person=peer;
      const live=()=>rid===pickerSerial&&version===generation&&sheet.open&&tab===which&&playing&&validPeer();
      const target=own?mineList:covers,tip=own?$('picker-status'):$('tz-shelf-note');
      target.replaceChildren();tip.textContent='바인더를 불러오는 중이에요.';
      try{
        await spaceBinderAction();if(!live())return;
        const call=()=>own?rpc('mine',{shelf:true}):rpc('view',{user_id:person.id,shelf:true});
        let data;
        try{data=await call();}catch(e){
          if(!/RATE_LIMIT/.test(e?.message||''))throw e;
          await new Promise(resolve=>setTimeout(resolve,300));if(!live())return;data=await call();
        }
        if(!live())return;
        const rows=list(data?.binders).filter(b=>uuid.test(b?.id||'')).slice(0,30);
        if(!own&&!rows.length)throw Error('BINDER_UNAVAILABLE');
        const jobs=new Map();
        for(const b of rows){
          const name=cleanText(b.title,90,'이름 없는 바인더'),card=cover(b,own),meta=make('span','tz-meta');
          meta.append(make('strong','',name));
          if(Number.isInteger(b.count))meta.append(make('small','',b.count+'페이지'));
          const parts=validatePath(b.cover)?b.cover.split('/'):[];
          if(parts.length>2&&uuid.test(parts[0])&&parts[1]===b.id)jobs.set(card,b.cover);
          if(own){
            const row=make('li'),toggle=make('button','moa-share-switch','OFF');
            toggle.type='button';toggle.dataset.binderId=b.id;toggle.setAttribute('role','switch');
            toggle.setAttribute('aria-label',name+' 공유');
            toggle.onclick=()=>void change(b.id,!shareIds.includes(b.id));
            row.append(card,meta,toggle);target.append(row);
          }else{
            const choose=make('button','tz-book-open');choose.type='button';choose.append(card,meta);
            choose.onclick=()=>{if(live())void openViewer(person.id,b.id);};target.append(choose);
          }
        }
        loading=false;
        if(!own){person.count=rows.length;tip.textContent='표지를 누르면 바인더가 열려요.';}
        images(jobs,live);render();
      }catch(e){
        if(!live())return;
        loading=false;loadError=true;
        if(membershipLost(e)){resetRoom(errorText(e,'입장 연결이 끝났어요.'),true);return;}
        if(!own){show();$('share-note').textContent='공유가 끝났거나 바인더를 볼 수 없어요.';return;}
        tip.textContent=errorText(e,'목록을 불러오지 못했어요. 내 공유를 다시 눌러 주세요.');
      }
    }
    async function change(id,enabled){
      if(actionPending||errorSince||!playing||!sheet.open||tab!=='mine'||(enabled&&!zoneReady()))return;
      const v=generation;
      const payload=id?{binder_id:id,enabled}:{binder_id:null};
      $('share-note').textContent='';
      try{
        const applied=await roomAction('share',payload);
        if(!applied||v!==generation)return;
        if(enabled&&shareIds.includes(id)){sharedInPanel=sheet.open;cast.shared();}else cast.unshared();
        if(sheet.open&&tab==='mine'){
          $('tz-confirm').hidden=true;$('withdraw').parentElement.hidden=false;
          if(!id)$('share-note').textContent='전체 공유를 해제했어요.';
        }
      }catch(e){
        if(v===generation&&sheet.open&&tab==='mine')$('share-note').textContent=errorText(e,'공유 설정을 변경하지 못했어요. 다시 시도해 주세요.');
      }
    }
    function updateMine(inside){
      if(!loading&&!loadError)say($('picker-status'),!mineList.childElementCount?'공개 바인더가 없어요. 내 바인더 보관함에서 먼저 공개해 주세요.':
        inside?'ON인 바인더만 같은 존의 참가자에게 보여요.':'존 밖에서는 공유가 멈춰요. 다시 입장하면 ON 설정이 적용돼요.');
      for(const b of mineList.querySelectorAll('[data-binder-id]')){
        const enabled=shareIds.includes(b.dataset.binderId);
        if(b.getAttribute('aria-checked')!==String(enabled)){
          b.setAttribute('aria-checked',String(enabled));say(b,enabled?'ON':'OFF');
        }
        b.disabled=loading||actionPending||!!errorSince||(!enabled&&!inside);
      }
      $('withdraw').disabled=$('tz-accept').disabled=!!errorSince||actionPending||!sharing();
      if(!sharing()){$('tz-confirm').hidden=true;$('withdraw').parentElement.hidden=false;}
    }
    function drawRoster(other,inside,available){
      const key=JSON.stringify([inside,more,other.map(p=>[p.id,p.name,p.avatar,p.colors,zoneBooks(p),muted.has(p.id)])]);
      if(rosterKey===key)return;
      rosterKey=key;
      const y=people.scrollTop;
      const focus=document.activeElement?.dataset?.rowAction;
      people.replaceChildren();
      say($('table-status'),!inside?(onTable()?'트레이딩 존 입장을 확인하고 있어요.':'보라색 러그 위로 이동하면 바인더를 볼 수 있어요.'):
        !other.length?'다른 참가자가 오기 전에 내 바인더를 공유해 보세요.':
        available?'공유 중인 참가자부터 보여요.':'아직 공유 중인 바인더가 없어요.');
      for(const p of other.slice().sort((a,b)=>Number(!!zoneBooks(b))-Number(!!zoneBooks(a)))){
        const row=make('li'),face=make('span','tz-face'),sprite=make('span','sprite'),meta=make('span','tz-meta'),n=zoneBooks(p);
        face.setAttribute('aria-hidden','true');styleSprite(sprite,p.avatar,p.colors);face.append(sprite);
        meta.append(make('strong','',p.name),make('small','',n?n+'권 공유 중':'둘러보는 중'));
        row.append(face,meta);
        if(n){
          const view=make('button','tz-view',n>1?'바인더 선택':'바로 보기');
          view.type='button';view.dataset.rowAction='see-'+p.id;
          view.setAttribute('aria-label',p.name+' 바인더 보기 '+n+'권');view.onclick=()=>pick(p.id);row.append(view);
        }
        const toggle=make('button','tz-more','⋯');toggle.type='button';
        toggle.setAttribute('aria-label',p.name+' 더보기');toggle.setAttribute('aria-expanded',String(more===p.id));
        toggle.dataset.rowAction='more-'+p.id;
        toggle.onclick=()=>{more=more===p.id?'':p.id;render();};row.append(toggle);
        if(more===p.id){
          const act=make('button','tz-mute',muted.has(p.id)?'말풍선 표시':'말풍선 숨기기');
          act.type='button';act.onclick=()=>{
            if(!muted.delete(p.id))muted.add(p.id);
            more='';render();people.querySelector('[data-row-action="more-'+p.id+'"]')?.focus({preventScroll:true});
          };
          row.append(act);
        }
        people.append(row);
      }
      people.scrollTop=y;
      if(focus)people.querySelector('[data-row-action="'+focus+'"]')?.focus({preventScroll:true});
    }
    function update(here,inside){
      let total=0,available=0;
      const other=[];
      for(const p of members){
        if(!zoneMember(p))continue;
        total++;
        if(inside&&p.id!==self){available+=zoneBooks(p);if(sheet.open&&tab==='roster')other.push(p);}
      }
      const state=[here,inside,total,available,shareIds.length].join(':');
      if(lastMap!==state){
        lastMap=state;
        say($('zone-label'),here?'트레이딩 존':'자유 이동');
        hud.dataset.inside=String(here);
        say($('tz-label'),here?'바인더':'트레이딩 존');
        say($('count'),here?available+'권':total+'명');
        const stateNow=inside&&sharing()?'sharing':!here&&sharing()?'paused':'';
        if(stateNow==='sharing'&&ownState!=='sharing'){
          notify('내 바인더 '+shareIds.length+'권 '+(ownState==='paused'?'공유 재개':'공유 중'),'존을 나가면 공유가 멈춰요.');
        }else if(!here&&lastInside&&sharing())notify('내 바인더 공유 일시 중지','다시 들어오면 공유가 재개돼요.');
        if(!sharing())hideToast();
        if(inside||!here||!sharing())ownState=stateNow;
        lastInside=here;
      }
      if(!sheet.open)return;
      if(tab==='covers'&&!validPeer()){
        show();$('share-note').textContent='공유가 변경되어 목록으로 돌아왔어요.';return;
      }
      say($('table-title'),peer?peer.name+' 님의 바인더':'트레이딩 존');
      say($('tz-head-count'),peer?peer.count+'권':'참가자 '+total+'명');
      say($('tz-available'),available+'권');say($('tz-mine-count'),shareIds.length+'권');
      say($('tz-own'),sharing()?'내 바인더 '+shareIds.length+'권 '+(inside?'공유 중':'공유 일시 중지'):'내 바인더 공유하기');
      if(tab==='roster')drawRoster(other,inside,available);
      if(tab==='mine')updateMine(inside);
    }
    sheet.addEventListener('close',()=>{if(!sheet.open&&!panel.hidden)clean();});
    $('tz-back').onclick=()=>{show();$('tz-browse').focus({preventScroll:true});};
    $('tz-mine').onclick=$('binders').onclick=()=>show('mine');
    $('tz-browse').onclick=()=>show();
    $('tz-tabs').onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();const id=tab==='mine'?'tz-browse':'tz-mine';$(id).click();$(id).focus();
    };
    $('withdraw').onclick=()=>{
      $('withdraw').parentElement.hidden=true;$('tz-confirm').hidden=false;$('tz-cancel').focus();
    };
    $('tz-cancel').onclick=()=>{
      $('tz-confirm').hidden=true;$('withdraw').parentElement.hidden=false;$('withdraw').focus();
    };
    $('tz-accept').onclick=()=>void change(null,false);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&sheet.open)close();});
    return {show,close,update,reset,pick};
  })();
  const closePicker=()=>tradeZone.close();
  // Viewer-only binder showcase: session-gated, bounded image prefetch, atomic decoded swaps.
  let cache=new Map(),cacheEpoch=0,turnSerial=0,shownIndex=-1,shownPath=null,viewMode='single',coverTitle='',coverColor='#b9a6ca',overviewObs=null,overviewEpoch=0;
  const downloads=[];let activeDownloads=0;
  const viewerOK=()=>playing&&!document.hidden&&!errorSince&&navigator.onLine!==false&&$('viewer').open&&(boothView?vendor?.displaying(boothView.booth):viewerUser&&onTable()&&!!reportedPos&&inTable(reportedPos)&&members.some(p=>p.id===viewerUser&&p.shared&&inTable(p)&&inTable(displayAt(p))&&p.revision===viewerRevision));
  // Booth-only, read-only. The same server RPC as binder.js redacts non-public
  // amounts and rejects cards whose photo path no longer matches the publication.
  function exhibitPriceControls(){
    const toggle=$('booth-price-toggle'),modes=toggle.parentElement,info=$('booth-price-info');
    const viewer=$('viewer'),single=$('page-img'),overview=$('binder-overview');
    const layouts={4:[2,2],6:[2,3],9:[3,3],12:[3,4]};
    let session=null,byPage=new Map(),visible=false,request=0,expiry=0;
    const current=s=>!!s&&s===session&&s.rid===viewSerial&&boothView?.id===s.id&&viewerOK();
    const money=n=>n.toLocaleString('ko-KR')+'원';
    const label=n=>n>=100000000&&n%100000000===0?n/100000000+'억원':
      n>=10000&&n%1000===0?n/10000+'만원':money(n);
    const forgetDetail=()=>{info.hidden=true;info.textContent='';};
    function draw(img,index){
      const host=img.parentElement;
      if(!host)return;
      host.querySelector('.booth-price-grid')?.remove();
      if(!visible||!current(session)||index<=0||img.hidden||!img.complete||!img.naturalWidth)return;
      const cards=byPage.get(pages[index]?.id);
      if(!cards?.size||!img.clientWidth||!img.clientHeight)return;
      // Fit the actual photo, excluding binder borders, captions and contain letterboxing.
      const scale=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
      const width=img.naturalWidth*scale,height=img.naturalHeight*scale;
      const [cols,rows]=session.layout,small=img!==single;
      const grid=make('span','booth-price-grid');
      Object.assign(grid.style,{left:(img.offsetLeft+(img.clientWidth-width)/2)+'px',
        top:(img.offsetTop+(img.clientHeight-height)/2)+'px',width:width+'px',height:height+'px',
        gridTemplateColumns:'repeat('+cols+',minmax(0,1fr))',gridTemplateRows:'repeat('+rows+',minmax(0,1fr))'});
      for(const [slot,price] of cards){
        // Overview cells are already buttons: don't nest interactive controls.
        const marker=make(small?'span':'button','booth-price-marker');
        marker.style.gridColumn=String((slot-1)%cols+1);marker.style.gridRow=String(Math.floor((slot-1)/cols)+1);
        const full=slot+'번 카드 · 희망 가격 '+money(price);
        const pill=make('span','booth-price-label',label(price));marker.append(pill);
        const available=width/cols-(small?5:9);
        pill.style.fontSize=Math.max(7,Math.min(small?10:12,available/(pill.textContent.length*.62+1.45)))+'px';
        if(!small){
          marker.type='button';marker.setAttribute('aria-label',full);
          marker.addEventListener('click',()=>{
            if(!visible||!current(session)||shownIndex!==index||!marker.isConnected)return;
            info.textContent=full;info.hidden=false;
          });
        }
        grid.append(marker);
      }
      host.append(grid);
    }
    function paint(){
      viewer.querySelectorAll('.booth-price-grid').forEach(n=>n.remove());
      if(!visible||!current(session))return;
      if(viewMode==='single')draw(single,shownIndex);
      else for(const img of overview.querySelectorAll('img'))draw(img,Number(img.parentElement.dataset.index));
    }
    function update(){
      const available=current(session)&&byPage.size>0;
      if(!available)visible=false;
      toggle.hidden=!available;modes.classList.toggle('with-prices',available);
      toggle.setAttribute('aria-checked',String(visible));$('booth-price-state').textContent=visible?'ON':'OFF';
      forgetDetail();paint();
    }
    function clear(){
      request++;session=null;visible=false;byPage.clear();clearTimeout(expiry);
      toggle.disabled=false;update();
    }
    async function refresh(turnOn=false){
      const s=session;if(!current(s))return;
      const seq=++request;
      if(turnOn)toggle.disabled=true;
      let result;
      try{const {data,error}=await client.rpc('binder_public_trade',{p_binder:s.id});if(!error)result=data;}catch{}
      if(seq!==request||!current(s))return;
      toggle.disabled=false;
      const next=new Map();
      if(result?.price_public===true)for(const card of list(result.cards)){
        if(!s.ids.has(card?.page_id)||!Number.isInteger(card.slot)||card.slot<1||card.slot>s.pockets||
           !Number.isSafeInteger(card.price_krw)||card.price_krw<0||card.price_krw>1000000000)continue;
        if(!next.has(card.page_id))next.set(card.page_id,new Map());
        next.get(card.page_id).set(card.slot,card.price_krw);
      }
      clearTimeout(expiry);
      // Fail closed even if a later visibility check stalls.
      expiry=setTimeout(()=>{if(session===s){byPage.clear();update();}},24000);
      const diff=byPage.size!==next.size||[...next].some(([id,slots])=>{
        const prev=byPage.get(id);return prev?.size!==slots.size||[...slots].some(([k,v])=>prev.get(k)!==v);
      });
      byPage=next;if(turnOn)visible=true;
      if(diff||turnOn||!next.size)update();
    }
    function open(data,rid){
      if(!boothView||!layouts[data.pockets])return;
      session={id:data.binder_id,rid,pockets:data.pockets,layout:layouts[data.pockets],
        ids:new Set(pages.slice(1).map(p=>p.id).filter(id=>typeof id==='string'&&id))};
      void refresh();
    }
    toggle.addEventListener('click',()=>{
      if(!current(session)||toggle.hidden)return;
      if(visible){visible=false;update();}else void refresh(true);
    });
    single.addEventListener('load',()=>{if(viewMode==='single')draw(single,shownIndex);});
    overview.addEventListener('load',e=>{
      if(viewMode==='all'&&e.target.tagName==='IMG')draw(e.target,Number(e.target.parentElement.dataset.index));
    },true);
    if(typeof ResizeObserver==='function'){
      const resize=new ResizeObserver(()=>{if(visible)paint();});
      resize.observe(single);resize.observe(overview);
    }else window.addEventListener('resize',paint);
    return {open,clear,refresh,paint,forgetDetail};
  }
  const boothPrices=exhibitPriceControls();
  function disposeCacheEntry(path){const e=cache.get(path);if(!e)return;cache.delete(path);if(e.url)URL.revokeObjectURL(e.url);}
  function clearOverview(){overviewEpoch++;overviewObs?.disconnect();overviewObs=null;$('binder-overview').replaceChildren();}
  function clearImage(){boothPrices.clear();turnSerial++;cacheEpoch++;clearOverview();$('page-img').hidden=true;$('page-img').removeAttribute('src');$('cover-placeholder').hidden=true;shownIndex=-1;shownPath=null;for(const k of [...cache.keys()])disposeCacheEntry(k);pumpDownloads();}
  function resetView(){
    clearTimeout(boothTimer);boothView=null;viewSerial++;viewerUser=null;viewerRevision=null;
    pages=[];pageIndex=0;swipe=null;clearImage();$('moa-viewer-select').replaceChildren();
    $('moa-viewer-selector').hidden=true;$('viewer-description').textContent='';$('viewer-title').textContent='공개 바인더';
  }
  function closeViewer(message){resetView();if($('viewer').open)$('viewer').close();if(message&&playing){if(chatUI)chatUI.msg(message,true);else $('chat-note').textContent=message;}}
  $('viewer').addEventListener('close',()=>{if(!$('viewer').open)resetView();});
  for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',button.dataset.close==='picker'?closePicker:()=>closeViewer());
  function showPageCount(){$('page-no').textContent=pages.length?(pageIndex===0?'표지':pageIndex+'페이지')+' · '+Math.max(0,pages.length-1)+'면':'';$('prev').disabled=pageIndex<=0||!pages.length||viewMode!=='single';$('next').disabled=pageIndex>=pages.length-1||viewMode!=='single';}
  function validatePath(path){return typeof path==='string'&&path.length>0&&path.length<600&&!path.startsWith('/')&&!/[\\?#%\x00-\x1F]/.test(path)&&path.split('/').every(v=>v&&v!=='.'&&v!=='..');}
  const boundOk=j=>j.epoch===cacheEpoch&&cache.get(j.path)===j.e&&viewerOK();
  function pumpDownloads(){
    while(activeDownloads<2&&downloads.length){
      const j=downloads.shift();if(!boundOk(j)){j.reject(Error('STALE_VIEW'));continue;}
      activeDownloads++;
      (async()=>{
        const {data,error}=await client.storage.from('binders').download(j.path);
        if(error||!(data instanceof Blob)||!/^image\/(?:avif|webp|jpeg|png|gif|heic|heif)$/i.test(data.type))throw Error('BAD_IMAGE');
        if(!boundOk(j))throw Error('STALE_VIEW');
        const url=URL.createObjectURL(data);j.e.url=url;
        const img=new Image();
        await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('IMAGE_TIMEOUT')),9000);img.onload=()=>{clearTimeout(timer);res();};img.onerror=()=>{clearTimeout(timer);rej(Error('BAD_IMAGE'));};img.src=url;if(img.complete&&img.naturalWidth){clearTimeout(timer);res();}});
        if(typeof img.decode==='function')await img.decode().catch(()=>{});
        if(!boundOk(j))throw Error('STALE_VIEW');return url;
      })().then(j.resolve,j.reject).finally(()=>{activeDownloads--;pumpDownloads();});
    }
  }
  function pageURL(path,priority=false){
    if(!validatePath(path)||!viewerOK())return Promise.reject(Error('BINDER_UNAVAILABLE'));
    if(cache.has(path))return cache.get(path).task;
    const e={url:null,task:null};cache.set(path,e);
    e.task=new Promise((resolve,reject)=>{const j={path,e,epoch:cacheEpoch,resolve,reject};if(priority)downloads.unshift(j);else downloads.push(j);pumpDownloads();}).catch(err=>{if(cache.get(path)===e)disposeCacheEntry(path);throw err;});
    return e.task;
  }
  function pruneSingle(){const keep=new Set(pages.slice(Math.max(0,pageIndex-2),pageIndex+3).map(p=>p.path).filter(Boolean));if(shownPath)keep.add(shownPath);for(const path of [...cache.keys()])if(!keep.has(path))disposeCacheEntry(path);}
  function prefetchNeighbors(){for(const k of [pageIndex+1,pageIndex-1])if(pages[k]?.path)pageURL(pages[k].path).catch(()=>{});}
  async function loadPage(){
    if(viewMode!=='single'||!viewerOK())return;
    boothPrices.forgetDetail();
    const page=pages[pageIndex],i=pageIndex,serial=++turnSerial;showPageCount();if(!page)return;
    const img=$('page-img'),placeholder=$('cover-placeholder');
    if(!page.path){img.hidden=true;img.removeAttribute('src');placeholder.hidden=false;placeholder.textContent=coverTitle;placeholder.style.backgroundColor=coverColor;shownIndex=i;shownPath=null;boothPrices.paint();$('viewer-status').textContent='읽기 전용';pruneSingle();prefetchNeighbors();return;}
    $('viewer-status').textContent=(i===0?'표지':i+'페이지')+' 불러오는 중…';pruneSingle();
    try{
      const url=await pageURL(page.path,true);if(serial!==turnSerial||viewMode!=='single'||!viewerOK())return;
      img.alt=i===0?'바인더 표지':i+'페이지';img.src=url;img.hidden=false;placeholder.hidden=true;shownIndex=i;shownPath=page.path;
      boothPrices.paint();$('viewer-status').textContent='읽기 전용';pruneSingle();prefetchNeighbors();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)img.animate?.([{opacity:.9},{opacity:1}],{duration:130,easing:'ease-out'});
    }catch(_){if(serial===turnSerial&&viewerOK()){if(shownIndex>=0)pageIndex=shownIndex;showPageCount();$('viewer-status').textContent='이 페이지의 이미지를 불러오지 못했어요.';}}
  }
  function renderOverview(){
    clearOverview();const epoch=overviewEpoch,host=$('binder-overview'),wanted=new Set(),queue=[];let active=0;
    const pump=()=>{while(active<2&&queue.length){const cell=queue.shift();if(!wanted.has(cell)||cell.dataset.loaded==='1'||cell.dataset.loading==='1')continue;const i=Number(cell.dataset.index),path=pages[i]?.path;if(!path)continue;cell.dataset.loading='1';active++;
      pageURL(path).then(url=>{if(epoch!==overviewEpoch||viewMode!=='all'||!viewerOK()||!cell.isConnected||!wanted.has(cell))return;const im=make('img');im.alt=i===0?'바인더 표지':i+'페이지';im.src=url;cell.prepend(im);cell.dataset.loaded='1';}).catch(()=>{}).finally(()=>{delete cell.dataset.loading;active--;if(epoch===overviewEpoch)pump();});
    }};
    for(const [i,p] of pages.entries()){const btn=make('button','lounge-overview-page');btn.type='button';btn.dataset.index=String(i);btn.append(make('span','',i===0?'표지':i+'페이지'));if(!p.path){btn.textContent=coverTitle;btn.style.backgroundColor=coverColor;}btn.addEventListener('click',()=>{pageIndex=i;setViewMode('single')});host.append(btn);}
    if(typeof IntersectionObserver==='function'){overviewObs=new IntersectionObserver(entries=>{if(epoch!==overviewEpoch)return;for(const entry of entries){const cell=entry.target,path=pages[Number(cell.dataset.index)]?.path;if(entry.isIntersecting){wanted.add(cell);queue.push(cell);}else{wanted.delete(cell);cell.querySelector('.booth-price-grid')?.remove();cell.querySelector('img')?.remove();delete cell.dataset.loaded;if(path&&path!==shownPath&&![...wanted].some(x=>pages[Number(x.dataset.index)]?.path===path))disposeCacheEntry(path);}}pump();},{root:$('viewer'),rootMargin:'160px'});for(const c of host.children)overviewObs.observe(c);}
    else{for(const c of [...host.children].slice(0,6)){wanted.add(c);queue.push(c);}pump();}
  }
  function setViewMode(mode){
    boothPrices.forgetDetail();turnSerial++;viewMode=mode==='all'?'all':'single';$('mode-single').setAttribute('aria-pressed',String(viewMode==='single'));$('mode-all').setAttribute('aria-pressed',String(viewMode==='all'));
    $('binder-overview').hidden=viewMode!=='all';$('binder-single').hidden=viewMode==='all';$('prev').parentElement.hidden=viewMode==='all';
    if(viewMode==='all'){boothPrices.paint();renderOverview();$('viewer-status').textContent='확대할 페이지를 선택해 주세요.';}
    else{clearOverview();$('page-img').hidden=!shownPath;$('cover-placeholder').hidden=!!shownPath||shownIndex<0;void loadPage();}
  }
  // A booth is an explicit, persistent exhibition. It never grants access to peer shares.
  function watchExhibit(rid){
    clearTimeout(boothTimer);
    boothTimer=setTimeout(async()=>{
      if(!boothView||rid!==viewSerial||!viewerOK())return;
      try{
        const rows=await vendor.refreshBooks(boothView.booth);
        if(!boothView||rid!==viewSerial||!viewerOK())return;
        if(rows&&!rows.some(b=>b.id===boothView.id&&b.revision===boothView.revision)){
          closeViewer();vendor.bookStatus('전시가 변경됐어요. 목록에서 다시 선택해 주세요.');return;
        }
        if(rows)void boothPrices.refresh();
        watchExhibit(rid);
      }catch{if(boothView&&rid===viewSerial){closeViewer();vendor.bookStatus('전시 상태를 확인하지 못했어요. 다시 열어 주세요.',true);}}
    },15000);
  }
  function openBoothBinder(booth,id){
    if(!vendor?.displaying(booth)||!uuid.test(id)||$('viewer').open)return;
    if(errorSince||navigator.onLine===false){vendor.bookStatus('연결 상태를 확인해 주세요.',true);return;}
    held.clear();target=null;stopJoystick();resetView();boothView={booth,id};
    $('viewer-title').textContent='전시 바인더';$('viewer').showModal();
    void selectViewerBinder(id);
  }
  async function selectViewerBinder(binderId=null){
    if(!viewerOK())return;const id=viewerUser,rid=++viewSerial,version=generation;pageIndex=0;pages=[];clearImage();showPageCount();const menu=$('moa-viewer-select');menu.disabled=true;$('viewer-status').textContent='바인더를 불러오는 중이에요.';
    try{
      if(!boothView){
        await spaceBinderAction();
        if(rid!==viewSerial||version!==generation||!viewerOK())return;
      }
      const data=boothView?await vendor.readBook(boothView.booth,binderId):await rpc('view',binderId?{user_id:id,binder_id:binderId}:{user_id:id});
      if(rid!==viewSerial||version!==generation||!viewerOK())return;
      if(boothView){
        if(!list(data.binders).some(b=>b.id===binderId))throw Error('BINDER_UNAVAILABLE');
        boothView.id=binderId;boothView.revision=data.revision;watchExhibit(rid);
      }
      const options=list(data?.binders).filter(x=>uuid.test(x?.id||'')).slice(0,boothView?undefined:30);
      menu.replaceChildren(...options.map(b=>{const o=make('option','',cleanText(b.title,90,'이름 없는 바인더'));o.value=b.id;return o;}));if(data?.binder_id)menu.value=data.binder_id;
      $('moa-viewer-selector').hidden=options.length<2;menu.disabled=options.length<2;
      coverTitle=cleanText(data?.title,90,'공개 바인더');coverColor=/^#[0-9A-Fa-f]{6}$/.test(data?.cover_color||'')?data.cover_color:'#b9a6ca';
      const content=list(data?.pages).filter(p=>validatePath(p?.path)).slice(0,60);pages=[{id:'cover',path:validatePath(data?.cover)?data.cover:null},...content];
      $('viewer-title').textContent=coverTitle;$('viewer-description').textContent=cleanText(data?.description,240,'');
      if(boothView)boothPrices.open(data,rid);
      const ratio=({4:.76,6:.52,9:.76,12:.58})[data?.pockets]||.76;$('viewer').style.setProperty('--binder-ratio',String(ratio));setViewMode('single');
    }catch(error){if(rid===viewSerial&&version===generation&&$('viewer').open){
      if(boothView){
        const booth=boothView.booth;closeViewer();
        void vendor.refreshBooks(booth).catch(()=>{}).finally(()=>{
          if(vendor.displaying(booth))vendor.bookStatus(errorText(error,'전시가 종료됐거나 바인더를 열 수 없어요.'),true);
        });return;
      }
      menu.disabled=menu.options.length<2;$('viewer-status').textContent=errorText(error,'현재 바인더를 볼 수 없어요. 공유 상태를 다시 확인해 주세요.');}}
  }
  async function openViewer(id,binderId=null){
    if(!zoneReady()||$('viewer').open||id===self)return;
    const peer=members.find(p=>p.id===id&&zoneBooks(p)>0);if(!peer)return;
    held.clear();target=null;stopJoystick();resetView();viewerUser=id;viewerRevision=peer.revision;$('moa-viewer-selector').hidden=true;$('moa-viewer-select').replaceChildren();$('viewer-title').textContent='공개 바인더';$('viewer-description').textContent='';$('viewer').showModal();await selectViewerBinder(binderId);
  }
  $('moa-viewer-select').addEventListener('change',e=>void selectViewerBinder(e.target.value));$('mode-single').onclick=()=>setViewMode('single');$('mode-all').onclick=()=>setViewMode('all');
  function turn(d){if(viewMode!=='single'||!viewerOK()||pageIndex+d<0||pageIndex+d>=pages.length)return;pageIndex+=d;void loadPage();}
  $('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);let swipe=null;
  $('binder-single').addEventListener('pointerdown',e=>{if(e.button===0)swipe={x:e.clientX,y:e.clientY,id:e.pointerId};});
  $('binder-single').addEventListener('pointerup',e=>{if(!swipe||swipe.id!==e.pointerId)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1);});
  $('binder-single').addEventListener('pointercancel',()=>{swipe=null;});
  authenticate();
})();
