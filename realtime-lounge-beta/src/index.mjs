import {DurableObject} from 'cloudflare:workers';
import {ROOM,LIMIT,UUID,coords,table,acceptMove,roster,frameFor,ACTIONS} from './core.mjs';
const json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'no-store'}});
const origins=new Set(['https://funypin.kr','https://www.funypin.kr']);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/health'&&req.method==='GET')return json({ok:true,stage:'authenticated-beta',layout:'white-gallery1',room:ROOM,capacity:LIMIT});
 if(u.pathname!=='/room/'+ROOM||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'not_found'},404);
 if(!origins.has(req.headers.get('Origin')))return json({error:'origin_denied'},403);
 return env.LOUNGE.get(env.LOUNGE.idFromName(ROOM)).fetch(req);
}};
export class AuthenticatedRoom extends DurableObject{
 constructor(ctx,env){super(ctx,env);this.env=env;this.sockets=new Map();this.timer=null;this.frame=0}
 async fetch(req){
  if(this.sockets.size>=LIMIT+10)return json({error:'room_full'},429);
  const [client,ws]=Object.values(new WebSocketPair());ws.accept();
  const now=Date.now(),s={ws,token:null,id:null,pos:null,visible:new Set(),lastMove:now,lastSync:now,seq:-1,deadline:now+8000,queue:Promise.resolve(),pending:false,invalid:0,auth:false,lastAction:0,reported:null};
  this.sockets.set(ws,s);ws.addEventListener('message',e=>void this.message(s,e.data));ws.addEventListener('close',()=>this.drop(s));ws.addEventListener('error',()=>this.drop(s));
  if(!this.timer)this.timer=setInterval(()=>this.tick(),100);
  return new Response(null,{status:101,webSocket:client});
 }
 send(s,data){if(!this.sockets.has(s.ws))return false;try{s.ws.send(JSON.stringify(data));return true}catch{this.drop(s);return false}}
 close(s,code,reason){try{s.ws.close(code,reason)}catch{}this.drop(s)}
 drop(s){if(!this.sockets.delete(s.ws))return;s.token=null;s.visible.clear();if(!this.sockets.size&&this.timer){clearInterval(this.timer);this.timer=null}}
 async rpc(s,action,payload={}){
  if(!s.token||!this.sockets.has(s.ws))throw Error('not_connected');
  const res=await fetch(this.env.SUPABASE_URL+'/rest/v1/rpc/metamon_lounge',{method:'POST',headers:{apikey:this.env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify({p_room:ROOM,p_action:action,p_payload:payload})});
  if(!res.ok){const e=await res.json().catch(()=>({}));throw Error(typeof e.message==='string'?e.message.slice(0,140):'RPC_FAILED')}
  return res.json();
 }
 apply(s,state,{initial=false}={}){
  const v=roster(state);if(!v||(!initial&&v.id!==s.id))throw Error('INVALID_ROOM_STATE');
  s.id=v.id;s.visible=v.visible;s.reported=v.pos;
  if(initial){s.pos=v.pos;s.lastMove=Date.now();s.seq=-1;}
 }
 enqueue(s,fn){const task=s.queue.then(()=>{if(this.sockets.has(s.ws))return fn()});s.queue=task.catch(()=>{});return task}
 async sync(s,force=false){
  if(!s.id||!this.sockets.has(s.ws))throw Error('not_connected');
  const wait=340-(Date.now()-s.lastSync);if(wait>0){if(!force)return;await sleep(wait)}
  if(!this.sockets.has(s.ws))return;
  const target={...s.pos};s.lastSync=Date.now();const data=await this.rpc(s,'sync',target);this.apply(s,data);this.send(s,{t:'state',data});return data;
 }
 async message(s,raw){
  if(!this.sockets.has(s.ws))return;
  if(typeof raw!=='string'||raw.length>12000){this.close(s,1008,'bad_message');return}
  let m;try{m=JSON.parse(raw)}catch{this.close(s,1008,'bad_json');return}
  if(!s.id){
   if(s.auth)return;s.auth=true;
   if(m.t!=='hello'||typeof m.token!=='string'||m.token.length>8192||m.token.split('.').length!==3){this.close(s,1008,'login_required');return}
   s.token=m.token;
   try{
    const state=await this.rpc(s,'resume');if(!this.sockets.has(s.ws))return;
    this.apply(s,state,{initial:true});
    // The backend assigns and validates the actor ID and room membership. Never trust a client ID.
    for(const peer of [...this.sockets.values()])if(peer!==s&&peer.id===s.id)this.close(peer,1008,'replaced');
    s.lastSync=Date.now();s.deadline=Date.now()+20*60000;
    this.send(s,{t:'ready',data:state});return;
   }catch{this.close(s,1008,'membership_denied');return}
  }
  if(m.t==='move'){
   const now=Date.now();if(!Number.isSafeInteger(m.seq)||m.seq<=s.seq||now-s.lastMove<170)return;
   const next=acceptMove(s.pos,m,now-s.lastMove);
   if(!next){if(++s.invalid>=8){this.send(s,{t:'correct',pos:s.pos});s.invalid=0;s.lastMove=now}return}
   s.seq=m.seq;s.lastMove=now;s.pos=next;s.invalid=0;return;
  }
  if(m.t==='action'&&Number.isSafeInteger(m.req)&&ACTIONS.has(m.action)&&m.payload&&typeof m.payload==='object'&&!Array.isArray(m.payload)){
   const now=Date.now();if(now-s.lastAction<250||s.pendingAction){this.send(s,{t:'result',req:m.req,error:'RATE_LIMIT'});return} s.lastAction=now;s.pendingAction=true;
   try{await this.enqueue(s,async()=>{
    if(['share','view','chat'].includes(m.action)){
     // Commit the latest validated position before permission sensitive RPCs.
     if(!s.reported||s.reported.x!==s.pos.x||s.reported.y!==s.pos.y)await this.sync(s,true);
     if(!s.reported||table(s.reported)!==table(s.pos))throw Error('TABLE_REQUIRED');
    }
    const data=await this.rpc(s,m.action,m.payload);
    if(roster(data)){this.apply(s,data);this.send(s,{t:'state',data})}
    this.send(s,{t:'result',req:m.req,data});
    if(m.action==='leave')this.close(s,1000,'left');
   })}catch(e){this.send(s,{t:'result',req:m.req,error:String(e.message||'RPC_FAILED').slice(0,140)})}finally{s.pendingAction=false}
   return;
  }
 }
 tick(){
  const now=Date.now();this.frame++;
  const peers=[...this.sockets.values()].filter(s=>s.id);
  for(const s of [...this.sockets.values()]){
   if(now>s.deadline){this.close(s,1008,'session_expired');continue}
   if(!s.id)continue;
   // Send only actor IDs visible to this authenticated user in the latest backend roster.
   this.send(s,{t:'motion',full:this.frame%5===0,players:frameFor(s,peers,this.frame%5===0)});
   const crossed=table(s.pos)!==table(s.reported);
   if(!s.pending&&!s.pendingAction&&(now-s.lastSync>=1800||crossed&&now-s.lastSync>=340)){
    s.pending=true;void this.enqueue(s,()=>this.sync(s)).catch(()=>this.close(s,1011,'state_refresh_failed')).finally(()=>{s.pending=false});
   }
  }
 }
}
