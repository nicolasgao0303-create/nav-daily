import catalog from './catalog.json';
import performance from './performance.json';
import series from './series.json';
import {annual,openDay,pct} from './math';

export const products=catalog;
export type Product=typeof products[number];
type Snapshot={date:string,nav:number,daily:number,[key:string]:number|string};
const snapshots:Record<string,Snapshot>=performance;
const history:Record<string,(string|number)[][]>=series;
export function asOf(product:Product){return snapshots[product.code].date}

// The original archive predates the separate C-class pair.
export function photosFor(p:Product,day:string){
 return p.code==='013822'&&day===asOf(p)?[...p.photos,'013823-table.webp','013823-poster.png']:p.photos
}
export function tableTitle(p:Product,code:string){
 return code==='013823'?p.name+'C':code==='202110'?'南方润元纯债C':code==='008256'?p.poster:p.name
}

function value(code:string,key:string){
 const n=snapshots[code][key];
 if(typeof n!=='number'||!Number.isFinite(n))throw Error(code+' 缺少 '+key);
 return n
}

// iFinD returns percentage points. Round once, with decimal ties away from zero.
function rate(code:string,key:string,sign=false){
 const n=value(code,key);
 if((key.startsWith('a')||key==='life'&&code!=='022434')&&n>25)return '≥25%';
 const digits=(Math.round(Math.abs(n)*100+1e-8)/100).toFixed(2);
 return (digits==='0.00'?'':n<0?'-':sign?'+':'')+digits+'%'
}

// Include the first trading day's return. Freeze the figure at the 2026 year-end disclosure.
function haoxiangPerformance(){
 const rows=history['017085'].filter(row=>String(row[0]).startsWith('2026-'));
 const first=rows[0],last=rows[rows.length-1];
 if(first[0]!=='2026-01-05')throw Error('浩祥缺少年初净值');
 const gain=Number(last[2])/Number(first[2])*(1+Number(first[3])/100)-1;
 const period=last[0]==='2026-12-31'?'2026年度':'2026年1月1日至'+String(last[0]).split('-').map(Number).slice(1).join('月')+'日';
 const cutoff=snapshots['017085'].date.split('-').map(Number).join('/');
 return [
  '📊南方浩祥A（017085）｜截至'+cutoff,
  '📈'+period+'收益率：'+pct(gain,true),
  '📈近1年年化：'+rate('017085','a12',true),
  '🚀近2年年化：'+rate('017085','a24',true),
  '🔥近3年年化：'+rate('017085','a36',true),
  '📈成立以来年化：'+rate('017085','life',true)
 ].join('\n')
}

export function refresh(original:string,date:string){
 if(original.startsWith('🌈【12月长盈')){
  original=original.replace('12月长盈 15%中枢','1月长盈推荐').replace('🚀近三月','当日涨跌幅\n🚀近三月')
 }
 let code='';
 return original.split('\n').map(line=>{
 const id=line.match(/^🆔.*?[ACE]类\s*(\d{6})/);
 if(id){
  code=id[1];
  if(code==='032618')return line; // 募集期，无净值
  if(snapshots[code]?.date!==date)throw Error(code+' 净值日期不一致');
 }
 if(line==='{浩祥业绩}')return haoxiangPerformance();
 if(line.includes('最新净值'))return line.replace(/\d+\.\d+/,value(code,'nav').toFixed(4));
 if(line.includes('当日涨跌幅')){
  const daily=value(code,'daily');
  return (daily<0?'📉':daily>0?'📈':'➖')+'当日涨跌幅：'+rate(code,'daily',true)
 }
 if(/近[一1]年最大回撤/.test(line)){
  return line.replace(/\d+\.\d+%|\d+bp/,s=>s.endsWith('bp')?Math.round(value(code,'dd')*100)+'bp':rate(code,'dd'))
 }
 const period=line.replace(/\s/g,'').match(/近(1周|1月|3月|三月|6月|六月|1年|一年|2年|3年)|今年以来|成立以来|成立来/);
 if(period&&/[+-]\d+\.\d+%/.test(line)){
  const months:Record<string,number>={'1周':7,'1月':1,'3月':3,'三月':3,'6月':6,'六月':6,'1年':12,'一年':12,'2年':24,'3年':36};
  return line.replace(/[+-]\d+\.\d+%/g,(_,offset:number)=>{
   const key=period[0].startsWith('成立')?'life':period[0]==='今年以来'?'e0':(line.slice(0,offset).includes('年化')?'a':'e')+months[period[1]];
   return rate(code,key,true)
  })
 }
 return line.replace(/2026\/12\/\d+/,date.split('-').map(Number).join('/'))
 }).join('\n')
}

