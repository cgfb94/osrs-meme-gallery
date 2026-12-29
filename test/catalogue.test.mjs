import test from "node:test";import assert from "node:assert/strict";import {readFileSync,mkdtempSync,rmSync,writeFileSync,existsSync,cpSync,appendFileSync,symlinkSync,unlinkSync} from "node:fs";import {tmpdir} from "node:os";import {join} from "node:path";import {execFileSync} from "node:child_process";
import {search,validate,mediaUrl} from "../src/catalogue.mjs";
import {createHash} from "node:crypto";
import {collectMedia,copyVerified,mediaRoot} from "../scripts/media-integrity.mjs";
const cwd=new URL("../",import.meta.url);const temp=mkdtempSync(join(tmpdir(),"gallery-test-"));const out=join(temp,"out");
execFileSync(process.execPath,["scripts/build.mjs"],{cwd,env:{...process.env,GALLERY_OUT:out,SITE_URL:"https://example.github.io/osrs-meme-gallery/"}});
const c=JSON.parse(readFileSync(join(out,"catalogue.json")));
test("search aliases, mixed words, format and mode",()=>{assert.equal(search(c,{q:"GUTHAN funeral",format:"gif"}).length,1);assert.equal(search(c,{q:"ironman",mode:"Ironman"}).length,1);assert.equal(search(c,{transparent:true}).length,0);assert.equal(search(c,{captioned:true}).length,0)});
test("schema rejects duplicate ids, path traversal, missing checksums",()=>{let v=structuredClone(c);v.collections.push(v.collections[0]);assert.throws(()=>validate(v));v=structuredClone(c);v.collections[0].variants[0].assets[0].objectKey="../bad.png";assert.throws(()=>validate(v));v=structuredClone(c);delete v.collections[0].variants[0].assets[0].sha256;assert.throws(()=>validate(v))});
test("media relocation without frontend changes",()=>{assert.equal(mediaUrl("./media/","a/b.png","../../../"),"../../../media/a/b.png");assert.equal(mediaUrl("https://media.example.org/","a/b.png"),"https://media.example.org/a/b.png");assert.throws(()=>mediaUrl("./media/","../x.png"))});
test("static deep route and open graph at project path",()=>{const html=readFileSync(join(out,"meme/coffin-dance/barrows-brothers/index.html"),"utf8");assert.match(html,/Brocrag/);assert.match(html,/\.\.\/\.\.\/\.\.\/src\/app\.mjs/);assert.match(html,/https:\/\/example.github.io\/osrs-meme-gallery\/media\/demo\/poster.png/);assert.match(html,/data-play=/);assert.match(html,/aria-pressed="false"/);assert.match(html,/href="[^"]+" target="_blank" rel="noopener noreferrer" data-open-media aria-label="Open [^"]+ media \(new tab\)">Open media<\/a>/);assert.ok(existsSync(join(out,"src/media-actions.mjs")));assert.ok(existsSync(join(out,"sitemap.xml")));const home=readFileSync(join(out,"index.html"),"utf8");assert.doesNotMatch(home,/<video/);assert.match(home,/loading="lazy"/)});
test("manifest stage requires explicit approval and preserves bytes",()=>{const m={publicationApproved:true,selected:c.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:c};const path=join(temp,"manifest.json"),dest=join(temp,"stage");writeFileSync(path,JSON.stringify(m));const args=["scripts/stage.mjs",path,join(out,"media"),dest];execFileSync(process.execPath,args,{cwd});assert.ok(!existsSync(dest));execFileSync(process.execPath,[...args,"--write"],{cwd});assert.ok(existsSync(join(dest,"media/demo/loop.mp4")));m.publicationApproved=false;writeFileSync(path,JSON.stringify(m));assert.throws(()=>execFileSync(process.execPath,args,{cwd,stdio:"pipe"}));});
test("about and copyright pages are separate; synthetic pages do not claim Jagex provenance",()=>{
 const about=readFileSync(join(out,"about/index.html"),"utf8"), copyright=readFileSync(join(out,"copyright/index.html"),"utf8");
 assert.match(about,/custom Meme Kit/);assert.match(about,/plan to open source/);
 assert.match(copyright,/github.com\/cgfb94\/osrs-meme-gallery\/issues/);assert.match(copyright,/Issues are public/);assert.match(copyright,/dedicated private contact has not yet been configured/);
 assert.doesNotMatch(readFileSync(join(out,"index.html"),"utf8"),/class="rights-notice"/);
});
test("simulated game-derived catalogue generates policy attribution per media page, escaped collection credits, and contact",()=>{
 const demo=structuredClone(c);demo.synthetic=false;demo.collections[0].gameDerived=true;demo.collections[0].credits={originalMeme:"Example <script>alert(1)</script>",creator:"Synthetic reference",source:"Example source",sourceUrl:"https://example.org/source",gameAttribution:"Simulated test only",thirdPartyLicences:["Not a real media licence"],restrictions:["No circulation"],productionCredits:["Test credit"]};
 demo.collections[0].variants[0].attribution=["Variant artist <credit>"];
 const f=join(temp,"simulated-catalogue.json"), dest=join(temp,"rights-test");writeFileSync(f,JSON.stringify(demo));
 execFileSync(process.execPath,["scripts/build.mjs"],{cwd,env:{...process.env,GALLERY_CATALOGUE:f,GALLERY_MEDIA_ROOT:join(out,"media"),GALLERY_OUT:dest,COPYRIGHT_CONTACT_URL:"https://example.org/private-form"}});
 const notice="Created using intellectual property belonging to Jagex Limited under the terms of Jagex's Fan Content Policy. This content is not endorsed by or affiliated with Jagex.";
 for(const path of ["index.html","meme/coffin-dance/index.html","meme/coffin-dance/barrows-brothers/index.html","meme/coffin-dance/assorted-ironmen/index.html","meme/confused-travolta/index.html","meme/confused-travolta/questioning/index.html"]){
 const text=readFileSync(join(dest,path),"utf8");assert.ok(text.includes(notice),path);assert.match(text,/class="rights-notice"/);
 }
 const detail=readFileSync(join(dest,"meme/coffin-dance/barrows-brothers/index.html"),"utf8");assert.match(detail,/Example &lt;script&gt;/);assert.match(detail,/Variant artist &lt;credit&gt;/);assert.doesNotMatch(detail,/<script>alert\(1\)<\/script>/);assert.match(detail,/https:\/\/example.org\/source/);
 assert.match(readFileSync(join(dest,"copyright/index.html"),"utf8"),/https:\/\/example.org\/private-form/);
 for(const unsafe of ["javascript:alert(1)","https://user:pass@example.org/","file:///tmp/private","/local"]){const bad=structuredClone(demo);bad.collections[0].credits.sourceUrl=unsafe;assert.throws(()=>validate(bad));}
 const bad=structuredClone(demo);bad.collections[0].credits.privatePath="/private/path";assert.throws(()=>validate(bad));const manifest=join(temp,"simulated-rights-manifest.json");const m={publicationApproved:true,selected:demo.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:demo};writeFileSync(manifest,JSON.stringify(m));const args=["scripts/stage.mjs",manifest,join(out,"media"),join(temp,"rights-stage")];assert.throws(()=>execFileSync(process.execPath,args,{cwd,stdio:"pipe"}));m.rightsReviewed=true;writeFileSync(manifest,JSON.stringify(m));execFileSync(process.execPath,args,{cwd});
});

