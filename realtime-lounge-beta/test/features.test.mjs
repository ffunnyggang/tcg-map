import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderFixtures} from '../scripts/sync-gallery-fixtures.mjs';
const get=n=>readFileSync(new URL('../../'+n,import.meta.url),'utf8');
const html=get('trade-lounge-realtime-beta.html'), js=get('trade-lounge-realtime-beta.js'), vendor=get('trade-lounge-vendor.js'), fixtures=get('trade-gallery-fixtures.svg'), css=get('trade-lounge-realtime-beta.css');
test('vendor labels are local to the six depth-sorted SVG surfaces, and module loads first',()=>{
 assert.equal((html.match(/data-booth-sign/g)||[]).length,6);
 assert.equal((html.match(/data-booth-id="0[1-6]"/g)||[]).length,6);
 assert(!/<text[^>]*>0[1-6]<\/text>/.test(fixtures));
 assert(html.indexOf('trade-lounge-vendor.js')<html.indexOf('trade-lounge-realtime-beta.js'));
 assert.match(js,/getComputedTextLength/);
});
test('binder changes preserve zone gate and read-only page viewer with bounded decoded prefetch',()=>{
 assert.match(js,/const viewerOK=.*onTable\(\).*inTable\(reportedPos\).*p\.revision===viewerRevision/);
 assert.match(js,/activeDownloads<2/);
 assert.match(js,/await img\.decode/);
 assert.match(js,/pruneSingle/);
 assert.match(js,/rpc\('view',binderId\?/);
 assert.match(js,/role','switch'/);
 assert.match(html,/mode-single/);
 assert.match(html,/mode-all/);
 assert.match(html,/binder\.html\?view=mine/);
 assert.match(css,/max-height:90dvh/);
});
test('vendor upload is bounded and links are safe, UI uses RPC-derived admin',()=>{
 assert.match(vendor,/d\.admin===true/);
 assert.match(vendor,/record\?\.admin/);
 assert.match(vendor,/u\.protocol!=='https:'/);
 assert.match(vendor,/u\.hostname==='open\.kakao\.com'/);
 assert.match(vendor,/rel='noopener noreferrer'/);
 assert.match(vendor,/safeJpeg\(photo,655360\)/);
 assert.match(vendor,/rpc\('photo',booth/);
});

test('seven retained fixture paintings are inline with isolated SVG paint servers and match canonical assets',()=>{
 assert.equal(renderFixtures(html,fixtures),html);assert(!html.includes('trade-gallery-fixtures.svg?'));
 const ids=[...html.matchAll(/id="(trade-inline-[^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,49);assert.equal(new Set(ids).size,49);
 for(const m of html.matchAll(/url\(#(trade-inline-[^)]+)\)/g))assert(ids.includes(m[1]),m[1]);
 assert.equal((html.match(/<!-- fixture:[\w-]+:start -->/g)||[]).length,7);
});
test('vendor gallery and focus handling support ten items and touch-first controls',()=>{
 assert(vendor.includes('const PHOTO_LIMIT=10'));assert(vendor.includes("editing?'편집 닫기':'편집'"));
 assert(vendor.includes("a.setAttribute('aria-label','문의하기')"));assert(css.includes('html:not(.keyboard-navigation) :focus{outline:none!important'));
 assert(js.includes("e.key==='Tab'"));assert(js.includes("'pointerdown',()=>setKeyboardNavigation(false)"));
});
test('vendor product names and add-card selector preserve two-column gallery',()=>{
 assert(vendor.includes('photo_names'));assert(vendor.includes("input.dataset.productName=p.id"));assert(vendor.includes("String(index+1).padStart(2,'0')"));assert(vendor.includes("'vendor-add'"));assert(vendor.includes("'사진 촬영'"));assert(vendor.includes("'사진 보관함'"));assert(css.includes('#booth-dialog .vendor-grid{grid-template-columns:repeat(2,minmax(0,1fr))'));
});