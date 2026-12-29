import {search,mediaUrl,route} from "./catalogue.mjs";
import {downloadRemote,playPreview} from "./media-actions.mjs";
const data=JSON.parse(document.querySelector("#catalogue").textContent);
const root=document.body.dataset.root;
const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const status=document.querySelector("#status");
async function copy(value){try{await navigator.clipboard.writeText(value);status.textContent="Copied link.";}catch{status.textContent="Copy unavailable; use the link address.";}}
document.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",()=>copy(new URL(b.dataset.copy,location.href).href)));
document.querySelectorAll("[data-share]").forEach(b=>b.addEventListener("click",()=>navigator.share?navigator.share({title:document.title,url:location.href}).catch(()=>{}):copy(location.href)));
document.querySelectorAll("[data-download]").forEach(a=>a.addEventListener("click",e=>downloadRemote(a,e,status)));
document.querySelectorAll("[data-play]").forEach(b=>b.addEventListener("click",()=>{const slot=document.querySelector("#preview");if(b.dataset.active==="1"){slot.replaceChildren(el("img",null,{src:slot.dataset.poster,alt:slot.dataset.alt}));b.dataset.active="0";b.setAttribute("aria-pressed","false");b.textContent="Play preview";return;}const format=b.dataset.format;const n=el(format==="mp4"?"video":"img",null,{src:b.dataset.play,...(format==="mp4"?{controls:"",muted:"",loop:"",playsinline:""}:{alt:"Animated preview"})});slot.replaceChildren(n);b.dataset.active="1";b.setAttribute("aria-pressed","true");b.textContent="Stop preview";playPreview(n,format,slot,status);}));
const form=document.querySelector("#filters"), results=document.querySelector("#results");
if(form){for(const [name,key] of [["mode","gameModes"],["category","categories"]]){const select=form.elements[name];const values=[...new Set(data.collections.flatMap(g=>g.variants.flatMap(v=>v[key]||[])))].sort();for(const val of values)select.append(el("option",val,{value:val}));}
function render(){const opts=Object.fromEntries(new FormData(form));opts.transparent=form.elements.transparent.checked;opts.captioned=form.elements.captioned.checked;const rows=search(data,opts);results.replaceChildren();status.textContent=rows.length+" variants found";
 for(const {g,v} of rows){const a=el("a",null,{href:root+route(g,v),class:"card"});const img=el("img",null,{src:mediaUrl(data.mediaBaseUrl,v.poster,root,v.posterUrl),alt:v.posterAlt,loading:"lazy",decoding:"async"});a.append(img,el("span",g.title,{class:"eyebrow"}),el("h2",v.title),el("p",v.description),el("small",[...new Set(v.assets.map(a=>a.format.toUpperCase()))].join(" · ")));results.append(a);}if(!rows.length)results.append(el("p","No matches. Try another search."));}
 form.addEventListener("input",render);form.addEventListener("submit",e=>{e.preventDefault();render();});render();}
