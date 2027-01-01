// Run from the repository root with Node 24+. Isolated seller, no network or real database.
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const code=stripTypeScriptTypes(readFileSync('supabase/functions/market-listing-owner-action-test/index.ts','utf8').replace(/^import .*;$/gm,''),{mode:'transform'});
const testID='4e0324a3-cd58-4672-ad63-12345678abcd';
const fresh=()=>({id:testID,seller_user_id:'seller1',seller_nickname:'테스트',listing_status:'active',listing_side:'sell',tcg_category:'pokemon',item_type:'single',title:'수집용 싱글카드 판매합니다',description:'테스트 매물입니다.',price:30000,currency:'KRW',image_urls:[],provider:'daangn',source_status:'active',external_url:'https://example.test/listing',latitude:37.52909,longitude:126.96688,road_address:null,location_name:'서울 용산구 한강로동',place_name:'용산역',updated_at:'2026-12-31T11:11:22.211827+00:00',published_at:new Date(Date.now()-900000).toISOString(),expires_at:new Date(Date.now()+2000000).toISOString(),hidden_at:null,created_at:new Date(Date.now()-900000).toISOString()});
function handler(row){
 const state={row,log:[],writes:[],attempts:0};
 let cb;
 const admin={auth:{getUser:async token=>({data:{user:token==='invalid'?null:{id:token}}})},from(table){
 if(table==='market_listing_audit_logs')return {insert:async entry=>state.log.push(entry)}
 assert.equal(table,'market_listings')
 let patch,fields,filters=[];
 const op={select:n=>{fields=n;return op},update:p=>{patch=p;state.attempts++;return op},eq:(k,v)=>{filters.push(r=>r[k]===v);return op},gt:(k,v)=>{filters.push(r=>Date.parse(r[k])>Date.parse(v));return op},in:(k,v)=>{filters.push(r=>v.includes(r[k]));return op},is:(k,v)=>op.eq(k,v),single:async()=>{assert(!patch);return {data:filters.every(f=>f(row))?{...row}:null}},maybeSingle:async()=>{
 if(state.race)state.race(row);
 if(state.error)return {error:'DB_FAILURE'};
 if(!filters.every(f=>f(row)))return {data:null};
 assert(patch);state.writes.push(patch);Object.assign(row,patch)
 const data=Object.fromEntries(fields.split(',').map(k=>[k,row[k]]))
 return {data}
 }};
 return op}};
 vm.runInNewContext(code,{Deno:{env:{get:()=>''},serve:f=>cb=f},createClient:()=>admin,Response,Request});
 state.run=async(body,token='seller1')=>{const res=await cb(new Request('https://test.invalid',{method:'POST',headers:{authorization:token?'Bearer '+token:''},body:JSON.stringify(body)}));return res.json()};
 return state;
}

const first=fresh();
const request={action:'edit',listing_id:first.id,expected_updated_at:first.updated_at,changes:{tcg_category:'onepiece',item_type:'box',place_name:'역 정문'}};
let n=0;
async function deny(req=request,token='seller1',row={},race){
 const a=handler({...fresh(),...row});a.race=race;
 const out=await a.run(req,token);
 assert.equal(out.ok,false);assert.equal(a.writes.length,0);assert.equal(a.log.length,0);n++
}
for(const token of ['','invalid','notSeller'])await deny(request,token);
for(const patch of [{},{title:'x'},{price:50},{seller_user_id:'x'},{external_url:'url'},{published_at:'xx'},{listing_status:'active'},{location_name:'x'},{item_type:'xx'},{tcg_category:'constructor'},{place_name:'x'.repeat(31)},{place_name:12},{pin:{lat:37,lng:122,label:'xx',road:false}},{pin:{lat:37,lng:127,label:'',road:true}},{pin:{lat:37,lng:127,label:'<svg>',road:true}}])await deny({...request,changes:patch})
for(const x of [{listing_status:'hidden'},{listing_status:'expired'},{listing_status:'sold'},{listing_status:'deleted'},{hidden_at:new Date().toISOString()},{expires_at:new Date(10).toISOString()},{source_status:'unavailable'},{source_status:'sold'},{source_status:'deleted'},{updated_at:'2026-12-31T13:00:00Z'}])await deny(request,'seller1',x)
for(const m of [{source_status:'sold'},{seller_user_id:'stranger'},{updated_at:new Date().toISOString()},{listing_status:'deleted'},{hidden_at:'2027-01-01'},{expires_at:new Date(10).toISOString()}])await deny(request,'seller1',{},row=>Object.assign(row,m))
const a=handler({...first,listing_status:'reserved'});let res=await a.run(request);assert.equal(res.ok,true)
assert.equal(res.listing.item_type,'box');assert.equal(res.listing.tcg_category,'onepiece');assert.equal(res.listing.place_name,'역 정문');
for(const key of Object.keys(first).filter(k=>!['updated_at','listing_status',...Object.keys(request.changes)].includes(k)))assert.deepEqual(a.row[key],first[key])
assert.equal(a.row.listing_status,'reserved');assert.equal(a.log.length,1);
assert.equal((await a.run(request)).ok,false)
assert.equal(a.writes.length,1)
const b=handler(fresh());res=await b.run({...request,changes:{place_name:'',pin:{lat:37.56,lng:126.979,label:'서울 중구 세종대로',road:true}}});
assert.equal(res.ok,true);assert.equal(b.row.road_address,b.row.location_name);assert.equal(b.row.place_name,null)
res=await b.run({...request,expected_updated_at:b.row.updated_at,changes:{pin:{lat:35.1796,lng:129.0756,label:'부산 연제구 연산5동',road:false}}});
assert.equal(res.ok,true);assert.equal(b.row.road_address,null);assert.equal(b.row.location_name,'부산 연제구 연산5동')
console.log('PASS owner update, reserved, publication dates and source unchanged, address reset, audit fields, duplicate requests,',n,'denials')
