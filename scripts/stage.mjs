// Local-only dry run by default. Explicit publication permission is distinct from creative approval.
import {readFileSync,statSync,realpathSync,copyFileSync,mkdirSync,writeFileSync,existsSync} from "node:fs";import {resolve,join,dirname,sep} from "node:path";import {createHash} from "node:crypto";import {validate,flatten,validKey,isGameDerived} from "../src/catalogue.mjs";
const [manifestPath,mediaRoot,out,flag]=process.argv.slice(2);
if(!manifestPath||!mediaRoot||!out||flag&&flag!=="--write")throw Error("Usage: npm run stage -- publication.json private-media-root staging-dir [--write]");
const m=JSON.parse(readFileSync(manifestPath,"utf8"));
if(m.publicationApproved!==true||!m.catalogue||!Array.isArray(m.selected))throw Error("Explicit publication approval and selections required");
const c=validate(m.catalogue), selected=new Set(m.selected);const all=flatten(c);
if(selected.size!==m.selected.length||!selected.size||all.some(({g,v})=>!selected.has(g.id+"/"+v.id))||all.length!==selected.size)throw Error("Catalogue must contain precisely the selected variants");
if(c.collections.some(g=>isGameDerived(c,g))&&m.rightsReviewed!==true)throw Error("Explicit media rights review required before staging game-derived content");
const base=realpathSync(mediaRoot), dest=resolve(out);if(dest===base||dest.startsWith(base+sep))throw Error("Stage outside private media root");
const files=new Map();
function check(key,a){if(!validKey(key))throw Error("Unsafe key");const file=realpathSync(join(base,key));if(!file.startsWith(base+sep)||!statSync(file).isFile())throw Error("File outside media root");const b=readFileSync(file);const hash=createHash("sha256").update(b).digest("hex");if(a&&(a.bytes!==b.length||a.sha256!==hash))throw Error("Integrity mismatch: "+key);files.set(key,file);}
for(const {v} of all){check(v.poster);for(const a of v.assets)check(a.objectKey,a);}
console.log(JSON.stringify({dryRun:flag!=="--write",variants:[...selected],files:[...files.keys()]},null,2));
if(flag==="--write"){if(existsSync(dest))throw Error("Stage destination must be new");mkdirSync(dest);for(const [key,file] of files){const target=join(dest,"media",key);mkdirSync(dirname(target),{recursive:true});copyFileSync(file,target);}writeFileSync(join(dest,"catalogue.json"),JSON.stringify(c,null,2));}
