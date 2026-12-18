import {TCG_TYPES,normalizeTypes,esc} from './binder-core.mjs';

export const BINDER_PURPOSE_LABELS={collection:'컬렉션',sale:'판매',trade:'교환',both:'판매·교환'};
export const BINDER_LIST_SORTS={recent:'최신순',oldest:'오래된순',type:'바인더 유형순',purpose:'이용 목적순',title:'이름순'};
const purposes=Object.keys(BINDER_PURPOSE_LABELS);
const dateOf=(binder,mine)=>Date.parse((mine?binder.updated_at:binder.published_at)||binder.created_at||'')||0;

export function binderListOptions(){
 return {
  sorts:Object.entries(BINDER_LIST_SORTS),
  types:TCG_TYPES,
  purposes:Object.entries(BINDER_PURPOSE_LABELS)
 };
}
export function binderListMetadata(binder,purpose){
 const types=normalizeTypes(binder?.tcg_types);
 return {types,purpose:purposes.includes(purpose)?purpose:'collection'};
}
export function binderListBadges(binder,purpose){
 const meta=binderListMetadata(binder,purpose);
 const tcg=meta.types.length?meta.types.join(' · '):'미설정';
 return '<div class="binder-list-badges" aria-label="바인더 유형 및 이용 목적">'+
   '<span class="binder-list-badge binder-type-badge"><b>유형</b> '+esc(tcg)+'</span>'+
   '<span class="binder-list-badge binder-purpose-badge"><b>목적</b> '+esc(BINDER_PURPOSE_LABELS[meta.purpose])+'</span></div>';
}
export function filterSortBinders(binders,purposesById,{sort='recent',type='all',purpose='all',mine=false}={}){
 const filtered=binders.filter(b=>{
  const info=binderListMetadata(b,purposesById.get(b.id));
  return (type==='all'||info.types.includes(type))&&(purpose==='all'||info.purpose===purpose);
 });
 const firstType=b=>{const types=binderListMetadata(b,purposesById.get(b.id)).types;return types.length?TCG_TYPES.indexOf(types[0]):TCG_TYPES.length};
 const purposeRank=b=>purposes.indexOf(binderListMetadata(b,purposesById.get(b.id)).purpose);
 const byRecent=(a,b)=>dateOf(b,mine)-dateOf(a,mine);
 return filtered.sort((a,b)=>{
  if(sort==='oldest')return -byRecent(a,b)||String(a.id).localeCompare(String(b.id));
  if(sort==='type')return firstType(a)-firstType(b)||byRecent(a,b)||String(a.id).localeCompare(String(b.id));
  if(sort==='purpose')return purposeRank(a)-purposeRank(b)||byRecent(a,b)||String(a.id).localeCompare(String(b.id));
  if(sort==='title')return String(a.title||'').localeCompare(String(b.title||''),'ko')||byRecent(a,b);
  return byRecent(a,b)||String(a.id).localeCompare(String(b.id));
 });
}
