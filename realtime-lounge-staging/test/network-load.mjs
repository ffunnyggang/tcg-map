import fs from 'node:fs';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const base=process.argv[2]||'http://127.0.0.1:8787';
const host=new URL(base).hostname;
if(!['127.0.0.1','localhost'].includes(host)&&host!=='funypin-lounge-realtime-staging.donghwan0419.workers.dev')throw Error('Only isolated staging/local endpoints are permitted');
const invite=fs.readFileSync('.dev.vars','utf8').split(/\r?\n/).find(x=>x.startsWith('TEST_INVITE=')).slice(12).trim();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const clients=[],latencies=[];
let disconnects=0;
const getTicket=async()=>{const r=await fetch(base+'/ticket',{method:'POST',headers:{Authorization:'Bearer '+invite}});assert(r.ok,'ticket failed '+r.status);return r.json()};
const connect=async(i)=>{const d=await getTicket(),ws=new WebSocket(base.replace(/^http/,'ws')+'/room/trade-staging');let last=0,seq=0,ready=false,states=0,maxCount=0,done=false,timer;
 const times=new Map();
 const c={ws,i,actor:d.actor,get states(){return states},get maxCount(){return maxCount},get ready(){return ready},get last(){return last}};
 return await new Promise((resolve,reject)=>{
  let timeout=setTimeout(()=>{ws.close();resolve(null)},8000);
  ws.onopen=()=>ws.send(JSON.stringify({t:'hello',ticket:d.ticket}));
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='ready'){ready=true;clearTimeout(timeout);clients.push(c);timer=setInterval(()=>{if(ws.readyState===1){seq++;times.set(seq,performance.now());if(times.size>30)times.delete(times.keys().next().value);ws.send(JSON.stringify({t:'move',seq,x:Math.cos(i+seq/15),y:Math.sin(i+seq/15)}))}},210);resolve(c)}
   if(m.t==='state'){states++;last=performance.now();maxCount=Math.max(maxCount,m.count);const me=m.players.find(p=>p[0]===d.actor);if(me&&times.has(me[5])){latencies.push(last-times.get(me[5]));times.delete(me[5])}}};
  ws.onerror=()=>{clearTimeout(timeout);if(!ready)resolve(null)};
  ws.onclose=()=>{clearInterval(timer);clearTimeout(timeout);if(ready&&!done)disconnects++;if(!ready)resolve(null)};
  c.close=()=>{done=true;clearInterval(timer);ws.close()};
 });
};
const denied=await fetch(base+'/ticket',{method:'POST',headers:{Authorization:'Bearer invalid'}});assert.equal(denied.status,401);
try{
 for(const n of [6,25,50,100]){
  for(let j=clients.length;j<n;j+=8){const count=Math.min(8,n-j);const newClients=await Promise.all(Array.from({length:count},(_,k)=>connect(j+k)));assert.equal(newClients.filter(Boolean).length,count,'expected ready');}
  await sleep(4000);
  const active=clients.filter(c=>c.ready&&performance.now()-c.last<1000).length;
  assert.equal(active,n,'stale clients');assert(clients.every(c=>c.maxCount===n||c.maxCount>n));
  const ordered=latencies.slice().sort((a,b)=>a-b);console.log(JSON.stringify({target:n,active,disconnects,ackSamples:ordered.length,p95AckMs:Math.round(ordered[Math.floor((ordered.length-1)*.95)]||0),totalFrames:clients.reduce((a,c)=>a+c.states,0)}));
 }
 const excess=await Promise.all(Array.from({length:5},(_,k)=>connect(100+k)));assert.equal(excess.filter(Boolean).length,0);console.log('capacity: 5 over-limit attempts rejected');
 assert.equal(disconnects,0);console.log('PASS live WebSocket protocol');
}finally{for(const c of clients)c.close();await sleep(300);}
