import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from "node:fs";
import {join,dirname} from "node:path";
import {fixture} from "./fixture.mjs";
import {mediaRoot,newOutput,collectMedia,copyVerified,verifyStageReceipt} from "./media-integrity.mjs";
import {validate,mediaUrl,localMediaFolder,route,flatten,isGameDerived,safeSourceUrl} from "../src/catalogue.mjs";
const provided=process.env.GALLERY_CATALOGUE;
// An explicitly requested receipt is a required local integrity check, even
// when every public delivery URL is remote. Never silently ignore it.
if(process.env.GALLERY_STAGE_RECEIPT&&(!provided||!process.env.GALLERY_MEDIA_ROOT))
 throw Error("GALLERY_STAGE_RECEIPT requires GALLERY_CATALOGUE and GALLERY_MEDIA_ROOT");
const root=process.env.GALLERY_MEDIA_ROOT?mediaRoot(process.env.GALLERY_MEDIA_ROOT):null;
const out=newOutput(process.env.GALLERY_OUT||"dist",root);
let c,files,stagingReceiptChecked=false;
if(provided){
 const catalogueBytes=readFileSync(provided);
 c=validate(JSON.parse(catalogueBytes));
 if(process.env.MEDIA_BASE)c.mediaBaseUrl=process.env.MEDIA_BASE;
 validate(c);
 if(root){
   files=await collectMedia(c,root);
   const receiptPath=process.env.GALLERY_STAGE_RECEIPT||join(dirname(provided),"staging-receipt.json");
   if(process.env.GALLERY_STAGE_RECEIPT||existsSync(receiptPath)){
     verifyStageReceipt(JSON.parse(readFileSync(receiptPath,"utf8")),catalogueBytes,c,files);
     stagingReceiptChecked=true;
   }
 }
 else if(flatten(c).some(({v})=>mediaUrl(c.mediaBaseUrl,v.poster,"./",v.posterUrl).startsWith("./")||v.assets.some(a=>mediaUrl(c.mediaBaseUrl,a.objectKey,"./",a.url).startsWith("./"))))
   throw Error("Local media URLs require GALLERY_MEDIA_ROOT");
}
const site=process.env.SITE_URL?new URL(process.env.SITE_URL):null;
if(site&&(site.protocol!=="https:"||site.username||site.password||site.search||site.hash))throw Error("SITE_URL must be public HTTPS without credentials, query or fragment");
if(site){safeSourceUrl(site.href);site.pathname=site.pathname.replace(/\/?$/,"/");}
const contact=process.env.COPYRIGHT_CONTACT_URL?safeSourceUrl(process.env.COPYRIGHT_CONTACT_URL):null;
if(process.env.MEDIA_BASE)mediaUrl(process.env.MEDIA_BASE,"test.png");
mkdirSync(dirname(out),{recursive:true});mkdirSync(out);mkdirSync(join(out,"src"));
if(!provided)c=validate(fixture(out,process.env.MEDIA_BASE));
const localKeys=new Set();let remoteDelivery=false;
function delivery(key,override){
 const url=mediaUrl(c.mediaBaseUrl,key,"./",override);
 if(url.startsWith("./"))localKeys.add(key);else remoteDelivery=true;
}
for(const {v} of flatten(c)){
 delivery(v.poster,v.posterUrl);
 for(const a of v.assets)delivery(a.objectKey,a.url);
}
// A stage receipt proves local source bytes, not the bytes served by an HTTPS
// origin. Copy only actually local-linked files to the declared local base.
if(files&&localKeys.size)await copyVerified(new Map([...files].filter(([key])=>localKeys.has(key))),root,join(out,localMediaFolder(c.mediaBaseUrl)));
for(const name of ["app.mjs","catalogue.mjs","media-actions.mjs","style.css"])copyFileSync("src/"+name,join(out,"src",name));
const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const link=(g,v)=>route(g,v);
const card=({g,v},root)=>`<a class="card" href="${root+link(g,v)}"><img src="${esc(mediaUrl(c.mediaBaseUrl,v.poster,root,v.posterUrl))}" alt="${esc(v.posterAlt)}" loading="lazy"><span class="eyebrow">${esc(g.title)}</span><h2>${esc(v.title)}</h2><p>${esc(v.description)}</p></a>`;
const POLICY="https://legal.jagex.com/docs/policies/fan-content-policy";
const NOTICE="Created using intellectual property belonging to Jagex Limited under the terms of Jagex's Fan Content Policy. This content is not endorsed by or affiliated with Jagex.";
const notice=()=>'<aside class="rights-notice" aria-label="Jagex attribution">'+esc(NOTICE)+' <a href="'+POLICY+'">Fan Content Policy</a></aside>';
const credits=g=>{
 const x=g.credits;if(!x)return "";
 const labels={originalMeme:"Original meme",creator:"Creator",source:"Source",gameAttribution:"Game attribution",thirdPartyLicences:"Third-party licences",restrictions:"Restrictions",productionCredits:"Production credits"};
 return '<section class="credits"><h2>Credits &amp; sources</h2><dl>'+Object.entries(labels).filter(([k])=>x[k]).map(([k,label])=>'<dt>'+label+'</dt><dd>'+esc(Array.isArray(x[k])?x[k].join(" · "):x[k])+'</dd>').join("")+(x.sourceUrl?'<dt>Source link</dt><dd><a href="'+esc(safeSourceUrl(x.sourceUrl))+'">View original source</a></dd>':"")+'</dl></section>';
};
const variantCredits=v=>v.attribution?.length
 ?'<section class="credits"><h2>Variant attribution</h2><ul>'+v.attribution.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></section>'
 :"";
