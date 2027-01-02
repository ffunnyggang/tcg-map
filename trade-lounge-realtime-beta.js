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
    ['볼캡','스파이크','사이드 파트','웨이브','헤어밴드'],
    ['기본','볼터치','둥근 안경','미소','주근깨'],
    ['티셔츠','스트라이프','재킷','후디','멜빵']
  ];
  const palettes=[
    [],
    [['먹색','#4c3e56'],['초콜릿','#805343'],['애쉬','#a8aac2'],['라벤더','#8963c5']],
    [['밝은 톤','#ffdbad'],['피치 톤','#eeb187'],['웜 톤','#c78660'],['딥 톤','#9b6250']],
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
  function renderFrame(ctx,frame,skinMode,hair,top,bottom,base,kit=null,faceTint=null){
    const px=ctx.getImageData(frame.left,frame.y,tile,tile), p=px.data;
    const isBack=frame.row===2, isFront=frame.row===0;
    const skinXs=[],skinYs=[];
    const range=Math.max(1,frame.foot-frame.top);
    for(let i=0;i<p.length;i+=4){
      if(p[i+3]<40)continue;
      const x=(i/4)%tile,y=Math.floor(i/4/tile), height=(y-frame.top)/Math.max(1,frame.foot-frame.top);
      const r=p[i],g=p[i+1],b=p[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
      if(hi<57)continue; // keep the original outline and dark folds
      const skin=r>145&&g>80&&r>g+8&&g>b+9&&r-b>32;
      if(!isBack&&skin&&height>.32&&height<.57){skinXs.push(x);skinYs.push(y);}
      let changed=null;
      const hairLimit=isBack?.60:(base===1?.42:base===3?.59:.50);
      const isBob=base===2&&(r-b>15&&b>=g-4);
      if(kit&&hair&&height<.56&&((isBob&&r>g+20)||(base!==2&&(b>r+10||b>g+18)))){
        // Use the same hair paint for a dark cap, the light pony, and the coral bob.
        const lum=(.24*r+.56*g+.2*b)/255;
        const amount=base===2||base===3?1.35:2.15;
        changed=hair.map((v,k)=>Math.round(v*Math.min(1,lum*amount)+(255-v)*Math.max(0,lum-(base>=2?.61:.28))*.85));
      }else if(hair&&height<hairLimit&&!skin&&(hi-lo>21||hi<126)){
        changed=spread(hair,r,g,b,.83);
      }else if(skin&&!isBack&&height>.36&&height<.58){
        if(skinMode===1&&x%3<2)changed=[Math.min(255,r+9),Math.max(0,g-11),Math.max(0,b-6)];
        if(kit&&(kit[4]>0||faceTint)){
          changed=spread(faceTint||parseColor(palettes[2][kit[4]][1]),r,g,b,faceTint?.92:.76);
          if(skinMode===1&&x%3<2){changed[0]=Math.min(255,changed[0]+9);changed[1]=Math.max(0,changed[1]-11);}
        }
        if(skinMode===3&&!kit)changed=[Math.max(0,r-21),Math.max(0,g-29),Math.max(0,b-38)];
      }else if(!kit&&top&&height>=.55&&height<.76&&!skin){
        changed=spread(top,r,g,b,.78);
      }else if(!kit&&bottom&&height>=.74&&height<.89&&!skin){
        changed=spread(bottom,r,g,b,.79);
      }
      if(changed)[p[i],p[i+1],p[i+2]]=changed;
    }
    ctx.putImageData(px,frame.left,frame.y);
    if(isBack||skinXs.length<20||!(skinMode===2||kit&&(skinMode===1||skinMode===3||skinMode===4)))return;
    skinXs.sort((a,b)=>a-b);skinYs.sort((a,b)=>a-b);
    const min=skinXs[Math.floor(skinXs.length*.09)],max=skinXs[Math.floor(skinXs.length*.91)];
    const y=frame.y+skinYs[Math.floor(skinYs.length*(isFront?.29:.33))];
    const cx=frame.left+(min+max)/2,radius=Math.max(2.5,Math.min(4.2,(max-min)*.17));
    const offset=isFront?radius*1.4:0;
    ctx.save();ctx.lineWidth=kit?1.8:1.1;ctx.strokeStyle='#372746';ctx.fillStyle='#d0d9ff60';
    if(skinMode===1){
      ctx.fillStyle='#f383a3c4';
      for(const x of isFront?[cx-7,cx+7]:[cx+(frame.row===1?-2:2)])ctx.fillRect(Math.round(x-2),Math.round(y+3),5,3);
      ctx.restore();return;
    }
    if(skinMode===3){
      const x=cx+(isFront?0:frame.row===1?3:-3);
      ctx.fillStyle='#613043';ctx.beginPath();ctx.arc(x,y+5,4,.14,Math.PI-.14);ctx.fill();
      ctx.fillStyle='#fff3e7';ctx.fillRect(Math.round(x-2.5),Math.round(y+5),5,1);
      ctx.restore();return;
    }
    if(skinMode===4){
      ctx.fillStyle='#8e513e';
      for(const side of isFront?[-1,1]:[frame.row===1?1:-1])for(let j=0;j<4;j++)
        ctx.fillRect(Math.round(cx+side*(3+j*1.8)),Math.round(y+3+(j%2)),1,1);
      ctx.restore();return;
    }
    for(const x of isFront?[cx-offset,cx+offset]:[cx+(frame.row===1?1.2:-1.2)]){
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.82,0,0,2*Math.PI);ctx.fill();ctx.stroke();
    }
    if(isFront){ctx.beginPath();ctx.moveTo(cx-offset+radius,y);ctx.lineTo(cx+offset-radius,y);ctx.stroke();}
    ctx.restore();
  }
  // The studio keeps its original 3-column × 4-direction atlas and numeric IDs.
  // Compose garments independently of the head. All points are local to a tile,
  // with the neck at y=49 and the soles at y=82. Side views face right, mirrored on the left.
  function dressStudio(sheet,frames,kit,hair,shirt,skin){
    const [sex,h,,,,look]=kit;
    const original=canvasFor(sheet.width,sheet.height);
    original.getContext('2d').drawImage(sheet,0,0);
    const c=sheet.getContext('2d');
    c.clearRect(0,0,sheet.width,sheet.height);
    const ink='#1c142f',white='#fff9ed',ice='#c3c8ed',gold='#ffd057',pink='#ff658e';
    const shade=(rgb,other,a)=>'rgb('+rgb.map((v,i)=>Math.round(v*(1-a)+a*other[i])).join(',')+')';
    const tones=rgb=>[shade(rgb,[24,16,49],.65),shade(rgb,[38,24,73],.32),
      shade(rgb,[189,159,187],.06),shade(rgb,[255,230,227],.38),shade(rgb,[255,251,236],.72)];
    const [deep,shadeH,mainH,shine,glint]=tones(hair);
    const [edge,fold,cloth,lit,trim]=tones(shirt);
    const flesh='rgb('+skin.join(',')+')',tan=shade(skin,[134,50,58],.33);
    const pants=look===4?shade(shirt,[32,47,92],.47):look===1?'#967054':look===3?'#383453':'#332c46';
    const pathCache=dressStudio.paths||(dressStudio.paths=new Map());
    function path(s){
      if(!pathCache.has(s))pathCache.set(s,new Path2D(s));
      return pathCache.get(s);
    }
    function shape(s,color,line=ink,width=2){
      const p=path(s);c.fillStyle=color;c.fill(p);
      if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p);}
    }
    const fill=(s,color)=>shape(s,color,null);
    const stroke=(s,color,width=1.6)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(path(s));};
    const block=(x,y,w,z,color)=>{c.fillStyle=color;c.fillRect(x,y,w,z)};
    const at=(x,y,flip,draw)=>{c.save();c.translate(x,y);c.scale(flip,1);draw();c.restore()};
    const gleam=(x,y,r,col)=>at(x,y,1,()=>{c.scale(r,r);fill('M0 -1L.27 -.26 1 0 .27 .26 0 1 -.27 .26 -1 0 -.27 -.26Z',col)});
    function leg(x,y,dir,far,profile){
      at(x,y,dir,()=>{
        // Ankle boots for overalls, trainers and contrasting socks for the other outfits.
        const shorts=look===0||look===1;
        c.save();
        // Swing each leg from its hip. Never translate a detached shin sideways.
        if(profile){
          c.translate(0,-5);c.rotate(-Math.atan2(x,y-66));c.scale(1,Math.hypot(x,y-66)/11);c.translate(0,5);
        }
        shape('M-4 -16L4 -16 4 -5 3 -3 -4 -3Z',shorts?flesh:pants);
        if(shorts){block(-3,-7,6,3,white);block(-3,-7,6,1,cloth)}
        else block(-3,-14,2,8,look===4?'#798cc7':'#625777');
        c.restore();
        if(profile)c.rotate(x>5?-.30:x<-5?.42:0);
        const shoe=look===4?'#bd7543':look===2?white:cloth;
        if(!profile){
          shape('M-5 -5Q-5 -8 0 -8Q5 -8 6 -4L6 -1 4 0H-4L-5 -2Z',far?fold:shoe);
          fill('M-4 -3Q0 -5 5 -3L5 -1H-4Z',far?ice:white);
          block(-2,-6,5,1.5,look===2?cloth:white);
          if(!far)stroke('M-3 -2H3',ice,1);
          return;
        }
        c.scale(1.08,1);
        shape('M-5 -6L-3 -8H1L4 -6Q9 -5 8 -1L6 0H-4L-5 -1Z',far?fold:shoe);
        block(-3,-7,5,2,far?edge:lit);
        block(-4,-2,11,1.5,far?ice:white);block(0,-5,4,1.5,look===2?cloth:white);
        block(-4,-6,2,3,look===4?'#884026':edge);
      });
    }
    function arm(x,y,dir,swing){
      at(x,y,dir,()=>{
        c.rotate(swing);
        const short=look===0||look===4;
        const sleeve=look===2||look===4?white:cloth;
        shape('M-3 5L3 4 4 11 2 14H-2L-4 12Z',flesh);
        fill('M-3 8L-1 9 -1 12 1 13 -2 13 -3 11Z',tan);
        shape(short?'M-5 1L-4 -2H1L4 0 5 6 -5 8Z':'M-5 1L-4 -2H2L4 1 5 7 4 11H-4L-5 7Z',sleeve);
        stroke(short?'M-3 6L4 4':'M-3 9H4',look===2||look===4?cloth:fold,2.5);
        if(look===1)stroke('M-3 2H3M-4 6H4',white,2);
        if(look===2)block(-3,6,7,1,cloth);
        if(look===3)stroke('M-3 6L-1 3',lit,2);
        block(1,0,2,2,look===4?ice:trim);
      });
    }
    function torso(side,back){
      c.save();if(side)c.scale(.76,1);
      shape('M-10 60H10L11 69 5 72 0 69 -6 72 -11 69Z',pants);
      stroke('M-9 68L-5 69M5 69L9 68',look===1?'#dfb881':'#685d84',1.6);
      if(look===0){
        // Relaxed graphic tee, star patch and coloured sleeve binding.
        shape('M-6 48L-12 51 -11 59 -12 65 0 67 12 65 11 59 12 51 6 48Z',cloth);
        fill('M-10 52L-7 55 -6 62 9 62 10 59 11 64 0 66 -11 64Z',fold);
        stroke('M-8 63L7 63',trim,1.2);
        if(!side){
          stroke('M-5 50Q0 56 5 50',edge,2.1);
          gleam(0,58,5,white);gleam(5,55,2,gold);
        }else block(8,55,2,6,white);
      }else if(look===1){
        // Marine rugby stripes with a dark V scarf and contrasting collar.
        shape('M-10 50H10L12 65Q0 68 -12 65Z',white);
        block(-10,53,20,3,cloth);block(-10,59,21,3,cloth);
        block(-10,64,20,1.8,fold);
        shape(back?'M-9 50H9L7 57H-7Z':'M-9 49H9L0 57Z',edge,ink,1.2);
        if(!back)shape('M-2 55L1 55 3 60 0 62 -1 58 -4 60Z',pink,ink,1);
        else stroke('M-5 55H5',trim);
      }else if(look===2){
        // Varsity: cream sleeves, ribbed waistband and a chenille F.
        shape('M-7 47L-12 50 -12 64 -9 68H9L12 64V50L7 47Z',cloth);
        fill('M-11 55L-8 60 0 63 8 60 11 55V65H-11Z',fold);
        block(-10,64,20,3,edge);block(-10,65,20,1,white);
        if(!back){
          shape('M-5 50L0 52 5 50 2 57V66H-2V57Z',white,ink,1.3);
          block(4,54,5,2,white);block(4,54,2,7,white);block(4,57,4,1.8,white);
          stroke('M-9 61L-6 63',trim,1.5);
        }else{
          block(-4,53,8,2,white);block(-4,55,3,7,white);block(-3,57,6,2,white);
        }
      }else if(look===3){
        // Oversized hoodie with separate hood, cords, ribbing and pouch.
        shape('M-10 48H10L13 64 11 69H-11L-13 64Z',cloth);
        block(-10,66,20,2,fold);
        shape(back?'M-14 48Q-15 57 0 63Q15 57 14 48Z':'M-15 47Q-18 54 -4 57L0 55 5 57Q17 54 15 47Z',fold);
        if(!back){
          stroke('M-10 53L-3 56M3 56L10 53',lit,2);
          stroke('M-4 54V59M4 54V60',white,1.7);
          fill('M-5 60H5L9 65H-9Z',fold);stroke('M-5 60H5',lit);
          block(-5,58,2,2,gold);block(3,59,2,2,gold);
        }else stroke('M-8 54L0 59 8 54',lit,1.6);
      }else{
        // Denim dungarees over a coloured top, brass fasteners, crossed back.
        shape('M-11 50H11V63H-11Z',trim);
        stroke(back?'M-8 50L6 62M8 50L-6 62':'M-8 49L-6 59M8 49L6 59','#35446c',4);
        shape('M-8 56H8L9 61H11V67H-11V61H-9Z',pants,ink,1.5);
        block(-7,56,3,3,gold);block(4,56,3,3,gold);
        shape('M-4 59H4V63L0 65 -4 63Z',cloth,edge,1);
        block(-3,60,6,1,white);
      }
      if(side&&look===3){
        shape('M-11 46Q-20 48 -15 56L-8 58 1 51Z',cloth);
        stroke('M-13 52L-10 54',trim,2);
      }
      if(side&&look===0){
        shape('M-14 49H-9V65H-17Q-21 60 -18 52Z',fold);
        block(-17,54,6,6,trim);gleam(-14,57,3,white);
      }
      c.restore();
    }
    function body(side,back,beat,bob){
      const f=back?-1:1;
      if(side){
        leg(-beat*11-1,79,1,true,true);
        leg(beat*11+1,beat===0?82:79,1,false,true);
        arm(4,50+bob,1,-beat*.93);
      }else{
        for(const dir of [-1,1]){
          const near=dir*beat*f;
          leg(dir*(near===0?6:5),near<0?78:82,dir,near<0,false);
        }
      }
      at(0,bob,1,()=>{
        torso(side,back);
        if(side)arm(-1,51,1,beat*.96);
        else for(const dir of [-1,1])arm(dir*13,52+dir*beat*f*2,dir,-.16+dir*beat*f*.19);
      });
    }
    function hairBase(back,beat){
      // Layers behind the shoulders. The bandanna tails swing with the stride.
      if(h===3){
        shape('M-19 25Q-29 33 -24 42Q-31 47 -23 53Q-20 57 -11 51L-8 36 9 38 12 52Q22 57 25 50L22 48Q30 42 21 28Z',shadeH);
        stroke('M-21 37Q-26 42 -21 45L-24 49M21 36Q26 39 20 46',mainH,2);
      }
      if(h===4&&sex){
        at(-12+beat,0,1,()=>{
          shape('M5 21Q-10 21 -13 10Q-12 2 -2 4Q8 5 7 15Z',mainH);
          stroke('M-10 11Q-10 6 -4 7',shine,2.3);
        });
      }
      if(h===4){
        at(-20,31+beat,1,()=>{
          shape('M4 -1Q-1 7 -9 11L-4 11 -5 17Q4 10 6 3Z',pink,ink,1.65);
          shape('M0 3Q-4 1 -12 4L-9 0 -13 -3Q-4 -5 2 0Z',gold,ink,1.5);
        });
      }
    }
    function haircut(side,back){
      if(h===2){
        // Clean swept part, short sides, defined parting and two light streaks.
        shape('M-21 39L-25 30 -21 20 -13 16 -16 12 -6 13Q3 5 11 13L18 11 17 16Q26 18 23 33L19 40 14 34 10 30 -8 30Z',mainH);
        fill('M-23 30Q-8 28 9 15L15 20Q20 25 23 24L22 34 18 41 10 32 -4 31 -20 39Z',shadeH);
        shape('M-22 28Q-25 36 -17 44L-14 36 -6 34Q8 33 11 20Q12 34 20 39L22 30 18 21 11 16Z',mainH,deep,1.4);
        fill('M-22 26Q-19 20 -8 16L5 13 0 17 8 15Q-6 26 -22 26Z',shine);
        stroke('M-14 21L-7 18M-4 17L0 16',glint,1.8);
        stroke('M10 14L12 19 17 22M-16 34Q-3 30 4 24',deep,1.5);
        if(!back){
          fill('M-17 34Q-1 36 10 22Q3 37 -14 40L-11 36Z',shadeH);
          shape('M-11 36Q3 31 10 22L10 33 5 31 -5 39 -4 35Z',mainH,deep,1.3);
        }
        if(sex&&!back){
          stroke('M15 28L20 32M14 31L19 35',gold,2);
          block(19,32,2,2,white);
        }
      }
      if(h===3){
        // Wide scalloped curls frame, rather than cover, the eyes.
        shape('M-22 40Q-30 37 -24 29Q-29 21 -19 18Q-18 11 -10 13Q-3 5 3 12Q15 7 17 17Q26 15 24 26Q32 30 24 37L20 44 15 37 9 32 0 29 -10 34 -15 44Z',mainH);
        fill('M-23 24Q-19 15 -11 17Q-7 11 0 15Q11 11 14 18Q22 18 20 24Q15 19 10 23Q6 18 -2 21Q-6 18 -13 23Q-17 20 -23 24Z',shine);
        shape('M-22 29Q-23 40 -15 40L-14 34Q-9 38 -5 32Q-3 40 3 38Q0 36 5 31Q11 39 17 35L20 44Q29 36 23 27Q19 33 16 26Q13 34 7 26Q0 32 -4 26Q-10 34 -13 27Q-17 34 -22 29Z',shadeH,deep,1.2);
        stroke('M-18 20L-15 19M-8 17L-5 16M7 16L10 17',glint,2);
        stroke('M-19 27Q-15 21 -12 25M-3 25Q2 19 5 24M10 25L15 22',shine,1.7);
      }
      if(h===4){
        shape('M-22 41L-24 34 -22 29 -27 27 -21 23 -24 18 -13 19 -15 12 -5 15 1 9 5 14 16 11 14 16 24 19 21 23 27 28 22 32 20 41 10 34 5 38 0 34 -10 36 -15 43Z',mainH);
        fill('M-19 24L-13 22 -11 17 -5 20 1 14 1 19 9 16 6 21 15 19 17 22 -4 29Z',shine);
        stroke('M-9 23L-6 21M3 21L7 19',glint,2);
        shape('M-23 28Q0 22 23 27L23 34Q0 30 -23 35Z',gold,ink,1.6);
        stroke('M-21 31Q0 26 20 30',white,2);
        const badge=back?-14:side?1:14;
        at(badge,30,1,()=>{shape('M0 -5L5 0 0 5 -5 0Z',pink,ink,1.4);gleam(0,0,3,white)});
      }
      if(back){
        // No facial pixels on the rear row.
        if(h===2)stroke('M-16 36L-12 41M-6 35L-2 43M13 32L16 39',deep,2);
        if(h===3)stroke('M-17 42Q-13 48 -9 41Q-4 47 0 42Q7 48 12 41Q17 46 20 39',deep,2);
      }else if(!side){
        stroke('M-19 35L-16 42 -14 36M14 35L17 41 18 36',deep,2);
      }else fill('M-19 33Q-18 42 -10 46L-4 41 2 44 4 35Z',shadeH);
    }
    for(const f of frames){
      const col=f.left/tile,beat=1-col,bob=col===0?0:1;
      const side=f.row===1||f.row===3,back=f.row===2,flip=f.row===3?-1:1;
      c.save();c.beginPath();c.rect(f.left,f.y,tile,tile);c.clip();c.translate(f.left+44,f.y);
      c.lineJoin='round';c.lineCap='round';
      // Hair behind the neck, then the independent walking outfit.
      if(h>=2)at(0,bob,flip,()=>hairBase(back,beat));
      at(0,0,flip,()=>body(side,back,beat,bob));
      c.translate(0,bob);
      if(h<2){
        // Keep the original map cap, spike, bob and ponytail, including expressions.
        const outline=back?'M-40 0H40V44L19 47 12 48 0 49 -14 48 -40 46Z':
          side&&h===1&&!sex?(flip>0?'M-40 0H40V50L6 51 -4 46 -40 43Z':'M-40 0H40V43L4 46 -6 51 -40 50Z'):
          'M-40 0H40V44L22 49 14 49 7 52 -7 52 -15 49 -25 49 -40 45Z';
        c.save();c.clip(path(outline));
        c.drawImage(original,f.left,f.y,tile,tile,-44,0,tile,tile);c.restore();
        if(sex&&h===1){
          // Reconnect the free end of the ponytail outside the neckline.
          const dir=f.row===1||back?-1:1;
          at(0,0,dir,()=>{
            shape('M19 42Q18 50 24 51L23 48Q30 50 28 42L23 37Z',mainH,deep,1.5);
            stroke('M23 42L25 45',shine);
          });
        }
      }else{
        c.save();c.scale(flip,1);
        shape('M-20 35Q-23 48 -13 49L-5 50 0 48 6 51 15 48Q23 45 21 29L13 20 -15 20Z',shadeH);
        if(!back){
          // Keep the source face and saved eye, expression and skin settings.
          const offset=side?(sex?13:9):0;
          c.save();c.translate(offset,0);
          shape('M-14 32L-15 42 -11 48 -5 51H6L12 48 14 42 13 32Z',flesh);
          c.clip(path('M-14 37L-14 43 -10 48 -5 50H5L11 47 14 42 14 37Z'));
          c.scale(flip,1);
          c.drawImage(original,f.left,f.y,tile,tile,-44-flip*offset,0,tile,tile);
          c.restore();
        }
        c.translate(side?2:0,0);
        haircut(side,back);c.restore();
      }
      c.restore();
    }
    original.width=original.height=1;
  }
  function generatedAtlas(code,base,variant,colors,key){
    if(atlasCache.has(key))return atlasCache.get(key);
    const pending=loadFrames(base).then(({data,frames})=>{
      const sheet=canvasFor(tile*3,tile*4),ctx=sheet.getContext('2d',{willReadFrequently:!!variant});
      ctx.putImageData(data,0,0);
      if(code>=STUDIO){
        const kit=unpackStudio(code), [,,hc,f,,,oc]=kit;
        const hair=parseColor(colors.hair||palettes[1][hc][1]),top=parseColor(colors.outfit||palettes[3][oc][1]);
        const face=parseColor(colors.face);
        for(const frame of frames)renderFrame(ctx,frame,f,hair,null,null,base,kit,face);
        dressStudio(sheet,frames,kit,hair,top,face||parseColor(palettes[2][kit[4]][1]));
      }else if(variant){
        const [sex,h,f,t,b]=variant;
        const hair=parseColor(hairSets[sex][h][1]),top=parseColor(tops[t][1]),bottom=parseColor(bottoms[b][1]);
        if(f||hair||top||bottom)for(const frame of frames)renderFrame(ctx,frame,f,hair,top,bottom,base);
      }
      return 'url("'+sheet.toDataURL('image/png')+'")';
    }).catch(()=>null);
    if(atlasCache.size>=48)atlasCache.delete(atlasCache.keys().next().value);
    atlasCache.set(key,pending);
    return pending;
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
    sprite.style.setProperty('--avatar','url("'+atlasURL(base)+'")');
    if(typeof Image==='undefined')return;
    generatedAtlas(code,base,variant,colors,key).then(uri=>{
      if(uri&&sprite.dataset.appearance===key){
        sprite.style.setProperty('--avatar',uri);sprite.dataset.normalized='true';
      }
    });
  }
  // Labels follow the atlas, never re-map the stored part or colour IDs.
  const femaleHairNames=['단발','포니테일','사이드 파트','웨이브','헤어밴드'];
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
      input.value=draftColors[colorKey]||palettes[pickerTab][parts[slot+1]][1];
      input.setAttribute('aria-label',colorTitles[pickerTab]+' 직접 선택');
      freeRow.style.setProperty('--picked',input.value);
    }
    const colors=palettes[pickerTab].map(([label,hex],index)=>{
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
    if(request!==entrySerial||playing||$('invite-dialog').open)return;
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
    if(lobbyReady&&!playing&&!$('invite-dialog').open&&!document.hidden&&!$('save-avatar').disabled)refreshEntry().catch(()=>{});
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
      const frame=w.moving?[0,1,2,1][Math.floor(w.phase*4)]:0;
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
        const url=await generatedAtlas(me.avatar,base,variant,me.colors,key);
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
      const frame=moving?[0,1,2,1][Math.floor(stride/14)]:0;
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
  function inviteStatus(message,error=false){
    $('invite-status').textContent=message;
    $('invite-status').classList.toggle('error',error);
  }
  function dismissInvite(){
    if(inviteDialog.open)inviteDialog.close();
    entryName.clear();inviteCode.value='';inviteCode.removeAttribute('aria-invalid');inviteStatus('');
  }
  function toggleInviteBusy(busy){
    inviteSubmit.disabled=busy;inviteCode.readOnly=busy;entryName.busy(busy);
    $('invite-close').disabled=busy;$('join-button').disabled=busy;
  }
  $('join-button').addEventListener('click',()=>{
    if(!lobbyReady||playing||inviteDialog.open)return;
    ++entrySerial;status('');inviteStatus('');const initialFocus=entryName.prepare();inviteDialog.showModal();initialFocus.focus();
  });
  $('invite-close').addEventListener('click',()=>{if(!inviteSubmit.disabled)dismissInvite();});
  inviteDialog.addEventListener('cancel',event=>{
    event.preventDefault();if(!inviteSubmit.disabled)dismissInvite();
  });
  inviteCode.addEventListener('input',()=>{if(!inviteSubmit.disabled){inviteCode.removeAttribute('aria-invalid');inviteStatus('');}});
  $('invite-form').addEventListener('submit',async event=>{
    event.preventDefault(); if(inviteSubmit.disabled||playing||!inviteDialog.open||!lobbyReady) return;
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
