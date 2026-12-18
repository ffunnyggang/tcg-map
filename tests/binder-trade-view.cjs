const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(__dirname,'binder-flipbook.cjs'),'utf8');
const original=source.slice(source.indexOf('async function fixture('),source.indexOf('\n(async()=>{'));
const modified=original.replace(
 "rpc:async()=>({data:[binder],error:null})",
 "rpc:async(name)=>({data:name==='binder_public_trade'?{purpose:'sale',price_public:true,cards:[{page_id:'p1',slot:1,price_krw:35000,status:'sale',note:'좋은 상태'},{page_id:'p2',slot:5,price_krw:120000,status:'sale',note:''}]}:[binder],error:null})"
);
assert.notEqual(modified,original,'fixture includes the expected RPC stub');
const fixture=new Function('return ('+modified+')')();
const server=http.createServer((req,res)=>{const file=path.join(root,new URL(req.url,'http://localhost').pathname);try{res.setHeader('Content-Type',/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 try{for(const engine of ['chromium','webkit']){
  const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'&&process.platform==='win32'?{channel:'msedge'}:{})});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844}});
   await fixture(page);
   await page.goto(base+'/binder.html?view=detail&id=fixture');
   const toggle=page.locator('#binderPriceToggle');
   await toggle.waitFor();
   assert.equal(await toggle.getAttribute('role'),'switch');
   assert.equal(await toggle.getAttribute('aria-checked'),'false');
   const header=await page.locator('.viewer-head').evaluate(el=>({toggle:el.querySelector('#binderPriceToggle')?.getBoundingClientRect().right,mode:el.querySelector('.seg')?.getBoundingClientRect().left}));
   assert(header.toggle<=header.mode+1,'price switch sits left of view mode tabs');
   await toggle.click();
   assert.equal(await toggle.getAttribute('aria-checked'),'true');
   assert.equal(await toggle.locator('.binder-price-toggle-state').textContent(),'ON');
assert.equal(await toggle.locator('.binder-price-toggle-label').textContent(),'가격 보기');
assert(await toggle.locator('.binder-price-toggle-track').evaluate(el=>el.contains(el.querySelector('.binder-price-toggle-label'))&&el.contains(el.querySelector('.binder-price-toggle-state'))),'all label text inside the toggle pill');
   await page.locator('[data-act=next]').click();await page.waitForTimeout(700);
   assert.match(await page.locator('.binder-flip-root .binder-trade-marker').first().textContent(),/3.5만원/);
   await page.locator('[data-act=mode-all]').click();
   const overview=page.locator('.binder-overview-trade-wrap');
   assert(await overview.count());
   const card=page.locator('.binder-overview-trade-wrap .binder-trade-marker[data-slot="1"]').first();
   assert.match(await card.textContent(),/3.5만원/);
   assert.equal(await card.evaluate(el=>el.closest('button.overview-page-button')!==null),false,'no nested buttons');
   const markerBox=await card.boundingBox(),wrapBox=await overview.first().boundingBox();
   assert(markerBox.y>wrapBox.y+wrapBox.height/6,'price markers remain at card bottom');
   await card.click();
   await page.locator('#modal .binder-trade-card-photo img').waitFor();
   assert.match(await page.locator('#modal').textContent(),/35,000원/);
   assert.equal(await page.locator('#modal .binder-trade-card-photo img').getAttribute('data-path'),'page1');
   await page.locator('#modal [data-act=close]').click();
   await toggle.click();
   assert.equal(await toggle.getAttribute('aria-checked'),'false');
   assert.equal(await page.locator('.binder-overview-trade-wrap .binder-trade-marker').first().textContent(),'판매 가능');
   console.log('PASS '+engine+': price switch position, single/overview card-foot labels, no nested buttons, card photo popup');
   await page.close();
  }finally{await browser.close();}
 }}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});