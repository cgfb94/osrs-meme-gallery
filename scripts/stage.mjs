// Local-only dry run by default. Explicit publication permission is distinct from creative approval.
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {join,dirname} from "node:path";
import {createHash} from "node:crypto";
import {validate,flatten,isGameDerived} from "../src/catalogue.mjs";
import {mediaRoot,newOutput,collectMedia,copyVerified} from "./media-integrity.mjs";
const [manifestPath,source,out,flag]=process.argv.slice(2);
if(!manifestPath||!source||!out||flag&&flag!=="--write")throw Error("Usage: npm run stage -- publication.json private-media-root staging-dir [--write]");
const m=JSON.parse(readFileSync(manifestPath,"utf8"));
if(m.publicationApproved!==true||!m.catalogue||!Array.isArray(m.selected))throw Error("Explicit publication approval and selections required");
const c=validate(m.catalogue), selected=new Set(m.selected);const all=flatten(c);
if(selected.size!==m.selected.length||!selected.size||all.some(({g,v})=>!selected.has(g.id+"/"+v.id))||all.length!==selected.size)throw Error("Catalogue must contain precisely the selected variants");
if(c.collections.some(g=>isGameDerived(c,g))&&m.rightsReviewed!==true)throw Error("Explicit media rights review required before staging game-derived content");
const base=mediaRoot(source),dest=newOutput(out,base);
const files=await collectMedia(c,base);
const summary={dryRun:flag!=="--write",variants:[...selected],files:[...files.keys()],fileRecords:[...files.values()]};
if(flag==="--write"){
  mkdirSync(dirname(dest),{recursive:true});mkdirSync(dest);
  await copyVerified(files,base,join(dest,"media"));
  const catalogue=JSON.stringify(c,null,2);
  // Receipt pins all local copies, including posters that have no separate
  // checksum field in v1. It is local evidence, not permission to publish.
  writeFileSync(join(dest,"staging-receipt.json"),JSON.stringify({version:1,catalogueSha256:createHash("sha256").update(catalogue).digest("hex"),variants:[...selected],fileRecords:[...files.values()]},null,2),{flag:"wx"});
  writeFileSync(join(dest,"catalogue.json"),catalogue,{flag:"wx"});
}
console.log(JSON.stringify(summary,null,2));
