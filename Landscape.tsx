'use client'
import {useEffect,useRef} from 'react';
export default function Landscape(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
 const c=ref.current!.getContext('2d')!;c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,620,340);
 let seed=42;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const path=(d:string,color:string)=>{c.fillStyle=color;c.fill(new Path2D(d))};
 const sky=c.createLinearGradient(0,0,0,340);sky.addColorStop(0,'#fff');sky.addColorStop(.57,'#fff4e9');sky.addColorStop(1,'#fff');
 c.fillStyle=sky;c.fillRect(0,0,620,340);
 const sun=c.createLinearGradient(0,55,0,158);sun.addColorStop(0,'#ee5641');sun.addColorStop(1,'#ffc692');
 c.fillStyle=sun;c.beginPath();c.arc(389,109,51,0,Math.PI*2);c.fill();
 for(let i=0;i<60;i++){c.fillStyle='rgba(255,251,239,'+rand()*.56+')';c.fillRect(275+rand()*180,108+rand()*46,rand()*88,rand()*1.4)}
 function ridge(pts:number[],base:number,ink:string,depth:number){
 let rough=0;const heights=[];
 for(let i=0;i<=1240;i++){
 const x=i/2,u=x/620*(pts.length-1),j=Math.floor(u);rough=rough*.91+(rand()-.5)*2.3;
 heights.push(pts[j]+((pts[j+1]??pts[j])-pts[j])*(u-j)+rough+3*Math.sin(.09*x)+1.4*Math.sin(.28*x));
 }
 const fog=c.createLinearGradient(0,Math.min(...pts),0,base);fog.addColorStop(0,ink);fog.addColorStop(.55,ink+'af');fog.addColorStop(1,'#fff9f300');
 c.beginPath();c.moveTo(0,base);heights.forEach((v,i)=>c.lineTo(i/2,v));c.lineTo(620,base);c.fillStyle=fog;c.fill();
 for(let i=0;i<11000;i++){const idx=Math.floor(rand()*1240),x=idx/2,y=heights[idx]+Math.pow(rand(),2)*depth;if(y>base)continue;c.fillStyle=rand()>.6?'#ffeedb47':ink+'44';c.fillRect(x,y,rand()*1.6,rand()*2.3)}
 for(let i=0;i<350;i++){const idx=Math.floor(rand()*1240),x=idx/2,y=heights[idx],h=rand()*depth*.18;c.fillStyle=ink+'88';c.beginPath();c.moveTo(x,y-h);c.lineTo(x-h*.2,y+1);c.lineTo(x+h*.19,y+2);c.fill()}
 }
 ridge([193,183,146,164,153,147,109,132,125,158,139,122,148,132,102,119,78,109],218,'#efb394',41);
 ridge([177,159,177,142,166,148,179,155,177,181,153,165,143,136,95,111],222,'#ee9878',57);
 ridge([195,170,177,188,155,167,188,185,206,215,188,163,175,134,156,116],242,'#db7056',54);
 ridge([236,214,206,192,181,203,196,214,229,238,230,215,202,183,176,155],252,'#c44738',44);
 for(let i=0;i<1150;i++){let x=rand()*620,y=234+rand()*108;c.fillStyle='rgba(200,65,33,'+rand()*.18+')';c.fillRect(x,y,rand()*(y-228)*.41+2,.25+rand()*.72)}
 ridge([330,318,300,307,311,317,320,303,288,285,277,267,266,239,240,217,211,204],360,'#ad302a',68);
 for(let i=0;i<6;i++){c.save();c.translate([235,265,282,312,477,493][i],[104,92,104,79,61,52][i]);const size=[.72,1,.5,.66,.46,.64][i];c.scale(size,size);c.rotate(-.18);path('M-12 -4 Q-4 -4 0 1 Q5 -6 15 -5 Q6 -3 0 4 Q-3 0 -12 -4','#893529');c.restore()}
 c.translate(323,258);
 path('M-32 0 Q-10 3 29 -1 L21 5 H-22Z','#792a1c');
 path('M1 -50 Q-3 -29 -21 -6 L1 -5Z','#c93621');path('M4 -40 L6 -5 L19 -6Z','#ee8062');
 c.fillStyle='#813326';c.fillRect(1,-51,1,52);
 for(let i=0;i<21;i++){c.fillStyle='#cd523337';c.fillRect(-15+rand()*19,6+rand()*15,rand()*24,.7)}
 },[]);
 return <canvas aria-hidden="true" className="art" width="1240" height="680" ref={ref}/>
}
