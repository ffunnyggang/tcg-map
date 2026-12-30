// Beta uses the original Trade Lounge's floor-space coordinates.
export const ROOM='trade-realtime-beta', LIMIT=100, UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const boxes=[[506,369,644,432],[23,65,49,91],[257,22,283,48],[928,87,954,113],[78,240,104,266],[927,496,953,522],[77,426,153,465],[77,276,153,315],[77,126,153,165],[228,100,304,139],[378,100,454,139],[528,100,604,139]];
export const project=({x,y})=>[333+.76*x-.43*y,130+.27*x+.56*y];
export const table=p=>!!p&&p.x>=380&&p.x<=760&&p.y>=290&&p.y<=530;
const clear=p=>p.x>=20&&p.x<=980&&p.y>=48&&p.y<=568&&!boxes.some(([a,b,c,d])=>p.x>a-7&&p.x<c+7&&p.y>b-7&&p.y<d+7);
export function coords(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:Math.round(p.x),y:Math.round(p.y)}:null}
export function acceptMove(previous,msg,elapsed){
 if(!previous||!msg||!Number.isSafeInteger(msg.seq)||!Number.isFinite(msg.x)||!Number.isFinite(msg.y))return null;
 const next=coords(msg);if(!next||!clear(next))return null;
 const a=project(previous),b=project(next),dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(dist>166*Math.min(0.8,Math.max(0,elapsed)/1000)*1.28+8)return null;
 // Validate the straight segment too, so large jumps cannot pass through furniture.
 const n=Math.max(1,Math.ceil(Math.hypot(next.x-previous.x,next.y-previous.y)/5));
 for(let i=1;i<=n;i++){const p={x:previous.x+(next.x-previous.x)*i/n,y:previous.y+(next.y-previous.y)*i/n};if(!clear(p))return null}
 return next;
}
export function roster(state){
 if(!state||!UUID.test(state.self||'')||!Array.isArray(state.people))return null;
 const own=state.people.find(p=>p.id===state.self),p=coords(own);
 if(!p)return null;
 return {id:state.self,pos:p,visible:new Set(state.people.filter(x=>UUID.test(x?.id||'')).map(x=>x.id))};
}
export function frameFor(viewer,peers,full=false){
 if(!viewer.id||!viewer.visible)return [];
 return [...peers].filter(p=>p.id&&p.id!==viewer.id&&viewer.visible.has(p.id)&&p.pos)
 .filter(p=>full||Math.hypot(...project(p.pos).map((v,i)=>v-project(viewer.pos)[i]))<290||table(p.pos)&&table(viewer.pos))
 .map(p=>[p.id,p.pos.x,p.pos.y,p.seq]);
}
export const ACTIONS=new Set(['chat','share','mine','view','leave']);
