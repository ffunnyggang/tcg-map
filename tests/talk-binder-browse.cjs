const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
const root=path.resolve(__dirname,'..'),existing=fs.readFileSync(path.join(__dirname,'talk-binder-tab.cjs'),'utf8');
const begin=existing.indexOf('async function fixture('),end=existing.indexOf('\n(async()=>{',begin);
const transformed=existing.slice(begin,end)
 .replace("const binder={","const binder={tcg_types:['포켓몬'],")
 .replace("const publications=Array.from({length:8},(_,i)=>({...binder,id:'fixture-'+i,title:'Binder '+i}));","const publications=Array.from({length:8},(_,i)=>({...binder,id:'fixture-'+i,title:'Binder '+i,tcg_types:i%2?['원피스']:['포켓몬']}));")
 .replace("rpc:async()=>({data:publications,error:null})","rpc:async(name)=>({data:name==='binder_public_trade_purposes'?publications.map((b,i)=>({binder_id:b.id,purpose:i%2?'trade':'sale'})):publications,error:null})");
assert(!transformed.includes("rpc:async()=>"),'fixture replaces purpose RPC');
const fixture=new Function('return ('+transformed+')')();
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://localhost').pathname);try{res.setHeader('content-type',/\.m?js$/.test(p)?'text/javascript':p.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(p));}catch{res.statusCode=404;res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
try{for(const engine of ['chromium','webkit']){const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});try{
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await fixture(p);
 await p.goto(base+'/talk.html?tab=binders');await p.waitForSelector('.talk-binder-grid .talk-binder-cover',{timeout:15000});
 assert.equal(await p.locator('.talk-binder-cover').count(),8,'all fixtures shown');
 assert.equal(await p.locator('.talk-binder-grid .binder-list-badges').count(),8);
 assert.match(await p.locator('.talk-binder-grid .binder-list-badges').first().innerText(),/포켓몬/);
 assert.match(await p.locator('.talk-binder-grid .binder-list-badges').first().innerText(),/판매/);
 assert.equal(await p.locator('#talkBinderTypeFilter').count(),0,'type selector removed');
 assert.equal(await p.locator('#talkBinderSortOrder').count(),0,'sort selector removed');
 assert.equal(await p.locator('#talkBinderPurposeFilter').count(),1);
 assert.equal(await p.locator('.talk-binder-filter-chevron').count(),1,'explicit chevron exists');
 assert.equal(await p.locator('.talk-binder-controls .talk-shop-review-filter>svg').count(),2,'icon and chevron both rendered');
 assert.equal(await p.locator('.talk-binder-controls .talk-shop-review-filter').evaluate(el=>getComputedStyle(el).flexDirection),'row','icon selected value and chevron are inline');
 assert(await p.locator('.talk-binder-controls .talk-shop-review-filter').count(),'same compact filter style as card box review');
 assert.equal(await p.locator('.talk-binder-grid .binder-list-badge b').count(),0,'chip labels removed');
 await p.locator('#talkBinderPurposeFilter').selectOption('sale');
 assert.equal(await p.locator('.talk-binder-cover').count(),4);
 assert.equal(await p.locator('#talkBinderPurposeFilterLabel').textContent(),'판매');
 await p.locator('#talkBinderPurposeFilter').selectOption('trade');
 assert.equal(await p.locator('.talk-binder-cover').count(),4);
 await p.locator('#talkBinderPurposeFilter').selectOption('all');
 assert.equal(await p.locator('.talk-binder-cover').count(),8);
 await p.locator('[data-cat="카드 자랑"]').click();
 assert.equal(await p.locator('#talkBinderPurposeFilter').count(),0,'filter limited to binder showcase tab');
 assert.deepEqual(errors,[]);
 await p.close();console.log('PASS '+engine+': TALK purpose-only review style, unlabeled chips, other tabs unchanged, other TALK tabs untouched');
 }finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});