import test from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawn} from "node:child_process";
import {once} from "node:events";
import {createHash} from "node:crypto";
import {fixture} from "../scripts/fixture.mjs";

const cwd=new URL("../",import.meta.url);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
function* files(root){
 for(const entry of readdirSync(root,{withFileTypes:true})){
  const path=join(root,entry.name);
  if(entry.isDirectory())yield* files(path);
  else yield path;
 }
}

test("withdrawal rebuild removes retired route and unique media keys while retaining shared media",{timeout:10000},async t=>{
 const scratch=mkdtempSync(join(tmpdir(),"gallery-withdrawal-"));
 let child, exited;
 t.after(async()=>{
  if(child&&child.exitCode===null&&child.signalCode===null)child.kill();
  if(exited)await exited;
  rmSync(scratch,{recursive:true,force:true});
 });
 const source=join(scratch,"source"), catalogue=fixture(source), media=join(source,"media");
 const retired=catalogue.collections[0].variants[0], sibling=catalogue.collections[0].variants[1];
 retired.id="synthetic-withdrawn-variant";
 retired.title="Synthetic withdrawn marker";
 const unique="withdrawn-only";
 mkdirSync(join(media,unique));
 copyFileSync(join(media,retired.poster),join(media,unique,"poster.png"));
 retired.poster=unique+"/poster.png";
 // Fixture assets are shared JS objects until cloned. Give just this variant
 // a private object key without changing the sibling's references.
 retired.assets=structuredClone(retired.assets);
 const movie=retired.assets.find(a=>a.format==="mp4");
 copyFileSync(join(media,movie.objectKey),join(media,unique,"loop.mp4"));
 movie.objectKey=unique+"/loop.mp4";
 const shared=sibling.assets.find(a=>a.format==="gif");
 const route="meme/"+catalogue.collections[0].id+"/"+retired.id+"/";
 function build(name,c){
  const manifest=join(scratch,name+".json"), stage=join(scratch,name+"-stage"), out=join(scratch,name+"-site");
  // These are synthetic test assertions only, never real rights approval.
  writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:c.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:c}));
  execFileSync(process.execPath,["scripts/stage.mjs",manifest,media,stage,"--write"],{cwd});
  const result=execFileSync(process.execPath,["scripts/build.mjs"],{cwd,encoding:"utf8",env:{...process.env,
   GALLERY_CATALOGUE:join(stage,"catalogue.json"),GALLERY_MEDIA_ROOT:join(stage,"media"),GALLERY_OUT:out,
   GALLERY_STAGE_RECEIPT:join(stage,"staging-receipt.json"),SITE_URL:"https://example.org/gallery/"}});
  assert.match(result,/local staging receipt matched/);
  return {stage,out};
 }
 const original=build("original",catalogue);
 assert.ok(existsSync(join(original.out,route,"index.html")));
 assert.match(readFileSync(join(original.out,route,"index.html"),"utf8"),/https:\/\/example.org\/gallery\/media\/withdrawn-only\/poster.png/);
 assert.ok(existsSync(join(original.out,"media",movie.objectKey)));
 const revised=structuredClone(catalogue);
 revised.collections[0].variants.shift();
 const replacement=build("replacement",revised);
 // Old output/private input remain undisturbed. Fresh build must not leak
 // retired variant via embedded JSON, global catalogue, links or sitemap.
 assert.ok(existsSync(join(original.out,route,"index.html")));
 assert.ok(existsSync(join(media,movie.objectKey)));
 assert.ok(!existsSync(join(replacement.out,route)));
 assert.ok(!existsSync(join(replacement.stage,"media",unique)));
 assert.ok(!existsSync(join(replacement.out,"media",unique)));
 for(const path of files(replacement.out)){
  if(!/\.(html|json|xml)$/.test(path))continue;
  const content=readFileSync(path,"utf8");
  assert.ok(!content.includes(retired.id)&&!content.includes(retired.title)&&!content.includes(unique),path);
 }
 const live=join(replacement.out,"media",shared.objectKey);
 assert.equal(hash(readFileSync(live)),shared.sha256);
 child=spawn(process.execPath,["scripts/preview.mjs"],{cwd,env:{...process.env,GALLERY_OUT:replacement.out,PREVIEW_PREFIX:"/gallery",PORT:"0"},stdio:["ignore","pipe","pipe"]});
 exited=once(child,"exit");
 const [ready]=await Promise.race([once(child.stdout,"data"),exited.then(()=>{throw Error("Preview exited before ready");})]);
 const port=String(ready).match(/Local preview ready on port (\d+)/)?.[1];
 assert.ok(port);
 const get=path=>fetch("http://127.0.0.1:"+port+"/gallery/"+path,{signal:AbortSignal.timeout(2000)});
 for(const path of [route,"media/"+retired.poster,"media/"+movie.objectKey])assert.equal((await get(path)).status,404,path);
 const siblingPage=await get("meme/"+catalogue.collections[0].id+"/"+sibling.id+"/");
 assert.equal(siblingPage.status,200);
 const stillLive=await get("media/"+shared.objectKey);
 assert.equal(stillLive.status,200);
 assert.equal(hash(Buffer.from(await stillLive.arrayBuffer())),shared.sha256);
});