const pages=[];
function page(path,title,description,body,poster,gameMedia=false){
 const file=join(out,path,"index.html"), root=path?"../".repeat(path.split("/").filter(Boolean).length):"./";
 const canonical=site?new URL(path,site).href:null;
 const og=poster?(site?new URL(mediaUrl(c.mediaBaseUrl,poster.key,root,poster.url),canonical).href:mediaUrl(c.mediaBaseUrl,poster.key,root,poster.url)):"";
 const metadata=`<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website">${og?`<meta property="og:image" content="${esc(og)}">`:""}${canonical?`<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">`:""}`;
 mkdirSync(dirname(file),{recursive:true});writeFileSync(file,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · OSRS Meme Gallery</title><meta name="description" content="${esc(description)}">${metadata}<link rel="stylesheet" href="${root}src/style.css"></head><body data-root="${root}"><header><a href="${root}">OSRS <span style="color:#edc079">Meme Gallery</span></a><nav aria-label="Main navigation"><a href="${root}#filters">Browse</a> <a href="${root}about/">About</a> <a href="${root}copyright/">Copyright &amp; Usage</a></nav></header><main>${c.synthetic?'<aside class="notice">Synthetic demonstration only · no published game media.</aside>':""}${gameMedia?notice():""}${body(root)}<p id="status" role="status" aria-live="polite"></p></main><footer>Unofficial fan project. Not affiliated with Jagex. All relevant RuneScape rights belong to their respective owners. <a href="${root}copyright/">Copyright &amp; Usage</a></footer><script type="application/json" id="catalogue">${JSON.stringify(c).replaceAll("<","\\u003c")}</script><script type="module" src="${root}src/app.mjs"></script></body></html>`);pages.push(canonical||path);
}
page("","Browse memes","Find and download static and animated reaction media.",root=>`<section class="hero"><span class="eyebrow">Reaction images · GIFs · video</span><h1>Find your next reaction.</h1><p>Browse collections, choose an appearance and download the format you need.</p></section><form id="filters"><label>Search<input name="q" type="search" placeholder="Ironman, Barrows, confused…" autocomplete="off"></label><label>Format<select name="format"><option value="">All formats</option><option>png</option><option>gif</option><option>mp4</option><option>webp</option></select></label><label>Game mode<select name="mode"><option value="">All modes</option></select></label><label>Category<select name="category"><option value="">All categories</option></select></label><label>Sort<select name="sort"><option value="featured">Featured</option><option value="recent">Recently added</option><option value="title">Name A–Z</option></select></label><label class="check"><input name="transparent" type="checkbox">Transparent</label><label class="check"><input name="captioned" type="checkbox">Captioned</label></form><section class="grid" id="results">${flatten(c).map(x=>card(x,root)).join("")}</section>`,null,c.collections.some(g=>isGameDerived(c,g)));
for(const g of c.collections){
 page(link(g),g.title,g.description,root=>`<h1>${esc(g.title)}</h1><p>${esc(g.description)}</p><div class="grid">${g.variants.map(v=>card({g,v},root)).join("")}</div>${credits(g)}`,{key:g.variants[0].poster,url:g.variants[0].posterUrl},isGameDerived(c,g));
 for(const v of g.variants)page(link(g,v),v.title,v.description,root=>{
 const poster=mediaUrl(c.mediaBaseUrl,v.poster,root,v.posterUrl);const motion=v.assets.find(a=>a.format==="mp4")||v.assets.find(a=>a.format==="gif");
 return `<p><a href="${root+link(g)}">${esc(g.title)}</a> / ${esc(v.title)}</p><h1>${esc(v.title)}</h1><p>${esc(v.description)}</p><div class="detail"><section><div id="preview" class="preview" data-poster="${esc(poster)}" data-alt="${esc(v.posterAlt)}"><img src="${esc(poster)}" alt="${esc(v.posterAlt)}"></div><div class="actions">${motion?`<button data-play="${esc(mediaUrl(c.mediaBaseUrl,motion.objectKey,root,motion.url))}" data-format="${motion.format}" aria-pressed="false">Play preview</button>`:""}<button data-copy="./">Copy page link</button><button data-share>Share</button></div><h2>Variants</h2><div class="variants">${g.variants.map(other=>`<a class="button" href="${root+link(g,other)}" ${other.id===v.id?'aria-current="page"':""}>${esc(other.title)}</a>`).join("")}</div><p>${esc((v.tags||[]).join(" · "))}</p></section><section><h2>Downloads</h2><div class="downloads">${v.assets.map(a=>{const url=mediaUrl(c.mediaBaseUrl,a.objectKey,root,a.url);const name=g.id+"-"+v.id+"-"+a.width+(a.transparent?"-transparent":"")+(a.captioned?"-captioned":"")+"."+a.format;return `<article class="asset"><strong>${a.format.toUpperCase()} · ${a.width} × ${a.height}</strong><p>${(a.bytes/1024).toFixed(1)} KiB · ${a.transparent?"transparent":"opaque"} · ${a.captioned?"captioned":"caption-free"}${a.durationSeconds?" · "+a.durationSeconds+"s":""}</p><a class="button" href="${esc(url)}" download="${name}" data-download="${name}">Download</a> <a class="button" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-open-media aria-label="Open ${a.format.toUpperCase()} ${a.width} × ${a.height} media (new tab)">Open media</a> <button data-copy="${esc(url)}">Copy media link</button></article>`}).join("")}</div></section></div>${credits(g)}${variantCredits(v)}<h2>Related memes</h2><div class="grid">${flatten(c).filter(x=>x.g.id!==g.id).slice(0,3).map(x=>card(x,root)).join("")}</div>`;},{key:v.poster,url:v.posterUrl},isGameDerived(c,g)||flatten(c).filter(x=>x.g.id!==g.id).slice(0,3).some(x=>isGameDerived(c,x.g)));
}
page("about/","About","A community gallery of Old School RuneScape reaction images and memes.",root=>`<h1>About</h1><p>A little community collection of Old School RuneScape reaction images and memes. The game-derived pieces use authentic OSRS models, assembled and rendered in Blender with our custom Meme Kit, which we plan to open source.</p><p>Browse, find a favourite and pick a format that suits the moment. This is an unofficial, non-commercial fan project, not affiliated with Jagex.</p><p><a href="${root}copyright/">Copyright &amp; Usage</a></p>`);
page("copyright/","Copyright & Usage","Attribution, usage and copyright concerns.",root=>`<h1>Copyright &amp; Usage</h1><h2>Game and third-party rights</h2><p>RuneScape and Old School RuneScape intellectual property belongs to Jagex Limited. This unofficial fan project is not endorsed by or affiliated with Jagex. Game-derived content is subject to the <a href="${POLICY}">Jagex Fan Content Policy</a>. Original meme references and other third-party material belong to their respective rightsholders; collection credits identify known sources where available.</p><h2>Using the gallery</h2><p>The gallery is intended to remain non-commercial initially. Downloads do not transfer ownership or grant blanket permission to reuse or redistribute underlying intellectual property. Check the relevant rightsholder terms, collection restrictions and applicable law. No blanket Creative Commons or other media licence is granted. Licensing of the planned open-source toolkit is a separate matter from media rights.</p><p>Demo fixtures are abstract synthetic placeholders, not game-derived works.</p><h2>Copyright or removal requests</h2><p>If a work needs attribution correction or removal, contact us with the gallery URL, a brief description and how we can resolve the issue.</p><p><a href="https://github.com/cgfb94/osrs-meme-gallery/issues">Open a gallery issue</a>. Issues are public: do not include private contact information, personal documents or sensitive evidence.</p>${contact?`<p>For confidential submissions, use the <a href="${esc(contact)}">dedicated private contact channel</a>.</p>`:"<p>A dedicated private contact has not yet been configured. Use the public issue only for non-sensitive details and ask about an appropriate private channel if needed.</p>"}`);
writeFileSync(join(out,"catalogue.json"),JSON.stringify(c,null,2));writeFileSync(join(out,".nojekyll"),"");if(site)writeFileSync(join(out,"sitemap.xml"),'<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.map(p=>"<url><loc>"+esc(p)+"</loc></url>").join("")+"</urlset>");
const verification=[];
if(provided&&root)verification.push(stagingReceiptChecked?"local staging receipt matched":"local preview; no staging receipt checked");
if(remoteDelivery)verification.push("remote media bytes not verified");
console.log("Built "+pages.length+" static pages in "+out+(verification.length?" ("+verification.join("; ")+")":""));
