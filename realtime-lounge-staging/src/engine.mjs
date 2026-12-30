// Prototype for the existing Trade Lounge: server coordinates are floor-space, not GPS.
export const LIMIT=100, SPEED=166, INPUT_MS=200, STALE_MS=650;
const obstacles=[[506,369,644,432],[23,65,49,91],[257,22,283,48],[928,87,954,113],[78,240,104,266],[927,496,953,522],[77,426,153,465],[77,276,153,315],[77,126,153,165],[228,100,304,139],[378,100,454,139],[528,100,604,139]];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const clear=({x,y})=>!obstacles.some(([a,b,c,d])=>x>a-7&&x<c+7&&y>b-7&&y<d+7);
export const project=({x,y})=>[333+.76*x-.43*y,130+.27*x+.56*y];
const bound=(x,y)=>({x:clamp(x,20,980),y:clamp(y,48,568)});
export const tableAt=({x,y})=>x>=380&&x<=760&&y>=290&&y<=530;
const move=(p,dx,dy)=>{
 const a=bound(p.x+dx,p.y+dy),b=bound(p.x+dx,p.y),c=bound(p.x,p.y+dy);
 return clear(a)?a:clear(b)&&b.x!==p.x?b:clear(c)?c:{x:p.x,y:p.y};
};
export class Engine {
 constructor({limit=LIMIT}={}) {this.limit=limit;this.players=new Map();this.time=0;this.frame=0}
 join(id,now) {
  if(this.players.has(id)||this.players.size>=this.limit)return false;
  this.players.set(id,{id,x:225,y:475,dx:0,dy:0,dir:0,seq:-1,lastInput:-Infinity,joined:now,moving:false});return true;
 }
 leave(id){return this.players.delete(id)}
 input(id,msg,now) {
  const p=this.players.get(id); if(!p||!msg||msg.t!=='move'||!Number.isSafeInteger(msg.seq)||msg.seq<=p.seq||!Number.isFinite(msg.x)||!Number.isFinite(msg.y)||Math.abs(msg.x)>1||Math.abs(msg.y)>1)return false;
  const stop=msg.x===0&&msg.y===0;
  if(now-p.lastInput<INPUT_MS-10&&!stop)return false;
  if(stop&&now-p.lastInput<25)return false;
  const len=Math.max(1,Math.hypot(msg.x,msg.y));
  p.dx=msg.x/len;p.dy=msg.y/len;p.seq=msg.seq;p.lastInput=now;return true;
 }
 step(now) {
  const dt=this.time?clamp((now-this.time)/1000,0,.075):0;this.time=now;
  this.frame++;
  for(const p of this.players.values()){
   const d=now-p.lastInput>STALE_MS?[0,0]:[p.dx,p.dy];
   const sx=d[0]*SPEED*dt,sy=d[1]*SPEED*dt;
   const n=move(p,(.56*sx+.43*sy)/.5417,(-.27*sx+.76*sy)/.5417);
   const moving=n.x!==p.x||n.y!==p.y;
   if(moving)p.dir=Math.abs(sx)>Math.abs(sy)?(sx>0?1:3):(sy>0?0:2);
   p.x=n.x;p.y=n.y;p.moving=moving;
  }
 }
 snapshot(id,{all=false}={}) {
  const me=this.players.get(id);if(!me)return null;
  const [mx,my]=project(me),entries=[];
  for(const p of this.players.values()){
   const [x,y]=project(p),near=Math.hypot(x-mx,y-my)<=270, same=tableAt(me)&&tableAt(p);
   if(all||p.id===id||near||same||this.frame%10===0)entries.push([p.id,Math.round(p.x),Math.round(p.y),p.dir,p.moving?1:0,p.seq]);
  }
  return {t:'state',frame:this.frame,ts:this.time,count:this.players.size,full:all||this.frame%10===0,players:entries};
 }
}