test("schema rejects coerced or missing IDs, impossible dates and non-boolean flags",()=>{
 const changes=[
  x=>delete x.collections[0].id,
  x=>x.collections[0].id=123,
  x=>delete x.collections[0].variants[0].id,
  x=>x.collections[0].variants[0].assets[0].id=10,
  x=>x.collections[0].variants[0].published="2026-02-30",
  x=>x.collections[0].variants[0].featured="false",
  x=>x.collections[0].variants[0].posterUrl=false
 ];
 for(const change of changes){const x=structuredClone(c);change(x);assert.throws(()=>validate(x));}
});
test("build refuses tampered or escaping input media and pre-existing output",t=>{
 const source=join(temp,"tamper-build-media");cpSync(join(out,"media"),source,{recursive:true});
 const key=c.collections[0].variants[0].assets[0].objectKey;
 appendFileSync(join(source,key),"unverified-byte-change");
 const badOut=join(temp,"tamper-build");
 const opts={cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:join(out,"catalogue.json"),GALLERY_MEDIA_ROOT:source,GALLERY_OUT:badOut}};
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],opts),/Integrity mismatch/);assert.ok(!existsSync(badOut));
 const symlinkRoot=join(temp,"symlink-build-media");cpSync(join(out,"media"),symlinkRoot,{recursive:true});
 const poster=c.collections[0].variants[0].poster;
 unlinkSync(join(symlinkRoot,poster));
 let linked=true;try{symlinkSync(join(out,"media",poster),join(symlinkRoot,poster),"file");}catch(e){if(process.platform!=="win32"||!["EPERM","EACCES","ENOSYS"].includes(e.code))throw e;linked=false;t.diagnostic("File symlink test requires Windows permission; other cases still run");}
 if(linked){assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{...opts,env:{...opts.env,GALLERY_MEDIA_ROOT:symlinkRoot}}),/outside media root/);assert.ok(!existsSync(badOut));}
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_OUT:out}}),/Output directory must be new/);
});
test("stage refuses symlink output parents inside input and dry run returns exact file records",()=>{
 const manifest=join(temp,"safe-stage-manifest.json");writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:c.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:c}));
 const source=join(out,"media"), alias=join(temp,"inside-media-link");symlinkSync(source,alias,process.platform==="win32"?"junction":"dir");
 assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",manifest,source,join(alias,"nested"),"--write"],{cwd,stdio:"pipe"}),/outside private media root/);
 assert.ok(!existsSync(join(source,"nested")));
 const stage=join(temp,"verified-stage");const args=["scripts/stage.mjs",manifest,source,stage];
 const dry=JSON.parse(execFileSync(process.execPath,args,{cwd,encoding:"utf8"}));assert.ok(dry.dryRun);assert.ok(!existsSync(stage));assert.ok(dry.fileRecords.every(r=>r.bytes>0&&/^[a-f0-9]{64}$/.test(r.sha256)));
 execFileSync(process.execPath,[...args,"--write"],{cwd});
 const receipt=JSON.parse(readFileSync(join(stage,"staging-receipt.json"),"utf8"));
 assert.deepEqual(receipt.fileRecords,dry.fileRecords);
 const opts={cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:join(stage,"catalogue.json"),GALLERY_MEDIA_ROOT:join(stage,"media"),GALLERY_OUT:join(temp,"verified-build")}};
 assert.match(execFileSync(process.execPath,["scripts/build.mjs"],{...opts,encoding:"utf8"}),/staging receipt matched/);
 const poster=c.collections[0].variants[0].poster;appendFileSync(join(stage,"media",poster),"changed poster");
 const bad=join(temp,"poster-changed");
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{...opts,env:{...opts.env,GALLERY_OUT:bad}}),/Staging receipt does not match|Integrity mismatch/);assert.ok(!existsSync(bad));
});


