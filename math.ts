export type Series=Record<string,number>;
import holidays from './closed.json';
const closed=Object.values(holidays);
export function openDay(d:string){
 const day=new Date(d+'T00:00:00Z'), md=d.slice(5).replace('-',''), year=day.getUTCFullYear();
 if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==d||day.getUTCDay()%6===0)return false;
 if(year<2026)return true;
 return !!closed[year-2026]&&!closed[year-2026].split(' ').some(r=>md>=r.slice(0,4)&&md<=r.slice(-4))
}
export function nextDate(d:string){
 const date=new Date(d);
 for(let i=0;i<25;i++){date.setUTCDate(date.getUTCDate()+1);const s=date.toISOString().slice(0,10);if(openDay(s))return s}
 return ''
}
export const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
const diff=(d:string,a:string)=>(Date.parse(d)-Date.parse(a))/86400000;
export const pct=(n:number,plus=false)=>(plus&&n>=0?'+':'')+(n*100).toFixed(2)+'%';
export const annual=(v:number,plus=false)=>v>0.25?'≥25%':pct(v,plus);
function before(d:string,m:number){
 const x=new Date(d);
 x.setUTCMonth(x.getUTCMonth()-m,1);
 x.setUTCDate(Math.min(+d.slice(-2),new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate()));
 return x.toISOString().slice(0,10)
}
export function metrics(data:Series,d:string){
 const dates=Object.keys(data).filter(k=>k<=d&&openDay(k)).sort();
 const nav=data[d],daily=nav/data[dates[dates.length-2]]-1;
 const rates=[3,6,12,24].map(m=>{
   const boundary=before(d,m),base=dates.filter(k=>k<=boundary).pop()!;
   return (nav/data[base])**(365/diff(d,boundary))-1
 });
 const start=before(d,12);
 let high=0,dd=0;
 for(const k of dates.slice(dates.filter(k=>k<=start).length-1)){
   high=Math.max(high,data[k]);dd=Math.max(dd,1-data[k]/high)
 }
 const rows=dates.map((k,i)=>{
   const days=diff(d,k),gain=nav/data[k]-1,change=data[k]/data[dates[i-1]]-1;
   const rate=days&&gain>0?annual((1+gain)**(365/days)-1):'-';
   return [k,data[k].toFixed(4),String(days),pct(change),pct(gain),rate]
 }).filter(r=>r[0]>='2026-03-01');
 const date=d.split('-').map(Number);
 const copy=[
 '🌈【南方晖元6个月持有债券】','🆔A类011109｜C类011110','',
 '💰最新净值：'+nav.toFixed(4),(daily<0?'📉':daily>0?'📈':'➖')+'当日涨跌幅：'+pct(daily,true),
 '📊近3月年化：'+annual(rates[0],true),'🚀近6月年化：'+annual(rates[1],true),
 '🔥近1年年化：'+annual(rates[2],true),'📉近1年最大回撤：'+pct(dd),'',
 '💡债券打底+低比例权益增强，兼顾收益与回撤控制，适合理财到期资金稳健升级。',
 '⚠️数据来源：iFinD，截至'+date.join('/')+'。基金过往业绩不代表未来表现，基金有风险，投资需谨慎。'
 ].join('\n');
 return {d,date,nav,daily,rates,dd,rows,copy};
}
export type Report=ReturnType<typeof metrics>;
