const idPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const objectPattern=/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/;
const fail = m => { throw Error(m); };
// This catches clear local/private locators and common signed-access tokens.
// It is a guard against accidental disclosure, not proof that all text or URLs are public.
const privatePath=/(?:^|[\s("'=])(?:file:\/{1,3}|[a-z]:[\\/]|\\\\|\/(?:home|users|workspace|tmp|private|mnt|var\/tmp)\/|renders[\\/]tasks[\\/]|projects[\\/][a-z0-9-]+[\\/](?:references|choreography|appearances|production|exports)[\\/]|\.runelite[\\/])/i;
const credentialQuery=/^(?:access[_-]?token|refresh[_-]?token|token|auth|authorization|signature|sig|x-amz-.*|x-goog-.*|key-pair-id|api[_-]?key|credential|secret|password|session|policy|expires)$/i;
function publicText(value,label){
 if(privatePath.test(value)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))fail("Private-looking path or unsafe characters in "+label);
}
// WHATWG URL normalises alternate IPv4 spellings and compresses IPv6.
 // Reject obvious local/special-use literals, not hostnames via DNS. This is
 // a conservative publication guard, not a public reachability guarantee.
function nonPublicIPv4(a,b,c){
 return a===0||a===10||a===127||(a===100&&b>=64&&b<=127)||
  (a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||
  (a===192&&b===0&&c===2)||(a===198&&(b===18||b===19))||
  (a===198&&b===51&&c===100)||(a===203&&b===0&&c===113)||a>=224;
}
function nonPublicHost(hostname){
 const host=hostname.toLowerCase().replace(/\.$/,"");
 if(host==="localhost"||host.endsWith(".localhost"))return true;
 if(/^\d+\.\d+\.\d+\.\d+$/.test(host))return nonPublicIPv4(...host.split(".").map(Number));
 if(!host.startsWith("["))return false;
 const v6=host.slice(1,-1);
 const mapped=/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v6);
 if(mapped){
  const hi=parseInt(mapped[1],16),lo=parseInt(mapped[2],16);
  return nonPublicIPv4(hi>>>8,hi&255,lo>>>8);
 }
 if(v6.startsWith("::"))return true;
 const first=parseInt(v6.split(":")[0],16);
 return (first&0xfe00)===0xfc00||(first&0xffc0)===0xfe80||
  (first&0xff00)===0xff00||v6.startsWith("2001:db8:");
}
function publicUrl(u){
 if(nonPublicHost(u.hostname))fail("Non-public literal or localhost URL is not public catalogue metadata");
 const keys=[...u.searchParams.keys(),...new URLSearchParams(u.hash.slice(1)).keys()];
 if(keys.some(k=>credentialQuery.test(k)))fail("Credential-bearing or expiring URL is not public catalogue metadata");
 return u.href;
}
const portableSegment=s=>s!=="."&&s!==".."&&s.length<=255&&!s.endsWith(".")&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s);
export function validKey(key) {
  return typeof key==="string" && key.length<=1024 && objectPattern.test(key) && key.split("/").every(portableSegment);
}
export function localMediaFolder(base) {
  if(typeof base!=="string"||!/^\.\/[A-Za-z0-9_./-]+\/$/.test(base)||!validKey(base.slice(2,-1)))fail("Local media base must be ./path/");
  const folder=base.slice(2,-1);
  // Site routes, frontend scripts and root metadata are not valid media directories.
  if(["src","meme","about","copyright","index.html","catalogue.json","sitemap.xml",".nojekyll"].includes(folder.split("/")[0].toLowerCase()))fail("Local media base overlaps generated site files");
  return folder;
}
export function mediaUrl(base,key,root="./",override) {
  if(!validKey(key)) fail("Unsafe object key: "+key);
  publicText(key,"object key");
  if (typeof base!=="string")fail("Media base must be a string");
  if (override!==undefined) {if(typeof override!=="string"||!override.trim())fail("Invalid media override");const u=new URL(override); if(u.protocol!=="https:"||u.username||u.password)fail("Override must be HTTPS"); return publicUrl(u);}
  if (/^https:\/\//.test(base)) { const u=new URL(base);if(u.username||u.password||u.search||u.hash)fail("Invalid media base");return new URL(key,publicUrl(u).replace(/\/?$/,"/")).href; }
  return root+localMediaFolder(base)+"/"+key;
}
const str=(x,label)=>{if(typeof x!=="string"||!x.trim())fail("Missing "+label);publicText(x,label);};
const strings=(x,label)=>{if(x!==undefined){if(!Array.isArray(x)||x.some(v=>typeof v!=="string"))fail("Invalid "+label);for(const v of x)publicText(v,label);}};
function ids(rows,label){const seen=new Set();if(!Array.isArray(rows)||!rows.length)fail("Missing "+label);for(const r of rows){if(!r||typeof r.id!=="string"||!idPattern.test(r.id)||!portableSegment(r.id)||seen.has(r.id))fail("Invalid/duplicate "+label+" ID: "+r.id);seen.add(r.id);}}
const keys=(o,allowed,label)=>{if(!o||typeof o!=="object"||Array.isArray(o))fail("Invalid "+label);for(const k of Object.keys(o))if(!allowed.split(" ").includes(k))fail("Unexpected "+label+" field: "+k);};
export function safeSourceUrl(value){
 if(typeof value!=="string"||!value.trim())fail("Source URL missing");
 let u;try{u=new URL(value);}catch{fail("Invalid source URL");}
 if(u.protocol!=="https:"||u.username||u.password)fail("Source URL must be public HTTPS");
 return publicUrl(u);
}
export function isGameDerived(c,g){return c.synthetic!==true&&g.gameDerived!==false;}
function validateCredits(credits){
 keys(credits,"originalMeme creator source sourceUrl gameAttribution thirdPartyLicences restrictions productionCredits","collection credits");
 for(const k of ["originalMeme","creator","source","gameAttribution"])if(credits[k]!==undefined)str(credits[k],k);
 if(credits.sourceUrl!==undefined)safeSourceUrl(credits.sourceUrl);
 for(const k of ["thirdPartyLicences","restrictions","productionCredits"])strings(credits[k],k);
}
// A portable object key has one byte identity; one public delivery URL cannot
// identify two different files. Posters without a declared checksum are checked
// against locally collected records when available. Do not fetch remote URLs.
export function validateMediaIdentity(c,fileRecords=null){
 const paths=new Map(), sources=new Map(), deliveries=new Map();
 function registerPath(key){
  const parts=key.split("/");
  for(let index=0;index<parts.length;index++){
   const path=parts.slice(0,index+1).join("/"), folded=path.toLowerCase(), file=index===parts.length-1;
   const prior=paths.get(folded);
   if(prior&&(prior.path!==path||prior.file!==file))fail("Conflicting portable media paths: "+key);
   if(!prior)paths.set(folded,{path,file});
  }
 }
 const equal=(a,b)=>a.bytes===b.bytes&&a.sha256===b.sha256;
 const sameDescription=(a,b)=>a.format===b.format&&a.width===b.width&&a.height===b.height&&
      a.durationSeconds===b.durationSeconds&&a.transparent===b.transparent&&a.captioned===b.captioned;
 const rows=flatten(c);
 for(const {v} of rows){
  registerPath(v.poster);
  for(const asset of v.assets){
   registerPath(asset.objectKey);
   const prior=sources.get(asset.objectKey);
   if(prior&&(!equal(prior,asset)||!sameDescription(prior,asset)))fail("Conflicting media identity: "+asset.objectKey);
   if(!prior)sources.set(asset.objectKey,asset);
  }
 }
 function registerDelivery(key,override){
  let location=mediaUrl(c.mediaBaseUrl,key,"./",override);
  if(!location.startsWith("./")){
   // A URL fragment is client-side presentation only, not another object's bytes.
   const url=new URL(location);url.hash="";location=url.href;
  }
  const record=fileRecords?.get(key)||sources.get(key);
  if(!record)return;
  const prior=deliveries.get(location);
  if(prior&&!equal(prior,record))fail("Conflicting delivery identity: "+key);
  if(!prior)deliveries.set(location,record);
 }
 for(const {v} of rows){
  registerDelivery(v.poster,v.posterUrl);
  for(const asset of v.assets)registerDelivery(asset.objectKey,asset.url);
 }
}
export function validate(c){
 keys(c,"catalogueVersion mediaBaseUrl synthetic collections","catalogue");
 if(c.synthetic!==undefined&&typeof c.synthetic!=="boolean")fail("Invalid synthetic flag");
 if(c.catalogueVersion!==1)fail("Unsupported catalogueVersion");
 mediaUrl(c.mediaBaseUrl,"test.png");
 ids(c.collections,"collection");
 for(const g of c.collections){keys(g,"id title description tags aliases variants gameDerived credits","collection");if(g.gameDerived!==undefined&&typeof g.gameDerived!=="boolean")fail("Invalid gameDerived flag");if(c.synthetic===true&&g.gameDerived===true)fail("Synthetic catalogue cannot declare game-derived content");if(g.credits!==undefined)validateCredits(g.credits);str(g.title,"collection title");str(g.description,"description");strings(g.tags,"tags");strings(g.aliases,"aliases");ids(g.variants,"variant");
 for(const v of g.variants){keys(v,"id title description poster posterUrl posterAlt published featured tags aliases characters equipment gameModes categories assets attribution provenance","variant");strings(v.attribution,"attribution");strings(v.provenance,"provenance");str(v.title,"variant title");str(v.description,"description");str(v.posterAlt,"poster alt");mediaUrl(c.mediaBaseUrl,v.poster,"./",v.posterUrl);if(!/\.(?:png|jpe?g|webp)$/i.test(v.poster))fail("Poster must use a supported static image extension");if(typeof v.published!=="string"||!/^\d{4}-\d\d-\d\d$/.test(v.published)||Number.isNaN(Date.parse(v.published))||new Date(v.published).toISOString().slice(0,10)!==v.published)fail("Invalid publication date");if(v.featured!==undefined&&typeof v.featured!=="boolean")fail("Invalid featured flag");for(const k of ["tags","aliases","characters","equipment","gameModes","categories"])strings(v[k],k);ids(v.assets,"asset");
 for(const a of v.assets){keys(a,"id format width height bytes sha256 revision transparent captioned durationSeconds objectKey url","asset");if(!["png","gif","mp4","webp"].includes(a.format)||!a.objectKey.endsWith("."+a.format))fail("Invalid format/key");mediaUrl(c.mediaBaseUrl,a.objectKey,"./",a.url);for(const k of ["width","height","bytes"])if(!Number.isSafeInteger(a[k])||a[k]<1)fail("Invalid "+k);for(const k of ["transparent","captioned"])if(typeof a[k]!=="boolean")fail("Invalid "+k);if(["gif","mp4"].includes(a.format)&&!(Number.isFinite(a.durationSeconds)&&a.durationSeconds>0))fail("Missing animation duration");if(typeof a.sha256!=="string"||!/^[a-f0-9]{64}$/.test(a.sha256))fail("Missing asset checksum");if(!Number.isInteger(a.revision)||a.revision<1)fail("Invalid asset revision");}}
 }validateMediaIdentity(c);return c;
}
export const flatten=c=>c.collections.flatMap(g=>g.variants.map(v=>({g,v})));
export function search(c,{q="",format="",mode="",category="",transparent=false,captioned=false,sort="featured"}={}){
 const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return flatten(c).filter(({g,v})=>{
  const hay=[g.title,g.description,...(g.tags||[]),...(g.aliases||[]),v.title,v.description,...["tags","aliases","characters","equipment","gameModes","categories"].flatMap(k=>v[k]||[]),...v.assets.flatMap(a=>[a.format,a.transparent?"transparent":"opaque",a.captioned?"captioned":"caption-free"])].join(" ").toLowerCase();
  return terms.every(t=>hay.includes(t))&&(!mode||(v.gameModes||[]).includes(mode))&&(!category||(v.categories||[]).includes(category))&&v.assets.some(a=>(!format||a.format===format)&&(!transparent||a.transparent)&&(!captioned||a.captioned));
 }).sort((a,b)=>sort==="title"?a.v.title.localeCompare(b.v.title):(sort==="featured"?Number(!!b.v.featured)-Number(!!a.v.featured):0)||b.v.published.localeCompare(a.v.published)||a.v.title.localeCompare(b.v.title));
}
export const route=(g,v)=>"meme/"+g.id+"/"+(v?v.id+"/":"");
