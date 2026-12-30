(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const collecton=document.body.dataset.venue==='collecton';
  const funycard=document.body.dataset.venue==='funycard';
  const ROOM = funycard ? 'funycard-shop' : collecton ? 'collecton-daerim' : 'moa-wangsimni';
  const venueTitle=funycard?'FUNY CARD SHOP':collecton?'대림 콜렉트ON':'모아카드샵';
  const shopId=collecton?'KR-SEO-004':'KR-SEO-007';
  const DEFAULT_TITLE = (collecton||funycard) ? venueTitle : '왕십리 모아카드샵';
  const SPAWN = funycard ? {x:383,y:548} : collecton ? {x:760,y:555} : {x:425,y:546};
  const tradeTables=collecton?[[1,500,290]]:[[1,315,195],[2,315,302],[3,541,195],[4,541,302],[5,765,195],[6,765,302]];
  const keyDirections = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
  const vectors = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  const stage={width:1392,height:900};
  // Compact CollectON footprint only; avatars and other rooms keep their original scale.
  const collectScale=.56,collectOrigin={x:681.44,y:255.12};
  const project=({x,y})=>collecton?{x:collectOrigin.x+collectScale*(.58*x-.99*y),y:collectOrigin.y+collectScale*(.30*x+.75*y)}:({x:1.2*(345+.76*x-.43*y),y:1.2*(145+.27*x+.56*y)});
  const unprojectVector=(x,y)=>collecton?[(.75*x+.99*y)/(.732*collectScale),(-.30*x+.58*y)/(.732*collectScale)]:[(.56*x+.43*y)/.5417,(-.27*x+.76*y)/.5417];
  const obstacles=funycard?[[23,201,64,369],[278,17,528,55],[653,17,895,55],[943,71,981,167],[945,204,981,285],[945,316,981,415],[655,491,687,576],[130,430,208,566],[264,158,367,233],[264,265,367,340],[490,158,593,233],[490,265,593,340],[714,158,817,233],[714,265,817,340],[86,370,110,394],[578,536,602,560]]:collecton?[[0,153,63,250],[0,255,63,349],[0,357,63,450],[0,455,63,564],[929,83,1000,180],[929,191,1000,290],[929,295,1000,393],[32,31,250,96],[250,31,610,96],[86,578,341,600],[326,218,352,328],[378,204,591,332],[617,218,643,328],[475,420,578,493],[591,415,1000,470]]:[[23.29,201.37,63.71,369.63],[279.46,17.14,544.54,52.86],[632.67,17.14,904.33,52.86],[943.2,67.88,980.8,158.12],[945.14,203.55,980.86,283.45],[945.14,316.12,980.86,413.88],[655.02,491.7,686.98,576.3],[128.85,430.27,207.15,567.73],[258.17,153.34,371.83,236.67],[258.17,260.33,371.83,343.66],[484.17,153.34,597.83,236.67],[484.17,260.33,597.83,343.66],[708.17,153.34,821.83,236.67],[708.17,260.33,821.83,343.66],[80.87,396.84,108.13,423.16],[601.78,556.87,626.22,584.13]];
  // Match the angled rear wall and the entrance-side notch from the plan.
  const clear=({x,y})=> (collecton || ((y>=154-.676*x) && !(x>689&&y>444))) && !obstacles.some(([a,b,c,d])=>x>a-6&&x<c+6&&y>b-6&&y<d+6);
  const bounded=(x,y)=>({x:clamp(x,18,983),y:clamp(y,48,574)});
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
      facing=screenDirection(pos,next,facing);
      const before=project(pos),after=project(next);
      stride=(stride+Math.hypot(after.x-before.x,after.y-before.y))%56;
    }
    pos=next;return changed;
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const cleanText = (value,max,fallback='') => typeof value === 'string' ? value.slice(0,max) || fallback : fallback;
  const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
  const tableAt = point => {
    if(!point)return 0;
    const {x,y}=point;
    let winner=0,distance=Infinity;
    for(const [id,cx,cy] of tradeTables){const dx=x-cx,dy=y-cy, d=dx*dx+dy*dy;
      if(Math.abs(dx)<=(collecton?205:91)&&Math.abs(dy)<=(collecton?133:61)&&d<distance){winner=id;distance=d;}}
    return winner;
  };
  const inTable = point => tableAt(point)!==0;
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
    ['스파이크','볼캡','사이드 파트','웨이브','헤어밴드'],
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
      const u=x-tile/2;
      const hairLimit=isBack?.60:(base===1?.42:base===3?.59:.50);
      if(hair&&height<hairLimit&&!skin&&(hi-lo>21||hi<126)){
        changed=spread(hair,r,g,b,.83);
        if(kit){
          const h=kit[1];
          // Local head details follow the atlas in all directions, including walking.
          const dir=frame.row===3?-1:1;
          if(h===2&&height>.12&&height<.31&&(u*dir+height*41)>2)
            changed=changed.map(v=>Math.round(v*.52+15));
          if(h===3&&height>.18&&height<.39&&Math.abs(u)<23&&Math.abs((y+Math.abs(u*.55))%9)<2.5)
            changed=changed.map(v=>Math.round(v*.74+34));
          if(h===4&&height>.26&&height<.36)changed=spread([233,179,113],r,g,b,.94);
        }
      }else if(skin&&!isBack&&height>.36&&height<.58){
        if(skinMode===1&&x%3<2)changed=[Math.min(255,r+9),Math.max(0,g-11),Math.max(0,b-6)];
        if(kit&&(kit[4]>0||faceTint)){
          changed=spread(faceTint||parseColor(palettes[2][kit[4]][1]),r,g,b,faceTint?.92:.76);
          if(skinMode===1&&x%3<2){changed[0]=Math.min(255,changed[0]+9);changed[1]=Math.max(0,changed[1]-11);}
        }
        if(skinMode===3&&!kit)changed=[Math.max(0,r-21),Math.max(0,g-29),Math.max(0,b-38)];
      }else if(top&&height>=.55&&height<.76&&!skin){
        changed=spread(top,r,g,b,.78);
        if(kit){
          const o=kit[5];
          if(o===1&&Math.floor(height*36)%4<2)changed=changed.map(v=>Math.round(v*.34+143));
          if(o===2){const open=Math.abs(u)<Math.max(2,(.79-height)*34);changed=open?spread([240,230,216],r,g,b,.90):changed.map(v=>Math.round(v*.64));}
          if(o===3&&height<.665&&Math.abs(u)<13)changed=changed.map(v=>Math.round(v*.51));
          if(o===4&&((Math.abs(u)>4&&Math.abs(u)<9)||height>.68))changed=spread([79,99,157],r,g,b,.92);
        }
      }else if(bottom&&height>=.74&&height<.89&&!skin){
        changed=spread(bottom,r,g,b,.79);
      }
      if(changed)[p[i],p[i+1],p[i+2]]=changed;
    }
    ctx.putImageData(px,frame.left,frame.y);
    if(kit)drawStudioLayers(ctx,frame,kit,hair,top,range);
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
  // Shape accents use the current frame's head and foot anchors, rather than page coordinates.
  function drawStudioLayers(ctx,frame,kit,hair,top,range){
    const [, h,,,,o]=kit;
    const front=frame.row===0,back=frame.row===2,dir=front||back?1:frame.row===1?1:-1;
    const ax=frame.left+44,ay=frame.y+frame.top;
    const ink='#302342',shade='rgb('+hair.map(v=>Math.round(v*.78)).join(',')+')';
    const lit='rgb('+hair.map(v=>Math.round(v*.69+73)).join(',')+')';
    const path=(points,fill)=>{
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.stroke();
    };
    ctx.save();ctx.beginPath();ctx.rect(frame.left,frame.y,tile,tile);ctx.clip();
    ctx.translate(ax,ay);ctx.scale(dir,1);ctx.lineJoin='round';ctx.lineWidth=1.25;ctx.strokeStyle=ink;
    if(h===2){
      // Side part: diagonal swept fringe extending down one side of the head.
      path([[-15,range*.25],[-8,range*.13],[2,range*.12],[13,range*.17],[17,range*.32],[8,range*.28],[3,range*.21],[-4,range*.26]],shade);
      ctx.fillStyle=lit;ctx.fillRect(-7,Math.round(range*.17),8,2);
    }else if(h===3){
      // Wave: broad, scalloped silhouette rather than a recolored spike.
      const y=range*.17;
      ctx.beginPath();ctx.moveTo(-19,y+8);ctx.quadraticCurveTo(-22,y-7,-12,y-5);ctx.quadraticCurveTo(-9,y-13,0,y-8);
      ctx.quadraticCurveTo(10,y-14,14,y-5);ctx.quadraticCurveTo(22,y-5,19,y+8);
      ctx.quadraticCurveTo(16,y+14,11,y+7);ctx.quadraticCurveTo(5,y+12,0,y+6);ctx.quadraticCurveTo(-6,y+11,-12,y+7);ctx.closePath();
      ctx.fillStyle=shade;ctx.fill();ctx.stroke();ctx.fillStyle=lit;ctx.fillRect(-8,Math.round(y-5),8,2);
    }else if(h===4){
      const y=range*.30;
      path([[-17,y-1],[-8,y+1],[10,y],[17,y-4],[18,y],[11,y+4],[-9,y+5],[-17,y+3]],'#ffd379');
      if(!back)path([[9,y-2],[11,y-8],[15,y-5],[18,y-9],[20,y-3],[16,y]],'#f794b8');
    }
    if(!back){
      const y=range*.63;
      if(o===2){path([[-10,y-4],[-3,y-1],[-1,y+8],[-9,y+3]],'#cfcae0');path([[10,y-4],[3,y-1],[1,y+8],[9,y+3]],'#cfcae0');}
      if(o===3){path([[-12,y-5],[-6,y+6],[0,y+8],[6,y+6],[12,y-5],[7,y-2],[0,y+1],[-7,y-2]],'#656180');ctx.fillStyle='#fcebc5';ctx.fillRect(-4,y+4,2,6);ctx.fillRect(3,y+4,2,6);}
      if(o===4){ctx.fillStyle='#ffe9a3';ctx.fillRect(-7,y+4,3,3);ctx.fillRect(5,y+4,3,3);}
    }
    ctx.restore();
  }
  function generatedAtlas(code,base,variant,colors,key){
    if(atlasCache.has(key))return atlasCache.get(key);
    const pending=loadFrames(base).then(({data,frames})=>{
      const sheet=canvasFor(tile*3,tile*4),ctx=sheet.getContext('2d',{willReadFrequently:!!variant});
      ctx.putImageData(data,0,0);
      if(code>=STUDIO){
        const kit=unpackStudio(code), [, ,hc,f,,o,oc]=kit;
        const hair=parseColor(colors.hair||palettes[1][hc][1]),top=parseColor(colors.outfit||palettes[3][oc][1]);
        const bottom=o===4?top.map(v=>Math.round(v*.77)):top.map(v=>Math.round(v*.45+20));
        for(const frame of frames)renderFrame(ctx,frame,f,hair,top,bottom,base,kit,parseColor(colors.face));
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
  function styleSprite(sprite,code,colors={}){
    const key=appearanceKey(code,colors);
    const preset=code>=STOCK&&code<CUSTOM;
    const variant=preset||code>=STUDIO?null:unpack(code);
    const kit=code>=STUDIO?unpackStudio(code):null;
    const base=kit?kit[0]*2+(kit[1]===1?1:0):preset?code-STOCK:variant[0]*2+hairSets[variant[0]][variant[1]][2];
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
  let parts=[0,0,0,0,0,0,0], pickerTab=0, draftColors={}, savedColors={};
  const selectedAvatar=()=>packStudio(parts);
  const styleSlots=[0,1,3,5];
  const tabButtons=tabs.map((name,index)=>{
    const button=make('button','avatar-tab',name);
    button.type='button';
    button.addEventListener('click',()=>{pickerTab=index;paintPicker()});
    $('avatar-tabs').append(button);
    return button;
  });
  function paintPicker(focusType='',focusIndex=0){
    styleSprite($('avatar-preview'),selectedAvatar(),draftColors);
    $('avatar-preview-label').textContent='내 아바타 미리보기';
    tabButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===pickerTab)));
    const slot=styleSlots[pickerTab], optionList=$('avatar-options'), palette=$('avatar-palette');
    optionList.dataset.gender=String(pickerTab===0);
    optionList.setAttribute('aria-label',tabs[pickerTab]+' 스타일');
    const options=studioNames[pickerTab].map((label,index)=>{
      const button=make('button','avatar-part'),sprite=make('span','sprite'),demo=[...parts];
      button.type='button';
      button.setAttribute('aria-pressed',String(parts[slot]===index));
      sprite.setAttribute('aria-hidden','true');demo[slot]=index;styleSprite(sprite,packStudio(demo),draftColors);
      button.append(sprite,make('span','avatar-name',label));
      button.addEventListener('click',()=>{parts[slot]=index;paintPicker('style',index);});
      return button;
    });
    optionList.replaceChildren(...options);
    palette.hidden=pickerTab===0;palette.setAttribute('aria-label',tabs[pickerTab]+' 컬러');
    const colorKey=colorKeys[pickerTab-1];
    const freeRow=$('custom-color-row');freeRow.hidden=!colorKey;
    freeRow.dataset.active=String(!!draftColors[colorKey]);
    if(colorKey)$('avatar-custom-color').value=draftColors[colorKey]||palettes[pickerTab][parts[slot+1]][1];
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
    for(const button of $('avatar-palette').children)button.setAttribute('aria-pressed','false');
    styleSprite($('avatar-preview'),selectedAvatar(),draftColors);
  });
  $('avatar-custom-color').addEventListener('change',()=>paintPicker());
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
    const url=new URL(funycard?'./funycard-lounge.html':collecton?'./collecton-lounge.html':'./moa-lounge.html',location.href).href;
    try{
      if(typeof navigator.share==='function'){
        await navigator.share({title:$('join-title').textContent.trim(),url});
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
  let savedAvatar=null, profileNickname='', lobbyReady=false, entrySerial=0;
  function restoreAvatar(code){parts=fromPrevious(code);draftColors={...savedColors};}
  function paintOwnProfile(data){
    profileNickname=cleanText(data?.nickname,40).trim();
    $('profile-name').textContent=profileNickname||'닉네임 미설정';
    if(profileNickname)$('setup-profile').hidden=true;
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
    if(request!==entrySerial||playing)return;
    if(!Number.isInteger(data?.count)||!Number.isInteger(data?.capacity)||
       !Number.isInteger(data?.avatar)||data.avatar<STOCK||data.avatar>MAX_AVATAR) throw Error('invalid entry');
    $('entry-count').textContent=data.count+'/'+data.capacity;
    paintOwnProfile(data.profile);
    const avatar=data.avatar<CUSTOM?packStudio(fromPrevious(data.avatar)):data.avatar;
    const colors=cleanColors(data.colors);
    if(initialize||appearanceKey(avatar,colors)!==appearanceKey(savedAvatar,savedColors)&&!$('avatar-dialog').open){
      savedAvatar=avatar;savedColors=colors;
      restoreAvatar(savedAvatar);
      styleSprite($('avatar-compact'),savedAvatar,savedColors);
    }
  }
  $('edit-avatar').addEventListener('click',()=>{
    if(savedAvatar===null)return;
    restoreAvatar(savedAvatar);pickerTab=0;paintPicker();
    $('avatar-status').textContent='';$('avatar-dialog').showModal();
  });
  $('cancel-avatar').addEventListener('click',()=>{if(!$('save-avatar').disabled)$('avatar-dialog').close();});
  $('avatar-dialog').addEventListener('cancel',event=>{if($('save-avatar').disabled)event.preventDefault();});
  $('save-avatar').addEventListener('click',async()=>{
    const button=$('save-avatar'), avatar=selectedAvatar(), colors=cleanColors(draftColors);
    if(button.disabled)return;
    button.disabled=true;++entrySerial;
    $('avatar-status').textContent='저장 중이에요.';
    try{
      const result=await rpc('save_avatar',{avatar,colors});
      if(result?.avatar!==avatar||appearanceKey(avatar,cleanColors(result.colors))!==appearanceKey(avatar,colors))throw Error('bad avatar receipt');
      savedAvatar=avatar;savedColors=colors;styleSprite($('avatar-compact'),avatar,savedColors);
      $('avatar-dialog').close();status('아바타를 저장했어요.');
    }catch{ $('avatar-status').textContent='저장하지 못했어요. 다시 시도해 주세요.'; }
    finally{button.disabled=false;}
  });
  function updateLobby(){
    if(lobbyReady&&!playing&&!document.hidden&&!$('save-avatar').disabled)refreshEntry().catch(()=>{});
  }
  setInterval(updateLobby,15000);
  window.addEventListener('pageshow',updateLobby);
  window.addEventListener('focus',updateLobby);
  const list = value => Array.isArray(value) ? value : [];
  let generation=0, client, self, pos={...SPAWN}, members=[], messages=new Map(), playing=false, reportedPos=null, lastChat=0;
  let actionPending=false, syncing=false, lastSync=0, frame=0, then=0, errorSince=0, rosterKey='', viewSerial=0, pickerSerial=0;
  let pages=[], pageIndex=0, viewerUser=null, viewerRevision=null, imageURL=null, sharedBinder=null, shareIds=[];
  const validShareIds=value=>[...new Set(list(value).filter(id=>typeof id==='string'&&uuid.test(id)))].slice(0,30);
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
    if(!playing||dragPointer!==null||event.button!==0||$('leave').disabled||boothDialog.open||$('viewer').open||$('picker').open)return;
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
    if(token.includes('join_rate_limited')) return '입장코드를 여러 번 시도했어요. 잠시 후 다시 시도해 주세요.';
    if(/bad_code|invalid_code|invalid code|wrong.code/.test(token)) return '초대로 받은 입장 코드를 확인해 주세요.';
    if(token.includes('bad_avatar')) return '아바타 설정을 불러오지 못했어요. 페이지를 새로고침해 주세요.';
    if(token.includes('room_full')) return '라운지가 꽉 찼어요. 잠시 후 다시 입장해 주세요.';
    if(token.includes('login_required')) return '퍼니핀 로그인이 필요해요.';
    if(token.includes('access_denied')) return '이 라운지에 입장할 수 없어요.';
    if(token.includes('table_required')) return '트레이딩 존 위에서 다시 시도해 주세요.';
    if(token.includes('bad_message')) return '연락처나 링크 없이 60자 이내로 입력해 주세요.';
    if(/chat_slow_down|rate_limit|too fast|cooldown/.test(token)) return '잠시 기다렸다가 다시 시도해 주세요.';
    return fallback;
  };
  const membershipLost = error => /access_denied|rejoin_required|login_required|not_joined|not joined|membership_required|join_required|session_expired|expired|room_closed/.test(String(error?.message||'').toLowerCase());
  // Keep existing server write cadence (minimum 320ms). Poll idle viewers faster
  // in small rooms; avoid magnifying the full-state query cost in large rooms.
  const pollInterval=(changed,count)=>changed?360:count<=8?650:count<=24?900:1700;
  let snapshotAt=0;
  function peerTravel(previous,current){
    const elapsed=current-previous;
    // Reconnects and first appearance should snap, not animate across the room.
    if(!previous||elapsed>2400||elapsed<0)return 0;
    return Math.round(clamp(elapsed+45,280,1150));
  }
  function readState(data,{joining=false}={}) {
    if(!data||!uuid.test(data.self||'')) throw Error('invalid room state');
    snapshotAt=performance.now();
    if(joining)for(const actor of actors.values())actor.snapshotAt=0;
    self=data.self;
    sharedBinder=uuid.test(data.shared_binder||'')?data.shared_binder:null;
    shareIds=Array.isArray(data.share_ids)?validShareIds(data.share_ids):(sharedBinder?[sharedBinder]:[]);
    if(data.fixture_names&&typeof data.fixture_names==='object')applyFixtureNames(data.fixture_names);
    members=list(data.people).filter(p=>uuid.test(p?.id||'')&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,100).map(p=>({
      id:p.id,name:cleanText(p.name,40,'참가자'),avatar:Number.isInteger(p.avatar)&&p.avatar>=0&&p.avatar<=MAX_AVATAR?p.avatar:0,
      colors:cleanColors(p.colors),x:clamp(p.x,0,1000),y:clamp(p.y,0,600),shared:p.shared===true,binderCount:Number.isInteger(p.binder_count)?p.binder_count:(p.shared?1:0),revision:cleanText(p.binder_revision,130)||null
    }));
    const own=members.find(person=>person.id===self);
    if(own) {reportedPos={x:own.x,y:own.y};if(joining)pos=collecton&&!clear(reportedPos)?{...SPAWN}:{...reportedPos};}
    messages=new Map(list(data.bubbles).filter(b=>uuid.test(b?.id||'')&&typeof b.body==='string').slice(0,100).map(b=>[b.id,cleanText(b.body,120)]));
    $('room-title').textContent=cleanText(data.room_title,90,DEFAULT_TITLE).replace(/\s*가상 라운지\s*$/,'')||DEFAULT_TITLE;
    if(viewerUser&&!members.some(p=>p.id===viewerUser&&p.shared&&tableAt(p)===tableAt(pos)&&inTable(pos)&&p.revision===viewerRevision)) closeViewer('공유가 끝났거나 상대가 테이블을 나갔어요.');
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
  const boothDialog=$('booth-dialog');
  const booths=scenery.filter(p=>p.node.dataset.booth).map(({node})=>{
    const [x,y,w,h]=node.dataset.bounds.split(',').map(Number);
    const sign=node.querySelector('[data-fixture-sign]');
    return {id:node.dataset.id,name:node.dataset.booth,kind:node.dataset.kind,x,y,w,h,sign,originalSign:sign?.textContent||''};
  });
  function nearbyBooth(){
    if(!playing||boothDialog.open||$('game').classList.contains?.('typing')||!$('table-panel').hidden)return null;
    const distance=b=>Math.hypot(Math.max(b.x-pos.x,0,pos.x-b.x-b.w),Math.max(b.y-pos.y,0,pos.y-b.y-b.h));
    return booths.filter(b=>distance(b)<62).sort((a,b)=>distance(a)-distance(b))[0]||null;
  }
  function paintBooths(){
    const booth=nearbyBooth();
    $('booth-prompt').hidden=!booth;
    if(booth)$('booth-prompt-name').textContent=fixtureName(booth);
  }
  $('booth-open').addEventListener('click',()=>{
    const booth=nearbyBooth();if(!booth)return;
    held.clear();target=null;stopJoystick();
    boothDialog.showModal();
    void loadDisplay(booth);
    paintBooths();
  });
  // MOA-only catalog. The database independently checks membership and admin privileges.
  const photoDialog=$('moa-photo-dialog'), inquiryDialog=$('moa-inquiry-dialog'), inboxDialog=$('moa-inbox-dialog');
  let display=null, gallery=[], galleryLimit=8, galleryAdmin=false, galleryBusy=false, galleryVersion=0, photoVersion=0;
  let inquiryFixture=null, inquiryId=null, inboxOffset=0, inboxVersion=0;
  const fixtureLabels=(collecton||funycard)?Object.fromEntries(booths.map(b=>[b.id,b.name])):{'rack-box':'박스 제품 진열장','rack-bevel':'싱글카드 진열장 1','rack-n1':'싱글카드 진열장 2','rack-n2':'싱글카드 진열장 3','rack-e1':'싱글카드 진열장 4','rack-e2':'위탁 진열장 1','rack-e3':'위탁 진열장 2','rack-entry':'싱글카드 진열장 5','cashier':'카운터'};
  const displayNotice=(id,message,error=false)=>{
    $(id).textContent=message;$(id).classList.toggle('error',error);
  };
  function shopError(error,fallback){
    const s=String(error?.message||'');
    if(s.includes('MOA_SESSION_REQUIRED'))return '라운지에 다시 입장한 뒤 시도해 주세요.';
    if(s.includes('MOA_ADMIN_REQUIRED'))return '등록된 관리자 계정만 사용할 수 있어요.';
    if(s.includes('MOA_PHOTO_LIMIT'))return '이 진열장에는 사진을 최대 8장까지 등록할 수 있어요.';
    if(s.includes('MOA_REPLY_LIMIT'))return '문의 하나에 답글을 최대 30개까지 등록할 수 있어요.';
    if(s.includes('MOA_REPLY_MISSING'))return '이미 삭제된 답글이에요. 문의 목록을 다시 열어 주세요.';
    if(s.includes('MOA_PHOTO_MISSING'))return '이미 삭제된 사진이에요. 진열장을 다시 열어 확인해 주세요.';
    if(s.includes('MOA_INQUIRY_RATE'))return '문의는 20초에 한 번, 하루 최대 10건까지 등록할 수 있어요.';
    return fallback;
  }
  async function shopRpc(action,fixture=null,payload={}){
    const result=await client.rpc(funycard?'funycard_lounge_shop':collecton?'collecton_lounge_shop':'moa_lounge_shop',{p_action:action,p_fixture:fixture,p_payload:payload});
    if(result.error)throw result.error;
    return result.data;
  }
  let fixtureDetails=Object.create(null), fixtureNames=Object.create(null), detailsRequest=null;
  const fixtureName=booth=>fixtureNames[booth.id]||fixtureDetails[booth.id]?.name||fixtureLabels[booth.id]||booth.name;
  function applyFixtureNames(values){
    const next=Object.create(null);
    for(const booth of booths){
      const name=cleanText(values?.[booth.id],60);
      if(name)next[booth.id]=name;
    }
    if(Object.keys(next).length===Object.keys(fixtureNames).length&&Object.keys(next).every(k=>next[k]===fixtureNames[k]))return;
    fixtureNames=next;
    for(const booth of booths){
      const sign=booth.sign, label=next[booth.id]||booth.originalSign;
      if(!sign||sign.textContent===label)continue;
      sign.removeAttribute('textLength');
      sign.removeAttribute('lengthAdjust');
      sign.textContent=label;
      if(label!==booth.originalSign){
        requestAnimationFrame(()=>{
          if(sign.textContent!==label||typeof sign.getComputedTextLength!=='function')return;
          if(sign.getComputedTextLength()>142){
            sign.setAttribute('textLength','142');
            sign.setAttribute('lengthAdjust','spacingAndGlyphs');
          }
        });
      }
    }
    paintBooths();
    if(display&&boothDialog.open)$('booth-title').textContent=fixtureName(display);
    if(!inquiryDialog.open&&display)$('moa-inquiry-place').textContent=fixtureName(display);
  }
  const defaultGuide={
    box:'입구를 지나 왼쪽 벽에 있는 박스 제품 진열장이에요. 표시된 박스는 가상 공간의 연출이며 실제 재고는 매장에서 확인해 주세요.',
    single:'카드를 한 장씩 살펴볼 수 있는 싱글카드 진열장이에요. 가상 진열은 실제 재고나 가격을 보여주지 않아요.',
    consign:'오른쪽 벽에 위탁 진열장이 두 곳 있어요. 위탁 상담과 실제 판매는 카운터에서 확인해 주세요.',
    counter:'입구 왼쪽은 카운터예요. 상품이나 매장 이용에 관해 문의할 수 있어요.'
  };
  function renderDetails(){
    if(!display)return;
    const row=fixtureDetails[display.id], name=fixtureName(display);
    $('booth-title').textContent=name;
    const summary=row?.description??defaultGuide[display.kind]??'';
    const content=$('booth-content');
    content.replaceChildren();
    if(summary)content.append(make('p','hint moa-detail-copy',summary));
    if(row?.notice){
      const note=make('aside','moa-fixture-notice');
      note.append(make('strong','','안내사항'),make('p','moa-detail-copy',row.notice));content.append(note);
    }
    if($('moa-fixture-edit').hidden){
      $('moa-fixture-name').value=name;
      $('moa-fixture-description').value=summary;
      $('moa-fixture-notice').value=row?.notice||'';
    }
  }
  async function refreshDetails(){
    if(detailsRequest)return detailsRequest;
    const v=generation;
    detailsRequest=(async()=>{
      try{
        const data=await shopRpc('details');
        if(!playing||v!==generation)return;
        fixtureDetails=Object.assign(Object.create(null),data||{});
        renderDetails();paintBooths();
      }catch{ /* The original room guide remains available if details cannot load. */ }
    })();
    try{await detailsRequest;}finally{detailsRequest=null;}
  }
  function setFixtureEditor(open){
    $('moa-fixture-edit').hidden=!open;
    $('moa-fixture-edit-toggle').setAttribute('aria-expanded',String(open));
  }
  $('moa-fixture-edit-toggle').addEventListener('click',()=>{
    if(!display||!galleryAdmin||$('moa-fixture-save').disabled)return;
    const open=$('moa-fixture-edit').hidden;
    if(open){renderDetails();displayNotice('moa-fixture-status','');}
    setFixtureEditor(open);
    if(open)$('moa-fixture-name').focus();
  });
  $('moa-fixture-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=$('moa-fixture-save');
    if(!display||!galleryAdmin||submit.disabled)return;
    const booth=display, v=galleryVersion;
    const name=$('moa-fixture-name').value.trim();
    if(!name){displayNotice('moa-fixture-status','진열장 이름을 입력해 주세요.',true);return;}
    submit.disabled=true;displayNotice('moa-fixture-status','저장하는 중이에요.');
    try{
      const row=await shopRpc('set-details',booth.id,{name,description:$('moa-fixture-description').value,notice:$('moa-fixture-notice').value});
      if(!playing||!row?.name)throw Error();
      fixtureDetails[booth.id]=row;
      applyFixtureNames({...fixtureNames,[booth.id]:row.name});
      if(v!==galleryVersion)return;
      setFixtureEditor(false);
      renderDetails();displayNotice('moa-fixture-status','진열장 정보를 저장했어요.');
      $('moa-fixture-edit-toggle').focus();
    }catch(error){if(v===galleryVersion)displayNotice('moa-fixture-status',shopError(error,'진열장 정보를 저장하지 못했어요.'),true);}
    finally{if(v===galleryVersion)submit.disabled=false;}
  });
  const newId=()=>{
    if(globalThis.crypto.randomUUID)return globalThis.crypto.randomUUID();
    const b=globalThis.crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;
    return Array.from(b,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');
  };
  function safeJpeg(value){
    const base64=typeof value==='string'?value.replace(/\s/g,''):'';
    return base64.length<700000 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(base64)?'data:image/jpeg;base64,'+base64:'';
  }
  async function preparePhoto(file){
    if(!file.size||file.size>30*1024*1024)throw Error('PHOTO_SIZE');
    const src=URL.createObjectURL(file);
    try{
      const image=new Image();image.src=src;await image.decode();
      const w=image.naturalWidth,h=image.naturalHeight;
      if(!w||!h)throw Error('PHOTO_FORMAT');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      let thumb='',photo='';
      function jpeg(maxEdge,square,quality){
        const edge=Math.min(w,h),scale=Math.min(1,maxEdge/Math.max(w,h));
        canvas.width=square?maxEdge:Math.max(1,Math.round(w*scale));
        canvas.height=square?maxEdge:Math.max(1,Math.round(h*scale));
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
        if(square)ctx.drawImage(image,(w-edge)/2,(h-edge)/2,edge,edge,0,0,maxEdge,maxEdge);
        else ctx.drawImage(image,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/jpeg',quality).split(',')[1]||'';
      }
      for(const [edge,quality] of [[360,.84],[320,.75],[256,.68]]){thumb=jpeg(edge,true,quality);if(thumb.length<=61440)break;}
      for(const [edge,quality] of [[1800,.9],[1600,.84],[1400,.78],[1100,.7],[900,.64]]){photo=jpeg(edge,false,quality);if(photo.length<=655360)break;}
      if(!safeJpeg(thumb)||!safeJpeg(photo)||thumb.length>61440||photo.length>655360)throw Error('PHOTO_SIZE');
      return {thumb,photo};
    }finally{URL.revokeObjectURL(src);}
  }
  let counterPosts=[],counterAdmin=false,counterBusy=false,counterLimit=20,counterDraft=null;
  const counterKind=k=>k==='event'?'이벤트':'공지사항';
  const counterVisible=()=>boothDialog.open&&display?.kind==='counter';
  async function counterRpc(action,payload={}){
    const result=await client.rpc(funycard?'funycard_lounge_counter':collecton?'collecton_lounge_counter':'moa_lounge_counter',{p_action:action,p_payload:payload});
    if(result.error)throw result.error;
    return result.data;
  }
  function counterError(error,fallback){
    const token=String(error?.message||'');
    if(token.includes('MOA_COUNTER_LIMIT'))return '공지·이벤트는 유형별로 최대 '+counterLimit+'개까지 등록할 수 있어요.';
    if(token.includes('MOA_COUNTER_MISSING'))return '이미 삭제된 글이에요. 카운터를 다시 열어 주세요.';
    return shopError(error,fallback);
  }
  function externalCounterLink(label,url){
    try{
      const href=new URL(url);
      if(href.protocol!=='https:'||href.username||href.password)return null;
      const a=make('a','moa-counter-link',label);
      a.href=href.href;a.target='_blank';a.rel='noopener noreferrer';return a;
    }catch{return null;}
  }
  function paintCounterShop(shop){
    const box=$('moa-counter-shop');box.replaceChildren();
    if(!shop){box.append(make('p','hint','등록된 매장 정보를 불러오지 못했어요.'));return;}
    if(funycard){
      const logo=make('img','funycard-counter-logo');logo.src='./assets/shop-logo/funycard.webp';logo.alt='퍼니카드';
      box.append(logo,make('strong','',shop.name),make('p','hint','퍼니핀에 등록된 온라인 스토어예요. 가상 라운지에는 결제 기능이 없어요.'));
      const link=shop.website?externalCounterLink('퍼니카드 판매처',shop.website):null;
      if(link)box.append(link);
      return;
    }
    const facts=make('dl','moa-counter-facts');
    const mins=Number(shop.walk_minutes);
    const access=shop.station+(Number.isFinite(mins)&&mins>0?' 도보 '+mins+'분':'');
    for(const [label,value] of [['주소',shop.address],['영업시간',shop.hours],['휴무',shop.closed],['교통',shop.station?access:''],['전화',shop.phone],['취급 TCG',list(shop.tcg).join(' · ')]])if(value){
      facts.append(make('dt','',label),make('dd','',String(value)));
    }
    box.append(facts);
    if(list(shop.features).length){
      const tags=make('div','moa-counter-tags');
      for(const entry of list(shop.features))tags.append(make('span','',String(entry)));
      box.append(tags);
    }
    const links=make('div','moa-counter-links');
    const detail=make('a','moa-counter-link','퍼니핀 매장 상세');
    detail.href='/shops.html#/shop/'+shopId;detail.target='_blank';detail.rel='noopener noreferrer';links.append(detail);
    for(const [label,url] of [['네이버 지도',shop.naver_map],['구글 지도',shop.google_map],['인스타그램',shop.instagram]])if(url){
      const link=externalCounterLink(label,url);if(link)links.append(link);
    }
    box.append(links);
  }
  function formatCounterDate(value){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '';
    const date=new Date(value+'T00:00:00+09:00');
    return Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(date);
  }
  function paintCounterPosts(){
    for(const k of ['notice','event']){
      const host=$('moa-counter-'+k+'-list'), items=counterPosts.filter(x=>x?.kind===k&&uuid.test(x.id||''));
      host.replaceChildren();
      const add=$('moa-counter-'+k+'-add');
      add.hidden=!counterAdmin;
      add.disabled=counterBusy;
      if(!items.length)host.append(make('li','hint','등록된 '+counterKind(k)+(k==='event'?'가':'이')+' 없어요.'));
      for(const post of items){
        const li=make('li','moa-counter-post');
        const header=make('div','moa-counter-post-head');
        header.append(make('h4','',String(post.title||'')));
        const date=formatCounterDate(post.event_on);
        if(date)header.append(make('small','','일정 · '+date));
        li.append(header);
        if(post.body)li.append(make('p','moa-detail-copy',String(post.body)));
        const src=safeJpeg(post.thumb);
        if(src){
          const open=make('button','moa-counter-thumb');
          open.type='button';open.setAttribute('aria-haspopup','dialog');open.setAttribute('aria-label',String(post.title)+' 이미지 전체 화면');
          const image=make('img');image.src=src;image.alt='';image.loading='lazy';
          open.append(image);open.addEventListener('click',()=>void viewCounterPhoto(post));li.append(open);
        }
        if(counterAdmin){
          const actions=make('div','moa-reply-buttons');
          const edit=make('button','','수정'), remove=make('button','','삭제');
          edit.type=remove.type='button';edit.disabled=remove.disabled=counterBusy;
          edit.setAttribute('aria-label',String(post.title)+' 수정');
          remove.setAttribute('aria-label',String(post.title)+' 삭제');
          edit.addEventListener('click',()=>showCounterEditor(k,post));
          remove.addEventListener('click',()=>{if(!counterBusy&&window.confirm('이 '+counterKind(k)+' 글을 삭제할까요?'))void deleteCounterPost(post);});
          actions.append(edit,remove);li.append(actions);
        }
        host.append(li);
      }
    }
  }
  async function viewCounterPhoto(post){
    if(!counterVisible())return;
    const v=++photoVersion,image=$('moa-photo-full');
    image.hidden=true;image.removeAttribute('src');image.alt=String(post.title)+' 이미지';
    displayNotice('moa-photo-status','사진을 불러오는 중이에요.');
    if(!photoDialog.open)photoDialog.showModal();
    try{
      const data=await counterRpc('photo',{id:post.id});
      if(v!==photoVersion||!photoDialog.open)return;
      const src=safeJpeg(data?.photo);if(!src)throw Error();
      image.src=src;image.hidden=false;displayNotice('moa-photo-status','');
    }catch(error){if(v===photoVersion)displayNotice('moa-photo-status',counterError(error,'사진을 불러오지 못했어요.'),true);}
  }
  function acceptCounter(data){
    counterAdmin=data?.admin===true;
    counterLimit=Number(data?.limit)||20;
    counterPosts=list(data?.posts);
    paintCounterShop(data?.shop);
    paintCounterPosts();
  }
  async function loadCounter(version){
    counterPosts=[];counterAdmin=false;counterBusy=false;counterDraft=null;
    $('moa-counter-form').hidden=true;
    for(const id of ['moa-counter-shop','moa-counter-notice-list','moa-counter-event-list'])$(id).replaceChildren();
    for(const k of ['notice','event'])$('moa-counter-'+k+'-add').hidden=true;
    displayNotice('moa-counter-status','매장 정보를 불러오는 중이에요.');
    try{
      const info=await counterRpc('list');
      if(version!==galleryVersion||!counterVisible())return;
      acceptCounter(info);displayNotice('moa-counter-status','');
    }catch(error){
      if(version===galleryVersion&&counterVisible())displayNotice('moa-counter-status',counterError(error,'매장 정보를 불러오지 못했어요. 카운터를 다시 열어 주세요.'),true);
    }
  }
  function showCounterEditor(kind,post=null){
    if(!counterVisible()||!counterAdmin||counterBusy)return;
    if(!post&&counterPosts.filter(x=>x.kind===kind).length>=counterLimit){
      displayNotice('moa-counter-status','유형별로 최대 '+counterLimit+'개까지 등록할 수 있어요.',true);return;
    }
    counterDraft={kind,id:post?.id||newId(),hasPhoto:!!safeJpeg(post?.thumb),mode:'keep',file:null};
    $('moa-counter-form-title').textContent=counterKind(kind)+(post?' 수정':' 등록');
    $('moa-counter-title').value=post?.title||'';
    $('moa-counter-text').value=post?.body||'';
    $('moa-counter-date').value=post?.event_on||'';
    $('moa-counter-date-wrap').hidden=kind!=='event';
    $('moa-counter-image-clear').hidden=!counterDraft.hasPhoto;
    $('moa-counter-image-status').textContent=counterDraft.hasPhoto?'등록된 이미지가 있어요.':'이미지를 추가할 수 있어요.';
    displayNotice('moa-counter-status','');displayNotice('moa-counter-edit-status','');
    $('moa-counter-form').hidden=false;$('moa-counter-title').focus();
  }
  function closeCounterEditor(){
    if(counterBusy)return;
    counterDraft=null;$('moa-counter-form').hidden=true;
  }
  for(const k of ['notice','event'])$('moa-counter-'+k+'-add').addEventListener('click',()=>showCounterEditor(k));
  $('moa-counter-cancel').addEventListener('click',()=>{
    const kind=counterDraft?.kind;closeCounterEditor();if(kind&&!counterBusy)$('moa-counter-'+kind+'-add').focus();
  });
  for(const [input,button] of [['moa-counter-camera-input','moa-counter-camera'],['moa-counter-library-input','moa-counter-library']]){
    $(button).addEventListener('click',()=>$(input).click());
    $(input).addEventListener('change',()=>{
      const file=$(input).files?.[0];$(input).value='';
      if(!file||!counterDraft||counterBusy)return;
      counterDraft.mode='replace';counterDraft.file=file;
      $('moa-counter-image-clear').hidden=false;
      $('moa-counter-image-status').textContent='새 이미지를 선택했어요.';
    });
  }
  $('moa-counter-image-clear').addEventListener('click',()=>{
    if(!counterDraft||counterBusy)return;
    counterDraft.mode=counterDraft.hasPhoto?'remove':'keep';counterDraft.file=null;
    $('moa-counter-image-clear').hidden=true;
    $('moa-counter-image-status').textContent=counterDraft.hasPhoto?'저장하면 기존 이미지가 삭제돼요.':'이미지를 추가할 수 있어요.';
  });
  $('moa-counter-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(!counterVisible()||!counterAdmin||counterBusy||!counterDraft)return;
    const title=$('moa-counter-title').value.trim();
    if(!title){displayNotice('moa-counter-edit-status','제목을 입력해 주세요.',true);return;}
    const v=galleryVersion,draft=counterDraft;
    const payload={id:draft.id,kind:draft.kind,title,body:$('moa-counter-text').value,event_on:draft.kind==='event'?$('moa-counter-date').value:null,image_mode:draft.mode};
    counterBusy=true;$('moa-counter-save').disabled=true;
    displayNotice('moa-counter-edit-status','저장하는 중이에요.');
    try{
      if(draft.mode==='replace')Object.assign(payload,await preparePhoto(draft.file));
      if(v!==galleryVersion||!counterVisible())return;
      const data=await counterRpc('save',payload);
      if(v!==galleryVersion||!counterVisible())return;
      counterDraft=null;$('moa-counter-form').hidden=true;
      acceptCounter(data);displayNotice('moa-counter-status',counterKind(draft.kind)+' 글을 저장했어요.');
    }catch(error){if(v===galleryVersion&&counterVisible())displayNotice('moa-counter-edit-status',counterError(error,draft.mode==='replace'?'글을 저장하지 못했어요. 이미지 형식이나 용량을 확인해 주세요.':'글을 저장하지 못했어요. 다시 시도해 주세요.'),true);}
    finally{if(v===galleryVersion){counterBusy=false;$('moa-counter-save').disabled=false;paintCounterPosts();}}
  });
  async function deleteCounterPost(post){
    if(!counterVisible()||!counterAdmin||counterBusy)return;
    const v=galleryVersion;counterBusy=true;paintCounterPosts();displayNotice('moa-counter-status','삭제하는 중이에요.');
    try{
      const info=await counterRpc('delete',{id:post.id});
      if(v!==galleryVersion||!counterVisible())return;
      if(counterDraft?.id===post.id){counterDraft=null;$('moa-counter-form').hidden=true;}
      acceptCounter(info);displayNotice('moa-counter-status','글을 삭제했어요.');
    }catch(error){if(v===galleryVersion)displayNotice('moa-counter-status',counterError(error,'글을 삭제하지 못했어요.'),true);}
    finally{if(v===galleryVersion){counterBusy=false;paintCounterPosts();}}
  }
  function renderGallery(){
    const root=$('moa-gallery');root.replaceChildren();
    $('moa-photo-tools').hidden=!galleryAdmin||display?.kind==='counter';
    $('moa-admin-inbox').hidden=!galleryAdmin;
    $('moa-fixture-edit-toggle').hidden=!galleryAdmin;
    if(!galleryAdmin)setFixtureEditor(false);
    $('moa-gallery-note').hidden=display?.kind==='counter';
    $('moa-gallery-count').textContent=gallery.length+' / '+galleryLimit;
    for(const id of ['moa-camera','moa-library'])$(id).disabled=galleryBusy||gallery.length>=galleryLimit;
    gallery.forEach((item,index)=>{
      const src=safeJpeg(item.thumb);if(!src||!uuid.test(item.id||''))return;
      const tile=make('li','moa-photo-tile'),open=make('button','moa-thumb');
      open.type='button';open.setAttribute('aria-label',(index+1)+'번째 사진 전체 화면');open.setAttribute('aria-haspopup','dialog');
      const image=make('img');image.src=src;image.alt='';image.loading='lazy';open.append(image);
      open.addEventListener('click',()=>openPhoto(item.id));
      tile.append(open);
      if(galleryAdmin){
        const row=make('div','moa-photo-actions');
        [['↑','앞으로 이동','up'],['↓','뒤로 이동','down'],['삭제','삭제','remove']].forEach(([label,aria,act])=>{
          const b=make('button','',label);b.type='button';b.setAttribute('aria-label',(index+1)+'번째 사진 '+aria);
          b.disabled=galleryBusy||(act==='up'&&index===0)||(act==='down'&&index===gallery.length-1);
          b.addEventListener('click',()=>{
            if(act==='remove'&&!window.confirm((index+1)+'번째 사진을 삭제할까요?'))return;
            void mutateGallery(act==='remove'?'remove':'move',{id:item.id,direction:act},b);
          });row.append(b);
        });tile.append(row);
      }
      root.append(tile);
    });
  }
  function acceptGallery(data){
    galleryAdmin=data?.admin===true;
    galleryLimit=Number(data?.limit)||8;gallery=Array.isArray(data?.photos)?data.photos:[];
    renderGallery();
  }
  async function loadDisplay(booth){
    const v=++galleryVersion;
    display=booth;gallery=[];galleryAdmin=false;galleryBusy=true;
    $('moa-rack-photos').hidden=booth.kind==='counter';
    $('moa-counter-pane').hidden=booth.kind!=='counter';
    $('moa-fixture-edit-toggle').setAttribute('aria-label',booth.kind==='counter'?'카운터 안내 편집':'진열장 정보 편집');
    $('moa-fixture-edit-toggle').title=$('moa-fixture-edit-toggle').getAttribute('aria-label');
    $('moa-counter-save').disabled=false;
    if(booth.kind==='counter')void loadCounter(v);
    setFixtureEditor(false);$('moa-fixture-save').disabled=false;
    displayNotice('moa-fixture-status','');renderDetails();void refreshDetails();
    renderGallery();displayNotice('moa-gallery-status',booth.kind==='counter'?'':'사진을 불러오는 중이에요.');
    try{
      const data=await shopRpc('list',booth.id);
      if(v!==galleryVersion||!boothDialog.open)return;
      acceptGallery(data);
      displayNotice('moa-gallery-status',booth.kind==='counter'||gallery.length?'':'아직 등록된 사진이 없어요.');
    }catch(error){if(v===galleryVersion)displayNotice('moa-gallery-status',shopError(error,'사진을 불러오지 못했어요. 진열장을 다시 열어 주세요.'),true);}
    finally{if(v===galleryVersion){galleryBusy=false;renderGallery();}}
  }
  async function mutateGallery(action,payload,control){
    if(galleryBusy||!display||!galleryAdmin)return;
    const v=galleryVersion,fixture=display.id;
    galleryBusy=true;control.disabled=true;
    for(const node of $('moa-photo-tools').querySelectorAll('button'))node.disabled=true;
    for(const node of $('moa-gallery').querySelectorAll('.moa-photo-actions button'))node.disabled=true;
    displayNotice('moa-gallery-status',action==='upload'?'사진을 등록하는 중이에요.':'저장하는 중이에요.');
    try{
      const args=action==='upload'?{id:newId(),...await preparePhoto(payload.file)}:payload;
      if(v!==galleryVersion)return;
      const data=await shopRpc(action,fixture,args);
      if(v!==galleryVersion)return;
      acceptGallery(data);
      displayNotice('moa-gallery-status',({upload:'사진을 등록했어요.',remove:'사진을 삭제했어요.',move:'사진 순서를 저장했어요.'})[action]);
    }catch(error){
      if(v!==galleryVersion)return;
      const msg=action==='upload'?('PHOTO_SIZE'===error.message?'사진 용량이 너무 커요. 더 작은 사진을 선택해 주세요.':'사진을 등록하지 못했어요. JPG나 PNG 사진으로 다시 시도해 주세요.'):'변경을 저장하지 못했어요. 다시 시도해 주세요.';
      displayNotice('moa-gallery-status',shopError(error,msg),true);
    }finally{
      if(v===galleryVersion){galleryBusy=false;renderGallery();const fallback=$('moa-gallery').querySelector('.moa-thumb')??$('moa-inquire');fallback.focus({preventScroll:true});}
    }
  }
  for(const [input,button] of [['moa-camera-input','moa-camera'],['moa-library-input','moa-library']]){
    $(button).addEventListener('click',()=>$(input).click());
    $(input).addEventListener('change',()=>{
      const file=$(input).files?.[0];$(input).value='';
      if(file&&gallery.length<galleryLimit)void mutateGallery('upload',{file},$(button));
    });
  }
  async function openPhoto(id){
    if(!display)return;
    const v=++photoVersion,fixture=display.id,index=gallery.findIndex(x=>x.id===id);
    const image=$('moa-photo-full');image.hidden=true;image.removeAttribute('src');
    image.alt=(index+1)+'번째 진열장 사진';
    displayNotice('moa-photo-status','사진을 불러오는 중이에요.');
    if(!photoDialog.open)photoDialog.showModal();
    try{
      const data=await shopRpc('photo',fixture,{id});
      if(v!==photoVersion||!photoDialog.open)return;
      const src=safeJpeg(data?.photo);if(!src)throw Error();
      image.src=src;image.hidden=false;displayNotice('moa-photo-status','');
    }catch(error){if(v===photoVersion)displayNotice('moa-photo-status',shopError(error,'사진을 불러오지 못했어요.'),true);}
  }
  $('moa-photo-close').addEventListener('click',()=>photoDialog.close());
  photoDialog.addEventListener('close',()=>{photoVersion++;$('moa-photo-full').removeAttribute('src');});
  const inquiryInput=$('moa-inquiry-body'), inquirySend=$('moa-inquiry-send');
  $('moa-inquire').addEventListener('click',()=>{
    if(!display)return;
    inquiryFixture=display.id;inquiryId=newId();$('moa-inquiry-place').textContent=fixtureName(display);
    inquiryInput.value='';inquiryInput.disabled=false;inquirySend.hidden=false;inquirySend.disabled=false;
    $('moa-inquiry-count').textContent='0 / 500';
    displayNotice('moa-inquiry-status','');inquiryDialog.showModal();
  });
  $('moa-inquiry-close').addEventListener('click',()=>inquiryDialog.close());
  inquiryInput.addEventListener('input',()=>{$('moa-inquiry-count').textContent=inquiryInput.value.length+' / 500';inquiryId=newId();});
  $('moa-inquiry-form').addEventListener('submit',async event=>{
    event.preventDefault();if(inquirySend.disabled||!inquiryFixture)return;
    const body=inquiryInput.value.trim(),id=inquiryId;
    if(!body){displayNotice('moa-inquiry-status','문의 내용을 입력해 주세요.',true);inquiryInput.focus();return;}
    inquiryInput.disabled=true;inquirySend.disabled=true;displayNotice('moa-inquiry-status','등록하는 중이에요.');
    try{
      const data=await shopRpc('inquire',inquiryFixture,{body,id});
      if(inquiryId!==id||!inquiryDialog.open)return;
      if(!data?.ok)throw Error();
      inquiryInput.value='';$('moa-inquiry-count').textContent='0 / 500';inquirySend.hidden=true;
      displayNotice('moa-inquiry-status','문의가 등록됐어요. 답글은 ‘내 문의’에서 확인할 수 있어요.');
      $('moa-inquiry-close').focus();
    }catch(error){if(inquiryId===id&&inquiryDialog.open){
      inquiryInput.disabled=false;inquirySend.disabled=false;displayNotice('moa-inquiry-status',shopError(error,'문의를 등록하지 못했어요. 다시 시도해 주세요.'),true);
    }}
  });
  let inboxMode='admin',replyBusy=false,replyEditor=null;
  const formatInquiryTime=value=>{
    const date=new Date(value);
    return Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('ko-KR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Seoul'}).format(date);
  };
  function clearReplyEditor(){
    if(replyEditor){replyEditor.remove();replyEditor=null;}
  }
  async function saveReply(action,entry,id,body,button,notice){
    if(replyBusy)return;
    const v=inboxVersion;
    replyBusy=true;button.disabled=true;
    displayNotice(notice,'저장하는 중이에요.');
    try{
      const data=await shopRpc(action,null,{thread:entry.id,id,body});
      if(!data?.ok)throw Error();
      if(v!==inboxVersion||!inboxDialog.open)return;
      await loadInbox(inboxOffset,'변경을 저장했어요.');
      if(inboxDialog.open)$('moa-inbox-close').focus();
    }catch(error){
      if(v===inboxVersion)displayNotice(notice,shopError(error,'답글 변경을 저장하지 못했어요. 다시 시도해 주세요.'),true);
    }finally{replyBusy=false;if(button.isConnected)button.disabled=false;}
  }
  function openReplyEditor(entry,host,reply){
    if(replyBusy)return;
    clearReplyEditor();
    const form=make('form','moa-thread-reply-form');
    const input=make('textarea');input.maxLength=500;input.rows=3;input.required=true;input.value=reply?.body||'';
    input.setAttribute('aria-label',reply?'수정할 관리자 답글':'관리자 답글');
    const bar=make('div','moa-reply-buttons');
    const cancel=make('button','','취소');cancel.type='button';
    const submit=make('button','primary',reply?'수정 저장':'답글 등록');submit.type='submit';
    const notice=make('p','hint');notice.id='moa-reply-status';notice.setAttribute('role','status');
    bar.append(cancel,submit);form.append(input,bar,notice);
    host.append(form);replyEditor=form;input.focus();
    cancel.addEventListener('click',()=>{if(!replyBusy){clearReplyEditor();host.querySelector('button')?.focus();}});
    let replyId=reply?.id||newId();
    input.addEventListener('input',()=>{if(!reply)replyId=newId();});
    form.addEventListener('submit',event=>{
      event.preventDefault();if(replyBusy)return;
      const body=input.value.trim();if(!body){displayNotice('moa-reply-status','답글 내용을 입력해 주세요.',true);return;}
      input.disabled=true;
      void saveReply(reply?'edit-reply':'add-reply',entry,replyId,body,submit,'moa-reply-status').finally(()=>{if(input.isConnected)input.disabled=false;});
    });
  }
  function renderThread(entry){
    const li=make('li','moa-inbox-entry'),staff=inboxMode==='admin';
    const when=formatInquiryTime(entry.submitted_at);
    li.append(make('strong','',entry.fixture_name||'매장 문의'),
      make('small','',(staff?String(entry.nickname||'수집가')+' · ':'')+when),
      make('p','',String(entry.body||'')));
    const replies=Array.isArray(entry.replies)?entry.replies:[];
    for(const reply of replies){
      const row=make('div','moa-thread-reply');
      row.append(make('strong','','관리자 답글'),make('small','',formatInquiryTime(reply.created_at)+(reply.edited_at?' · 수정됨':'')),make('p','',String(reply.body||'')));
      if(staff){
        const actions=make('div','moa-reply-buttons');
        const edit=make('button','','수정');edit.type='button';edit.setAttribute('aria-label','관리자 답글 수정');
        const remove=make('button','','삭제');remove.type='button';remove.setAttribute('aria-label','관리자 답글 삭제');
        edit.addEventListener('click',()=>openReplyEditor(entry,row,reply));
        remove.addEventListener('click',()=>{
          if(!replyBusy&&window.confirm('이 답글을 삭제할까요?'))void saveReply('delete-reply',entry,reply.id,'',remove,'moa-inbox-status');
        });
        actions.append(edit,remove);row.append(actions);
      }
      li.append(row);
    }
    if(staff){
      const add=make('button','moa-reply-add','답글 쓰기');add.type='button';
      add.addEventListener('click',()=>openReplyEditor(entry,li,null));li.append(add);
    }else if(!replies.length)li.append(make('small','hint','아직 답글이 없어요.'));
    return li;
  }
  async function loadInbox(offset,notice=''){
    const v=++inboxVersion,mode=inboxMode;
    clearReplyEditor();
    $('moa-inbox-list').replaceChildren();$('moa-inbox-next').disabled=$('moa-inbox-prev').disabled=true;
    displayNotice('moa-inbox-status','문의를 불러오는 중이에요.');
    try{
      const data=await shopRpc(mode==='admin'?'threads':'my-threads',null,{offset});
      if(v!==inboxVersion||!inboxDialog.open)return;
      const items=Array.isArray(data?.items)?data.items:[];
      inboxOffset=offset;
      $('moa-inbox-prev').disabled=offset===0;$('moa-inbox-next').disabled=items.length<31;
      displayNotice('moa-inbox-status',items.length?notice:'등록된 문의가 없어요.');
      $('moa-inbox-list').append(...items.slice(0,30).map(renderThread));
    }catch(error){if(v===inboxVersion)displayNotice('moa-inbox-status',shopError(error,'문의 목록을 불러오지 못했어요.'),true);}
  }
  for(const id of ['moa-admin-inbox','moa-entry-inbox','moa-my-inbox','moa-entry-my-inbox']){
    $(id).addEventListener('click',()=>{
      inboxMode=id.includes('my-inbox')?'mine':'admin';
      $('moa-inbox-title').textContent=inboxMode==='admin'?venueTitle+' 통합 문의 관리':'내 문의';
      $('moa-inbox-scope').textContent=inboxMode==='admin'?'이 라운지의 진열장·카운터 문의를 한곳에서 확인해요.':'내가 남긴 문의와 관리자 답글만 보여요.';
      inboxDialog.showModal();void loadInbox(0);
    });
  }
  $('moa-inbox-prev').addEventListener('click',()=>{if(!replyBusy)void loadInbox(Math.max(0,inboxOffset-30));});
  $('moa-inbox-next').addEventListener('click',()=>{if(!replyBusy)void loadInbox(inboxOffset+30);});
  $('moa-inbox-close').addEventListener('click',()=>inboxDialog.close());
  inboxDialog.addEventListener('close',()=>{inboxVersion++;clearReplyEditor();$('moa-inbox-list').replaceChildren();});
  boothDialog.addEventListener('close',()=>{galleryVersion++;display=null;gallery=[];galleryAdmin=false;$('moa-gallery').replaceChildren();});
  $('booth-close').addEventListener('click',()=>boothDialog.close());
  boothDialog.addEventListener('close',()=>{paintBooths();if(!$('booth-prompt').hidden)$('booth-open').focus({preventScroll:true});});
  function orderWorld(){
    const people=members.map(person=>{
      const at=person.id===self?pos:person, point=project(at);
      return {node:actors.get(person.id)?.node,at,point,depth:point.y};
    }).filter(person=>person.node);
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
    const {w,h}=camera, at=project(pos), scale=Math.max(w/stage.width,h/stage.height,.83);
    const x=clamp(w/2-at.x*scale,Math.min(0,w-stage.width*scale),0);
    const y=clamp(h*.54-at.y*scale,Math.min(0,h-stage.height*scale),0);
    world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  }
  function resizeWorld(){camera={w:map.clientWidth,h:map.clientHeight};positionWorld();}
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeWorld).observe(map);
  window.addEventListener('resize',resizeWorld);
  map.addEventListener('click',event=>{
    if(!playing||$('leave').disabled||boothDialog.open||$('viewer').open||$('picker').open||typeof event.clientX!=='number')return;
    const rect=world.getBoundingClientRect(), sc=rect.width/stage.width;
    if(!sc)return;
    const [x,y]=collecton
      ? unprojectVector((event.clientX-rect.left)/sc-collectOrigin.x,(event.clientY-rect.top)/sc-collectOrigin.y)
      : unprojectVector((event.clientX-rect.left)/(sc*1.2)-345,(event.clientY-rect.top)/(sc*1.2)-145);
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
  function tablePanel(open){
    $('table-panel').hidden=!open;
    $('table-toggle').setAttribute('aria-expanded',String(open));
    if(!open&&playing)$('table-toggle').focus({preventScroll:true});
    paintBooths();
  }
  $('table-toggle').addEventListener('click',()=>tablePanel($('table-panel').hidden));
  $('table-close').addEventListener('click',()=>tablePanel(false));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&playing&&!boothDialog.open&&!$('table-panel').hidden&&!$('viewer').open&&!$('picker').open){event.preventDefault();tablePanel(false);}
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
    const moved=!!actor.last&&(at.x!==actor.last.x||at.y!==actor.last.y);
    let travel=0;
    if(!mine&&actor.snapshotAt!==snapshotAt){
      travel=peerTravel(actor.snapshotAt,snapshotAt);
      actor.snapshotAt=snapshotAt;
      if(!travel||moved){
        actor.node.style.setProperty('--peer-travel',travel+'ms');
        actor.anchor.style.setProperty('--peer-travel',travel+'ms');
      }
    }
    const screen=project(at);
    if(actor.node.style.left!==screen.x+'px')actor.node.style.left=screen.x+'px';
    if(actor.node.style.top!==screen.y+'px')actor.node.style.top=screen.y+'px';
    actor.node.classList.toggle('self',mine);
    actor.anchor.dataset.remote=String(!mine);
    if(actor.anchor.style.left!==screen.x+'px')actor.anchor.style.left=screen.x+'px';
    if(actor.anchor.style.top!==screen.y+'px')actor.anchor.style.top=screen.y+'px';
    actor.anchor.classList.toggle('edge-left',at.x<205);actor.anchor.classList.toggle('edge-right',at.x>795);
    const look=appearanceKey(person.avatar,person.colors);
    if(actor.appearance!==look){
      styleSprite(actor.sprite,person.avatar,person.colors);
      actor.appearance=look;
    }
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
      clearTimeout(actor.stepUntil);
      actor.node.classList.toggle('remote-walking',travel>0);
      if(travel>0)actor.stepUntil=setTimeout(()=>actor.node.classList.remove('remote-walking'),travel+45);
    }
    actor.last=at;
    const name=mine?'나':person.name, body=!muted.has(person.id)?messages.get(person.id)||'':'';
    if(actor.label.textContent!==name)actor.label.textContent=name;
    if(actor.bubble.textContent!==body)actor.bubble.textContent=body;
    actor.bubble.hidden=!body;
    actor.anchor.hidden=!body;
  }
  function render() {
    paintBooths();
    if(!playing) return;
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
      const at=project(person.id===self?pos:person);
      let lift=0;
      while(lift<216&&placed.some(p=>Math.abs(p.x-at.x)<175&&Math.abs(p.y-(at.y-lift))<66))lift+=72;
      actor.bubble.style.setProperty('--lift',lift+'px');
      actor.anchor.style.zIndex=String(Math.max(1,200-placed.length));
      placed.push({x:at.x,y:at.y-lift});
    }
    const zone=tableAt(pos), here=!!zone, confirmedHere=here&&tableAt(reportedPos)===zone, same=here?members.filter(p=>p.id!==self&&tableAt(p)===zone):[];
    $('trade-label').textContent=here?'테이블 '+zone+' · 바인더':'트레이딩 존';
    $('table-title').textContent=here?'테이블 '+zone:'트레이딩 존';
    refreshBinderSwitches(confirmedHere);
    if(viewerUser&&(!confirmedHere||!same.some(p=>p.id===viewerUser&&p.shared)))closeViewer('테이블을 나가 바인더 보기를 닫았어요.');
    $('count').textContent=(here?members.filter(p=>tableAt(p)===zone).length:members.filter(inTable).length)+'명';
    $('zone-label').textContent=here?'트레이딩 존 안':venueTitle+' · 자유 이동';
    if($('table-toggle').dataset.inside!==String(here))$('table-toggle').dataset.inside=String(here);
    $('table-status').textContent=here?(confirmedHere?(same.length?'같은 테이블의 참가자예요.':'테이블에서 다른 참가자를 기다리고 있어요.'):'테이블 입장을 확인하고 있어요.'):'테이블 가까이 다가가면 바인더를 공유할 수 있어요.';
    $('chat').disabled=!reportedPos||!!errorSince;
    $('send').disabled=$('chat').disabled||actionPending;
    const shareSwitch=$('binders');
    const shareCount=shareIds.length, shareLabel=shareCount+'개 ON';
    if($('binder-switch-label').textContent!==shareLabel)$('binder-switch-label').textContent=shareLabel;
    shareSwitch.disabled=actionPending||!!errorSince||(!shareCount&&!confirmedHere);
    const shareHint=shareCount
      ? (confirmedHere&&sharedBinder?'같은 테이블 참가자에게 '+shareCount+'개를 공유 중이에요.':'공유는 잠시 멈췄어요. 테이블에 들어가면 다시 시작돼요.')
      : (confirmedHere?'내 바인더 공유에서 바인더별로 ON/OFF를 설정하세요.':'테이블 가까이 가면 공유를 켤 수 있어요.');
    if($('binder-share-state').textContent!==shareHint)$('binder-share-state').textContent=shareHint;
    if(viewerUser&&!here) closeViewer('테이블을 나가서 보기를 닫았어요.');
    const key=JSON.stringify([!!confirmedHere,same.map(p=>[p.id,p.name,p.shared,p.binderCount,muted.has(p.id)])]);
    if(key===rosterKey) return;
    rosterKey=key;
    $('people').replaceChildren();
    for(const person of same){
      const item=make('li'), name=make('span','',person.name);item.append(name);
      if(person.shared){
        const see=make('button','',person.binderCount>1?'바인더 보기 ('+person.binderCount+')':'바인더 보기');
        see.type='button';see.disabled=!confirmedHere;see.addEventListener('click',()=>openViewer(person.id));item.append(see);
      }
      const mute=make('button','',muted.has(person.id)?'말풍선 표시':'말풍선 숨기기');
      mute.type='button';mute.dataset.muteId=person.id;mute.setAttribute('aria-label',person.name+' '+mute.textContent);
      mute.addEventListener('click',()=>{if(!muted.delete(person.id))muted.add(person.id); const id=person.id;render(); const replacement=[...$('people').querySelectorAll('button')].find(b=>b.dataset.muteId===id);replacement?.focus();});
      item.append(mute);$('people').append(item);
    }
  }
  function resetRoom(message,error=false) {
    stopJoystick();generation++; fixtureDetails=Object.create(null);applyFixtureNames({}); target=null;moving=false;facing='down';stride=0;self=null; playing=false; sharedBinder=null; shareIds=[]; actionPending=false; syncing=false; reportedPos=null; held.clear(); actors.clear(); snapshotAt=0; muted.clear(); members=[]; messages.clear(); rosterKey=''; pos={...SPAWN}; errorSince=0; lastChat=0; then=0;
    $('avatars').replaceChildren();$('bubbles').replaceChildren(); $('people').replaceChildren(); $('chat').value=''; $('share-note').textContent=''; $('chat-note').textContent='말풍선은 가까운 사람에게만 잠시 보여요.';
    tablePanel(false);$('shell').classList.remove('playing');$('game').classList.remove('typing');lockedHeight=0;for(const name of ['--keyboard-inset','--scene-height','--scene-pan','--rest-dock-height'])$('shell').style.removeProperty(name);
    $('game').hidden=true; $('leave').hidden=true; $('welcome').hidden=false; $('room-title').textContent=DEFAULT_TITLE;
    $('join-button').disabled=false; $('leave').disabled=false;
    closeViewer(); closePicker();
    for(const dialog of [photoDialog,inquiryDialog,inboxDialog,boothDialog])if(dialog.open)dialog.close();
    paintBooths();
    if(frame) cancelAnimationFrame(frame); frame=0;
    status(message,error);updateLobby();
  }
  let resumeTask=null;
  const canResumeError=error=>/rejoin_required/i.test(String(error?.message||''));
  function enterWorld(data,message,{focus=true,fresh=false}={}){
    if(!data||!uuid.test(data.self||''))throw Error('invalid room state');
    playing=true;pos={...SPAWN};readState(data,{joining:true});reportedPos={...pos};if(fresh)pos={...SPAWN};
    void refreshDetails();
    dismissInvite();$('welcome').hidden=true;$('game').hidden=false;$('leave').hidden=false;
    $('shell').classList.add('playing');resizeWorld();lastSync=performance.now();
    errorSince=0;status(message);render();if(focus)$('map').focus({preventScroll:true});
    if(!frame){then=0;frame=requestAnimationFrame(tick);}
  }
  async function resumePlaying(){
    if(!playing||document.hidden||$('leave').disabled||!navigator.onLine)return false;
    if(resumeTask)return resumeTask;
    const version=generation;
    resumeTask=(async()=>{
      try{
        const data=await rpc('resume');
        if(version!==generation||!playing||$('leave').disabled)return false;
        readState(data,{joining:true});reportedPos={...pos};
        lastSync=performance.now();errorSince=0;status('라운지에 다시 연결됐어요.');render();
        return true;
      }catch(error){
        if(version!==generation||!playing||$('leave').disabled)return false;
        if(membershipLost(error)||/room_full|nickname_required/i.test(String(error?.message||''))){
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
  async function authenticate() {
    $('moa-entry-inbox').hidden=true;$('moa-entry-my-inbox').hidden=true;
    lobbyReady=false; $('retry').hidden=true; $('login').hidden=true; $('join').hidden=$('join-button').hidden=true;
    status('로그인 상태를 확인하고 있어요.');
    const auth=window.FUNY_WEB_AUTH;
    try {
      if(!auth?.init||!auth?.getSession) throw Error();
      await auth.init();
      client=auth.client;
      const session=await auth.getSession();
      if(!session){ $('login').hidden=false; status('퍼니핀 계정으로 로그인한 뒤 입장할 수 있어요.'); return; }
      if(!client?.rpc) throw Error();
      $('moa-entry-my-inbox').hidden=false;
      shopRpc('role').then(data=>{$('moa-entry-inbox').hidden=data?.admin!==true;}).catch(()=>{});
      await refreshEntry({initialize:true});
      let notice='';
      if(profileNickname){
        try{
          const data=await rpc('resume');
          enterWorld(data,'라운지로 돌아왔어요.',{focus:false});
        }catch(error){if(/room_full/i.test(String(error?.message||'')))notice=errorText(error,'다시 입장해 주세요.');}
      }
      lobbyReady=true;$('join').hidden=$('join-button').hidden=false;
      if(!playing)status(notice,!!notice);
    } catch { $('retry').hidden=false;status('연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',true); }
  }
  function showNicknameNeeded(){
    $('setup-profile').hidden=false;
    status('입장하려면 퍼니핀 MY에서 닉네임을 먼저 설정해 주세요.',true);
    $('setup-profile').focus();
  }
  $('login').addEventListener('click',()=>window.FUNY_WEB_AUTH?.goLogin?.(location.href));
  $('retry').addEventListener('click',authenticate);
  const inviteDialog=$('invite-dialog'), inviteCode=$('code'), inviteSubmit=$('invite-submit');
  function inviteStatus(message,error=false){
    $('invite-status').textContent=message;
    $('invite-status').classList.toggle('error',error);
  }
  function dismissInvite(){
    if(inviteDialog.open)inviteDialog.close();
    inviteCode.value='';inviteCode.removeAttribute('aria-invalid');inviteStatus('');
  }
  function toggleInviteBusy(busy){
    inviteSubmit.disabled=busy;inviteCode.readOnly=busy;
    $('invite-close').disabled=busy;$('join-button').disabled=busy;
  }
  $('join-button').addEventListener('click',()=>{
    if(!lobbyReady||playing||inviteDialog.open)return;
    if(!profileNickname){showNicknameNeeded();return;}
    status('');inviteStatus('');inviteDialog.showModal();inviteCode.focus();
  });
  $('invite-close').addEventListener('click',()=>{if(!inviteSubmit.disabled)dismissInvite();});
  inviteDialog.addEventListener('cancel',event=>{
    event.preventDefault();if(!inviteSubmit.disabled)dismissInvite();
  });
  inviteCode.addEventListener('input',()=>{if(!inviteSubmit.disabled){inviteCode.removeAttribute('aria-invalid');inviteStatus('');}});
  $('invite-form').addEventListener('submit',async event=>{
    event.preventDefault(); if(inviteSubmit.disabled||playing||!inviteDialog.open||!lobbyReady) return;
    if(!profileNickname){dismissInvite();showNicknameNeeded();return;}
    const code=inviteCode.value.trim(), avatar=savedAvatar;
    if(!/^[A-Za-z0-9_-]{16,80}$/.test(code)){
      inviteCode.setAttribute('aria-invalid','true');inviteStatus('초대받은 입장코드를 확인해 주세요.',true);inviteCode.focus();return;
    }
    const version=++generation;
    toggleInviteBusy(true);inviteStatus('라운지 입장 중이에요.');
    try{
      const data=await rpc('join',{code,avatar});
      if(data?.join_error==='BAD_CODE'||data?.join_error==='JOIN_RATE_LIMITED') throw Error(data.join_error);
      if(generation!==version) return;
      enterWorld(data,'입장했어요. 트레이딩 존에서 만나요!',{fresh:true});
    }catch(error){if(generation===version) {
        const token=String(error?.message||''), message=errorText(error,'입장하지 못했어요. 연결 상태와 입장코드를 확인해 주세요.');
        resetRoom('',false);
        if(/nickname_required/i.test(token)){
          dismissInvite();profileNickname='';$('profile-name').textContent='닉네임 미설정';showNicknameNeeded();
        }else if(/login_required/i.test(token)){
          dismissInvite();lobbyReady=false;$('join').hidden=$('join-button').hidden=true;$('login').hidden=false;status(message,true);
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
    if(!playing||document.hidden||resumeTask||actionPending||syncing||$('leave').disabled||!navigator.onLine) return;
    const changed=!reportedPos||Math.hypot(pos.x-reportedPos.x,pos.y-reportedPos.y)>=2;
    if(now-lastSync<pollInterval(changed,members.length)) return;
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
    if(!$('leave').disabled&&!boothDialog.open&&!$('viewer').open&&!$('picker').open){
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
    if(!moving&&wasMoving)stride=0;
    if(moving||wasMoving)render();
    sync(now);
    frame=requestAnimationFrame(tick);
  }
  function motionKey(event) { return keyDirections[event.key] || keyDirections[event.key.toLowerCase()]; }
  window.addEventListener('keydown',event=>{
    const dir=motionKey(event);
    if(!playing||!dir||event.ctrlKey||event.metaKey||event.altKey||boothDialog.open||$('picker').open||$('viewer').open||event.target?.closest('input,textarea,button,[contenteditable],select,a'))return;
    event.preventDefault();target=null;held.add('key:'+dir);
  });
  window.addEventListener('keyup',event=>{const dir=motionKey(event);if(dir)held.delete('key:'+dir);});
  window.addEventListener('blur',()=>{held.clear();target=null;stopJoystick();});
  window.addEventListener('offline',()=>{if(playing){errorSince=performance.now();status('인터넷이 끊겼어요. 연결되면 자동으로 다시 연결해요.',true);closeViewer();render();}});
  window.addEventListener('online',()=>{if(playing)void resumePlaying();});
  window.addEventListener('pageshow',event=>{if(event.persisted&&playing)void resumePlaying();});
  document.addEventListener('visibilitychange',()=>{
    held.clear();target=null;stopJoystick();
    if(!document.hidden&&playing)void resumePlaying();
  });
  async function roomAction(action,payload) {
    if(!playing||actionPending||$('leave').disabled)return false;
    const version=generation;
    actionPending=true;render();
    try{
      // Drain any poll with older state before sending a change.
      while((syncing||resumeTask)&&version===generation)await new Promise(resolve=>setTimeout(resolve,30));
      if(version!==generation||!playing||$('leave').disabled)return false;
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
  function refreshBinderSwitches(confirmedHere){
    if(!$('picker').open)return;
    for(const b of $('binder-options').querySelectorAll('[data-binder-id]')){
      const enabled=shareIds.includes(b.dataset.binderId);
      b.setAttribute('aria-checked',String(enabled));b.textContent=enabled?'ON':'OFF';
      b.disabled=actionPending||!!errorSince||(!enabled&&!confirmedHere);
    }
  }
  $('binders').addEventListener('click',async()=>{
    if(!playing||actionPending||errorSince||$('picker').open)return;
    held.clear();target=null;stopJoystick();
    const rid=++pickerSerial, version=generation;
    $('binder-options').replaceChildren();$('picker-status').textContent='공개 바인더를 불러오는 중이에요.';$('picker').showModal();
    try{
      const data=await rpc('mine');
      if(rid!==pickerSerial||version!==generation||!$('picker').open)return;
      const binders=list(data?.binders).filter(b=>uuid.test(b?.id||'')).slice(0,30);
      if(Array.isArray(data?.share_ids))shareIds=validShareIds(data.share_ids);
      $('picker-status').textContent=binders.length?'공개 바인더마다 공유를 켜고 끌 수 있어요. ON인 바인더는 같은 테이블에서만 보여요.':'공개 중인 바인더가 없어요. 퍼니핀에서 공개한 뒤 다시 와 주세요.';
      for(const binder of binders){
        const title=cleanText(binder.title,90,'이름 없는 바인더');
        const item=make('li'),button=make('button','moa-share-switch','OFF');
        button.type='button';button.setAttribute('role','switch');button.dataset.binderId=binder.id;
        button.setAttribute('aria-label',title+' 공유');
        button.addEventListener('click',async()=>{
          const enabled=!shareIds.includes(binder.id);
          if(actionPending||errorSince||(enabled&&(!tableAt(pos)||tableAt(reportedPos)!==tableAt(pos))))return;
          try{await roomAction('share',{binder_id:binder.id,enabled});}
          catch(error){if($('picker').open)$('picker-status').textContent=errorText(error,'공유 설정을 저장하지 못했어요. 이 바인더의 공개 상태를 확인해 주세요.');}
        });
        item.append(make('span','',title),button);$('binder-options').append(item);
      }
      render();
    }catch(error){
      if(rid===pickerSerial&&version===generation&&$('picker').open){if(membershipLost(error))resetRoom(errorText(error,'입장 연결이 끝났어요.'),true);else $('picker-status').textContent=errorText(error,'바인더 목록을 불러오지 못했어요.');}
    }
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
  async function selectViewerBinder(binderId=null){
    if(!viewerUser||!$('viewer').open||!onTable()||tableAt(reportedPos)!==tableAt(pos))return;
    const id=viewerUser,rid=++viewSerial,version=generation;
    pageIndex=0;pages=[];clearImage();showPageCount();
    const menu=$('moa-viewer-select');menu.disabled=true;
    $('viewer-status').textContent='바인더를 불러오는 중이에요.';
    try{
      const data=await rpc('view',binderId?{user_id:id,binder_id:binderId}:{user_id:id});
      if(rid!==viewSerial||version!==generation||!$('viewer').open)return;
      const options=list(data?.binders).filter(x=>uuid.test(x?.id||'')).slice(0,30);
      menu.replaceChildren(...options.map(b=>{
        const option=make('option','',cleanText(b.title,90,'이름 없는 바인더'));option.value=b.id;return option;
      }));
      if(data?.binder_id)menu.value=data.binder_id;
      $('moa-viewer-selector').hidden=options.length<2;
      menu.disabled=options.length<2;
      pages=list(data?.pages).filter(page=>validatePath(page?.path)).slice(0,100);
      $('viewer-title').textContent=cleanText(data?.title,90,'공개 바인더');
      await loadPage();
    }catch(error){
      if(rid===viewSerial&&version===generation&&$('viewer').open){
        menu.disabled=menu.options.length<2;
        $('viewer-status').textContent=errorText(error,'현재 바인더를 볼 수 없어요. 공유 상태를 다시 확인해 주세요.');
      }
    }
  }
  async function openViewer(id) {
    if(!onTable()||tableAt(reportedPos)!==tableAt(pos)||$('viewer').open)return;
    const peer=members.find(p=>p.id===id&&p.shared&&tableAt(p)===tableAt(pos));if(!peer)return;
    held.clear();target=null;stopJoystick();viewerUser=id;viewerRevision=peer.revision;
    $('moa-viewer-selector').hidden=true;$('moa-viewer-select').replaceChildren();
    $('viewer-title').textContent='공개 바인더';$('viewer').showModal();
    await selectViewerBinder();
  }
  $('moa-viewer-select').addEventListener('change',event=>void selectViewerBinder(event.target.value));
  $('prev').addEventListener('click',()=>{if(pageIndex>0){pageIndex--;loadPage();}});
  $('next').addEventListener('click',()=>{if(pageIndex<pages.length-1){pageIndex++;loadPage();}});
  authenticate();
})();
