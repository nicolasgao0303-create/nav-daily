import type {broadcast} from './report';
import {annual,pct,type Report} from './math';
const red='#bb0300',black='#080808',white='#fff';
function paper(w:number,h:number,scale:number){
 const el=document.createElement('canvas');el.width=w*scale;el.height=h*scale;
 const c=el.getContext('2d')!;c.scale(scale,scale);c.textBaseline='middle';
 function rect(x:number,y:number,width:number,height:number,color=white){c.fillStyle=color;c.fillRect(x,y,width,height)}
 function text(s:string,x:number,y:number,size:number,color=black,weight=500,center=true,max=w){
 c.fillStyle=color;c.textAlign=center?'center':'left';c.font=weight+' '+size+'px Arial,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Noto Sans CJK JP","Hiragino Sans GB",sans-serif';c.fillText(s,x,y,max)}
 rect(0,0,w,h);
 return {el,c,rect,text}
}
export function table(r:Pick<Report,"date"|"rows"|"nav">,title="南方晖元6个月持有债券A(011109)"){
 const fees=r.rows[0].length===7,w=fees?648:534,h=63+r.rows.length*17.5+17,{el,c,rect,text}=paper(w,h,Math.min(2,Math.floor(16000/h*100)/100));
 const lines=[0,108,177,250,325,414,534,...(fees?[648]:[])];
 rect(0,0,w,30,red);text(title+'业绩回顾',w/2,16,14,white,800);
 text('数据来源：iFinD',54,38,9);text('最新净值：'+r.nav.toFixed(4),217,38,9);text('截至日期：'+r.date.join('/'),429,38,9);
 rect(0,46,w,17,red);rect(0,63,325,h-80,'#fffef9');rect(325,63,w-325,h-80,'#fae4da');
 const mid=(i:number)=>(lines[i]+lines[i+1])/2;
 ['购入日期','申购净值','持有天数','当日涨跌幅','区间收益','折合年化（仅参考）',...(fees?['赎回费']:[])].forEach((s,i)=>text(s,mid(i),55,10,white,700));
 r.rows.forEach((row,j)=>row.forEach((s,i)=>text(s,mid(i),72+j*17.5,11.3,i<3?black:s.startsWith('-')&&s.length>1?'#787574':'#ac1117',i<3?500:700)));
 c.beginPath();const line=(x:number,y:number,x1:number,y1:number)=>{c.moveTo(x,y);c.lineTo(x1,y1)};
 for(const y of [0,30,46,h])line(0,y,w,y);
 for(let i=0;i<=r.rows.length;i++)line(0,63+17.5*i,w,63+17.5*i);
 lines.forEach((x,i)=>line(x,i===0||i===lines.length-1?0:i===1||i===4?30:46,x,i===0||i===6?h:h-17));
 c.lineWidth=.8;c.strokeStyle=black;c.stroke();
 text('过往业绩不代表未来表现，基金有风险，投资需谨慎。',w/2,h-8,7.5,black,700);
 return el
}
export function poster(r:Pick<Report,'date'> & Partial<Report>,custom?:ReturnType<typeof broadcast>){
 const {el,c,rect,text}=paper(1258,888,1);
 rect(0,0,1258,150,red);
 text((custom?.name||'南方晖元6个月债券')+' '+r.date[1]+'月'+r.date[2]+'日净值播报',629,46,45,white,800);
 text('产品代码：'+(custom?.codes||'A类 011109  C类 011110'),629,124,42,white,700);
 function chart(x:number,y:number){
 c.save();c.translate(x,y);c.strokeStyle=red;c.fillStyle=red;c.lineWidth=6;
 c.stroke(new Path2D('M0 0V72H72 M11 54L28 37L37 46L64 19'));c.fill(new Path2D('M53 18H72V37Z'));c.restore()}
 chart(373,182);text('今日涨跌幅：',473,226,43,black,700,false);text(custom?.daily??pct(r.daily!),754,226,42,red,700,false);
 (custom?.labels||['近三月','近六月','近一年','近两年']).forEach((label,i)=>{
 const x=122+i%2*534,y=299+Math.floor(i/2)*170;
 chart(x,y);text(label,x+93,y+17,43,black,700,false);
 text(custom?.absolute?'收益：':'年化回报：',x+93,y+80,42,black,700,false);
 text(custom?.values[i]??annual(r.rates![i]),x+328,y+80,42,red,700,false,192);
 });
 const rocket=new Path2D('M9 30 Q16 4 48 2 Q46 32 20 40Z M10 17Q0 20 0 32L7 30Z M32 39Q30 49 18 50L21 43Z M11 37L2 47L15 41Z');
 (custom?.lines||['策略好：债券打底权益增强的低波二级债策略，权益中枢5%','胜率高：收益稳步向上，成立以来正收益表现持续稳健','回撤好：近一年最大回撤'+pct(r.dd!),'持有6个月后0赎回费，中期理财好去处']).forEach((s,i)=>{
 const y=666+i*56;c.save();c.translate(129,y-24);c.fillStyle=red;c.fill(rocket);c.fillStyle=white;c.beginPath();c.arc(32,16,5,0,2*Math.PI);c.fill();c.restore();
 text(s,214,y,37,black,500,false,983)
 });
 return el
}
export function combined(images:HTMLCanvasElement[]){
 const w=1258;
 const height=Math.ceil(images.reduce((sum,img)=>sum+img.height*w/img.width,0));
 const {el,c}=paper(w,height,1);
 let y=0;for(const img of images){let h=img.height*w/img.width;c.drawImage(img,0,y,w,h);y+=h}return el
}
export const png=(canvas:HTMLCanvasElement)=>new Promise<Blob>((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('图片生成失败'))));
