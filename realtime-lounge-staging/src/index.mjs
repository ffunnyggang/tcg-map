import { DurableObject } from 'cloudflare:workers';
import {Engine,LIMIT} from './engine.mjs';
import {ticket,verify,constantEqual} from './auth.mjs';
import {PAGE} from './page.mjs';
const ROOM='trade-staging';
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  if(url.pathname==='/health'&&req.method==='GET')return response({ok:true,stage:'synthetic-only',capacity:LIMIT});
  if(url.pathname==='/'&&req.method==='GET')return new Response(PAGE,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!env.TEST_INVITE||env.TEST_INVITE.length<32||!env.TICKET_SECRET||env.TICKET_SECRET.length<32)return response({error:'staging_not_configured'},503);
  // Synthetic actors only. This endpoint cannot create or modify FUNY PIN accounts.
  if(url.pathname==='/ticket'&&req.method==='POST'){
   if(!await constantEqual(req.headers.get('Authorization')?.replace(/^Bearer /,''),env.TEST_INVITE))return response({error:'unauthorized'},401);
   const actor='test-'+crypto.randomUUID();return response({actor,ticket:await ticket(env.TICKET_SECRET,ROOM,actor)});
  }
  if(url.pathname!=='/room/'+ROOM||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return response({error:'not_found'},404);
  const origin=req.headers.get('Origin');if(origin&&origin!==url.origin)return response({error:'bad_origin'},403);
  return env.LOUNGE.get(env.LOUNGE.idFromName(ROOM)).fetch(req);
 }
};
export class LoungeRoom extends DurableObject{
 constructor(ctx,env){super(ctx,env);this.env=env;this.engine=new Engine();this.sockets=new Map();this.used=new Map();this.timer=null}
 async fetch(req){
  if(this.sockets.size>=LIMIT+10)return response({error:'room_full'},429);
  const [client,server]=Object.values(new WebSocketPair());server.accept();
  const s={ws:server,id:null,deadline:Date.now()+5000,lastMessage:0,authenticating:false,invalid:0};this.sockets.set(server,s);
  server.addEventListener('message',e=>{void this.message(s,e.data)});
  server.addEventListener('close',()=>this.drop(s));server.addEventListener('error',()=>this.drop(s));
  if(!this.timer)this.timer=setInterval(()=>this.tick(),50);
  return new Response(null,{status:101,webSocket:client});
 }
 send(s,data){try{s.ws.send(JSON.stringify(data));return true}catch{this.drop(s);return false}}
 close(s,code,reason){try{s.ws.close(code,reason)}catch{}this.drop(s)}
 drop(s){if(!this.sockets.delete(s.ws))return;if(s.id)this.engine.leave(s.id);if(!this.sockets.size&&this.timer){clearInterval(this.timer);this.timer=null;this.engine.time=0}}
 async message(s,raw){
  if(!this.sockets.has(s.ws))return;
  if(typeof raw!=='string'||raw.length>4096){this.close(s,1008,'invalid message');return}
  let m;try{m=JSON.parse(raw)}catch{this.close(s,1008,'invalid json');return}
  const now=Date.now();
  if(!s.id){
   if(s.authenticating)return;s.authenticating=true;
   const p=m.t==='hello'?await verify(this.env.TICKET_SECRET,m.ticket,ROOM,now):null;
   if(!this.sockets.has(s.ws))return;
   for(const [jti,exp] of this.used)if(exp<=now)this.used.delete(jti);
   if(!p||p.exp<=Date.now()||this.used.has(p.jti)||!this.engine.join(p.actor,now)){this.close(s,1008,'invalid ticket or full');return}
   this.used.set(p.jti,p.exp);s.id=p.actor;s.deadline=now+20*60000;s.lastMessage=now;
   this.send(s,{t:'ready',actor:s.id,capacity:LIMIT});this.send(s,this.engine.snapshot(s.id,{all:true}));return;
  }
  if(m.t==='ping'){if(now-s.lastMessage<500)return;s.lastMessage=now;this.send(s,{t:'pong',at:now});return}
  if(m.t!=='move'||!this.engine.input(s.id,m,now)){if(++s.invalid>40)this.close(s,1008,'invalid or excessive input');return}
  s.invalid=Math.max(0,s.invalid-1);
 }
 tick(){
  const now=Date.now();this.engine.step(now);
  for(const s of [...this.sockets.values()]){
   if(now>s.deadline){this.close(s,1008,'test session expired');continue}
   if(!s.id||this.engine.frame%2)continue;
   const snap=this.engine.snapshot(s.id);if(snap)this.send(s,snap);
  }
 }
}
