// Shared local-only media proof used by stage and build. No network I/O.
import {realpathSync, statSync, lstatSync, mkdirSync, existsSync, constants} from "node:fs";
import {open} from "node:fs/promises";
import {resolve, relative, isAbsolute, dirname, basename, join, sep} from "node:path";
import {createHash} from "node:crypto";
import {flatten, validKey, validateMediaIdentity} from "../src/catalogue.mjs";

function within(root, path) {
  const rel=relative(root,path);
  return rel!=="" && rel!==".." && !rel.startsWith(".."+sep) && !isAbsolute(rel);
}
export function mediaRoot(path) {
  const root=realpathSync(path);
  if(!statSync(root).isDirectory())throw Error("Media root must be a directory");
  return root;
}
// Canonicalize the existing ancestor, including symlink parents. Never
// stage/build inside the input tree or reuse a directory with stale media.
export function newOutput(path,root) {
  let parent=dirname(resolve(path)), parts=[basename(resolve(path))];
  while(!existsSync(parent)){
    const ancestor=dirname(parent);
    if(ancestor===parent)throw Error("Missing output parent");
    parts.unshift(basename(parent));parent=ancestor;
  }
  const dest=resolve(realpathSync(parent),...parts);
  if(root && (dest===root||within(root,dest)))throw Error("Output must be outside private media root");
  try{lstatSync(dest);throw Error("Output directory must be new");}catch(e){if(e.code!=="ENOENT")throw e;}
  return dest;
}
function sourcePath(root,key) {
  if(!validKey(key))throw Error("Unsafe object key");
  const file=realpathSync(join(root,key));
  if(!within(root,file)||!statSync(file).isFile())throw Error("File outside media root or not regular: "+key);
  return file;
}
// Cheap signature guard for supported local delivery files, not full
// decoding, metadata scrubbing or proof that the file is safe to publish.
function checkMediaSignature(key,chunk,size){
  const ext=key.split(".").at(-1).toLowerCase();
  let valid=true;
  if(ext==="png")valid=chunk.length>=16&&chunk.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&chunk.readUInt32BE(8)===13&&chunk.toString("ascii",12,16)==="IHDR";
  if(ext==="jpeg"||ext==="jpg")valid=chunk.length>=3&&chunk[0]===255&&chunk[1]===216&&chunk[2]===255;
  if(ext==="webp")valid=chunk.length>=16&&chunk.toString("ascii",0,4)==="RIFF"&&chunk.toString("ascii",8,12)==="WEBP"&&["VP8 ","VP8L","VP8X"].includes(chunk.toString("ascii",12,16));
  if(ext==="gif"){
    valid=chunk.length>=14&&["GIF87a","GIF89a"].includes(chunk.toString("latin1",0,6))&&
      chunk.readUInt16LE(6)>0&&chunk.readUInt16LE(8)>0;
  }
  if(ext==="mp4"){
    // The supported web-delivery MP4 convention starts with a bounded
    // ISO BMFF file-type box. Check lengths, including extended-size boxes,
    // without interpreting codec, tracks or the rest of the container.
    valid=false;
    if(chunk.length>=16&&chunk.toString("latin1",4,8)==="ftyp"){
      const shortSize=chunk.readUInt32BE(0),extended=shortSize===1;
      if(!extended||chunk.length>=24){
        const boxSize=extended?chunk.readBigUInt64BE(8):BigInt(shortSize);
        const minimum=extended?24n:16n;
        valid=boxSize>=minimum&&(boxSize-minimum)%4n===0n&&boxSize+8n<=size;
      }
    }
  }
  if(!valid)throw Error((ext==="gif"||ext==="mp4"?"Timed media":"Static image")+" signature mismatch: "+key);
}
const sameStat=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;
async function inspect(root,key,copyTo) {
  const file=sourcePath(root,key), input=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  let output;const hash=createHash("sha256");let bytes=0;
  try {
    const before=await input.stat({bigint:true});
    if(!before.isFile()||before.size<1n||before.size>BigInt(Number.MAX_SAFE_INTEGER))throw Error("Invalid media size: "+key);
    if(copyTo)output=await open(copyTo,"wx");
    for await(const chunk of input.createReadStream({autoClose:false})){
      if(bytes===0)checkMediaSignature(key,chunk,before.size);
      bytes+=chunk.length;
      if(bytes>Number(before.size))throw Error("Media changed while reading: "+key);
      hash.update(chunk);
      if(output)await output.writeFile(chunk);
    }
    const after=await input.stat({bigint:true});
    if(!sameStat(before,after)||bytes!==Number(before.size)||sourcePath(root,key)!==file)throw Error("Media changed while reading: "+key);
    if(output&&(await output.stat()).size!==bytes)throw Error("Incomplete copy: "+key);
    return {objectKey:key,bytes,sha256:hash.digest("hex")};
  } finally {try{if(output)await output.close();}finally{await input.close();}}
}
function matches(actual,expected) {
  if(expected&&(actual.bytes!==expected.bytes||actual.sha256!==expected.sha256))throw Error("Integrity mismatch: "+actual.objectKey);
}
export async function collectMedia(c,root) {
  const files=new Map();
  async function add(key,expected) {
    if(!files.has(key))files.set(key,await inspect(root,key));
    matches(files.get(key),expected);
  }
  for(const {v} of flatten(c)){
    await add(v.poster);
    for(const asset of v.assets)await add(asset.objectKey,asset);
  }
  validateMediaIdentity(c,files);
  return files;
}
// Retest the exact bytes streamed to an exclusive new output file. If a
// source changes after preflight, fail before any catalogue is published.
export async function copyVerified(files,root,destMedia) {
  for(const [key,record] of files){
    const target=join(destMedia,key);
    mkdirSync(dirname(target),{recursive:true});
    matches(await inspect(root,key,target),record);
  }
}

export function verifyStageReceipt(receipt,catalogueBytes,c,files) {
  const fail=()=>{throw Error("Staging receipt does not match catalogue or media");};
  if(!receipt||receipt.version!==1||
      receipt.catalogueSha256!==createHash("sha256").update(catalogueBytes).digest("hex")||
      !Array.isArray(receipt.variants)||!Array.isArray(receipt.fileRecords))fail();
  const variants=flatten(c).map(({g,v})=>g.id+"/"+v.id);
  const selected=new Set(receipt.variants);
  if(selected.size!==variants.length||selected.size!==receipt.variants.length||variants.some(v=>!selected.has(v)))fail();
  if(receipt.fileRecords.some(x=>!x||typeof x.objectKey!=="string"))fail();
  const records=new Map(receipt.fileRecords.map(x=>[x.objectKey,x]));
  if(records.size!==files.size||records.size!==receipt.fileRecords.length)fail();
  for(const [key,actual] of files){
    const record=records.get(key);
    if(!record||record.bytes!==actual.bytes||record.sha256!==actual.sha256)fail();
  }
}
