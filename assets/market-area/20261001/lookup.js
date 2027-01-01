// WGS84 microdegree polygons. Data attribution & version: ./source.txt
import {directory,files,tiles} from './index.js';
const cache=new Map(),decoder=new TextDecoder();
async function fetchArea(i){
  const [file,expected]=files[i];
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4500);
  try{
    const r=await fetch('https://funypin.kr'+directory+file,{
      credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    });
    if(!r.ok)throw Error('AREA_UNAVAILABLE');
    const b=new Uint8Array(await r.arrayBuffer());
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
    if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==expected)throw Error('AREA_INTEGRITY');
    return b;
  }finally{clearTimeout(timer);}
}
function shard(i){
  if(!cache.has(i)){
    const task=fetchArea(i).catch(error=>{cache.delete(i);throw error});
    cache.set(i,task);
  }
  return cache.get(i);
}
function inside(buf,x,y){
  let offset=3;
  function uint(){
    let n=0,shift=0;
    for(;;){
      if(offset>=buf.length||shift>28)throw Error('AREA_DATA');
      const k=buf[offset++];n|=(k&127)<<shift;
      if(!(k&128))return n;
      shift+=7;
    }
  }
  function delta(){const n=uint();return (n>>>1)^-(n&1);}
  while(offset<buf.length){
    const west=uint(),south=uint(),east=uint(),north=uint(),length=uint(),end=offset+length;
    if(x<west||x>east||y<south||y>north){offset=end;continue;}
    const size=uint(),begin=offset;offset+=size;
    const rings=uint();let hit=false,onEdge=false;
    for(let r=0;r<rings;r++){
      const points=uint();let a=0,b=0;
      // GeoJSON rings include the closing vertex; even-odd covers holes.
      for(let j=0;j<points;j++){
        const c=a+delta(),d=b+delta();
        if(j>0){
          if((y-b)*(c-a)===(x-a)*(d-b)&&x>=Math.min(a,c)&&x<=Math.max(a,c)&&y>=Math.min(b,d)&&y<=Math.max(b,d))onEdge=true;
          if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit;
        }
        a=c;b=d;
      }
    }
    if(hit||onEdge)return decoder.decode(buf.subarray(begin,begin+size));
    offset=end;
  }
  return '';
}
export async function tradeArea(lat,lng){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<33||lat>39.5||lng<124||lng>132.5)return '';
  const x=Math.round(lng*1e6),y=Math.round(lat*1e6);
  const ids=tiles[Math.floor(y/100000)*10000+Math.floor(x/100000)]||[];
  // Never infer a place from proximity or a neighboring cell.
  const names=await Promise.all(ids.map(async id=>inside(await shard(id),x,y)));
  return names.find(Boolean)||'';
}
