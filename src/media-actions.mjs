// Separate browser interactions from catalogue construction; no popup is
// needed because every asset has a normal, keyboard-accessible media link.
export async function downloadRemote(anchor,event,status, {
 origin=location.origin, fetchFile=fetch, urls=URL, doc=document,
 defer=(fn,ms)=>setTimeout(fn,ms)
}={}){
 if(new URL(anchor.href).origin===origin)return; // Native download.
 event.preventDefault();
 status.textContent="Preparing download…";
 let objectUrl;
 try{
   const response=await fetchFile(anchor.href);
   if(!response.ok)throw Error("Media server refused download");
   objectUrl=urls.createObjectURL(await response.blob());
   const link=doc.createElement("a");
   link.href=objectUrl;link.download=anchor.dataset.download;
   doc.body.append(link);
   try{link.click();}finally{link.remove();}
   status.textContent="Download requested. If it does not start, use Open media.";
 }catch{
   status.textContent="Download unavailable. Use Open media and save the file manually.";
 }finally{
   // The browser owns the actual download; this is not a completion claim.
   if(objectUrl)defer(()=>urls.revokeObjectURL(objectUrl),1000);
 }
}

export function playPreview(node,format,slot,status){
 const report=message=>{if(slot.contains(node))status.textContent=message;};
 node.addEventListener("error",()=>report("Preview could not load. Use Open media in Downloads."),{once:true});
 if(format!=="mp4")return;
 node.muted=true;
 try{
   const playing=node.play();
   if(playing)playing.catch(()=>report("Preview could not start automatically. Use the video controls or Open media."));
 }catch{
   report("Preview could not start automatically. Use the video controls or Open media.");
 }
}
