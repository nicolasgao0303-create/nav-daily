import sharp from 'sharp';
import {build} from 'esbuild';
import {mkdir,writeFile,readFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
import performance from './performance.json' with {type:'json'};
import catalog from './catalog.json' with {type:'json'};

const out='site';
const files=catalog.filter(p=>p.date).flatMap(p=>p.photos);
if(files.some(file=>!/^\d{6}-(table|poster)\.(jpg|png)$/.test(file)))throw Error('Unexpected file name');
await mkdir(out,{recursive:true});



const {outputFiles,metafile}=await build({
 stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client';
 import Studio from './studio';
 import history from './history.json';
 createRoot(document.getElementById('app')).render(<Studio values={history}/>);
 `},
 define:{'process.env.NODE_ENV':'"production"'},
 bundle:true,minify:true,jsx:'automatic',target:'es2020',charset:'utf8',write:false,metafile:true
});
const js=outputFiles[0].text;
if(Object.keys(metafile.inputs).some(file=>/chatgpt-auth|app\/nav\/|^db\/|\.env/.test(file))||
   /X-Nav-Editor|使用 ChatGPT 登录|refresh_token|access_token|appgprj_|\/Users\//i.test(js))
 throw Error('Unexpected private dependency: '+js.match(/X-Nav-Editor|使用 ChatGPT 登录|refresh_token|access_token|appgprj_|\/Users\//ig)?.join(','));
const css=await readFile('globals.css','utf8');
const first=catalog[0];
const preload=first.photos.map(file=>
 `<link rel="preload" as="fetch" crossorigin href="./current/${performance[first.code].date}-${file.split('.')[0]}-compact.png">`
).join('');
const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>净值速递 · 南方基金</title><link rel="icon" href="./favicon.svg">${preload}
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' blob: data:; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${css}</style></head><body><div id="app"><noscript>请启用 JavaScript 查看净值图文。</noscript></div>
<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
await writeFile(join(out,'index.html'),html);
await copyFile('favicon.svg',join(out,'favicon.svg'));
await mkdir(join(out,'archive'),{recursive:true});
for(const file of files){
 await copyFile(file,join(out,file));
 await sharp(file).png({colours:16,dither:0,compressionLevel:9,effort:4})
  .toFile(join(out,'archive',file.split('.')[0]+'.png'));
}
console.log('Static page ready:',Buffer.byteLength(html),'bytes;',files.length,'archive images');
