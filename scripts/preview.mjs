import {createServer} from "node:http";
import {createReadStream,realpathSync,statSync} from "node:fs";
import {resolve,extname,relative,isAbsolute,sep} from "node:path";

const root=realpathSync(resolve(process.env.GALLERY_OUT||"dist"));
const types={".html":"text/html",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".gif":"image/gif",".mp4":"video/mp4",".webp":"image/webp",".xml":"application/xml"};
const within=path=>{
 const rel=relative(root,path);
 return rel===""||(!isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+sep));
};
function notFound(res){
 if(res.headersSent){res.destroy();return;}
 res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});
 res.end("Not found");
}

const server=createServer((req,res)=>{
 try{
   let p=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   const prefix=process.env.PREVIEW_PREFIX||"";
   if(prefix){if(!p.startsWith(prefix+"/"))throw Error();p=p.slice(prefix.length);}
   let f=resolve(root,"."+p);
   if(!within(f))throw Error();
   f=realpathSync(f);
   if(!within(f))throw Error();
   if(statSync(f).isDirectory())f=realpathSync(resolve(f,"index.html"));
   if(!within(f)||!statSync(f).isFile())throw Error();
   res.setHeader("Content-Type",types[extname(f).toLowerCase()]||"application/octet-stream");
   res.setHeader("X-Content-Type-Options","nosniff");
   const stream=createReadStream(f);
   // A file can disappear after the path and type checks. A stream error
   // must terminate just this response, not crash the local preview server.
   stream.once("error",()=>notFound(res));
   res.once("close",()=>stream.destroy());
   stream.pipe(res);
 }catch{notFound(res);}
});
server.listen(Number(process.env.PORT||4173),"127.0.0.1",()=>console.log("Local preview ready on port "+server.address().port));
