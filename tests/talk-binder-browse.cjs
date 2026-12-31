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
try{for(const engine of ['chromium','webkit']){const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'&&process.platform==='win32'?{channel:'msedge'}:{})});try{
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await fixture(p);
 await p.goto(base+'/talk.html?tab=binders');await p.waitForSelector('.talk-binder-grid .talk-binder-cover',{timeout:15000});
 assert.equal(await p.locator('.talk-binder-cover').count(),8,'all fixtures shown');
 assert.equal(await p.locator('.talk-binder-grid .binder-list-badges').count(),8);
 assert.match(await p.locator('.talk-binder-grid .binder-list-badges').first().innerText(),/포켓몬/);
 assert.match(await p.locator('.talk-binder-grid .binder-list-badges').first().innerText(),/판매/);
 assert.equal(await p.locator('#talkBinderTypeFilter').count(),0,'type selector removed');
 assert.equal(await p.locator('#talkBinderSortOrder').count(),0,'sort selector removed');
 assert.equal(await p.locator('#talkBinderPurposeFilter').count(),1);
 const filterMetrics=()=>p.locator('.talk-controls>.talk-shop-review-filter-bar:not([hidden]) .talk-shop-review-filter').evaluate(el=>{
  const css=getComputedStyle(el),icon=getComputedStyle(el.querySelector('svg')),text=getComputedStyle(el.querySelector('span')),arrow=getComputedStyle(el,'::after');
  return [el.getBoundingClientRect().left,css.height,css.gap,css.padding,icon.width,icon.color,text.fontSize,text.fontWeight,text.color,arrow.width,arrow.transform,arrow.borderRight];
 });
 const binderMetrics=await filterMetrics();
 assert.equal(await p.locator('.talk-binder-controls .talk-shop-review-filter>svg').count(),1);
 assert.equal(binderMetrics[9],'6px','same CSS chevron as review tabs');
 assert.equal(await p.locator('.talk-binder-grid .binder-list-badge b').count(),0,'chip labels removed');
 await p.locator('#talkBinderPurposeFilter').selectOption('sale');
 assert.equal(await p.locator('.talk-binder-cover').count(),4);
 assert.equal(await p.locator('#talkBinderPurposeFilterLabel').textContent(),'판매');
 const gridButton=p.getByRole('button',{name:'커버 보기',exact:true});
 const listButton=p.getByRole('button',{name:'목록 보기',exact:true});
 assert.equal(await gridButton.getAttribute('aria-pressed'),'true');
 const placement=await p.locator('#talkBinderFilterBar').evaluate(el=>{
  const bar=el.getBoundingClientRect(),filter=el.querySelector('label').getBoundingClientRect(),group=el.querySelector('.talk-binder-layout').getBoundingClientRect();
  return [Math.abs(filter.top+filter.height/2-group.top-group.height/2),bar.right-group.right-parseFloat(getComputedStyle(el).paddingRight),group.left>filter.right];
 });
 assert(placement[0]<1&&Math.abs(placement[1])<1&&placement[2],'toggle right aligned on filter line');
 await listButton.click();
 assert.equal(await listButton.getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('.talk-binder-cover').count(),0);
 assert.equal(await p.locator('.talk-binder-list>.card').count(),4);
 const row=p.locator('.talk-binder-list [data-talk-binder="fixture-2"]');
 assert.equal(await row.locator('h2').innerText(),'Binder 2');
 assert.equal(await row.locator('.excerpt').innerText(),'Collection');
 assert.equal(new URL(await row.evaluate(el=>el.href)).searchParams.get('returnTo'),'/talk.html?tab=binders');
 await row.click();await p.waitForSelector('.binder-flip-root');await p.click('#back');
 await row.waitFor();assert.equal(await listButton.getAttribute('aria-pressed'),'true');
 assert.equal(await p.inputValue('#talkBinderPurposeFilter'),'sale');
 assert.equal(await p.locator('.talk-binder-list>.card').count(),4);
 await p.selectOption('#talkBinderPurposeFilter','trade');
 assert.equal(await row.count(),0);
 await gridButton.click();
 assert.equal(await p.locator('.talk-binder-grid .talk-binder-cover').count(),4);
 assert.equal(await p.inputValue('#talkBinderPurposeFilter'),'trade');
 await p.locator('#talkBinderPurposeFilter').selectOption('trade');
 assert.equal(await p.locator('.talk-binder-cover').count(),4);
 await p.locator('#talkBinderPurposeFilter').selectOption('all');
 assert.equal(await p.locator('.talk-binder-cover').count(),8);
 await p.locator('[data-cat="카드 자랑"]').click();
 assert.equal(await p.locator('#talkBinderPurposeFilter').count(),0,'filter limited to binder showcase tab');

 for(const label of ['카드샵 후기','카드깡 후기']){
  await p.click('[data-cat="'+label+'"]');
  assert.deepEqual(await filterMetrics(),binderMetrics,'binder filter matches '+label);
 }
 // Use the actual title button. The original tab=all must not win on return.
 await p.goto(base+'/talk.html?tab=all');
 await p.waitForSelector('.binder-rail-card');
 const railURL=await p.locator('.binder-rail-card').first().evaluate(a=>a.href);
 assert.equal(new URL(railURL).searchParams.get('returnTo'),'/talk.html');
 await p.locator('[data-cat="바인더 자랑"]').click();
 await p.waitForSelector('.talk-binder-cover');
 await p.selectOption('#talkBinderPurposeFilter','sale');
 const cover=p.locator('.talk-binder-cover').nth(2),detail=await cover.evaluate(a=>a.href);
 assert.equal(new URL(detail).searchParams.get('returnTo'),'/talk.html?tab=binders');
 await cover.click();
 await p.waitForSelector('.binder-flip-root');
 await p.click('#back');
 await p.waitForSelector('.talk-binder-cover');
 assert.equal(await p.locator('.filters>.active').getAttribute('data-cat'),'바인더 자랑');
 assert.equal(await p.inputValue('#talkBinderPurposeFilter'),'sale');
 assert.equal(await p.locator('.talk-binder-cover').count(),4);
 assert.equal(await gridButton.getAttribute('aria-pressed'),'true','new tab entry defaults to covers');
 // No TALK history (standalone detail or a new web view).
 const fresh=await browser.newPage();await fixture(fresh);
 await fresh.goto(detail);await fresh.waitForSelector('.binder-flip-root');await fresh.click('#back');
 await fresh.waitForSelector('.talk-binder-cover');
 assert.equal(await fresh.locator('.filters>.active').getAttribute('data-cat'),'바인더 자랑');
 await fresh.close();
 // Simulate the app opening a new detail WebView then rebuilding TALK.
 const appDetail=await p.context().newPage();await fixture(appDetail,{app:true});
 await appDetail.goto(detail+'&app=1');await appDetail.waitForSelector('.binder-flip-root');
 const appList=await p.context().newPage();await fixture(appList,{app:true});
 await appList.goto(base+'/talk.html?app=1');await appList.waitForSelector('.talk-binder-cover');
 assert.equal(await appList.inputValue('#talkBinderPurposeFilter'),'sale');
 await appList.reload();await appList.waitForSelector('.binder-rail-card');
 assert.equal(await appList.locator('.filters>.active').getAttribute('data-cat'),'전체');
 await appList.close();await appDetail.close();
 // A listing is not a second community post. Include cover fallback, moderation,
 // mixed ordering and returning to All through the actual detail header.
 const all=await ctx.newPage();await fixture(all,{feedCases:true});
 await all.route('**/community_user_blocks?*',route=>route.fulfill({json:[{blocked_user_id:'muted'}]}));
 await all.goto(base+'/talk.html');
 await all.waitForSelector('[data-talk-binder="fixture-0"]');
 const feedRows=all.locator('#feed>.card');
 assert.deepEqual(await feedRows.evaluateAll(es=>es.map(e=>e.dataset.talkBinder||e.dataset.funyPost)),['fixture-0','card-post','general-post','fixture-1']);
 const entry=all.locator('[data-talk-binder="fixture-0"]');
 assert.equal(await entry.locator('.funy-category').innerText(),'바인더 자랑');
 assert.equal(await entry.locator('h2').innerText(),'갸라도스 <컬렉션>');
 assert.equal(await entry.locator('.excerpt').innerText(),'한 장씩 모은 카드 & 기록');
 await entry.locator('.thumb-stack img').waitFor();
 assert.equal(await entry.locator('.thumb-stack img').evaluate(img=>new URL(img.src).protocol),'blob:');
 assert.equal(await all.locator('[data-talk-binder="fixture-1"] .thumb-stack b').innerText(),'Binder 1');
 assert.equal(await entry.locator('.talk-card-counts').innerText().then(s=>s.includes('조회 12')),true);
 await entry.click();await all.waitForSelector('.binder-flip-root');
 assert.equal(new URL(all.url()).searchParams.get('returnTo'),'/talk.html');
 await all.click('#back');await all.waitForSelector('[data-talk-binder]');
 assert.equal(await all.locator('.filters>.active').getAttribute('data-cat'),'전체');
 assert.equal(await all.locator('.talk-binder-layout').count(),0);
 const summary=await entry.innerText();
 await all.click('[data-cat="바인더 자랑"]');await all.click('[data-binder-view="list"]');
 await entry.locator('.thumb-stack img').waitFor();
 assert.equal(await all.locator('.talk-binder-list [data-talk-binder]').count(),2,'no hidden, unlisted, private or blocked binder in either view');
 assert.equal(await entry.innerText(),summary,'same layout and content as the All row');
 await all.reload();await all.waitForSelector('.binder-rail-card');
 await all.click('[data-cat="카드 자랑"]');
 assert.equal(await all.locator('[data-talk-binder]').count(),0);
 await all.close();
 assert.deepEqual(errors,[]);
 await ctx.close();console.log('PASS '+engine+': TALK cover/list switch, review filter parity, mixed feed, hidden/unlisted/blocked exclusions, header back, filter restoration, standalone detail and app WebView return');
 }finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});