test("streamed proof copies multi-chunk bytes and catches change after preflight",async()=>{
 const source=join(temp,"large-byte-fixture");cpSync(join(out,"media"),source,{recursive:true});
 const demo=structuredClone(c),asset=demo.collections[0].variants[0].assets.find(a=>a.format==="gif"),key=asset.objectKey;
 // Extend the real synthetic GIF with a large comment extension before
 // its trailer; the output crosses multiple stream chunks.
 const original=readFileSync(join(source,key));assert.equal(original.at(-1),0x3b);
 const blocks=Array.from({length:900},(_,i)=>Buffer.concat([Buffer.from([250]),Buffer.alloc(250,i%251)]));
 const bytes=Buffer.concat([original.subarray(0,-1),Buffer.from([0x21,0xfe]),...blocks,Buffer.from([0,0x3b])]);
 writeFileSync(join(source,key),bytes);
 for(const {v} of demo.collections.flatMap(g=>g.variants.map(v=>({g,v}))))for(const a of v.assets)if(a.objectKey===key){a.bytes=bytes.length;a.sha256=createHash("sha256").update(bytes).digest("hex");}
 const root=mediaRoot(source),records=await collectMedia(demo,root),dest=join(temp,"stream-copy");
 assert.equal(records.get(key).bytes,bytes.length);
 await copyVerified(records,root,dest);
 assert.deepEqual(readFileSync(join(dest,key)),bytes);
 appendFileSync(join(source,key),"changed after preflight");
 await assert.rejects(copyVerified(records,root,join(temp,"stream-rejected")),/Integrity mismatch/);
});