export function review(code:string){
 const data=history[code],last=data[data.length-1],snapshot=snapshots[code];
 if(last[0]!==snapshot.date||last[1]!==snapshot.nav)throw Error(code+' 长图净值不匹配');
 const rows=data.filter(r=>openDay(String(r[0]))).map(([date,nav,adj,daily])=>{
  const days=(Date.parse(snapshot.date)-Date.parse(String(date)))/86400000;
  const gain=Number(last[2])/Number(adj)-1;
  const row=[String(date),Number(nav).toFixed(4),String(days),pct(Number(daily)/100),pct(gain),days&&gain>0?annual((1+gain)**(365/days)-1):'-'];
  if(code==='202110')row.push(days>=7?'免赎回费':'1.50%');
  return row
 });
 return {rows,nav:snapshot.nav,date:snapshot.date.split('-').map(Number)}
}

const highlights:Record<string,string[]>={
 '011109':['债券打底权益增强的低波二级债策略，权益中枢5%','持有6个月后0赎回费，中期理财好去处'],
 '017085':['纯债打底+黄金、美债、可转债，大类资产配置','持有3个月后0赎回费，中短期理财好去处'],
 '022629':['纯债打底+黄金、美债、可转债，大类资产配置','持有3–6个月0.5%赎回费，6个月后0赎回费'],
 '018665':['信用债票息打底+利率债波段交易，兼顾稳健与收益增厚','持有7天后0赎回费，操作灵活，震荡市配置好去处'],
 '202108':['长债纯债布局，不投股票和可转债，久期3–8年','持有7天免赎回费，申赎灵活'],
 '006961':['指数化布局中长期国开债，不投股票和可转债','持有满30天免赎回费，每个开放日可申赎，配置灵活'],
 '013822':['中短债布局，不投股票和可转债','30天滚动持有，到期免赎回费，系统支持提前预约赎回'],
 '008761':['中短期利率债布局，不承担信用债违约风险','A类持有超7天赎回费仅0.1%，C类超7天免赎'],
 '019700':['主投中等久期债券，定位低波稳健，兼顾静态收益和流动性','持有期满0赎回费，中短期理财好去处'],
 '001570':['超低波固收+，权益仓位主要持仓红利价值类','持有30天免赎回费，中期理财好去处'],
 '007149':['中短期纯债，以高资质信用债为主','持有7天免赎回费，申赎灵活'],
 '000997':['信用债打底，以多元化可转债策略争取增强收益','持有30天免赎回费，中短期理财好去处'],
 '000561':['中长期纯债，久期3–7年弹性调节','持有7天免赎回费，申赎灵活'],
 '008632':['短债策略布局，不投股票和可转债','持有7天免赎回费，申赎灵活']
};
export function broadcast(p:Product,c=p.code){
 const r=(field:string)=>rate(c,field);
 let labels=['近三月','近六月','近一年',c==='011109'?'近两年':'成立以来'];
 let fields=['a3','a6','a12',c==='011109'?'a24':'life'];
 let lines:string[];
 if(c==='017523'){
  fields=['e7','e1','e3','e36'];labels=['近一周','近一月','近三月','近三年'];
  lines=['弹性强：北交所30cm涨跌幅机制，成长行情启动时弹性更突出','成长足：聚焦专精特新，覆盖电力设备、电子等创新方向','韧性好：近期市场震荡中多次领涨抗跌','持有灵活：A/C类持有满7天0赎回费']
 }else if(c==='008256'){
  lines=['指数跟踪：紧跟中债1–5年国开行债券指数','持仓聚焦：主要配置国家开发银行发行的政策性金融债','波动回顾：近一年最大回撤'+r('dd')+'，同期年化收益'+r('a12'),'流动性：开放日可申赎，A类持有满30天免赎回费']
 }else{
  const [strategy,fee]=highlights[p.code];
  lines=['策略好：'+strategy,'收益表现：近一年年化收益'+r('a12')+'，'+(c==='011109'?'近两年年化收益'+r('a24'):'成立以来年化收益'+r('life')),'回撤表现：近一年最大回撤'+r('dd'),fee]
 }
 return {name:c==='013823'?p.poster+'C':p.poster,codes:c==='013823'?'C类 013823':['018665','022629','008256'].includes(c)?'A类 '+c:p.codes.replace(' · ','  '),daily:r('daily'),labels,values:fields.map(r),absolute:c==='017523',lines}
}
