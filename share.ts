async function copyText(text:string){
 try{await navigator.clipboard.writeText(text);return true}
 catch{return false}
}

export async function shareContent(ids:number[],copy:string,images:Blob[],titles:string[],textCount=1){
 // Start both operations within the same tap. Awaiting clipboard access first can lose user activation.
 const copied=ids.some(i=>i<textCount)?copyText(copy):false;
 const files=ids.filter(id=>id>=textCount).map((id,i)=>
   new File([images[id-textCount]],(i+1)+'-'+titles[id]+'.png',{type:'image/png'}));
 // Android browsers can accept single PNGs but reject a multi-file handoff.
 if(files.length>1&&navigator.share&&/Android/i.test(navigator.userAgent)){
   return {status:'separate' as const,copied:await copied}
 }
 const payload:ShareData=files.length?{files}:{text:copy};
 let status:'shared'|'cancelled'|'fallback'='fallback';
 try{
   if(navigator.share&&(!navigator.canShare||navigator.canShare(payload))){
     await navigator.share(payload);
     status='shared';
   }
 }catch(e){if((e as Error).name==='AbortError')status='cancelled'}
 return {status,copied:await copied};
}
