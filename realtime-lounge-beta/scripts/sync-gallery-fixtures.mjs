// Inlines the canonical gallery symbols and isolated gradient IDs into each scene SVG.
// Run: node realtime-lounge-beta/scripts/sync-gallery-fixtures.mjs [--check]
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
export function renderFixtures(html, source) {
 const defs=source.match(/<defs>([\s\S]*?)<\/defs>/)?.[1];
 const symbols=new Map([...source.matchAll(/<symbol id="([^"]+)" viewBox="0 0 1200 820">([\s\S]*?)<\/symbol>/g)].map(m=>[m[1],m[2]]));
 if(!defs||symbols.size!==8)throw Error('Unexpected gallery fixture source');
 const seen=new Set();
 const inline=id=>{
  if(!symbols.has(id)||seen.has(id))throw Error('Unknown or duplicate fixture '+id);
  seen.add(id);const prefix='trade-inline-'+id+'-';
  const rewrite=s=>s.replace(/\bid="([^"]+)"/g,(_,n)=>'id="'+prefix+n+'"').replace(/url\(#([^)]*)\)/g,(_,n)=>'url(#'+prefix+n+')').replace(/\b(href|xlink:href)="#([^"]+)"/g,(_,a,n)=>a+'="#'+prefix+n+'"');
  return '<!-- fixture:'+id+':start --><defs>'+rewrite(defs)+'</defs>'+rewrite(symbols.get(id))+'<!-- fixture:'+id+':end -->';
 };
 const output=html.replace(/<!-- fixture:([\w-]+):start -->[\s\S]*?<!-- fixture:\1:end -->|<use href="\.\/trade-gallery-fixtures\.svg\?[^"#]+#([^"]+)"\s*\/>/g,(_,local,external)=>inline(local||external));
 if(seen.size!==7||!seen.has('trade-table')||Array.from({length:6},(_,i)=>'booth-'+(i+1)).some(id=>!seen.has(id))||output.includes('trade-gallery-fixtures.svg?'))throw Error('Incomplete inline fixtures');
 return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const htmlPath=fileURLToPath(new URL('../../trade-lounge-realtime-beta.html',import.meta.url));
 const srcPath=fileURLToPath(new URL('../../trade-gallery-fixtures.svg',import.meta.url));
 const before=readFileSync(htmlPath,'utf8'),after=renderFixtures(before,readFileSync(srcPath,'utf8'));
 if(process.argv.includes('--check')){if(after!==before)throw Error('Inline fixtures are stale. Run the sync script.');}
 else if(before!==after)writeFileSync(htmlPath,after);
}