test("local relocated media directory matches generated URLs",()=>{
 const demo=structuredClone(c);demo.mediaBaseUrl="./public/derivatives/";
 const f=join(temp,"relocated-local.json"),dest=join(temp,"relocated-local");writeFileSync(f,JSON.stringify(demo));
 execFileSync(process.execPath,["scripts/build.mjs"],{cwd,env:{...process.env,GALLERY_CATALOGUE:f,GALLERY_MEDIA_ROOT:join(out,"media"),GALLERY_OUT:dest}});
 const v=demo.collections[0].variants[0],key=v.poster;
 assert.ok(existsSync(join(dest,"public/derivatives",key)));
 assert.ok(!existsSync(join(dest,"media",key)));
 assert.match(readFileSync(join(dest,"index.html"),"utf8"),/public\/derivatives\//);
});
test("remote media delivery is not verified by local staging and does not duplicate bytes",()=>{
 const f=join(temp,"remote-delivery.json"),dest=join(temp,"remote-delivery");writeFileSync(f,JSON.stringify(c));
 const log=execFileSync(process.execPath,["scripts/build.mjs"],{cwd,encoding:"utf8",env:{...process.env,GALLERY_CATALOGUE:f,GALLERY_MEDIA_ROOT:join(out,"media"),MEDIA_BASE:"https://media.example.org/",GALLERY_OUT:dest}});
 assert.match(log,/remote media bytes not verified/);
 assert.ok(!existsSync(join(dest,"media")));
 assert.match(readFileSync(join(dest,"index.html"),"utf8"),/https:\/\/media.example.org\//);
});
test("explicit staging receipt cannot be silently ignored on a remote or fixture build",()=>{
 const manifest=join(temp,"explicit-receipt-manifest.json"),stage=join(temp,"explicit-receipt-stage");
 writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:c.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:c}));
 execFileSync(process.execPath,["scripts/stage.mjs",manifest,join(out,"media"),stage,"--write"],{cwd});
 const receipt=join(stage,"staging-receipt.json"),catalogue=join(stage,"catalogue.json"),source=join(stage,"media");
 const env={...process.env,GALLERY_CATALOGUE:catalogue,GALLERY_MEDIA_ROOT:"",GALLERY_STAGE_RECEIPT:receipt,MEDIA_BASE:"https://media.example.org/"};
 for(const [name,changes] of [["remote-without-root",{}],["fixture-with-receipt",{GALLERY_CATALOGUE:"",GALLERY_MEDIA_ROOT:source}]]){
   const dest=join(temp,name);
   assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...env,...changes,GALLERY_OUT:dest}}),/GALLERY_STAGE_RECEIPT requires GALLERY_CATALOGUE and GALLERY_MEDIA_ROOT/);
   assert.ok(!existsSync(dest));
 }
 const unchecked=join(temp,"remote-without-receipt");
 const log=execFileSync(process.execPath,["scripts/build.mjs"],{cwd,encoding:"utf8",env:{...env,GALLERY_STAGE_RECEIPT:"",GALLERY_OUT:unchecked}});
 assert.match(log,/remote media bytes not verified/);assert.doesNotMatch(log,/staging receipt matched/);
 const checked=join(temp,"remote-with-explicit-receipt");
 const checkedLog=execFileSync(process.execPath,["scripts/build.mjs"],{cwd,encoding:"utf8",env:{...env,GALLERY_MEDIA_ROOT:source,GALLERY_OUT:checked}});
 assert.match(checkedLog,/local staging receipt matched; remote media bytes not verified/);
 assert.ok(!existsSync(join(checked,"media")));
});
test("mixed delivery copies only locally referenced files and validates reserved paths",()=>{
 const demo=structuredClone(c);const key=demo.collections[0].variants[0].assets.find(a=>a.format==="gif").objectKey;
 for(const g of demo.collections)for(const v of g.variants){
   for(const a of v.assets)if(a.objectKey===key)a.url="https://media.example.org/"+key;
   if(v.poster===key)v.posterUrl="https://media.example.org/"+key;
 }
 const f=join(temp,"mixed-delivery.json"),dest=join(temp,"mixed-delivery");writeFileSync(f,JSON.stringify(demo));
 const log=execFileSync(process.execPath,["scripts/build.mjs"],{cwd,encoding:"utf8",env:{...process.env,GALLERY_CATALOGUE:f,GALLERY_MEDIA_ROOT:join(out,"media"),GALLERY_OUT:dest}});
 assert.match(log,/remote media bytes not verified/);
 assert.ok(!existsSync(join(dest,"media",key)));
 const first=demo.collections[0].variants[0].assets.find(a=>a.objectKey!==key);
 assert.ok(existsSync(join(dest,"media",first.objectKey)));
 for(const base of ["./src/","./meme/nested/","./about/","./Src./","./catalogue.json/","./con/"]){const x=structuredClone(c);x.mediaBaseUrl=base;assert.throws(()=>validate(x));}
 for(const key of ["a/con.png","a/b./c.png","a/aux.png"]){const x=structuredClone(c);x.collections[0].variants[0].assets[0].objectKey=key;assert.throws(()=>validate(x));}
 const x=structuredClone(c);x.collections[0].id="nul";assert.throws(()=>validate(x));
});
test("synthetic fixture follows alternate local base",()=>{
 const dest=join(temp,"alternate-fixture");
 execFileSync(process.execPath,["scripts/build.mjs"],{cwd,env:{...process.env,MEDIA_BASE:"./public/derivatives/",GALLERY_OUT:dest}});
 const fixture=JSON.parse(readFileSync(join(dest,"catalogue.json")));
 assert.ok(existsSync(join(dest,"public/derivatives",fixture.collections[0].variants[0].poster)));
});
test("private metadata paths and credential-bearing URLs are rejected before publication staging",()=>{
 const changes=[
  x=>x.collections[0].variants[0].provenance=["/home/example/private-output.png"],
  x=>x.collections[0].variants[0].provenance=["Source: renders/tasks/example/production/file.png"],
  x=>x.collections[0].variants[0].description="Private path C:\\Users\\example\\render.png",
  x=>x.collections[0].credits={source:"file:///private/source.png"},
  x=>x.collections[0].variants[0].posterUrl="https://example.org/poster.png?X-Amz-Signature=test",
  x=>x.collections[0].variants[0].assets[0].url="https://example.org/image.png?access_token=test",
  x=>x.collections[0].credits={sourceUrl:"https://example.org/reference#access_token=test"}
 ];
 for(const change of changes){const x=structuredClone(c);change(x);assert.throws(()=>validate(x));}
 const privateCatalogue=structuredClone(c);changes[0](privateCatalogue);
 const manifest=join(temp,"privacy-unsafe-manifest.json"),stage=join(temp,"privacy-unsafe-stage");
 writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:privateCatalogue.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:privateCatalogue}));
 assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",manifest,join(out,"media"),stage,"--write"],{cwd,stdio:"pipe"}),/Private-looking path/);
 assert.ok(!existsSync(stage));
 const badCatalogue=join(temp,"privacy-bad-catalogue.json"),dest=join(temp,"privacy-bad-build");
 writeFileSync(badCatalogue,JSON.stringify(privateCatalogue));
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:badCatalogue,GALLERY_MEDIA_ROOT:join(out,"media"),GALLERY_OUT:dest}}),/Private-looking path/);
 assert.ok(!existsSync(dest));
 const x=structuredClone(c);x.collections[0].credits={sourceUrl:"https://example.org/watch?v=example#reference"};
 x.collections[0].variants[0].provenance=["Rendered locally using approved source models"];
 x.collections[0].variants[0].assets[0].url="https://example.org/media.png?v=1";
 assert.doesNotThrow(()=>validate(x));
});

