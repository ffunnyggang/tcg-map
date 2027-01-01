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
  const api={spawn,project,unprojectVector,bounded,boxes,clear,toWire,fromWire,inTrade,inPhoto,path};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.FUNY_SHOW_LAYOUT=api;
})();
