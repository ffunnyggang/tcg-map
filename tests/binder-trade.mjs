import assert from 'node:assert/strict';
import {BinderTrade,PURPOSES,STATUSES,compactMoney} from '../binder-trade.mjs';
assert.equal(compactMoney(35000),'3.5만원');
assert.equal(compactMoney(120000),'12만원');
assert.equal(STATUSES.trade,'교환 희망');
const b={id:'test-binder',pockets:9,pages:[{id:'page-one',path:'owner/test-binder/page.jpg'}]};
const m=new BinderTrade({client:()=>null,user:()=> 'owner',binder:()=>b,showModal:()=>{},closeModal:()=>{},loadImages:()=>{},toast:()=>{}});
assert.equal(m.settings.price_public,false);
assert.match(m.purposeControls(),/바인더 이용 목적/);
m.publicPockets=9;m.publicPages=b.pages;
m.publicData={purpose:'sale',price_public:true,cards:[
 {page_id:'page-one',slot:1,status:'sale',note:'깨끗한 상태',price_krw:35000},
 {page_id:'page-one',slot:2,status:'trade',note:'',price_krw:null}
]};
assert.match(m.publicHeader(),/판매/);
const image=m.cardPreview('page-one',5);assert.match(image,/left:-100%;top:-100%/);assert.match(image,/owner\/test-binder\/page.jpg/);

assert.equal(m.hasPublicPrices(),true);
const hidden=m.overlay(b.pages[0],false);
assert.match(hidden,/판매 가능/);
assert.doesNotMatch(hidden,/35,000원|3.5만원/);
const shown=m.overlay(b.pages[0],true);
assert.match(shown,/3.5만원/);
assert.match(shown,/교환 희망/);
assert.doesNotMatch(shown,/data-slot="3"/);
console.log('PASS: binder trade purpose, card price label, private-by-default presentation');