test("catalogue rejects contradictory source and remote delivery identities before build",()=>{
 const inconsistent=structuredClone(c);
 const first=inconsistent.collections[0].variants[0].assets[0];
 const again=inconsistent.collections[0].variants[1].assets.find(a=>a.objectKey===first.objectKey);
 assert.ok(again,"fixture must deliberately reuse a media object");
 again.sha256="f".repeat(64);
 assert.throws(()=>validate(inconsistent),/Conflicting media identity/);
 const remote=structuredClone(c);remote.mediaBaseUrl="https://media.example.org/";
 const one=remote.collections[0].variants[0].assets[0], two=remote.collections[0].variants[0].assets[1];
 one.url="https://media.example.org/shared-content#first";
 two.url="https://MEDIA.example.org/shared-content#second";
 assert.notEqual(one.sha256,two.sha256);
 assert.throws(()=>validate(remote),/Conflicting delivery identity/);
 const f=join(temp,"conflicting-remote.json"),dest=join(temp,"conflicting-remote");
 writeFileSync(f,JSON.stringify(remote));
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:f,GALLERY_MEDIA_ROOT:"",GALLERY_OUT:dest}}),/Conflicting delivery identity/);
 assert.ok(!existsSync(dest));
});
test("portable keys reject case aliases and file/directory conflicts, permit exact reuse",()=>{
 assert.doesNotThrow(()=>validate(structuredClone(c)));
 const cases=[
  ["demo/PostEr.png","demo/poster.png"],
  ["demo/poster.png/child.gif","demo/poster.png"],
 ];
 for(const [bad,good] of cases){
  const x=structuredClone(c);
  const asset=x.collections[0].variants[0].assets.find(a=>a.format===bad.split(".").at(-1));
  assert.ok(asset);
  x.collections[0].variants[0].poster=good;asset.objectKey=bad;
  assert.throws(()=>validate(x),/Conflicting portable media paths/);
 }
});

