// Run from the repository root: node scripts/test-market-areas.mjs (Node 22+).
// Uses public places and local files only, with no actual API requests.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {tradeArea} from '../assets/market-area/20261001/lookup.js';
import {files,directory} from '../assets/market-area/20261001/index.js';
import {createHash} from 'node:crypto';
for(const [file,hash] of files){
  assert.equal(createHash('sha256').update(readFileSync('.'+directory+file)).digest('hex'),hash);
}
const original=globalThis.fetch;
let requests=0;
try{
  globalThis.fetch=async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.origin,'https://funypin.kr');
    assert.equal(u.search,'');
    assert.equal(options.referrerPolicy,'no-referrer');
    requests++;
    return new Response(readFileSync('.'+u.pathname));
  };
  for(const [lat,lon,name] of [
    [37.52909,126.96688,'용산구 한강로동'],[37.56632,126.97795,'중구'],
    [35.1796,129.0756,'부산'],[33.4996,126.5312,'제주'],[35.8714,128.6014,'대구'],
    [37.4563,126.7052,'인천'],[36.3504,127.3845,'대전'],[35.5384,129.3114,'울산'],
    [37.3960,127.1107,'성남시 분당구'],[37.748,128.877,'강릉시'],[34.76,127.66,'여수시']
  ])assert((await tradeArea(lat,lon)).includes(name),name);
  const before=requests;
  assert.match(await tradeArea(37.52909,126.96688),/한강로동/);
  assert.equal(before,requests);
  for(const [lat,lng] of [[0,0],[38.15,130.5],[NaN,126],[37,Infinity]])assert.equal(await tradeArea(lat,lng),'');
  console.log('Verified all regional hashes, representative points, cache reuse, out-of-area and sea.');
}finally{globalThis.fetch=original;}
