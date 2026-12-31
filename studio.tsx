'use client'
import {useState,useEffect,useMemo,useRef} from 'react';
import {CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Download,Copy,Check,Expand,History,ZoomIn,ZoomOut,X,Info} from 'lucide-react';
import Landscape from './Landscape';
import {metrics,openDay,type Series} from './math';
import {poster,table,png,combined} from './pictures';
import {shareContent} from './share';
import {products,photosFor,tableTitle,review,broadcast,asOf,type Product} from './report';
import published from './published.json';
import {LayoutGrid,Search} from 'lucide-react';

type Props={values:Series};
async function loadPng(file:string){
 const res=await fetch('./'+file);
 if(!res.ok)throw Error('图片加载失败');
 const blob=await res.blob();
 if(blob.type!=='image/png')throw Error('图片格式错误');
 return blob
}
async function archiveFallback(file:string){
 const img=new Image();
 img.src='./'+file;
 await img.decode();
 const canvas=document.createElement('canvas');
 canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 canvas.getContext('2d')!.drawImage(img,0,0);
 return png(canvas)
}
export default function Studio(props:Props){
 const [product,setProduct]=useState<Product>(products[0]);
 const values=props.values;
 const tabs=useRef<HTMLDivElement>(null);
 function select(p:Product){setProduct(p);window.scrollTo(0,0)}
 useEffect(()=>{
  const active=tabs.current?.querySelector<HTMLButtonElement>('[aria-selected=true]');
  if(active&&tabs.current)tabs.current.scrollLeft=active.offsetLeft-(tabs.current.clientWidth-active.clientWidth)/2;
 },[product]);
 return <Workspace key={product.code} data={values} product={product} select={select} tabs={
  <div className="tabs" ref={tabs} role="tablist" aria-label="产品">
   {products.map(p=><button key={p.code} role="tab" aria-selected={product===p} onClick={()=>select(p)}>{p.tab}</button>)}
  </div>
 }/>
}
type Picture={image:HTMLImageElement,url:string,blob:Blob};
function Wechat(){return <svg viewBox="0 0 30 26" width="23" height="21" fill="currentColor"><path d="M5 17C-5 10 4-1 14 2Q21 3 22 9C14 8 9 14 11 20L8 19L3 21Z"/><path d="M25 22C33 17 28 9 20 10C9 11 9 24 22 23L27 25Z"/>{[[8,8],[15,8],[18,15],[24,15]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.25" fill="#0a9959"/>)}</svg>}
function Workspace({data,product,select,tabs}:{data:Series;product:Product;select:(p:Product)=>void;tabs:React.ReactNode}){
 const [search,setSearch]=useState('');
 const first=product===products[0],current=asOf(product);
 const days=useMemo(()=>first?Object.keys(data).filter(d=>d>='2026-03-02'&&openDay(d)).sort():[product.date,current].filter(Boolean),[data,first,product,current]);
 const latest=days[days.length-1];
 const [day,setDay]=useState(latest);
 const photos=useMemo(()=>photosFor(product,day),[product,day]);
 const [sel,setSel]=useState([true,...Object.keys(product.texts).slice(1).map(()=>false),...photos.map((_,i)=>i<2)]);
 const android=/Android/i.test(navigator.userAgent);
 const m=useMemo(()=>first&&day!==current&&day!==product.date?metrics(data,day):null,[first,current,product,data,day]);
 const texts:string[]=m?[m.copy]:day===product.date?Object.values(product.texts) as string[]:published[product.code as keyof typeof published];
 const n=texts.length;
 const titles=[...Object.keys(product.texts),...photos.map((file,i)=>{
  const prefix=product.code==='013822'?(file.startsWith('013823')?'C类 ':'A类 '):product.code==='008256'?'1–5年国开债 ':product.code==='202108'&&i!==1?(i===0?'A类 ':'C类 '):'';
  return prefix+(file.includes('table')?'业绩回顾长图':'净值播报图')
 })];
 const [manual,setManual]=useState('');
 const [pics,setPics]=useState<Picture[]>([]),[modal,setModal]=useState(''),[zoom,setZoom]=useState(false);
 const [textCopied,setTextCopied]=useState(false);
 const [toast,setToast]=useState(''), timer=useRef(0);
 const [error,setError]=useState(''),[month,setMonth]=useState(day.slice(0,7));
 

 useEffect(()=>{
 let live=true;const urls:string[]=[];
 photos.forEach(async (file,index)=>{
 try{
 const code=file.slice(0,6);
 const title=tableTitle(product,code);
 const base=file.split('.')[0];
 // Use the same encoded PNG for preview, clipboard, saving and sharing.
 let blob:Blob|null=null;
 if(day===current)blob=await loadPng('current/'+day+'-'+base+'-compact.png').catch(()=>null);
 if(!live)return;
 if(!blob&&day===product.date)blob=await loadPng('archive/'+base+'.png').catch(()=>archiveFallback(file));
 if(!blob){
  const canvas=file.includes('table')?
   (m?table(m):table(review(code),title+'('+code+')')):
   (m?poster(m):poster({date:day.split('-').map(Number)},broadcast(product,code)));
  blob=await png(canvas)
 }
 if(!live)return;
 const url=URL.createObjectURL(blob);
 urls.push(url);
 const image=new Image();
 image.src=url;
 await image.decode();
 if(!live)return;
 setPics(prev=>{
  const next=prev.slice();
  next[index]={image,blob,url};
  return next
 });
 }catch{if(live)setError('图片生成失败，请刷新重试')}
 });
 return ()=>{live=false;urls.forEach(u=>URL.revokeObjectURL(u))}
 },[m,day,product,photos]);
 useEffect(()=>{
 if(!modal)return;
 const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setModal('')};
 window.addEventListener('keydown',close);document.body.style.overflow='hidden';
 return ()=>{window.removeEventListener('keydown',close);document.body.style.overflow=''}
 },[modal]);
 const pos=days.indexOf(day),count=sel.filter(Boolean).length,selected=sel.flatMap((b,i)=>b?[i]:[]);
 const hasText=selected.some(i=>i<n),waiting=selected.some(i=>i>=n&&!pics[i-n]);
 const checkedText=(ids:number[])=>ids.filter(i=>i<n).map(i=>texts[i]).join('\n\n');
 const show=(s:string)=>{setToast(s);clearTimeout(timer.current);timer.current=window.setTimeout(()=>setToast(''),2600)};
 function change(date:string){
 if(date!==day){
  const length=n+photosFor(product,date).length;
  if(length!==sel.length)setSel(Array.from({length},(_,i)=>sel[i]??false));
  setPics([]);setError('');setDay(date)
 }
 setModal('')
 }
 function open(key:string){setZoom(false);setError('');setMonth(day.slice(0,7));setModal(key)}
 function save(blob:Blob,title:string){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=product.tab+'_'+day+'_'+title+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function checkbox(i:number){
 const yes=i<0?count===sel.length:sel[i];
 return <button className="check" role="checkbox" aria-checked={i<0&&count&&count<sel.length?'mixed':yes} onClick={()=>setSel(sel.map((v,j)=>i<0?!yes:i===j?!v:v))}><i className={yes?'on':''}>{yes?<Check size={14} strokeWidth={3}/>:i<0&&count>0?'−':''}</i>{i<0?'全选':titles[i]}</button>
 }
 async function copy(ids:number[]){
 if(!ids.length)return;
 if(ids.some(i=>i<n)){
 const message=checkedText(ids);
 try{await navigator.clipboard.writeText(message);show('文案已复制')}catch{setManual(message);open('text')}return
 }
 const images=ids.map(i=>pics[i-n]);
 if(!images.every(Boolean))return show('图片准备中，请稍后重试');
 const blob=ids.length===1?Promise.resolve(images[0].blob):png(combined(images.map(p=>p.image)));
 try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);show(ids.length===1?'图片已复制':'已合并复制为一张长图')}
 catch{save(await blob,'分享图');show('浏览器未授权复制图片，已改为下载')}
 }
 const separate=modal==='share'&&selected.filter(i=>i>=n).length>1&&typeof navigator.share==='function';
 async function shareOne(i:number){
 const {status}=await shareContent([i],'',pics.map(p=>p.blob),titles,n);
 if(status==='fallback')show('这张图未能分享，请下载后发送')
 }
 async function share(){
 const {status,copied}=await shareContent(selected,checkedText(selected),pics.map(p=>p.blob),titles,n);
 if(status==='fallback'||status==='separate'){setTextCopied(copied);open('share');return}
 if(copied)show('文案已复制，可在微信中粘贴');
 else if(hasText&&status==='shared'){setManual(checkedText(selected));open('text')}
 }
 const ix=titles.indexOf(modal),months=Array.from(new Set(days.map(d=>d.slice(0,7))));
 const copyBtn=(i:number)=><button className="action" disabled={i>=n&&!pics[i-n]} onClick={()=>copy([i])}><Copy size={16}/>{i>=n?'复制图片':'复制文案'}</button>;
 const shareBtn=(i:number)=>android&&<button className="green direct" aria-label={'分享到微信：'+titles[i]} disabled={!pics[i-n]} onClick={()=>shareOne(i)}><Wechat/>分享到微信</button>;
 const saveBtn=(i:number)=><button className="icon" title={'下载'+titles[i]} aria-label={'下载'+titles[i]} disabled={!pics[i-n]} onClick={()=>save(pics[i-n].blob,titles[i])}><Download size={18}/></button>;
 return <>
 <header><div className="wrap"><div className="brand"><img src="./favicon.svg" alt=""/>净值速递</div><nav><button className="active" onClick={()=>{change(latest);window.scrollTo(0,0)}}>净值跟踪</button><button onClick={()=>open('历史记录')}>历史记录</button></nav><div className="spacer"/></div></header>
 <main className="wrap">
 <div className="picker"><button className="all" onClick={()=>{setSearch('');open('全部产品')}}><LayoutGrid size={16}/>全部产品</button>{tabs}</div>
 <section className="heading"><div><h1>{product.name}</h1><div className="codes">{product.codes}</div></div>
 <div className="date"><button disabled={pos===0} aria-label="上一交易日" onClick={()=>change(days[pos-1])}><ChevronLeft size={18}/></button><button onClick={()=>open('历史记录')}><CalendarDays size={17}/>{day}<ChevronDown size={15}/></button><button disabled={day===latest} aria-label="下一交易日" onClick={()=>change(days[pos+1])}><ChevronRight size={18}/></button></div></section>
 {texts.map((message,j)=><section className="card words" key={j}><Landscape/><div className="top">{checkbox(j)}{copyBtn(j)}</div>
 <article>{message.split('\n').map((line,i)=><div key={i} className={/^(⚠|（)/.test(line)?'risk':!line?'gap':line.startsWith('💡')?'feature':''}>{line}</div>)}</article></section>)}
 {day===product.date&&<p className="archive">历史原稿 · 图文保留上传时的数值与口径</p>}
 {error&&<p role="alert">{error}</p>}
 {!!photos.length&&<div className="pair">{titles.slice(n).map((_,k)=>k+n).map(i=><section className="card" key={i}><div className="top">{checkbox(i)}<div className="actions">{copyBtn(i)}{saveBtn(i)}</div></div>
 {shareBtn(i)}
 <button className={'preview p'+(photos[i-n].includes('poster')?2:1)} aria-label={'放大查看'+titles[i]} onClick={()=>open(titles[i])} disabled={!pics[i-n]}>{pics[i-n]&&<img src={pics[i-n].url} alt={titles[i]}/>}<span><Expand size={17}/></span>{photos[i-n].includes('table')&&<strong>查看完整长图</strong>}</button>
 </section>)}</div>}
 <div className="note">{day===product.date?'历史原稿':'数据来源：iFinD'} · 截至 {day} <button onClick={()=>open('计算说明')}><Info size={15}/>计算说明</button></div>
 </main>
 <footer><div className="wrap">{checkbox(-1)}<span className="count">已选 <b>{count}</b> 项</span><div className="spacer"/><button className="secondary" disabled={!count||(!hasText&&waiting)} onClick={()=>copy(selected)}><Copy size={17}/>{hasText?'复制文案':'复制图片'}</button><button className="green" disabled={!count||waiting} onClick={share}><Wechat/>分享到微信</button></div></footer>
 {modal&&<div className="backdrop" onClick={e=>{if(e.target===e.currentTarget)setModal('')}}><div role="dialog" aria-modal="true" aria-label={modal} className={'panel '+(ix>=n?'large':'')}>
 <div className="top"><h2>{ix>=n?modal:({text:'长按选择并复制文案',share:'分享到微信'} as any)[modal]||modal}</h2>
 {ix>=n&&<><button className="icon" title="缩放" onClick={()=>setZoom(!zoom)}>{zoom?<ZoomOut/>:<ZoomIn/>}</button>{copyBtn(ix)}{saveBtn(ix)}</>}
 <button aria-label="关闭" className="icon" onClick={()=>setModal('')}><X size={21}/></button></div>
 {ix>=n?<>{shareBtn(ix)}<div className="view"><img className={zoom?'zoom':''} src={pics[ix-n].url} alt={modal} onClick={()=>setZoom(!zoom)}/></div></>:<div className="body">
 {modal==='全部产品'&&<><label className="search"><Search size={17}/><input autoFocus placeholder="搜索产品名称或代码" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="directory">
 {products.filter(p=>(p.name+p.codes+p.tab+Object.values(p.texts).join('').match(/南方[^】\n]+/g)?.join('')).toLowerCase().includes(search.trim().toLowerCase())).map(p=><button key={p.code} className={p===product?'current':''} onClick={()=>{setModal('');select(p)}}>{p.tab}<small>{p.codes}</small></button>)}
 </div></>}
 {modal==='历史记录'&&<><select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(mon=><option key={mon} value={mon}>{mon.replace('-',' 年 ')} 月</option>)}</select>
 <div className="calendar">{Array.from('一二三四五六日').map(k=><b key={k}>{k}</b>)}{Array.from({length:(new Date(month+'-01').getUTCDay()+6)%7},(_,i)=><span key={i}/>)}{Array.from({length:new Date(+month.slice(0,4),+month.slice(-2),0).getDate()},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return <button key={date} className={date===day?'picked':''} disabled={!days.includes(date)} onClick={()=>change(date)}>{i+1}</button>})}</div>
 <button className="wide" onClick={()=>change(latest)}><History size={16}/>回到最新交易日</button></>}
 {modal==='计算说明'&&!m&&<><p>图文按各份额实际披露日更新。长图显示单位净值，区间收益使用复权单位净值计算，持有天数按自然日计算。</p><p>纯债和固收加文案展示年化收益，权益类展示区间收益。年化超过 25% 显示 ≥25%。历史原稿保留原始口径。</p></>}
 {modal==='计算说明'&&m&&<><p>以 A 类 011109 为准。每日涨跌与上一交易日比较。持有天数按购入日至截止日的自然日差计算。</p><p>区间收益 = 截止净值 ÷ 申购净值 − 1。折合年化 = (1 + 区间收益) 的 365 ÷ 持有天数 次方减 1。长图中零天或非正收益显示短横线，年化超过 25% 显示 ≥25%。</p><p>播报区间从自然日回推，基准日休市时取此前最近净值。近一年最大回撤按区间内净值较此前高点的最大跌幅计算。</p><p>本期样板净值与复权净值一致。手工补录适用于无分红、无拆分的交易日。业绩回顾从 2026 年 3 月首个交易日起展示。</p></>}
 {modal==='text'&&<textarea readOnly value={manual} onFocus={e=>e.target.select()}/>}
 {modal==='share'&&<>
 <p>{separate?'请逐张分享图片。每次从微信返回本页后，点下一张继续分享。':'当前浏览器无法直接分享。'}
 {hasText&&(textCopied?'文案已复制，可在微信中粘贴。':'请先复制文案，在微信中粘贴发送。')}
 {!separate&&selected.some(i=>i>=n)&&'可下载原图后在微信中发送。'}</p>
 {selected.map(i=><div className="item" key={i}>
 {separate&&i>=n?<button className="green share-one" onClick={()=>shareOne(i)}><Wechat/>分享{titles[i]}</button>:titles[i]}
 {copyBtn(i)}{i>=n&&saveBtn(i)}
 </div>)}
 </>}
 </div>}
 </div></div>}
 {toast&&<aside role="status">{toast}</aside>}
 </>
}
