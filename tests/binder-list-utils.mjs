import assert from 'node:assert/strict';
import {binderListBadges,binderListMetadata,filterSortBinders,binderListOptions} from '../binder-list-utils.mjs';

const rows=[
 {id:'one',title:'Z',tcg_types:['포켓몬','원피스'],updated_at:'2026-12-15',published_at:'2026-12-16'},
 {id:'two',title:'A',tcg_types:['드래곤볼'],updated_at:'2026-12-18',published_at:'2026-12-17'},
 {id:'three',title:'B',tcg_types:[],updated_at:'2026-12-17',published_at:'2026-12-18'},
 {id:'four',title:'C',tcg_types:['원피스'],updated_at:'2026-12-14',published_at:'2026-12-14'},
];
const purposes=new Map([['one','trade'],['two','sale'],['four','both']]);
const ids=(options)=>filterSortBinders(rows,purposes,options).map(x=>x.id);
assert.deepEqual(ids({sort:'recent'}),['three','two','one','four']);
assert.deepEqual(ids({sort:'oldest'}),['four','one','two','three']);
assert.deepEqual(ids({sort:'type'}),['one','four','two','three']);
assert.deepEqual(ids({sort:'purpose'}),['three','two','one','four']);
assert.deepEqual(ids({sort:'title'}),['two','three','four','one']);
assert.deepEqual(ids({type:'원피스'}),['one','four'],'multi-type binders included');
assert.deepEqual(ids({purpose:'sale'}),['two']);
assert.deepEqual(ids({type:'원피스',purpose:'trade'}),['one']);
assert.deepEqual(ids({sort:'recent',mine:true}),['two','three','one','four']);
assert.deepEqual(ids({type:'리프트바운드'}),[]);
assert.match(binderListBadges(rows[0],'trade'),/포켓몬 · 원피스/);
assert.match(binderListBadges(rows[0],'trade'),/교환/);
assert.doesNotMatch(binderListBadges(rows[0],'trade'),/<b>유형<\/b>|<b>목적<\/b>/);

assert.doesNotMatch(binderListBadges(rows[2]),/미설정|binder-type-badge/);
assert.match(binderListBadges(rows[2]),/컬렉션/);
assert.equal(binderListMetadata({tcg_types:['포켓몬']},'invalid').purpose,'collection');
assert(binderListOptions().sorts.some(([x])=>x==='purpose'));
console.log('PASS binder list type/purpose badges and sorting/filtering across the full collection');
