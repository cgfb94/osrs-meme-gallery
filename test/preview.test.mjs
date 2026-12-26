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
 const get=path=>fetch("http://127.0.0.1:"+port+path,{signal:AbortSignal.timeout(2000)});
 const home=await get("/gallery/");
 assert.equal(home.headers.get("x-content-type-options"),"nosniff");
 assert.equal(await home.text(),"<h1>Gallery fixture</h1>");
 assert.equal((await get("/gallery/missing")).status,404);
 assert.equal((await get("/gallery/incomplete/")).status,404);
 assert.equal(await (await get("/gallery/meme/")).text(),"<h1>Meme fixture</h1>");
 assert.equal((await get("/other/")).status,404);
 if(hasSymlink)assert.equal((await get("/gallery/outside.txt")).status,404);
 assert.equal(await (await get("/gallery/")).text(),"<h1>Gallery fixture</h1>");
});
