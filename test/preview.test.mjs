import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";

const cwd=new URL("../",import.meta.url);

test("preview returns 404 for an incomplete route and keeps serving", {timeout:10000}, async t=>{
 const scratch=mkdtempSync(join(tmpdir(),"gallery-preview-"));
 const root=join(scratch,"site");
 mkdirSync(root);mkdirSync(join(root,"incomplete"));mkdirSync(join(root,"meme"));
 writeFileSync(join(root,"index.html"),"<h1>Gallery fixture</h1>");
 writeFileSync(join(root,"meme","index.html"),"<h1>Meme fixture</h1>");
 const bytes=Buffer.from([0,1,2,3,4,5,6,7,8,9]);
 writeFileSync(join(root,"synthetic.mp4"),bytes);
 writeFileSync(join(root,"empty.mp4"),Buffer.alloc(0));
 writeFileSync(join(scratch,"outside.txt"),"synthetic outside marker");
 let hasSymlink=true;
 try{symlinkSync(join(scratch,"outside.txt"),join(root,"outside.txt"),"file");}
 catch(e){if(process.platform!=="win32"||!["EPERM","EACCES","ENOSYS"].includes(e.code))throw e;hasSymlink=false;t.diagnostic("Windows symlink permission unavailable");}
 const child=spawn(process.execPath,["scripts/preview.mjs"],{cwd,env:{...process.env,GALLERY_OUT:root,PREVIEW_PREFIX:"/gallery",PORT:"0"},stdio:["ignore","pipe","pipe"]});
 const exited=once(child,"exit");
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill();await exited;rmSync(scratch,{recursive:true,force:true});});
 const [ready]=await Promise.race([once(child.stdout,"data"),exited.then(()=>{throw Error("Preview exited before ready");})]);
 const match=String(ready).match(/Local preview ready on port (\d+)/);
 assert.ok(match,"Preview must report its bound port");
 const port=Number(match[1]);
 const get=(path,options={})=>fetch("http://127.0.0.1:"+port+path,{...options,signal:AbortSignal.timeout(2000)});
 const home=await get("/gallery/");
 assert.equal(home.headers.get("x-content-type-options"),"nosniff");
 assert.equal(await home.text(),"<h1>Gallery fixture</h1>");
 assert.equal((await get("/gallery/missing")).status,404);
 assert.equal((await get("/gallery/incomplete/")).status,404);
 assert.equal(await (await get("/gallery/meme/")).text(),"<h1>Meme fixture</h1>");
 assert.equal((await get("/other/")).status,404);
 if(hasSymlink)assert.equal((await get("/gallery/outside.txt")).status,404);
 assert.equal(await (await get("/gallery/")).text(),"<h1>Gallery fixture</h1>");
 const media="/gallery/synthetic.mp4";
 const head=await get(media,{method:"HEAD",headers:{Range:"bytes=0-1"}});
 assert.equal(head.status,200);assert.equal(head.headers.get("content-length"),"10");
 assert.equal(head.headers.get("accept-ranges"),"bytes");assert.equal((await head.arrayBuffer()).byteLength,0);
 const full=await get(media);assert.equal(full.status,200);assert.equal(full.headers.get("content-length"),"10");assert.deepEqual(Buffer.from(await full.arrayBuffer()),bytes);
 for(const [range,start,end] of [["bytes=0-1",0,1],["bytes=7-",7,9],["bytes=-3",7,9],["bytes=8-99999999999999999999999",8,9],["bytes=-99",0,9]]){
   const response=await get(media,{headers:{Range:range}});
   assert.equal(response.status,206,range);assert.equal(response.headers.get("content-range"),`bytes ${start}-${end}/10`);
   assert.equal(response.headers.get("content-length"),String(end-start+1));assert.equal(response.headers.get("content-type"),"video/mp4");
   assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes.subarray(start,end+1));
 }
 for(const [path,range,size] of [[media,"bytes=10-",10],[media,"bytes=7-2",10],[media,"bytes=-0",10],[media,"bytes=999999999999999999999999-",10],["/gallery/empty.mp4","bytes=0-",0]]){
   const response=await get(path,{headers:{Range:range}});assert.equal(response.status,416,range);
   assert.equal(response.headers.get("content-range"),`bytes */${size}`);assert.equal((await response.arrayBuffer()).byteLength,0);
 }
 for(const range of ["bytes=0-1,4-5","bytes=oops","items=0-1"]){
   const response=await get(media,{headers:{Range:range}});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 }
 const conditional=await get(media,{headers:{Range:"bytes=0-1","If-Range":"some-validator"}});assert.equal(conditional.status,200);assert.deepEqual(Buffer.from(await conditional.arrayBuffer()),bytes);
 assert.equal((await get(media,{method:"POST"})).status,405);
 if(hasSymlink)assert.equal((await get("/gallery/outside.txt",{headers:{Range:"bytes=0-1"}})).status,404);
});
