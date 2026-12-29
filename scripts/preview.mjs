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
 res.removeHeader("Content-Length");res.removeHeader("Content-Range");
 res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});
 res.end("Not found");
}

// Single byte range only. Ignore malformed/other-unit/multiple ranges
// rather than advertising multipart support. BigInt avoids rounding offsets.
function byteRange(header,size){
 if(typeof header!=="string")return null;
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!match||(!match[1]&&!match[2]))return null;
 const length=BigInt(size);
 let start,end;
 if(!match[1]){
   const suffix=BigInt(match[2]);
   if(suffix===0n||length===0n)return false;
   start=suffix>=length?0n:length-suffix;end=length-1n;
 }else{
   start=BigInt(match[1]);end=match[2]?BigInt(match[2]):length-1n;
   if(start>=length||end<start)return false;
   if(end>=length)end=length-1n;
 }
 return {start:Number(start),end:Number(end)};
}

const server=createServer((req,res)=>{
 if(req.method!=="GET"&&req.method!=="HEAD"){
   res.writeHead(405,{Allow:"GET, HEAD"});res.end();return;
 }
 try{
   let p=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   const prefix=process.env.PREVIEW_PREFIX||"";
   if(prefix){if(!p.startsWith(prefix+"/"))throw Error();p=p.slice(prefix.length);}
   let f=resolve(root,"."+p);
   if(!within(f))throw Error();
   f=realpathSync(f);
   if(!within(f))throw Error();
   if(statSync(f).isDirectory())f=realpathSync(resolve(f,"index.html"));
   if(!within(f))throw Error();
   const info=statSync(f);if(!info.isFile()||!Number.isSafeInteger(info.size))throw Error();
   res.setHeader("Content-Type",types[extname(f).toLowerCase()]||"application/octet-stream");
   res.setHeader("X-Content-Type-Options","nosniff");
   res.setHeader("Accept-Ranges","bytes");
   // HEAD reports the complete resource metadata. Without validators,
   // an If-Range conditional cannot safely be satisfied with a partial body.
   const range=req.method==="GET"&&!req.headers["if-range"]?byteRange(req.headers.range,info.size):null;
   if(range===false){
     res.writeHead(416,{"Content-Range":`bytes */${info.size}`,"Content-Length":"0"});res.end();return;
   }
   if(range){
     res.statusCode=206;res.setHeader("Content-Range",`bytes ${range.start}-${range.end}/${info.size}`);
     res.setHeader("Content-Length",range.end-range.start+1);
   }else res.setHeader("Content-Length",info.size);
   if(req.method==="HEAD"){res.end();return;}
   const stream=createReadStream(f,range||{});
   // A file can disappear after the path and type checks. A stream error
   // must terminate just this response, not crash the local preview server.
   stream.once("error",()=>notFound(res));
   res.once("close",()=>stream.destroy());
   stream.pipe(res);
 }catch{notFound(res);}
});
server.listen(Number(process.env.PORT||4173),"127.0.0.1",()=>console.log("Local preview ready on port "+server.address().port));
