import test from "node:test";
import assert from "node:assert/strict";
import {downloadRemote,playPreview} from "../src/media-actions.mjs";

function downloadFixture(){
 const status={textContent:""},calls=[],event={preventDefault(){calls.push("prevent")}};
 const anchor={href:"https://media.example.test/a.mp4",dataset:{download:"a.mp4"}};
 const link={click(){calls.push(["click",this.href,this.download]);},remove(){calls.push("remove")}};
 const env={origin:"https://gallery.example.test",fetchFile:async()=>({ok:true,blob:async()=>new Blob(["synthetic"])}),
   urls:{createObjectURL(){calls.push("blob");return "blob:synthetic";},revokeObjectURL(url){calls.push(["revoke",url]);}},
   doc:{createElement(){return link;},body:{append(){calls.push("append")}}},defer(fn){fn()}};
 return {status,calls,event,anchor,env};
}

test("same-origin downloads use native default; cross-origin success truthfully requests download",async()=>{
 let f=downloadFixture();f.anchor.href=f.env.origin+"/a.mp4";
 await downloadRemote(f.anchor,f.event,f.status,f.env);assert.deepEqual(f.calls,[]);
 f=downloadFixture();await downloadRemote(f.anchor,f.event,f.status,f.env);
 assert.deepEqual(f.calls,["prevent","blob","append",["click","blob:synthetic","a.mp4"],"remove",["revoke","blob:synthetic"]]);
 assert.match(f.status.textContent,/Download requested/);assert.match(f.status.textContent,/Open media/);
});

test("CORS and HTTP errors leave an explicit direct-link fallback, not an async popup",async()=>{
 for(const fetchFile of [async()=>{throw Error("CORS");},async()=>({ok:false})]){
   const f=downloadFixture();f.env.fetchFile=fetchFile;
   await downloadRemote(f.anchor,f.event,f.status,f.env);
   assert.deepEqual(f.calls,["prevent"]);assert.match(f.status.textContent,/Download unavailable.*Open media/);
 }
});

test("preview playback rejection and media errors are visible; stopped preview cannot overwrite status",async()=>{
 let active=true;const status={textContent:""};let onError;
 const node={addEventListener(type,fn){assert.equal(type,"error");onError=fn;},play(){return Promise.reject(Error("blocked"));}};
 const slot={contains(candidate){return active&&candidate===node;}};
 playPreview(node,"mp4",slot,status);await Promise.resolve();
 assert.equal(node.muted,true);assert.match(status.textContent,/could not start automatically/);onError();assert.match(status.textContent,/could not load/);
 status.textContent="Stopped";active=false;playPreview(node,"mp4",slot,status);await Promise.resolve();onError();assert.equal(status.textContent,"Stopped");
 active=true;playPreview(node,"gif",slot,status);onError();assert.match(status.textContent,/could not load/);
});
