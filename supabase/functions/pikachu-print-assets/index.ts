const ART = 'card-fullart-text-layers-v1';
const FACE_ART = 'card-fullart-text-layers-face-v1';
const TEXT = 'card-text-only-v2';
const ids = Array.from({ length: 30 }, (_, i) => 'm6a-ja-' + String(i + 17).padStart(3, '0'));
// Visually verified Korean editions for the same four print artworks.
// These pairings apply to this admin workspace only.
const printKoreanSources: Record<string, string> = {
  'm6a-ja-036': 'm6a-ko-01M1FTK1GHT66NBH2QA18FJJ8Z',
  'm6a-ja-038': 'm6a-ko-01M1FTK3DG7210M7MR4FS7T5TF',
  'm6a-ja-040': 'm6a-ko-01M2FKPQ5YM3T9JW6WGD49W4FQ',
  'm6a-ja-041': 'm6a-ko-01M1FTK4AA6Z5QJ7V44YAQ268X',
};
const printImageOverrides = new Map([
]);
// Browsers that saved the former 037 default should reload the current shared asset.
const former021Defaults = new Set(['5a844365-f291-4960-88ba-61df7de3dda0', '62cc0999-af15-4949-8b6d-0fea08f088d2']);
const former037Defaults = new Set(['e316d975-d8ae-415c-ab7c-480d8091571b', 'df5c3e8b-ec06-4da0-8cbc-57f00d957d93']);
const uuid = /^[0-9a-f-]{36}$/i;
const christmasVariants=new Set(['01-evergreen','02-red-velvet','03-frosted-silver','04-candy-cane','05-champagne-gold']);
const champagneGoldSha256='a8a788138683b1e85d11e582b0add05e95cf4e861993fcfe0ad59d56083ed874';
async function adaptChristmasBorder(svg:string,variant:string) {
  if(variant==='05-champagne-gold'){
    // This satin-border SVG embeds its own raster texture. Verify the exact
    // registered asset rather than applying the legacy vector-only adapter.
    if(svg.length>400000)throw new Error('invalid Champagne Gold border');
    const bytes=new TextEncoder().encode(svg);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const sha=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    if(sha!==champagneGoldSha256&&sha!=='cf996d10598abcc81109c402689d48121932947cf9095f4ba8aae3c3ce1bf321')throw new Error('invalid Champagne Gold border');
    return svg;
  }
  const outer='M-20 -20H660V910H-20Z';
  const originalBand=outer+' M25 25H615V865H25Z';
  if(!svg.startsWith('<svg ')||svg.length>16000||!svg.includes(originalBand))throw new Error('invalid Christmas print border');
  // Let the renderer clip the inner edge to the native card's square/rounded aperture.
  // Move the existing inner accent strokes outward from the old 2.5 mm boundary to the new 3 mm boundary.
  return svg.replace('width="68mm" height="93mm"','width="1088" height="1488"')
    .replaceAll(originalBand,outer).replace(/<rect x="(\d+(?:\.\d+)?)" y="\1" width="[\d.]+" height="[\d.]+" fill="none"/g,
    (tag,value)=>{const p=Number(value);if(p<20||p>25)return tag;const q=p+5;
      return '<rect x="'+q+'" y="'+q+'" width="'+(640-2*q).toFixed(1)+'" height="'+(890-2*q).toFixed(1)+'" fill="none"';});
}
const refId = /^[a-z0-9-]{1,80}$/i;
const plateReference = /^30th-en-0(2[3-9]|[34][0-9]|5[0-4])$/;
const printPlateId = (referenceId: string) => 'print-plate-2mm:' + referenceId;
const isJAAlternative = (id: unknown) => id === 'm6a-ja-032' || id === 'm6a-ja-033';
const jaAlternativeId = (id: string) => 'ja-wide-print:' + id;
const jaSubmitted = new Map<string, {slot: string; watermark: string}>([
  ['m6a-ja-017',{slot:'01',watermark:'funyframe'}],
  ['m6a-ja-019',{slot:'03',watermark:'funypin.kr'}],
  ['m6a-ja-021',{slot:'05',watermark:'funyframe'}],
  ['m6a-ja-022',{slot:'06',watermark:'funypin.kr'}],
  ['m6a-ja-025',{slot:'09',watermark:'funypin.kr'}],
  ['m6a-ja-028',{slot:'12',watermark:'funyframe'}],
]);
const jaExtraReference='m6a-ja-022';
const jaExtraId=jaAlternativeId(jaExtraReference)+':v2';
const jaExtraOption=()=>({
  id:jaExtraId,referenceId:jaExtraReference,kind:'jaWide',sourceKind:'submitted-trim',
  label:'첨부 일러스트 · 06 (추가)',width:800,height:1112,trimWidthMm:64,trimHeightMm:89,bleedMm:2,
  embeddedWatermark:false,windowKnockout:false,cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAExtra=(body: {ja_alternative_v1?: unknown;ja_submitted_v1?: unknown;ja_submitted_extra_v1?: unknown}) =>
  body.ja_alternative_v1===true && body.ja_submitted_v1===true && body.ja_submitted_extra_v1===true;
const jaWindowReference='m6a-ja-037';
const jaWindowId=jaAlternativeId(jaWindowReference)+':window-v1';
const jaWindowOption=()=>({
  id:jaWindowId, referenceId:jaWindowReference, kind:'jaWide', sourceKind:'submitted-window-plate',
  label:'생성 일러스트 · 21 (흰 창)', width:850, height:1163, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:true, cutRect:{x:11.98,y:13.0932932072227,w:38.72,h:25.429062768701634},
});
const allowJAWindow=(body:{ja_alternative_v1?:unknown;ja_submitted_window_v1?:unknown})=>
  body.ja_alternative_v1===true && body.ja_submitted_window_v1===true;
const jaOriginalWindowReference='m6a-ja-043';
const jaOriginalWindowId=jaAlternativeId(jaOriginalWindowReference)+':original-window-v1';
const jaOriginalWindowOption=()=>({
  id:jaOriginalWindowId, referenceId:jaOriginalWindowReference, kind:'jaWide', sourceKind:'submitted-original-window',
  label:'첨부 일러스트 · 27 (원본 창)', width:800, height:1113, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:false, cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAOriginalWindow=(body:{ja_alternative_v1?:unknown;ja_submitted_original_window_v1?:unknown})=>
  body.ja_alternative_v1===true && body.ja_submitted_original_window_v1===true;
const jaOriginalWindowTropicalReference='m6a-ja-043';
const jaOriginalWindowTropicalId=jaAlternativeId(jaOriginalWindowTropicalReference)+':original-window-v2';
const jaOriginalWindowTropicalOption=()=>({
  id:jaOriginalWindowTropicalId, referenceId:jaOriginalWindowTropicalReference, kind:'jaWide', sourceKind:'submitted-original-window-tropical',
  label:'첨부 일러스트 · 27 (열대 원본 창)', width:535, height:800, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:false, aperturePx:{x:118,y:113,w:305,h:238}, cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAOriginalWindowTropical=(body:{ja_alternative_v1?:unknown;ja_submitted_original_window_tropical_v1?:unknown})=>
  body.ja_alternative_v1===true && body.ja_submitted_original_window_tropical_v1===true;
const jaEN039OriginalWindowReference='m6a-ja-033';
const jaEN039OriginalWindowId=jaAlternativeId(jaEN039OriginalWindowReference)+':en039-original-window-v1';
const jaEN039OriginalWindowOption=()=>({
  id:jaEN039OriginalWindowId, referenceId:jaEN039OriginalWindowReference, kind:'jaWide', sourceKind:'en039-original-window',
  label:'PDF 추출 · 복원 · EN 039 (17 원본 창)', width:1536, height:2136, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:false, cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAEN039OriginalWindow=(body:{ja_alternative_v1?:unknown;ja_en039_original_window_v1?:unknown})=>
  body.ja_alternative_v1===true && body.ja_en039_original_window_v1===true;
const jaTropicalMoveReference='m6a-ja-037';
const jaTropicalMoveId=jaAlternativeId(jaTropicalMoveReference)+':original-window-tropical-v1';
const jaTropicalMoveOption=()=>({
  ...jaOriginalWindowTropicalOption(), id:jaTropicalMoveId, referenceId:jaTropicalMoveReference,
  label:'첨부 일러스트 · 21 (열대 원본 창)',
});
const allowJATropicalMove=(body:{ja_alternative_v1?:unknown;ja_submitted_original_window_tropical_v1?:unknown;ja_submitted_original_window_tropical_move_v1?:unknown})=>
  allowJAOriginalWindowTropical(body) && body.ja_submitted_original_window_tropical_move_v1===true;
const jaOriginalWindow14Reference='m6a-ja-030';
const jaOriginalWindow14Id=jaAlternativeId(jaOriginalWindow14Reference)+':original-window-v1';
const jaOriginalWindow14Option=()=>({
  id:jaOriginalWindow14Id, referenceId:jaOriginalWindow14Reference, kind:'jaWide', sourceKind:'submitted-original-window',
  label:'첨부 일러스트 · 14 (원본 창)', width:512, height:712, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:false, cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAOriginalWindow14=(body:{ja_alternative_v1?:unknown;ja_submitted_original_window_14_v1?:unknown})=>
  body.ja_alternative_v1===true && body.ja_submitted_original_window_14_v1===true;
const jaAttachedWindow14Reference='m6a-ja-030';
const jaAttachedWindow14Id=jaAlternativeId(jaAttachedWindow14Reference)+':attached-window-v2';
const jaAttachedWindow14Option=()=>({
  id:jaAttachedWindow14Id, referenceId:jaAttachedWindow14Reference, kind:'jaWide', sourceKind:'submitted-full-bleed',
  label:'첨부 일러스트 · 14 (새 도안)', width:1497, height:2048, trimWidthMm:64, trimHeightMm:89, bleedMm:2,
  embeddedWatermark:false, windowKnockout:false, cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJAAttachedWindow14=(body:{ja_alternative_v1?:unknown;ja_submitted_window_14_v2?:unknown})=>
  body.ja_alternative_v1===true && body.ja_submitted_window_14_v2===true;
type JANov25Spec={slot:string;base64Length:number;width?:number;height?:number};
const jaNov25Refs = new Map<string,JANov25Spec>([
  ['m6a-ja-017',{slot:'01',base64Length:1863360,width:912,height:1170}],
  ['m6a-ja-025',{slot:'09',base64Length:3556284}],
  ['m6a-ja-034',{slot:'18',base64Length:2723800,width:912,height:1184}],
  ['m6a-ja-037',{slot:'21',base64Length:3478976}],
  ['m6a-ja-039',{slot:'23',base64Length:3304852}],
]);
const jaNov25Id=(ref:string)=>jaAlternativeId(ref)+':attached-full-bleed-v1';
const jaNov25Option=(ref:string,spec:JANov25Spec)=>({
  id:jaNov25Id(ref),referenceId:ref,kind:'jaWide',sourceKind:'submitted-full-bleed',
  label:'첨부 일러스트 · '+spec.slot+' (새 도안)',width:spec.width??1497,height:spec.height??2048,trimWidthMm:64,trimHeightMm:89,bleedMm:2,
  embeddedWatermark:false,windowKnockout:false,cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
});
const allowJANov25=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_nov25_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_nov25_v1===true;
const jaNov26Refs=new Map<string,JANov25Spec>([
  ['m6a-ja-018',{slot:'02',base64Length:2095140,width:912,height:1168}],
  ['m6a-ja-019',{slot:'03',base64Length:2072512,width:912,height:1168}],
  ['m6a-ja-037',{slot:'21',base64Length:2210768,width:976,height:1088}],
  ['m6a-ja-020',{slot:'04',base64Length:1619296,width:874,height:1216}],
  ['m6a-ja-023',{slot:'07',base64Length:816584,width:512,height:712}],
  ['m6a-ja-028',{slot:'12',base64Length:612968,width:874,height:1216}],
]);
const nov26CleanRefs=new Set(['m6a-ja-020','m6a-ja-023','m6a-ja-028']);
const jaNov26Id=(ref:string)=>jaAlternativeId(ref)+':attached-full-bleed-v2';
const jaNov26Option=(ref:string,spec:JANov25Spec)=>({
  ...jaNov25Option(ref,spec),id:jaNov26Id(ref),label:'첨부 일러스트 · '+spec.slot+' (11/26 도안)',
});
const allowJANov26=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_nov26_v1?:unknown;ja_submitted_full_bleed_nov26_clean_v1?:unknown},ref:string)=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_nov26_v1===true&&
  (!nov26CleanRefs.has(ref)||body.ja_submitted_full_bleed_nov26_clean_v1===true);
const ja21LatestRef='m6a-ja-037', ja21LatestAssetRef=ja21LatestRef+'-nov26b';
const ja21LatestId=jaAlternativeId(ja21LatestRef)+':attached-full-bleed-v3';
const ja21LatestSpec={slot:'21',width:1497,height:2048,base64Length:3421560};
const ja21LatestOption=()=>({
  ...jaNov25Option(ja21LatestRef,ja21LatestSpec),id:ja21LatestId,label:'첨부 일러스트 · 21 (11/26 추가 도안)',
});
const allowJA21Latest=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_nov26_21_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_nov26_21_v1===true;
const jaNov30Refs=new Map<string,JANov25Spec>([
  ['m6a-ja-017',{slot:'01',width:1529,height:2048,base64Length:1342900}],
  ['m6a-ja-037',{slot:'21',width:544,height:744,base64Length:685256}],
  ['m6a-ja-028',{slot:'12',width:544,height:744,base64Length:342384}],
  ['m6a-ja-030',{slot:'14',width:1549,height:2048,base64Length:640860}],
]);
const jaNov30Id=(ref:string)=>jaAlternativeId(ref)+':attached-full-bleed-nov30-v1';
const jaNov30AssetRef=(ref:string)=>ref+'-nov30';
const jaNov30Option=(ref:string,spec:JANov25Spec)=>({
  ...jaNov25Option(ref,spec),id:jaNov30Id(ref),label:'첨부 일러스트 · '+spec.slot+(ref==='m6a-ja-030'?' (계단)':' (11/30 도안)'),
});
const allowJANov30=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_nov30_v1?:unknown;ja_submitted_full_bleed_nov30_01_v1?:unknown},ref:string)=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_nov30_v1===true&&
  (ref!=='m6a-ja-017'||body.ja_submitted_full_bleed_nov30_01_v1===true);
const ja01ForestRef='m6a-ja-017', ja01ForestAssetRef=ja01ForestRef+'-dec07';
const ja01ForestId=jaAlternativeId(ja01ForestRef)+':attached-full-bleed-dec07-v1';
const ja01ForestSpec={slot:'01',width:1494,height:2048,base64Length:610176};
const ja01ForestOption=()=>({
  ...jaNov25Option(ja01ForestRef,ja01ForestSpec),id:ja01ForestId,label:'첨부 일러스트 · 01 (숲속 피카츄)',
});
const allowJA01Forest=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_dec07_01_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_dec07_01_v1===true;
const ja21BeachRef='m6a-ja-037', ja21BeachAssetRef=ja21BeachRef+'-dec07';
const ja21BeachId=jaAlternativeId(ja21BeachRef)+':attached-full-bleed-dec07-v1';
const ja21BeachSpec={slot:'21',width:1090,height:1490,base64Length:749864};
const ja21BeachOption=()=>({
  ...jaNov25Option(ja21BeachRef,ja21BeachSpec),id:ja21BeachId,label:'첨부 일러스트 · 21 (해변 · 하늘톤 보정)',
});
const allowJA21Beach=(body:{ja_alternative_v1?:unknown;ja_submitted_full_bleed_dec07_21_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_full_bleed_dec07_21_v1===true;
const ja21EditionRef='m6a-ja-037';
const ja21EditionId=(variant:string,version:number)=>jaAlternativeId(ja21EditionRef)+':attached-dec07-21-'+variant+'-v'+version;
const ja21EditionEntries=[
  {variant:'regular',version:1,label:'첨부 일러스트 · 21 (일반판 · 12/07)',base64Length:796720},
  {variant:'xmas',version:1,label:'크리스마스 일러스트 · 21 (12/07)',base64Length:893532},
  {variant:'regular',version:2,label:'첨부 일러스트 · 21 (일반판 · 수정본)',base64Length:809216},
  {variant:'xmas',version:2,label:'크리스마스 일러스트 · 21 (수정본)',base64Length:838616},
  {variant:'regular',version:3,label:'첨부 일러스트 · 21 (일반판 · 최신본)',base64Length:806584},
  {variant:'xmas',version:3,label:'크리스마스 일러스트 · 21 (최신본)',base64Length:829160},
  {variant:'regular',version:4,label:'첨부 일러스트 · 21 (일반판 · 원본 크기)',base64Length:4386600},
  {variant:'xmas',version:4,label:'크리스마스 일러스트 · 21 (원본 크기)',base64Length:4532440},
  {variant:'regular',version:5,label:'첨부 일러스트 · 21 (일반판 · 원본 크기 최신)',base64Length:4455340},
].map(entry=>({...entry,id:ja21EditionId(entry.variant,entry.version),assetRef:ja21EditionRef+'-dec07-'+entry.variant+(entry.version===1?'':'-v'+entry.version)}));
type JA21Edition = typeof ja21EditionEntries[number];
const ja21EditionOption=(entry:JA21Edition)=>({
  ...jaNov25Option(ja21EditionRef,{slot:'21',width:entry.version>=4?1482:1090,height:entry.version>=4?2048:1490,base64Length:entry.base64Length}),
  id:entry.id,label:entry.label,
});
const allowJA21Editions=(body:{ja_alternative_v1?:unknown;ja_submitted_dec07_21_editions_v1?:unknown;ja_submitted_dec07_21_editions_v2?:unknown;ja_submitted_dec07_21_editions_v3?:unknown;ja_submitted_dec07_21_editions_v4?:unknown;ja_submitted_dec07_21_editions_v5?:unknown},version=1)=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec07_21_editions_v1===true&&
  (version===1||(version===2&&body.ja_submitted_dec07_21_editions_v2===true)||(version===3&&body.ja_submitted_dec07_21_editions_v3===true)||(version===4&&body.ja_submitted_dec07_21_editions_v4===true)||(version===5&&body.ja_submitted_dec07_21_editions_v5===true));
const jaDec09Native = new Map<string,{slot:string;label:string;base64Length:number}>([
  ['m6a-ja-022',{slot:'06',label:'첨부 일러스트 · 06 (12/09)',base64Length:3299720}],
  ['m6a-ja-030',{slot:'14',label:'크리스마스 일러스트 · 14 (12/09)',base64Length:2867916}],
]);
const jaDec09NativeId=(ref:string)=>jaAlternativeId(ref)+':attached-dec09-native-v1';
const jaDec09NativeAssetRef=(ref:string)=>ref+'-dec09-native-v1';
const allowJADec09Native=(body:{ja_alternative_v1?:unknown;ja_submitted_dec09_06_14_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec09_06_14_v1===true;
const jaDec09NativeOption=(ref:string,spec:{slot:string;label:string;base64Length:number})=>({
  ...jaNov25Option(ref,{...spec,width:1494,height:2048}),id:jaDec09NativeId(ref),label:spec.label,
});
const jaDec10NativeRef='m6a-ja-030';
const jaDec10NativeId=jaAlternativeId(jaDec10NativeRef)+':attached-dec10-native-v1';
const jaDec10NativeAssetRef=jaDec10NativeRef+'-dec10-native-v1';
const jaDec10NativeSpec={slot:'14',label:'크리스마스 일러스트 · 14 (12/10)',width:1494,height:2048,base64Length:3273176};
const jaDec10NativeOption=()=>({
  ...jaNov25Option(jaDec10NativeRef,jaDec10NativeSpec),id:jaDec10NativeId,label:jaDec10NativeSpec.label,
});
const allowJADec10Native=(body:{ja_alternative_v1?:unknown;ja_submitted_dec10_14_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec10_14_v1===true;
const jaDec10Pdf23Ref='m6a-ja-039';
const jaDec10Pdf23Id=jaAlternativeId(jaDec10Pdf23Ref)+':attached-dec10-pdf-v1';
const jaDec10Pdf23AssetRef=jaDec10Pdf23Ref+'-dec10-pdf-v1';
const jaDec10Pdf23Spec={slot:'23',label:'PDF 추출 일러스트 · 23 (12/10)',width:803,height:1098,base64Length:1409412};
const jaDec10Pdf23Option=()=>({
  ...jaNov25Option(jaDec10Pdf23Ref,jaDec10Pdf23Spec),id:jaDec10Pdf23Id,label:jaDec10Pdf23Spec.label,
});
const allowJADec10Pdf23=(body:{ja_alternative_v1?:unknown;ja_submitted_dec10_23_pdf_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec10_23_pdf_v1===true;
const jaDec12Eevee094Ref='m6a-ja-094';
const jaDec12Eevee094Id=jaAlternativeId(jaDec12Eevee094Ref)+':attached-dec12-native-v1';
const jaDec12Eevee094AssetRef=jaDec12Eevee094Ref+'-dec12-native-v1';
const jaDec12Eevee094Spec={slot:'65',label:'첨부 일러스트 · 이브이 094 (12/12)',width:1373,height:2048,base64Length:4453188};
const jaDec12Eevee094Option=()=>({
  ...jaNov25Option(jaDec12Eevee094Ref,jaDec12Eevee094Spec),id:jaDec12Eevee094Id,label:jaDec12Eevee094Spec.label,
});
const jaDec12Eevee094V2Id=jaAlternativeId(jaDec12Eevee094Ref)+':attached-dec12-native-v2';
const jaDec12Eevee094V2AssetRef=jaDec12Eevee094Ref+'-dec12-native-v2';
const jaDec12Eevee094V2Spec={slot:'65',label:'첨부 일러스트 · 이브이 094 (12/12 크리스마스)',width:1494,height:2048,base64Length:3948584};
const jaDec12Eevee094V2Option=()=>({
  ...jaNov25Option(jaDec12Eevee094Ref,jaDec12Eevee094V2Spec),id:jaDec12Eevee094V2Id,label:jaDec12Eevee094V2Spec.label,
});
const allowJADec12Eevee094=(body:{ja_alternative_v1?:unknown;ja_submitted_dec12_eevee094_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec12_eevee094_v1===true;
const allowJADec12Eevee094V2=(body:{ja_alternative_v1?:unknown;ja_submitted_dec12_eevee094_v2?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_dec12_eevee094_v2===true;
const jaXmasRefs=new Map<string,JANov25Spec>([
  ['m6a-ja-017',{slot:'01',width:1529,height:2048,base64Length:1177448}],
  ['m6a-ja-018',{slot:'02',width:1494,height:2048,base64Length:707024}],
  ['m6a-ja-019',{slot:'03',width:1482,height:2048,base64Length:681212}],
  ['m6a-ja-021',{slot:'05',width:1482,height:2048,base64Length:811968}],
  ['m6a-ja-022',{slot:'06',width:1482,height:2048,base64Length:891944}],
  ['m6a-ja-023',{slot:'07',width:1482,height:2048,base64Length:960184}],
  ['m6a-ja-024',{slot:'08',width:1482,height:2048,base64Length:827440}],
  ['m6a-ja-025',{slot:'09',width:1482,height:2048,base64Length:737488}],
  ['m6a-ja-041',{slot:'25',width:1482,height:2048,base64Length:705216}],
  ['m6a-ja-042',{slot:'26',width:1482,height:2048,base64Length:712912}],
  ['m6a-ja-043',{slot:'27',width:1482,height:2048,base64Length:479420}],
  ['m6a-ja-044',{slot:'28 A',width:1482,height:2048,base64Length:757464}],
  ['m6a-ja-044-b',{slot:'28 B',width:1482,height:2048,base64Length:700560}],
  ['m6a-ja-045',{slot:'29',width:814,height:1125,base64Length:400304}],
  ['m6a-ja-046',{slot:'30',width:1482,height:2048,base64Length:894016}],
  ['m6a-ja-020',{slot:'04',width:874,height:1216,base64Length:231688}],
  ['m6a-ja-020-b',{slot:'04 (3mm 확장)',width:956,height:1298,base64Length:246920}],
  ['m6a-ja-026',{slot:'10',width:1482,height:2048,base64Length:1014872}],
  ['m6a-ja-027',{slot:'11',width:1482,height:2048,base64Length:822648}],
  ['m6a-ja-028',{slot:'12',width:814,height:1125,base64Length:150400}],
  ['m6a-ja-029',{slot:'13',width:1482,height:2048,base64Length:870664}],
  ['m6a-ja-030',{slot:'14',width:1482,height:2048,base64Length:552988}],
  ['m6a-ja-031',{slot:'15',width:1482,height:2048,base64Length:792076}],
  ['m6a-ja-032',{slot:'16',width:1482,height:2048,base64Length:877928}],
  ['m6a-ja-033',{slot:'17',width:1482,height:2048,base64Length:723220}],
  ['m6a-ja-034',{slot:'18',width:1482,height:2048,base64Length:1283044}],
  ['m6a-ja-035',{slot:'19',width:1482,height:2048,base64Length:603756}],
  ['m6a-ja-036',{slot:'20',width:814,height:1127,base64Length:438352}],
  ['m6a-ja-037',{slot:'21',width:1482,height:2048,base64Length:676300}],
  ['m6a-ja-038',{slot:'22',width:1482,height:2048,base64Length:756256}],
  ['m6a-ja-039',{slot:'23',width:1482,height:2048,base64Length:620208}],
  ['m6a-ja-040',{slot:'24',width:1482,height:2048,base64Length:737428}],
]);
const jaXmasId=(ref:string,variant='')=>jaAlternativeId(ref)+':attached-xmas1130-v1'+variant;
const jaXmasAssetRef=(ref:string,variant='')=>ref+'-xmas1130'+variant;
const jaXmasOption=(ref:string,spec:JANov25Spec,variant='')=>({
  ...jaNov25Option(ref,spec),id:jaXmasId(ref,variant),label:'크리스마스 일러스트 · '+spec.slot,
});
const jaXmasVariants=['','-b'] as const;
const allowJAXmas=(body:{ja_alternative_v1?:unknown;ja_submitted_xmas1130_v1?:unknown})=>
  body.ja_alternative_v1===true&&body.ja_submitted_xmas1130_v1===true;
const jaCleanSubmitted = new Map<string,string>([['m6a-ja-028','12'],['m6a-ja-029','13']]);
const jaAlternativeOption = (id: string, clean = false) => {
  const cleanSlot = clean ? jaCleanSubmitted.get(id) : undefined;
  if (cleanSlot) return {
    id:jaAlternativeId(id), referenceId:id, kind:'jaWide', sourceKind:'submitted-trim',
    label:'첨부 일러스트 · '+cleanSlot,
    width:506,height:704,trimWidthMm:64,trimHeightMm:89,bleedMm:2,
    embeddedWatermark:false,windowKnockout:false,cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
  };
  const submitted = jaSubmitted.get(id);
  if (submitted) return {
    id:jaAlternativeId(id), referenceId:id, kind:'jaWide', sourceKind:'submitted-trim',
    label:'첨부 일러스트 · '+submitted.slot,
    width:506,height:704,trimWidthMm:64,trimHeightMm:89,bleedMm:2,
    embeddedWatermark:true,embeddedWatermarkText:submitted.watermark,windowKnockout:false,
    cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
  };
  const is16 = id === 'm6a-ja-032';
  return {
    id:jaAlternativeId(id), referenceId:id, kind:'jaWide',
    label:is16 ? '16번 · JA 확장 일러스트 · 흰 창 · 2mm' : '17번 · JA 확장 일러스트 · 2mm',
    width:1536,height:2136,trimWidthMm:64,trimHeightMm:89,bleedMm:2,
    embeddedWatermark:is16,windowKnockout:is16,
    cutRect:{x:5.9,y:9.7,w:51.2,h:31.2},
  };
};
type PlateMetadata = {
  reference_id: string; width_px: number; height_px: number;
  trim_width_mm: number; trim_height_mm: number; bleed_mm: number;
  window_rect_mm: {x: number; y: number; w: number; h: number} | null;
  artwork_window_knockout: boolean;
};
type PlateImage = PlateMetadata & {
  source_crop_xywh_px: number[];
  native_offset_xy_px: number[];
  source_jpeg_base64: string;
  bleed_ring_webp_base64: string;
};
function plateOption(row: PlateMetadata, referenceId: string) {
  const window = row.window_rect_mm;
  if (row.reference_id !== referenceId || row.width_px !== 1088 || row.height_px !== 1488 ||
      row.trim_width_mm !== 64 || row.trim_height_mm !== 89 || row.bleed_mm !== 2 ||
      typeof row.artwork_window_knockout !== 'boolean' ||
      !window || typeof window !== 'object' || Array.isArray(window) ||
      ![window.x,window.y,window.w,window.h].every(Number.isFinite) ||
      window.x < .5 || window.y < .5 || window.w <= 0 || window.h <= 0 ||
      window.x + window.w > 63.5 || window.y + window.h > 88.5) {
    throw new Error('invalid print plate geometry');
  }
  // Archive coordinates are trim-relative; print tools use the 63×88 mm
  // native image origin, inset 0.5 mm from the trim on each edge.
  const cutRect = { x: window.x-.5, y: window.y-.5, w: window.w, h: window.h };
  return {
    id: printPlateId(referenceId), kind: 'plate2mm', label: '2mm 블리드 · EN ' + referenceId.slice(-3),
    width: row.width_px, height: row.height_px, trimWidthMm: row.trim_width_mm,
    trimHeightMm: row.trim_height_mm, bleedMm: row.bleed_mm,
    windowKnockout: row.artwork_window_knockout, cutRect,
  };
}
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const inList = (values: string[]) => 'in.(' + values.map(value => JSON.stringify(value)).join(',') + ')';
const chunks = (values: string[]) => Array.from({ length: Math.ceil(values.length / 30) }, (_, i) => values.slice(i * 30, i * 30 + 30));

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply({ error: '지원하지 않는 요청입니다.' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return reply({ error: '서비스 설정을 확인해 주세요.' }, 503);
  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return reply({ error: '관리자 로그인이 필요합니다.' }, 401);
  const headers = { apikey: anon, Authorization: auth };
  const serverHeaders = { apikey: service, Authorization: 'Bearer ' + service };
  const request = (path: string, options: RequestInit = {}) =>
    fetch(url + path, { ...options, signal: AbortSignal.timeout(12000) });
  async function rows<T>(table: string, params: Record<string, string>): Promise<T[]> {
    const result: T[] = [];
    for (let offset = 0; ; offset += 500) {
      const query = new URLSearchParams({ ...params, limit: '500', offset: String(offset) });
      const response = await request('/rest/v1/' + table + '?' + query, { headers: serverHeaders });
      if (!response.ok) throw new Error('catalog query failed');
      const page = await response.json() as T[];
      result.push(...page);
      if (page.length < 500) return result;
    }
  }
  async function sign(bucket: string, path: string) {
    const safePath = path.split('/').map(encodeURIComponent).join('/');
    const response = await request('/storage/v1/object/sign/' + bucket + '/' + safePath, {
      method: 'POST', headers: { ...serverHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 600 }),
    });
    if (!response.ok) throw new Error('asset unavailable');
    const { signedURL } = await response.json();
    if (typeof signedURL !== 'string' || !signedURL.startsWith('/object/sign/')) throw new Error('invalid asset url');
    return url + '/storage/v1' + signedURL;
  }
  async function readPlate<T>(mode: 'metadata' | 'image', referenceId: string): Promise<T | null> {
    const response = await request('/rest/v1/rpc/admin_pikachu_print_plate_' + mode, {
      method: 'POST', headers: { ...serverHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_reference_id: referenceId }),
    });
    if (!response.ok) throw new Error('print plate lookup failed');
    const result = await response.json() as T[];
    if (!Array.isArray(result) || result.length > 1 ||
        (result.length === 1 && (!result[0] || typeof result[0] !== 'object' || Array.isArray(result[0])))) {
      throw new Error('invalid print plate lookup');
    }
    return result[0] ?? null;
  }
  async function readJAOriginalWindow(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_original_window_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaOriginalWindowReference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('original window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaOriginalWindowReference))throw new Error('invalid original window JA print lookup');
    return rows[0]??null;
  }
  async function readJAOriginalWindowTropical(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_original_window_tropical_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaOriginalWindowTropicalReference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('original window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaOriginalWindowTropicalReference))throw new Error('invalid original window JA print lookup');
    return rows[0]??null;
  }
  async function readJATropicalMove(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_tropical_window_move_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaTropicalMoveReference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('tropical moved print lookup failed');
    const result=await r.json();
    if(!Array.isArray(result)||result.length>1||result.some(row=>!row||row.reference_id!==jaTropicalMoveReference))throw new Error('invalid tropical moved print lookup');
    return result[0]??null;
  }
  async function readJAEN039OriginalWindow(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_en039_original_window_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaEN039OriginalWindowReference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('original window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaEN039OriginalWindowReference))throw new Error('invalid original window JA print lookup');
    return rows[0]??null;
  }
  async function readJAOriginalWindow14(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_original_window_14_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaOriginalWindow14Reference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('original window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaOriginalWindow14Reference))throw new Error('invalid original window JA print lookup');
    return rows[0]??null;
  }
  async function readJAAttachedWindow14(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_window_14_v2',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaAttachedWindow14Reference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('original window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaAttachedWindow14Reference))throw new Error('invalid original window JA print lookup');
    return rows[0]??null;
  }
  async function readJANov25(ref:string,wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_full_bleed_nov25_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:ref,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('submitted full bleed print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==ref))throw new Error('invalid submitted full bleed print lookup');
    return rows[0]??null;
  }
  async function readJAWindow(wantImage:boolean) {
    const r=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_window_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaWindowReference,p_image:wantImage}),
    });
    if(!r.ok)throw new Error('window JA print lookup failed');
    const rows=await r.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaWindowReference))throw new Error('invalid window JA print lookup');
    return rows[0]??null;
  }
  async function readJAExtra(wantImage: boolean) {
    const response=await request('/rest/v1/rpc/admin_pikachu_ja_submitted_extra_v1',{
      method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:jaExtraReference,p_image:wantImage}),
    });
    if(!response.ok)throw new Error('extra JA print lookup failed');
    const rows=await response.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==jaExtraReference))throw new Error('invalid extra JA print lookup');
    return rows[0]??null;
  }
  async function readJAAlternative(id: string, wantImage: boolean, clean = false) {
    const rpc=clean ? 'admin_pikachu_ja_submitted_clean_v1'
      : jaSubmitted.has(id) ? 'admin_pikachu_ja_submitted_v1' : 'admin_pikachu_ja_wide_v1';
    const response=await request('/rest/v1/rpc/'+rpc,{
      method:'POST', headers:{...serverHeaders,'Content-Type':'application/json'},
      body:JSON.stringify({p_reference_id:id,p_image:wantImage}),
    });
    if(!response.ok)throw new Error('JA print lookup failed');
    const rows=await response.json();
    if(!Array.isArray(rows)||rows.length>1||rows.some(row=>!row||row.reference_id!==id))throw new Error('invalid JA print lookup');
    return rows[0]??null;
  }
  async function readJAVariant(id: string, wantImage: boolean, cleanOptIn: boolean) {
    if(cleanOptIn && jaCleanSubmitted.has(id)) {
      try {
        const row=await readJAAlternative(id,wantImage,true);
        if(row)return {row,clean:true};
      } catch { console.warn('clean JA print option unavailable'); }
    }
    if(!isJAAlternative(id) && !jaSubmitted.has(id))return {row:null,clean:false};
    return {row:await readJAAlternative(id,wantImage),clean:false};
  }
  type Reference = { id: string; card_number: string; display_name: string; source_language: string; art_rect: unknown; image_path: string };
  type Member = { reference_id: string; artwork_key: string; language: string };
  type Asset = { cache_key: string; generation_id: string };
  type PrintImport = { id: string; reference_id: string; label: string; created_at: string };
  type Generation = { id: string; user_id: string; raw_path: string; image_path: string; source_reference_id: string; prompt_version: string; width: number; height: number; result_kind: string; created_at: string; model: string; request_id: string | null };
  function preparedPrintPath(row: Generation) {
    const path = row.user_id + '/' + row.id + '/prepared.png';
    return row.result_kind === 'prepared' && row.width === 1008 && row.height === 1408 && row.image_path === path
      ? path : null;
  }
  function valid(g: Generation, kind: string) {
    if (!uuid.test(g.id) || !uuid.test(g.user_id) || g.raw_path !== g.user_id + '/' + g.id + '/provider.png') return false;
    return kind === TEXT
      ? g.prompt_version === TEXT && g.width === 1008 && g.height === 1408
      : g.prompt_version === kind && ((g.width === 1648 && g.height === 2048) ||
        ((kind === ART || g.result_kind === 'prepared') && g.width === 1008 && g.height === 1408));
  }
  try {
    const authUser = await request('/auth/v1/user', { headers });
    if (!authUser.ok) return reply({ error: '관리자 로그인이 필요합니다.' }, authUser.status >= 500 ? 503 : 401);
    const user = await authUser.json();
    if (!uuid.test(user.id) || user.is_anonymous) return reply({ error: '관리자 로그인이 필요합니다.' }, 401);
    const admin = await request('/rest/v1/rpc/is_funypin_admin', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
    });
    if (admin.status >= 500) throw new Error('administrator check unavailable');
    if (!admin.ok || await admin.json() !== true) return reply({ error: '퍼니핀 관리자만 접근할 수 있습니다.' }, 403);
    const body = await req.json().catch(() => null);
    if(body?.action==='christmas-border'){
      const variant=typeof body.id==='string'&&body.id.startsWith('christmas-')?body.id.slice(10):'';
      if(!christmasVariants.has(variant))return reply({error:'크리스마스 테두리 옵션을 확인해 주세요.'},400);
      const response=await request('/rest/v1/rpc/admin_christmas_print_border_v1',{
        method:'POST',headers:{...serverHeaders,'Content-Type':'application/json'},body:JSON.stringify({p_variant:variant}),
      });
      if(!response.ok)throw new Error('Christmas print border lookup unavailable');
      const svg=await response.json();
      if(typeof svg!=='string')return reply({error:'저장된 크리스마스 테두리가 없어요.'},404);
      return reply({imageUrl:'data:image/svg+xml;base64,'+btoa(await adaptChristmasBorder(svg,variant))});
    }
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        (body.action !== 'catalog' && (body.action !== 'card' || typeof body.id !== 'string' ||
         !refId.test(body.id) || (body.imageId != null && (typeof body.imageId !== 'string' || !uuid.test(body.imageId)))))) {
      return reply({ error: '카드 번호를 확인해 주세요.' }, 400);
    }
    const dec09Spec=typeof body.id==='string'?jaDec09Native.get(body.id):undefined;
    if(typeof body.print_plate_id==='string'&&body.print_plate_id.endsWith(':attached-dec09-native-v1')){
      if(body.action!=='card'||body.imageId!=null||!allowJADec09Native(body)||!dec09Spec||body.print_plate_id!==jaDec09NativeId(body.id))
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(jaDec09NativeAssetRef(body.id),true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==dec09Spec.base64Length)
        throw new Error('invalid December 9 artwork');
      return reply({plate:{...jaDec09NativeOption(body.id,dec09Spec),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaDec10NativeId) {
      if(body.action!=='card'||body.imageId!=null||body.id!==jaDec10NativeRef||!allowJADec10Native(body))
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(jaDec10NativeAssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==jaDec10NativeSpec.base64Length)
        throw new Error('invalid December 10 artwork');
      return reply({plate:{...jaDec10NativeOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaDec10Pdf23Id) {
      if(body.action!=='card'||body.imageId!=null||body.id!==jaDec10Pdf23Ref||!allowJADec10Pdf23(body))
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(jaDec10Pdf23AssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==jaDec10Pdf23Spec.base64Length)
        throw new Error('invalid December 10 slot 23 PDF artwork');
      return reply({plate:{...jaDec10Pdf23Option(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaDec12Eevee094Id||body.print_plate_id===jaDec12Eevee094V2Id) {
      const revised=body.print_plate_id===jaDec12Eevee094V2Id;
      const allowed=revised?allowJADec12Eevee094V2(body):allowJADec12Eevee094(body);
      if(body.action!=='card'||body.imageId!=null||body.id!==jaDec12Eevee094Ref||!allowed)
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(revised?jaDec12Eevee094V2AssetRef:jaDec12Eevee094AssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      const spec=revised?jaDec12Eevee094V2Spec:jaDec12Eevee094Spec;
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==spec.base64Length)
        throw new Error('invalid December 12 Eevee 094 illustration');
      return reply({plate:{...(revised?jaDec12Eevee094V2Option():jaDec12Eevee094Option()),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===ja01ForestId) {
      if(!allowJA01Forest(body)||body.action!=='card'||body.imageId!=null||body.id!==ja01ForestRef)
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(ja01ForestAssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==ja01ForestSpec.base64Length)throw new Error('invalid #01 forest artwork');
      return reply({plate:{...ja01ForestOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    const ja21Edition=ja21EditionEntries.find(entry=>entry.id===body.print_plate_id);
    if(ja21Edition) {
      if(!allowJA21Editions(body,ja21Edition.version)||body.action!=='card'||body.imageId!=null||body.id!==ja21EditionRef)
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(ja21Edition.assetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==ja21Edition.base64Length)
        throw new Error('invalid #21 edition artwork');
      return reply({plate:{...ja21EditionOption(ja21Edition),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===ja21BeachId) {
      if(!allowJA21Beach(body)||body.action!=='card'||body.imageId!=null||body.id!==ja21BeachRef)
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(ja21BeachAssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==ja21BeachSpec.base64Length)throw new Error('invalid #21 beach artwork');
      return reply({plate:{...ja21BeachOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaOriginalWindowId) {
      if(!allowJAOriginalWindow(body)||body.action!=='card'||body.imageId!=null||body.id!==jaOriginalWindowReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAOriginalWindow(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length>2000000)throw new Error('invalid original window JA artwork');
      return reply({plate:{...jaOriginalWindowOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaOriginalWindowTropicalId) {
      if(!allowJAOriginalWindowTropical(body)||body.action!=='card'||body.imageId!=null||body.id!==jaOriginalWindowTropicalReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAOriginalWindowTropical(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length>2000000)throw new Error('invalid original window JA artwork');
      return reply({plate:{...jaOriginalWindowTropicalOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaTropicalMoveId) {
      if(!allowJATropicalMove(body)||body.action!=='card'||body.imageId!=null||body.id!==jaTropicalMoveReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJATropicalMove(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==520384)throw new Error('invalid tropical moved print artwork');
      return reply({plate:{...jaTropicalMoveOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaEN039OriginalWindowId) {
      if(!allowJAEN039OriginalWindow(body)||body.action!=='card'||body.imageId!=null||body.id!==jaEN039OriginalWindowReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAEN039OriginalWindow(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==5350228)throw new Error('invalid original window JA artwork');
      return reply({plate:{...jaEN039OriginalWindowOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaOriginalWindow14Id) {
      if(!allowJAOriginalWindow14(body)||body.action!=='card'||body.imageId!=null||body.id!==jaOriginalWindow14Reference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAOriginalWindow14(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==659052)throw new Error('invalid original window JA artwork');
      return reply({plate:{...jaOriginalWindow14Option(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaAttachedWindow14Id) {
      if(!allowJAAttachedWindow14(body)||body.action!=='card'||body.imageId!=null||body.id!==jaAttachedWindow14Reference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAAttachedWindow14(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==3116808)throw new Error('invalid original window JA artwork');
      return reply({plate:{...jaAttachedWindow14Option(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(typeof body.print_plate_id==='string'&&/:attached-xmas1130-v1(?:-b)?$/.test(body.print_plate_id)) {
      const variant=jaXmasVariants.find(key=>body.print_plate_id===jaXmasId(body.id,key));
      const spec=variant===undefined?undefined:jaXmasRefs.get(body.id+variant);
      if(variant===undefined||!spec||!allowJAXmas(body)||body.action!=='card'||body.imageId!=null)
        return reply({error:'이 카드의 크리스마스 일러스트를 확인해 주세요.'},400);
      const row=await readJANov25(jaXmasAssetRef(body.id,variant),true);
      if(!row)return reply({error:'이 카드에 저장된 크리스마스 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==spec.base64Length)throw new Error('invalid Christmas print illustration');
      return reply({plate:{...jaXmasOption(body.id,spec,variant),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(typeof body.print_plate_id==='string'&&body.print_plate_id.endsWith(':attached-full-bleed-nov30-v1')) {
      const spec=jaNov30Refs.get(body.id);
      if(!spec||!allowJANov30(body,body.id)||body.action!=='card'||body.imageId!=null||body.print_plate_id!==jaNov30Id(body.id)) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJANov25(jaNov30AssetRef(body.id),true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==spec.base64Length)throw new Error('invalid submitted full bleed artwork');
      return reply({plate:{...jaNov30Option(body.id,spec),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===ja21LatestId) {
      if(!allowJA21Latest(body)||body.action!=='card'||body.imageId!=null||body.id!==ja21LatestRef) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJANov25(ja21LatestAssetRef,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==ja21LatestSpec.base64Length)throw new Error('invalid submitted full bleed artwork');
      return reply({plate:{...ja21LatestOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(typeof body.print_plate_id==='string'&&body.print_plate_id.endsWith(':attached-full-bleed-v2')) {
      const spec=jaNov26Refs.get(body.id);
      if(!spec||!allowJANov26(body,body.id)||body.action!=='card'||body.imageId!=null||body.print_plate_id!==jaNov26Id(body.id)) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJANov25(body.id+'-nov26',true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==spec.base64Length)throw new Error('invalid submitted full bleed artwork');
      return reply({plate:{...jaNov26Option(body.id,spec),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(typeof body.print_plate_id==='string'&&body.print_plate_id.endsWith(':attached-full-bleed-v1')) {
      const spec=jaNov25Refs.get(body.id);
      if(!spec||!allowJANov25(body)||body.action!=='card'||body.imageId!=null||body.print_plate_id!==jaNov25Id(body.id)) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJANov25(body.id,true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length!==spec.base64Length)throw new Error('invalid submitted full bleed artwork');
      return reply({plate:{...jaNov25Option(body.id,spec),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaWindowId) {
      if(!allowJAWindow(body)||body.action!=='card'||body.imageId!=null||body.id!==jaWindowReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAWindow(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR')||row.image_webp_base64.length>2000000)throw new Error('invalid window JA artwork');
      return reply({plate:{...jaWindowOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if(body.print_plate_id===jaExtraId) {
      if(!allowJAExtra(body)||body.action!=='card'||body.imageId!=null||body.id!==jaExtraReference) {
        return reply({error:'이 카드의 확장 일러스트를 확인해 주세요.'},400);
      }
      const row=await readJAExtra(true);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR'))throw new Error('invalid extra JA artwork');
      return reply({plate:{...jaExtraOption(),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if (typeof body.print_plate_id === 'string' && body.print_plate_id.startsWith('ja-wide-print:')) {
      const cleanOptIn=body.ja_submitted_clean_v1===true && body.ja_submitted_v1===true;
      const supported=isJAAlternative(body.id) || (body.ja_submitted_v1===true && jaSubmitted.has(body.id)) ||
        (cleanOptIn && jaCleanSubmitted.has(body.id));
      if (body.ja_alternative_v1 !== true || body.action !== 'card' || body.imageId != null ||
          !supported || body.print_plate_id !== jaAlternativeId(body.id)) {
        return reply({ error:'이 카드의 확장 일러스트를 확인해 주세요.' },400);
      }
      const {row,clean}=await readJAVariant(body.id,true,cleanOptIn);
      if(!row)return reply({error:'이 카드에 저장된 확장 일러스트가 없어요.'},404);
      if(typeof row.image_webp_base64!=='string'||!row.image_webp_base64.startsWith('UklGR'))throw new Error('invalid JA artwork');
      return reply({plate:{...jaAlternativeOption(body.id,clean),wideWebp:'data:image/webp;base64,'+row.image_webp_base64}});
    }
    if (body.print_plate_id != null) {
      if (body.action !== 'card' || body.imageId != null || !plateReference.test(body.id) || body.print_plate_id !== printPlateId(body.id)) {
        return reply({ error: '이 카드에서 사용할 수 없는 2mm 출력 도안입니다.' }, 400);
      }
      const row = await readPlate<PlateImage>('image', body.id);
      if (!row) return reply({ error: '저장된 2mm 출력 도안이 없어요.' }, 404);
      const option = plateOption(row, body.id);
      const crop = row.source_crop_xywh_px;
      const offset = row.native_offset_xy_px;
      if (!Array.isArray(crop) || crop.length !== 4 || crop[2] !== 1008 || crop[3] !== 1408 ||
          !((crop[0] === 0 && crop[1] === 0) || (crop[0] === 320 && crop[1] === 80)) ||
          !Array.isArray(offset) || offset.length !== 2 || offset[0] !== 40 || offset[1] !== 40 ||
          !row.source_jpeg_base64?.startsWith('/9j/') || !row.bleed_ring_webp_base64?.startsWith('UklGR')) {
        throw new Error('invalid print plate assets');
      }
      return reply({ plate: {
        ...option, referenceId: row.reference_id, cropXYWH: crop, nativeOffsetXY: offset,
        nativeJpeg: 'data:image/jpeg;base64,' + row.source_jpeg_base64,
        bleedRingWebp: 'data:image/webp;base64,' + row.bleed_ring_webp_base64,
      } });
    }
    const [inventory, printImports, plate] = await Promise.all([
      rows<Asset>('overlay_layer_assets', {
        select: 'cache_key,generation_id', prompt_version: inList([ART, TEXT]), order: 'cache_key.asc',
      }),
      rows<PrintImport>('overlay_admin_print_imports', {
        select: 'id,reference_id,label,created_at', active: 'eq.true', order: 'created_at.desc,id.asc',
        ...(body.action === 'card' ? { reference_id: 'eq.' + body.id } : {}),
      }),
      body.action === 'card' && plateReference.test(body.id)
        ? readPlate<PlateMetadata>('metadata', body.id).then(row => row ? plateOption(row, body.id) : null)
          // A plate lookup must not block the pre-existing 5 mm workflow.
          .catch(() => { console.warn('print plate metadata unavailable'); return null; })
        : null,
    ]);
    const sharedIds = [...new Set(inventory.map(asset => asset.cache_key.split(':')[1]).filter(id => refId.test(id || '')))].sort();
    const privateId = /^dogam-ko-[0-9A-HJKMNP-TV-Z]{26}$/;
    const privateCards = body.action === 'catalog' || privateId.test(body.id)
      ? await rows<Reference & { set_code: string }>('overlay_admin_card_references', {
          select: 'id,card_number,display_name,source_language,image_path,set_code',
          display_name: 'in.(이브이,"이브이 ex","이브이 GX","이브이 V","이브이&잠만보 GX","찬란한 이브이",메타몽)',
          ...(body.action === 'card' ? { id: 'eq.' + body.id } : {}),
          order: 'display_name.asc,set_code.asc,card_number.asc,id.asc',
        })
      : [];
    const privateInfo = (ref: typeof privateCards[number]) => ({
      id: ref.id, number: ref.card_number, name: ref.display_name + ' (' + ref.set_code + ')',
      sourceLanguage: ref.source_language, artRect: null, hasIllustration: false, languages: [],
    });
    if (body.action === 'card' && privateId.test(body.id)) {
      const ref = privateCards[0];
      if (!ref) return reply({ error: '카드 번호를 확인해 주세요.' }, 400);
      if (body.imageId != null) return reply({ error: '이 카드에서 사용할 수 없는 일러스트입니다.' }, 404);
      const original = await sign('overlay-admin-card-references', ref.image_path);
      return reply({ card: { ...privateInfo(ref), original, illustration: null, imageOptions: [], texts: {} } });
    }
    // Keep all collected 30th-series Ditto editions selectable before artwork is generated.
    const dittoReferences = ['m6a-ja-093', 'm6a-ko-01M2FH6D0Y1QM3ECGDT937VSJE',
      '30th-en-115', 'm6a-ko-01M2FSF4ZD32P00YGBCVWCP1GK'];
    const selectable = [...new Set([...ids, ...sharedIds, ...dittoReferences, ...printImports.map(row => row.reference_id), ...(plate ? [body.id] : [])])];
    if (body.action === 'card' && !selectable.includes(body.id)) return reply({ error: '카드 번호를 확인해 주세요.' }, 400);
    const selected = body.action === 'card' ? [body.id] : selectable;
    const [referenceRows, anchors] = await Promise.all([
      rows<Reference>('overlay_art_references', { select: 'id,card_number,display_name,source_language,art_rect,image_path', id: inList(selected), order: 'id.asc' }),
      rows<Member>('overlay_artwork_members', { select: 'reference_id,artwork_key,language', reference_id: inList(selected), order: 'reference_id.asc' }),
    ]);
    const references = new Map(referenceRows.map(ref => [ref.id, ref]));
    const refs = selected.flatMap(id => references.get(id) ? [references.get(id)!] : []);
    if (refs.length !== selected.length || anchors.length !== selected.length) throw new Error('incomplete series');
    const groups = [...new Set(anchors.map(m => m.artwork_key))];
    const members = (await rows<Member>('overlay_artwork_members', {
      select: 'reference_id,artwork_key,language', artwork_key: inList(groups), order: 'reference_id.asc',
    })).filter(m => refId.test(m.reference_id) && /^[a-z]{2}$/.test(m.language));
    const memberMap = new Map(members.map(m => [m.reference_id, m]));
    const printMembers = [...memberMap.values()];
    const referenceIds = [...new Set([...printMembers.map(m => m.reference_id), ...selected.flatMap(id => printKoreanSources[id] ? [printKoreanSources[id]] : [])])];
    const generations = (await Promise.all(chunks(referenceIds).map(batch =>
      rows<Generation>('overlay_generations', {
        select: 'id,user_id,raw_path,image_path,source_reference_id,prompt_version,width,height,result_kind,created_at,model,request_id',
        source_reference_id: inList(batch), prompt_version: inList([ART, FACE_ART, TEXT]), order: 'created_at.desc,id.desc',
      })
    ))).flat().sort((a,b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    const published = inventory;
    const byId = new Map(generations.map(g => [g.id, g]));
    const publishedIds = new Map(published.map(a => [a.cache_key, a.generation_id]));
    const anchorGroups = new Map(anchors.map(m => [m.reference_id, m.artwork_key]));
    const plans = refs.map(ref => {
      const group = anchorGroups.get(ref.id);
      const alias = printKoreanSources[ref.id];
      const forGroup = printMembers.filter(m => m.artwork_key === group);
      const languages = new Set(forGroup.map(m => m.language));
      if (alias) languages.add('ko');
      function candidates(kind: string, language?: string) {
        const key = kind + ':' + group + (language ? ':' + language : '');
        const matching = generations.filter(g => {
          const m = memberMap.get(g.source_reference_id);
          return ((m?.artwork_key === group && (!language || m.language === language)) ||
            (g.source_reference_id === alias && (!language || language === 'ko'))) && valid(g, kind);
        });
        const aliasKey = alias && (!language || language === 'ko') ? kind + ':' + alias + (language ? ':ko' : '') : '';
        const primary = byId.get(publishedIds.get(key) || publishedIds.get(aliasKey) || '');
        const ranked = matching.filter(g => g.id !== primary?.id);
        if (primary && matching.includes(primary)) ranked.unshift(primary);
        return ranked;
      }
      const standard = candidates(ART);
      const overrideId = printImageOverrides.get(ref.id);
      const overrideIndex = standard.findIndex(row => row.id === overrideId && preparedPrintPath(row) !== null);
      if (overrideIndex > 0) standard.unshift(...standard.splice(overrideIndex, 1));
      const face = candidates(FACE_ART).filter(row => row.user_id === user.id);
      const defaults = standard.slice(0, 1).map(row => ({ row, kind: 'standard' }));
      const beta = face.map(row => ({ row, kind: 'face' }));
      // Old builds recorded the same prompt version for all full-text variants.
      const older = standard.slice(1).filter(row => row.user_id === user.id &&
        (ref.id !== 'm6a-ja-037' || !former037Defaults.has(row.id)) &&
        (ref.id !== 'm6a-ja-021' || !former021Defaults.has(row.id)))
        .map(row => ({ row, kind: 'history' }));
      const illustrations = [...defaults, ...beta, ...older];
      const texts = Object.fromEntries([...languages]
        .map(language => [language, candidates(TEXT, language)] as const).filter(([, list]) => list.length));
      const imports = printImports.filter(row => row.reference_id === ref.id);
      return { ref, illustrations, texts, imports };
    });
    const cardInfo = (p: typeof plans[number]) => ({
      id: p.ref.id, number: p.ref.card_number, name: p.ref.display_name, sourceLanguage: p.ref.source_language, artRect: p.ref.art_rect,
      hasIllustration: p.illustrations.length > 0 || p.imports.length > 0 || !!plate,
      hasPrintImport: p.imports.length > 0, languages: Object.keys(p.texts).sort(),
    });
    if (body.action === 'catalog') return reply({ adminId: user.id, cards: [...plans.map(cardInfo), ...privateCards.map(privateInfo)] });
    async function usable(generations: Generation[], overrideId?: string) {
      for (const row of generations) {
        const path = row.id === overrideId ? preparedPrintPath(row) : row.raw_path;
        if (!path) continue;
        try { return { id: row.id, width: row.width, height: row.height, hasGeneratedOverscan: path===row.raw_path && [ART, FACE_ART].includes(row.prompt_version) && /^gpt-image(?:-|$)/.test(row.model||'') && !!row.request_id, url: await sign('overlay-generated-images', path) }; }
        catch { /* Try another verified record of the same artwork and layer. */ }
      }
      if (generations.length) throw new Error('saved layer unavailable');
      return null;
    }
    const plan = plans[0];
    const requestedImageId = ((plan.ref.id === 'm6a-ja-037' && former037Defaults.has(body.imageId)) ||
      (plan.ref.id === 'm6a-ja-021' && former021Defaults.has(body.imageId)))
      ? undefined : body.imageId;
    const choice = requestedImageId == null ? plan.illustrations[0] : plan.illustrations.find(item => item.row.id === requestedImageId);
    const imported = plan.imports.find(item => item.id === requestedImageId);
    if (requestedImageId != null && !choice && !imported) return reply({ error: '이 카드에서 사용할 수 없는 일러스트입니다.' }, 404);
    async function importedArtwork(id: string) {
      // Only the already-authorized selection is eligible; the old UUID/label and
      // cut geometry remain authoritative. Cached clients keep receiving old JPEG.
      if (body.wide_import_v1 === true && plan.ref.id === '30th-en-039') {
        const response = await request('/rest/v1/rpc/admin_pikachu_wide_import_v1', {
          method:'POST', headers:{...serverHeaders,'Content-Type':'application/json'},
          body:JSON.stringify({p_import_id:id,p_reference_id:plan.ref.id}),
        });
        if (!response.ok) throw new Error('wide import lookup failed');
        const wide = await response.json();
        if (!Array.isArray(wide) || wide.length > 1) throw new Error('invalid wide import lookup');
        if (wide.length) {
          const asset = wide[0];
          if (!asset || typeof asset !== 'object' || Array.isArray(asset) ||
              typeof asset.image_webp_base64 !== 'string' || !asset.image_webp_base64.startsWith('UklGR') ||
              typeof asset.filled_window !== 'boolean') throw new Error('invalid wide import payload');
          const [legacy] = await rows<{cut_rect:unknown}>('overlay_admin_print_imports', {
            select:'cut_rect', id:'eq.'+id, reference_id:'eq.'+plan.ref.id, active:'eq.true',
          });
          if (!legacy?.cut_rect) throw new Error('legacy import cut geometry missing');
          return {id,width:1536,height:2136,cutRect:legacy.cut_rect,url:'data:image/webp;base64,'+asset.image_webp_base64,
            wideImport:true,filledWindow:asset.filled_window};
        }
      }
      const [row] = await rows<{ image_base64: string; cut_rect: unknown }>('overlay_admin_print_imports', {
        select: 'image_base64,cut_rect', id: 'eq.' + id, reference_id: 'eq.' + plan.ref.id, active: 'eq.true',
      });
      if (!row?.image_base64) throw new Error('imported artwork unavailable');
      return { id, width: 1008, height: 1408, cutRect: row.cut_rect, url: 'data:image/jpeg;base64,' + row.image_base64 };
    }
    const [original, illustration, texts] = await Promise.all([
      sign('overlay-art-references', plan.ref.image_path),
      imported ? importedArtwork(imported.id) : usable(requestedImageId == null ? plan.illustrations.map(item => item.row) : choice ? [choice.row] : [], printImageOverrides.get(plan.ref.id)),
      Promise.all(Object.entries(plan.texts).map(async ([language, list]) => [language, await usable(list)])),
    ]);
    let jaOption=null;
    const cleanOptIn=body.ja_submitted_clean_v1===true && body.ja_submitted_v1===true;
    if(body.ja_alternative_v1===true && (isJAAlternative(plan.ref.id) ||
      (body.ja_submitted_v1===true && jaSubmitted.has(plan.ref.id)) || (cleanOptIn && jaCleanSubmitted.has(plan.ref.id)))) {
      // Compatible stale clients and unrelated options remain available even
      // when the optional private metadata look-up is unavailable.
      try {
        const {row,clean}=await readJAVariant(plan.ref.id,false,cleanOptIn);
        if(row)jaOption=jaAlternativeOption(plan.ref.id,clean);
      }
      catch { console.warn('JA print option metadata unavailable'); }
    }
    let extraJAOption=null;
    if(allowJAExtra(body)&&plan.ref.id===jaExtraReference) {
      try { if(await readJAExtra(false))extraJAOption=jaExtraOption(); }
      catch { console.warn('extra JA print option metadata unavailable'); }
    }
    let jaWindow=null;
    if(allowJAWindow(body)&&plan.ref.id===jaWindowReference) {
      try { if(await readJAWindow(false))jaWindow=jaWindowOption(); }
      catch { console.warn('window JA print option metadata unavailable'); }
    }
    let jaOriginalWindow=null;
    if(allowJAOriginalWindow(body)&&plan.ref.id===jaOriginalWindowReference) {
      try { if(await readJAOriginalWindow(false))jaOriginalWindow=jaOriginalWindowOption(); }
      catch { console.warn('original window JA print option metadata unavailable'); }
    }
    let jaOriginalWindowTropical=null;
    let jaTropicalMove=null;
    const knowsTropicalMove=allowJATropicalMove(body);
    let movedTropicalAvailable=false;
    if(knowsTropicalMove && (plan.ref.id===jaTropicalMoveReference || plan.ref.id===jaOriginalWindowTropicalReference)) {
      try { movedTropicalAvailable=!!(await readJATropicalMove(false)); }
      catch { console.warn('tropical moved option metadata unavailable'); }
    }
    if(movedTropicalAvailable && plan.ref.id===jaTropicalMoveReference)jaTropicalMove=jaTropicalMoveOption();
    if(allowJAOriginalWindowTropical(body)&&plan.ref.id===jaOriginalWindowTropicalReference &&
       (!movedTropicalAvailable || body.print_saved_option_id===jaOriginalWindowTropicalId)) {
      try {
        if(await readJAOriginalWindowTropical(false))jaOriginalWindowTropical={
          ...jaOriginalWindowTropicalOption(), ...(movedTropicalAvailable?{legacyHidden:true}:{}),
        };
      }
      catch { console.warn('original window JA print option metadata unavailable'); }
    }
    let jaEN039OriginalWindow=null;
    if(allowJAEN039OriginalWindow(body)&&plan.ref.id===jaEN039OriginalWindowReference) {
      try { if(await readJAEN039OriginalWindow(false))jaEN039OriginalWindow=jaEN039OriginalWindowOption(); }
      catch { console.warn('original window JA print option metadata unavailable'); }
    }
    let jaOriginalWindow14=null;
    if(allowJAOriginalWindow14(body)&&plan.ref.id===jaOriginalWindow14Reference) {
      try { if(await readJAOriginalWindow14(false))jaOriginalWindow14=jaOriginalWindow14Option(); }
      catch { console.warn('original window JA print option metadata unavailable'); }
    }
    let jaAttachedWindow14=null;
    if(allowJAAttachedWindow14(body)&&plan.ref.id===jaAttachedWindow14Reference) {
      try { if(await readJAAttachedWindow14(false))jaAttachedWindow14=jaAttachedWindow14Option(); }
      catch { console.warn('original window JA print option metadata unavailable'); }
    }
    const nov25Spec=allowJANov25(body)?jaNov25Refs.get(plan.ref.id):undefined;
    let nov25Option=null;
    if(nov25Spec) {
      try { if(await readJANov25(plan.ref.id,false))nov25Option=jaNov25Option(plan.ref.id,nov25Spec); }
      catch { console.warn('submitted full bleed print option unavailable'); }
    }
    const nov26Spec=allowJANov26(body,plan.ref.id)?jaNov26Refs.get(plan.ref.id):undefined;
    let nov26Option=null;
    if(nov26Spec) {
      try { if(await readJANov25(plan.ref.id+'-nov26',false))nov26Option=jaNov26Option(plan.ref.id,nov26Spec); }
      catch { console.warn('new submitted full bleed print option unavailable'); }
    }
    let ja21Latest=null;
    if(allowJA21Latest(body)&&plan.ref.id===ja21LatestRef) {
      try { if(await readJANov25(ja21LatestAssetRef,false))ja21Latest=ja21LatestOption(); }
      catch { console.warn('latest #21 full bleed print option unavailable'); }
    }
    const nov30Spec=allowJANov30(body,plan.ref.id)?jaNov30Refs.get(plan.ref.id):undefined;
    let nov30Option=null;
    if(nov30Spec) {
      try { if(await readJANov25(jaNov30AssetRef(plan.ref.id),false))nov30Option=jaNov30Option(plan.ref.id,nov30Spec); }
      catch { console.warn('11/30 submitted full bleed print option unavailable'); }
    }
    let ja01Forest=null;
    if(allowJA01Forest(body)&&plan.ref.id===ja01ForestRef) {
      try { if(await readJANov25(ja01ForestAssetRef,false))ja01Forest=ja01ForestOption(); }
      catch { console.warn('#01 forest print option unavailable'); }
    }
    const ja21Editions=allowJA21Editions(body)&&plan.ref.id===ja21EditionRef
      ? (await Promise.all(ja21EditionEntries.filter(entry=>allowJA21Editions(body,entry.version)).map(async entry=>{
          try { return await readJANov25(entry.assetRef,false) ? ja21EditionOption(entry) : null; }
          catch { console.warn('#21 print edition unavailable'); return null; }
        }))).filter(Boolean)
      : [];
    let ja21Beach=null;
    if(allowJA21Beach(body)&&plan.ref.id===ja21BeachRef) {
      try { if(await readJANov25(ja21BeachAssetRef,false))ja21Beach=ja21BeachOption(); }
      catch { console.warn('#21 beach print option unavailable'); }
    }
    const xmasOptions=[];
    if(allowJAXmas(body)) {
      for(const variant of jaXmasVariants) {
        const spec=jaXmasRefs.get(plan.ref.id+variant);
        if(!spec)continue;
        try { if(await readJANov25(jaXmasAssetRef(plan.ref.id,variant),false))xmasOptions.push(jaXmasOption(plan.ref.id,spec,variant)); }
        catch { console.warn('Christmas print illustration option unavailable'); }
      }
    }
    const dec09ListSpec=allowJADec09Native(body)?jaDec09Native.get(plan.ref.id):undefined;
    let dec09Option=null;
    if(dec09ListSpec) {
      try { if(await readJANov25(jaDec09NativeAssetRef(plan.ref.id),false))dec09Option=jaDec09NativeOption(plan.ref.id,dec09ListSpec); }
      catch { console.warn('December 9 print illustration option unavailable'); }
    }
    let dec10Option=null;
    if(allowJADec10Native(body)&&plan.ref.id===jaDec10NativeRef) {
      try { if(await readJANov25(jaDec10NativeAssetRef,false))dec10Option=jaDec10NativeOption(); }
      catch { console.warn('December 10 print illustration option unavailable'); }
    }
    let dec10Pdf23Option=null;
    if(allowJADec10Pdf23(body)&&plan.ref.id===jaDec10Pdf23Ref) {
      try { if(await readJANov25(jaDec10Pdf23AssetRef,false))dec10Pdf23Option=jaDec10Pdf23Option(); }
      catch { console.warn('December 10 slot 23 PDF illustration option unavailable'); }
    }
    let dec12Eevee094Option=null, dec12Eevee094V2Option=null;
    if(allowJADec12Eevee094(body)&&plan.ref.id===jaDec12Eevee094Ref) {
      try { if(await readJANov25(jaDec12Eevee094AssetRef,false))dec12Eevee094Option=jaDec12Eevee094Option(); }
      catch { console.warn('December 12 Eevee 094 print illustration option unavailable'); }
    }
    if(allowJADec12Eevee094V2(body)&&plan.ref.id===jaDec12Eevee094Ref) {
      try { if(await readJANov25(jaDec12Eevee094V2AssetRef,false))dec12Eevee094V2Option=jaDec12Eevee094V2Option(); }
      catch { console.warn('December 12 Eevee 094 revised print illustration option unavailable'); }
    }
    const imageOptions = [
      ...plan.illustrations.map(({ row, kind }) => ({ id: row.id, kind, createdAt: row.created_at })),
      ...plan.imports.map(({ id, label, created_at }) => ({ id, label, kind: 'import', createdAt: created_at })),
      ...(plate ? [plate] : []),
      ...(jaOption ? [jaOption] : []),
      ...(extraJAOption ? [extraJAOption] : []),
      ...(jaWindow ? [jaWindow] : []),
      ...(jaEN039OriginalWindow ? [jaEN039OriginalWindow] : []),
      ...(jaTropicalMove ? [jaTropicalMove] : []),
      ...(jaOriginalWindow14 ? [jaOriginalWindow14] : []),
      ...(jaAttachedWindow14 ? [jaAttachedWindow14] : []),
      ...(jaOriginalWindowTropical ? [jaOriginalWindowTropical] : []),
      ...(jaOriginalWindow ? [jaOriginalWindow] : []),
      ...(nov25Option ? [nov25Option] : []),
      ...(nov26Option ? [nov26Option] : []),
      ...(ja21Latest ? [ja21Latest] : []),
      ...(nov30Option ? [nov30Option] : []),
      ...(ja01Forest ? [ja01Forest] : []),
      ...(ja21Beach ? [ja21Beach] : []),
      ...xmasOptions,
      ...ja21Editions,
      ...(dec09Option ? [dec09Option] : []),
      ...(dec10Option ? [dec10Option] : []),
      ...(dec10Pdf23Option ? [dec10Pdf23Option] : []),
      ...(dec12Eevee094Option ? [dec12Eevee094Option] : []),
      ...(dec12Eevee094V2Option ? [dec12Eevee094V2Option] : []),
    ];
    return reply({ card: { ...cardInfo(plan), original, illustration, imageOptions, texts: Object.fromEntries(texts) } });
  } catch (error) {
    console.error('pikachu print assets failed', error instanceof Error ? error.message : 'unknown');
    return reply({ error: '출력용 이미지를 불러오지 못했어요. 다시 시도해 주세요.' }, 503);
  }
});