test("locally proved poster bytes cannot contradict a shared remote asset delivery",async()=>{
 const x=structuredClone(c), v=x.collections[0].variants[0], asset=v.assets.find(a=>a.format==="png");
 const source=join(temp,"poster-delivery-proof");cpSync(join(out,"media"),source,{recursive:true});
 v.poster="demo/other-poster.png";
 writeFileSync(join(source,v.poster),Buffer.concat([readFileSync(join(source,asset.objectKey)),Buffer.from("synthetic distinct bytes for identity check only")]));
 v.posterUrl="https://media.example.org/reused.png#poster";
 asset.url="https://media.example.org/reused.png#asset";
 assert.doesNotThrow(()=>validate(x),"poster lacks declared checksum until local proof");
 await assert.rejects(collectMedia(x,mediaRoot(source)),/Conflicting delivery identity/);
 const manifest=join(temp,"poster-delivery-manifest.json"),stage=join(temp,"poster-delivery-stage");
 writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:x.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:x}));
 assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",manifest,source,stage,"--write"],{cwd,stdio:"pipe"}),/Conflicting delivery identity/);
 assert.ok(!existsSync(stage));
});
test("untyped posters cannot stage arbitrary static-site files",()=>{
 const source=join(temp,"poster-type-media");cpSync(join(out,"media"),source,{recursive:true});
 const demo=structuredClone(c), v=demo.collections[0].variants[0];
 // A mistaken poster path must not cause an HTML/JSON/script file to be
 // copied into the final media tree merely because it can be hashed.
 v.poster="demo/private-note.html";
 writeFileSync(join(source,v.poster),"<html>synthetic non-media fixture</html>");
 const path=join(temp,"poster-type-manifest.json"), stage=join(temp,"poster-type-stage");
 writeFileSync(path,JSON.stringify({publicationApproved:true,selected:demo.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:demo}));
 assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",path,source,stage,"--write"],{cwd,stdio:"pipe"}),/Poster must use a supported static image extension/);
 assert.ok(!existsSync(stage));
 for(const key of ["demo/private.json","demo/active.svg","demo/script.mjs","demo/loop.mp4","demo/loop.gif"]){
   v.poster=key;assert.throws(()=>validate(demo),/Poster must use a supported static image extension/);
 }
 for(const key of ["demo/still.png","demo/still.jpeg","demo/still.jpg","demo/still.webp"]){
   v.poster=key;assert.doesNotThrow(()=>validate(demo));
 }
});
test("local stage and build reject a renamed non-image poster before copying",()=>{
 const source=join(temp,"poster-signature-media");cpSync(join(out,"media"),source,{recursive:true});
 const demo=structuredClone(c),v=demo.collections[0].variants[0];
 v.poster="demo/renamed-private-note.png";
 writeFileSync(join(source,v.poster),"<html>not an image; synthetic confidential note</html>");
 const manifest=join(temp,"poster-signature-manifest.json"),stage=join(temp,"poster-signature-stage");
 writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:demo.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:demo}));
 assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",manifest,source,stage,"--write"],{cwd,stdio:"pipe"}),/Static image signature mismatch/);
 assert.ok(!existsSync(stage));
 const path=join(temp,"poster-signature-catalogue.json"),dest=join(temp,"poster-signature-build");
 writeFileSync(path,JSON.stringify(demo));
 assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:path,GALLERY_MEDIA_ROOT:source,GALLERY_OUT:dest}}),/Static image signature mismatch/);
 assert.ok(!existsSync(dest));
});
test("local static signature preflight supports JPEG and WebP and rejects a wrong extension",async()=>{
 const source=join(temp,"alternate-static-media");cpSync(join(out,"media"),source,{recursive:true});
 const demo=structuredClone(c),v=demo.collections[0].variants[0],root=mediaRoot(source);
 // Real 2×2 single-colour synthetic image encodings, no game assets.
 for(const [ext,encoded] of [
  ["jpeg","/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDhaKKK7ziP/9k="],
  ["webp","UklGRjIAAABXRUJQVlA4ICYAAACQAQCdASoCAAIAAUAmJQBOl0AAjNAA/vUnX27F26rfXwBTxIAAAA=="]
 ]){
  v.poster="demo/alternate."+ext;
  const bytes=Buffer.from(encoded,"base64");writeFileSync(join(source,v.poster),bytes);
  const records=await collectMedia(demo,root);
  assert.equal(records.get(v.poster).sha256,createHash("sha256").update(bytes).digest("hex"));
  v.poster="demo/alternate.png";writeFileSync(join(source,v.poster),bytes);
  await assert.rejects(collectMedia(demo,root),/Static image signature mismatch/);
 }
});
test("local timed media staging and building reject correctly hashed non-media and malformed headers",async()=>{
 const source=join(temp,"timed-signature-media");cpSync(join(out,"media"),source,{recursive:true});
 const demo=structuredClone(c), root=mediaRoot(source);
 const validGif=readFileSync(join(out,"media/demo/loop.gif"));
 const validMp4=readFileSync(join(out,"media/demo/loop.mp4"));
 const invalidMp4=Buffer.from(validMp4);invalidMp4.writeUInt32BE(0xffffffff,0);
 const zeroGif=Buffer.from(validGif);zeroGif.writeUInt16LE(0,6);
 const invalidGif=Buffer.from(validGif);invalidGif[0]|=0x80;
 const misalignedMp4=Buffer.from(validMp4);misalignedMp4.writeUInt32BE(31,0);
 const extendedHeader=Buffer.alloc(16);extendedHeader.writeUInt32BE(1,0);extendedHeader.write("ftyp",4);
 extendedHeader.writeBigUInt64BE(BigInt(validMp4.readUInt32BE(0)+8),8);
 // Header-only extension test: this is not proof of movie/sample offsets.
 const extendedMp4=Buffer.concat([extendedHeader,validMp4.subarray(8)]);
 const invalidExtended=Buffer.from(extendedMp4);invalidExtended.writeBigUInt64BE(2n**63n,8);
 function replace(format,bytes){
  const key=demo.collections[0].variants[0].assets.find(a=>a.format===format).objectKey;
  writeFileSync(join(source,key),bytes);
  for(const g of demo.collections)for(const v of g.variants)for(const a of v.assets)if(a.objectKey===key){
   a.bytes=bytes.length;a.sha256=createHash("sha256").update(bytes).digest("hex");
  }
 }
 assert.ok(await collectMedia(demo,root));
 replace("mp4",extendedMp4);assert.ok(await collectMedia(demo,root));
 for(const [index,[format,bytes]] of [
  ["gif",Buffer.from("synthetic private note, not media")],
  ["mp4",Buffer.from("synthetic private note, not media")],
  ["gif",validMp4],["mp4",validGif],
  ["gif",validGif.subarray(0,6)],["gif",zeroGif],["gif",invalidGif],
  ["mp4",validMp4.subarray(0,12)],["mp4",invalidMp4],
  ["mp4",validMp4.subarray(0,32)],["mp4",misalignedMp4],["mp4",invalidExtended]
 ].entries()){
  replace("gif",validGif);replace("mp4",validMp4);replace(format,bytes);
  const manifest=join(temp,"timed-signature-"+index+".json"),stage=join(temp,"timed-stage-"+index);
  writeFileSync(manifest,JSON.stringify({publicationApproved:true,selected:demo.collections.flatMap(g=>g.variants.map(v=>g.id+"/"+v.id)),catalogue:demo}));
  assert.throws(()=>execFileSync(process.execPath,["scripts/stage.mjs",manifest,source,stage,"--write"],{cwd,stdio:"pipe"}),/Timed media signature mismatch/);
  assert.ok(!existsSync(stage));
  const catalogue=join(temp,"timed-catalogue-"+index+".json"),dest=join(temp,"timed-build-"+index);
  writeFileSync(catalogue,JSON.stringify(demo));
  assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_CATALOGUE:catalogue,GALLERY_MEDIA_ROOT:source,GALLERY_OUT:dest}}),/Timed media signature mismatch/);
  assert.ok(!existsSync(dest));
 }
});

