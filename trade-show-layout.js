// FUNY Card Show V4. Distances in the hall are independent of the wire format.
// Use the existing walkable coordinate range of the realtime Worker and RPC.
// The rug and table move together. Keep the Worker's existing table range
// (380..760) and the spawn packet (341,542); the entrance stays where it was.
(() => {
  'use strict';
  const spawn = {x:300,y:562};
  const project = ({x,y}) => ({x:485+.76*x-.473*y, y:245+.27*x+.616*y});
  const unprojectVector = (x,y) => [(.616*x+.473*y)/.59587,(-.27*x+.76*y)/.59587];
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const bounded = (x,y) => ({x:clamp(x,-100,1180),y:clamp(y,30,628)});
  const boxes = [[239,420,361,443],[578,369,716,432],[-24,472,15,548],[-24,304,15,380],[-24,136,15,212],
    [480,61,556,100],[630,61,706,100],[780,61,856,100],[208,60,392,120],
    [1004,426.5,1080,465.5],[940,47,968,66],[1141,47,1169,66],
    [980,448,990,458],[1093,420,1103,430]];
  const clear = ({x,y}) => !boxes.some(([l,t,r,b])=>x>l-10&&x<r+10&&y>t-10&&y<b+10);
  const tradeShift=72;
  const left=380+tradeShift,right=760+tradeShift;
  const inTrade=({x,y})=>x>=left&&x<=right&&y>=290&&y<=530;
  // Keep the gate fixed on both planes. Use the aisle left of the rug to
  // interpolate from the gate to the final non-trade coordinate (379).
  const wireX=x=>x<=spawn.x ? 341+Math.round((x-spawn.x)*193/400) :
    x<left ? Math.min(379,341+Math.round((x-spawn.x)*38/(left-1-spawn.x))) :
    x>right ? Math.max(761,760+Math.round((x-right)*220/(1180-right))) : Math.round(x-tradeShift);
  const hallX=x=>x<=341 ? spawn.x+(x-341)*400/193 :
    x<380 ? spawn.x+(x-341)*(left-1-spawn.x)/38 :
    x>760 ? right+(x-760)*(1180-right)/220 : x+tradeShift;
  // Keeping a distinct integer outside each edge prevents rounding into the trade channel.
  const toWire = ({x,y}) => ({
    x:wireX(x),
    y:y<290?Math.min(289,Math.round(290+(y-290)*190/260)):
      y>530?Math.max(531,Math.round(530+(y-530)*38/98)):Math.round(y)
  });
  const fromWire = (x,y) => bounded(
    hallX(x),
    y<290?290+(y-290)*260/190:y>530?530+(y-530)*98/38:y
  );
  const inPhoto = p => p.x>=945 && p.x<=1165 && p.y>=80 && p.y<=203;
  const corners=boxes.flatMap(([l,t,r,b])=>[l-14,r+14].flatMap(x=>[t-14,b+14].map(y=>bounded(x,y)))).filter(clear);
  function visible(a,b) {
    // Intersect each enlarged rectangle against the open line segment.
    return boxes.every(([l,t,r,bt])=>{
      let lo=0,hi=1;
      for(const [v,d,min,max] of [[a.x,b.x-a.x,l-10,r+10],[a.y,b.y-a.y,t-10,bt+10]]) {
        if(!d){if(v<=min||v>=max)return true;continue;}
        const s=(min-v)/d,e=(max-v)/d;
        lo=Math.max(lo,Math.min(s,e));hi=Math.min(hi,Math.max(s,e));
        if(lo>=hi)return true;
      }
      return false;
    });
  }
  function path(start,goal){
    if(!clear(goal))return [];
    if(visible(start,goal))return [goal];
    const nodes=[start,goal,...corners],cost=nodes.map(()=>Infinity),prev=[],used=new Set();
    cost[0]=0;
    for(;;){
      let i=-1;
      for(let j=0;j<nodes.length;j++)if(!used.has(j)&&cost[j]<(i===-1?Infinity:cost[i]))i=j;
      if(i<0)return [];
      if(i===1){const steps=[];while(i>0){steps.unshift(nodes[i]);i=prev[i];}return steps;}
      used.add(i);
      for(let j=1;j<nodes.length;j++){
        if(used.has(j))continue;
        const a=project(nodes[i]),b=project(nodes[j]);
        const next=cost[i]+Math.hypot(a.x-b.x,a.y-b.y);
        if(next<cost[j]&&visible(nodes[i],nodes[j])){cost[j]=next;prev[j]=i;}
      }
    }
  }
  // Local-only paths in hall coordinates. Each stop is [x, y, rest (s), bend].
  // Bend offsets the middle of the outgoing leg, away from the exhibits.
  const walks={
    guide:{speed:52,cycle:35,stops:[[190,504,2.4,5],[119,474,1.45,8],[147,406,2.1,3],
      [193,466,1.35,-5],[134,524,2.35,4]]},
    shuffle:{speed:62,cycle:32,stops:[[772,486,1.05,3],[710,509,1.35,3],[639,503,2.2,-4],
      [750,483,.7,4],[765,409,1.45,4],[800,467,1.85,5]]},
    companion:{speed:69,cycle:26,stops:[[949,245,1.7,-6],[882,181,1.15,-7],[915,124,1.8,5],
      [901,232,.9,6],[1016,285,1.55,-4],[1112,273,2.35,6]]}
  };
  function castRoute(id){return walkPath(walks[id]);}
  // Walk one short step along the rear edge and settle facing the aisle.
  // Stagger each stand so the hall does not move in unison.
  function boothRoute({id,x,y,w,h,side}){
    const i=Number(id),sign=i%2?1:-1;
    const stop=(offset,rest,bend)=>side==='east'?
      [x-23,y+h/2+offset,rest,bend]:[x+w/2-13+offset,y-29,rest,bend];
    return walkPath({speed:20+i%3,cycle:20,stops:[
      stop(0,1.2+(i*1.3)%4,1.4),stop(sign*12,3.1+i*.24,-1.3),
      stop(-sign*10,2.7+(i%4)*.5,.8)
    ]});
  }
  function walkPath({speed,cycle,stops}){
    const points=stops.map(([x,y,rest,bend])=>({x,y,rest,bend}));
    const legs=points.map((a,i)=>{
      const b=points[(i+1)%points.length],p=project(a),q=project(b);
      const dx=b.x-a.x,dy=b.y-a.y,offset=a.bend/Math.hypot(dx,dy);
      const length=Math.hypot(q.x-p.x,q.y-p.y);
      return {a,b,dx,dy,offset,duration:length/speed,cycles:Math.max(1,Math.round(length/cycle))};
    });
    let index,time;
    const state={at:{},point:{},moving:false,phase:0,advance,reset};
    function place(t){
      const {a,b,dx,dy,offset,cycles}=legs[index];
      const bow=4*t*(1-t)*offset;
      state.at.x=a.x+dx*t-dy*bow;
      state.at.y=a.y+dy*t+dx*bow;
      state.point=project(state.at);
      state.depth=state.point.y;
      state.from=a;state.to=b;
      state.phase=(cycles*t)%1;
    }
    function reset(){index=0;time=-points[0].rest;state.moving=false;place(0);}
    function advance(dt,hold=false){
      state.moving=false;
      if(hold||dt<=0)return;
      // Background tabs or long frames must not jump across the floor on return.
      time+=Math.min(.05,dt);
      if(time<=0)return;
      const u=Math.min(1,time/legs[index].duration);
      // Ease into and out of a stride, with steady footfalls in between.
      const ramp=.16;
      const t=u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp/2;
      place(t/(1-ramp));
      if(u===1){
        index=(index+1)%legs.length;time=-points[index].rest;
      }else state.moving=true;
    }
    reset();return state;
  }
  const api={castRoute,boothRoute,spawn,project,unprojectVector,bounded,boxes,clear,toWire,fromWire,inTrade,inPhoto,path};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.FUNY_SHOW_LAYOUT=api;
})();
