import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
