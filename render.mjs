import sharp from 'sharp';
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
const {products,refresh,asOf,photosFor,tableTitle,review,broadcast,nextDate,table,poster}=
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
  assert.deepEqual([...copies[0].matchAll(/^🆔A类(\d{6})/gm)].map(m=>m[1]),['022434','008256','032618']);
  const hao=copies[0].split('📊南方浩祥A（017085）｜截至')[1];
  assert.ok(hao.startsWith(nav['017085'].date.split('-').map(Number).join('/')+'\n📈2026'));
  assert.deepEqual([...hao.matchAll(/(近\d年|成立以来)年化：/g)].map(m=>m[1]),['近1年','近2年','近3年','成立以来']);
  assert.doesNotMatch(copies[0],/安裕|升元|C类|032618[\s\S]*当日涨跌幅/);
 }
 if(p.code==='022629'){
  assert.ok(copies[0].includes('1月长盈推荐'));
  assert.ok(copies[0].includes('当日涨跌幅：'+broadcast(p).daily.replace(/^(?!-|0\.00)/,'+')));
 }
 if(!p.photos.length)continue;
 for(const file of photosFor(p,date)){
  const code=file.slice(0,6);
  const summary=broadcast(p,code==='202110'?p.code:code);
  assert.equal(summary.values.length,4);
  assert.doesNotMatch(JSON.stringify(summary),/NaN|undefined|Infinity/);
  assert.equal(nav[code].date,date);
  if(code==='013823')assert.equal(summary.codes,'C类 013823');
  let canvas;
  if(file.includes('table')){
   const data=review(code),last=data.rows.at(-1);
   assert.equal(last[0],date);
   assert.equal(last[1],nav[code].nav.toFixed(4));
   assert.equal(last[2],'0');
   if(code!=='202110')assert.equal(last[3],summary.daily);
   for(const [i,row] of data.rows.entries()){
    if(i)assert.equal(row[0],nextDate(data.rows[i-1][0]));
    assert.doesNotMatch(row.join(),/NaN|Infinity/);
    assert.ok(!(parseFloat(row[5])>25));
   }
   const title=tableTitle(p,code);
   canvas=table(data,title+'('+code+')');
   tables++;
  }else{
   canvas=poster({date:date.split('-').map(Number)},summary);
   posters++;
  }
  // Flat backgrounds and text compress well without dithering. Keep every pixel at its original size.
  const raw={width:canvas.width,height:canvas.height,channels:4};
  const bytes=await sharp(canvas.data(),{raw}).png({
   colours:file.includes('table')?16:64,dither:0,compressionLevel:9,effort:4
  }).toBuffer();
  assert.ok(bytes.length>10000);
  await writeFile('site/current/'+date+'-'+file.split('.')[0]+'-compact.png',bytes);
 }
}
assert.equal(nav['011109'].nav,history[nav['011109'].date]);
const counts={tabs:products.length,copies:Object.values(published).flat().length,tables,posters};
assert.deepEqual(counts,{tabs:21,copies:22,tables:18,posters:17});
await writeFile('published.json',JSON.stringify(published));
console.log('Rendered and validated',counts);
