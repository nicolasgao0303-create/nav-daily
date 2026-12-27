import {build} from 'esbuild';
import {createCanvas,Path2D,GlobalFonts} from '@napi-rs/canvas';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import nav from './performance.json' with {type:'json'};
import history from './history.json' with {type:'json'};

assert.ok(GlobalFonts.families.some(x=>/Noto Sans CJK|Hiragino Sans GB/.test(x.family)), 'CJK fonts missing');
globalThis.document={createElement(tag){assert.equal(tag,'canvas');return createCanvas(1,1)}};
globalThis.Path2D=Path2D;
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:
 "export * from './report'; export * from './pictures'; export {nextDate} from './math';"},
 bundle:true,platform:'node',format:'esm',write:false});
const {products,refresh,asOf,review,broadcast,nextDate,table,poster}=
 await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const published={};
let tables=0,posters=0;
await mkdir('site/current',{recursive:true});
for(const p of products){
 const date=asOf(p);
 const copies=published[p.code]=Object.values(p.texts).map(t=>refresh(t,date));
 for(const copy of copies){
  assert.ok(copy.includes(date.split('-').map(Number).join('/')));
  assert.doesNotMatch(copy,/NaN|undefined|006586|Infinity/);
 }
 if(p.tab==='工行联赛'){
  assert.deepEqual(copies[0].match(/\d{6}/g),['022434','009534','003295']);
  assert.ok(copies[0].endsWith(copies[1]));
 }
 if(!p.photos.length)continue;
 const summary=broadcast(p);
 assert.equal(summary.values.length,4);
 assert.doesNotMatch(JSON.stringify(summary),/NaN|undefined|Infinity/);
 for(const file of p.photos){
  const code=file.slice(0,6);
  let canvas;
  if(file.includes('table')){
   const data=review(code),last=data.rows.at(-1);
   assert.equal(last[0],date);
   assert.equal(last[1],nav[code].nav.toFixed(4));
   assert.equal(last[2],'0');
   if(code===p.code)assert.equal(last[3],summary.daily);
   for(const [i,row] of data.rows.entries()){
    if(i)assert.equal(row[0],nextDate(data.rows[i-1][0]));
    assert.doesNotMatch(row.join(),/NaN|Infinity/);
    assert.ok(!(parseFloat(row[5])>25));
   }
   const title=code==='202110'?'南方润元纯债C':code==='003295'?'南方安裕混合':p.name;
   canvas=table(data,title+'('+code+')');
   tables++;
  }else{
   canvas=poster({date:date.split('-').map(Number)},summary);
   posters++;
  }
  // Quality 100 selects lossless WebP in @napi-rs/canvas.
  const ext=file.includes('table')?'webp':'png';
  const bytes=canvas.toBuffer('image/'+ext,100);
  assert.ok(bytes.length>10000);
  await writeFile('site/current/'+date+'-'+file.split('.')[0]+'.'+ext,bytes);
 }
}
assert.equal(nav['011109'].nav,history[nav['011109'].date]);
const counts={tabs:products.length,copies:Object.values(published).flat().length,tables,posters};
assert.deepEqual(counts,{tabs:21,copies:23,tables:17,posters:16});
await writeFile('published.json',JSON.stringify(published));
console.log('Rendered and validated',counts);