test("private and localhost endpoints cannot enter remote public metadata",()=>{
 const bad=["localhost","localhost.","a.localhost","127.1","0x7f000001","0.0.0.0",
  "10.1.2.3","100.64.0.1","169.254.169.254","172.16.0.1","172.31.0.1","192.168.0.1",
  "[::]","[::1]","[fc00::1]","[fd00::1]","[fe80::1]","[ff02::1]","[::ffff:192.168.1.2]",
  "[::192.0.2.1]","192.0.2.1","198.51.100.2","203.0.113.1","[2001:db8::1]"];
 for(const host of bad){
  const url="https://"+host+"/";
  for(const change of [x=>x.mediaBaseUrl=url,x=>x.collections[0].variants[0].posterUrl=url+"p.png",
   x=>x.collections[0].variants[0].assets[0].url=url+"p.png",
   x=>x.collections[0].credits={sourceUrl:url}]){
   const x=structuredClone(c);change(x);assert.throws(()=>validate(x),/Non-public literal or localhost/);
  }
 }
 for(const host of ["example.org","example.localhost.com","8.8.8.8","172.32.0.1","[2606:4700::1111]","[::ffff:8.8.8.8]"])
  assert.equal(mediaUrl("https://"+host+"/","x.png"),new URL("x.png","https://"+host+"/").href);
 assert.equal(mediaUrl("./media/","x.png","../../"),"../../media/x.png");
 for(const [name,env] of [["site",{SITE_URL:"https://localhost/"}],["contact",{COPYRIGHT_CONTACT_URL:"https://[::1]/"}],["base",{MEDIA_BASE:"https://127.0.0.1/"}]]){
  const dest=join(temp,"non-public-"+name);
  assert.throws(()=>execFileSync(process.execPath,["scripts/build.mjs"],{cwd,stdio:"pipe",env:{...process.env,GALLERY_OUT:dest,...env}}),/Non-public literal or localhost/);
  assert.ok(!existsSync(dest));
 }
});
test.after(()=>rmSync(temp,{recursive:true,force:true}));
