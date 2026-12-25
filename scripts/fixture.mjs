import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {mediaUrl,localMediaFolder} from "../src/catalogue.mjs";
export function fixture(root,baseOverride){
 const c=JSON.parse(readFileSync(new URL("../fixtures/catalogue.json",import.meta.url),"utf8"));
 if(baseOverride)c.mediaBaseUrl=baseOverride;
 mediaUrl(c.mediaBaseUrl,"demo/test.png");
 const folder=c.mediaBaseUrl.startsWith("./")?join(root,localMediaFolder(c.mediaBaseUrl),"demo"):null;
 const encoded=JSON.parse(readFileSync(new URL("../fixtures/media.json",import.meta.url),"utf8"));
 if(folder)mkdirSync(folder,{recursive:true});
 const rows=Object.entries(encoded).map(([name,data])=>{const bytes=Buffer.from(data.base64,"base64");if(folder)writeFileSync(join(folder,name),bytes);return {id:name.replace(".","-"),format:name.split(".")[1],width:data.width,height:data.height,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex"),revision:1,transparent:data.transparent,captioned:false,objectKey:"demo/"+name,...(data.durationSeconds?{durationSeconds:data.durationSeconds}:{})}});
 for(const g of c.collections)for(const v of g.variants)v.assets=rows;
 return c;
}
