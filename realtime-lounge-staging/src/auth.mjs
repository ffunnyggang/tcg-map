const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
const key=secret=>crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
export async function ticket(secret,room,actor,now=Date.now()) {
 const body=b64(enc.encode(JSON.stringify({room,actor,exp:now+120000,jti:crypto.randomUUID(),aud:'funypin-lounge-staging'})));
 return body+'.'+b64(await crypto.subtle.sign('HMAC',await key(secret),enc.encode(body)));
}
export async function verify(secret,token,room,now=Date.now()){
 try{
  if(typeof token!=='string'||token.length>2048||!secret||secret.length<32)return null;
  const parts=token.split('.');if(parts.length!==2)return null;
  if(!await crypto.subtle.verify('HMAC',await key(secret),un64(parts[1]),enc.encode(parts[0])))return null;
  const p=JSON.parse(dec.decode(un64(parts[0])));
  if(p.aud!=='funypin-lounge-staging'||p.room!==room||typeof p.actor!=='string'||!/^test-[0-9a-f-]{36}$/.test(p.actor)||typeof p.jti!=='string'||!Number.isFinite(p.exp)||p.exp<=now||p.exp>now+120000)return null;
  return p;
 }catch{return null}
}
export async function constantEqual(a,b){
 if(typeof a!=='string'||typeof b!=='string'||b.length<32||a.length>512)return false;
 const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);
 const u=new Uint8Array(x),v=new Uint8Array(y);let delta=0;for(let i=0;i<u.length;i++)delta|=u[i]^v[i];return delta===0;
}
