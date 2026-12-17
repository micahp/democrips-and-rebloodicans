(function(root){
'use strict';
const P=typeof module!=='undefined'&&module.exports?require('./pfp.js'):root.DRPFP;
/* A single rendering path for cards, preview, downloads and optional game avatar.
 * The canvas is only painted from actual imported image assets. */
function createRenderer(loadImage){
 const cache=new Map();
 async function asset(id){
  if(!P.assets[id])throw Error('Unknown asset '+id);
  if(!cache.has(id)){
   const spec=P.assets[id];
   const pending=Promise.resolve().then(()=>loadImage(spec.path)).then(image=>{
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
    if(w!==spec.width||h!==spec.height)throw Error('Unexpected dimensions for '+spec.path);
    return image;
   }).catch(e=>{cache.delete(id);throw e;});
   cache.set(id,pending);
  }
  return cache.get(id);
 }
 async function readiness(mode){
  const ids=P.modeAssets[mode];if(!ids)throw Error('Unknown art catalog');
  return Object.fromEntries(await Promise.all(ids.map(async id=>[id,await asset(id)])));
 }
 async function forLook(t){return Object.fromEntries(await Promise.all([...new Set(P.plans(t).map(p=>p.asset))].map(async id=>[id,await asset(id)])));}
 function paint(canvas,t,size,images){
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  for(const {asset,rect,dest} of P.plans(t)){
   if(!images[asset])throw Error('Asset missing: '+asset);
   ctx.drawImage(images[asset],...rect,...dest.map(n=>n*size));
  }
  if(canvas.setAttribute)canvas.setAttribute('aria-label',P.describe(t));
  return canvas;
 }
 return {readiness,forLook,paint};
}
const browserLoad=src=>new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(Error('Could not load '+src));i.src=src;});
const api={createRenderer,browserLoad};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRPFPRenderer=api;
})(typeof globalThis!=='undefined'?globalThis:this);
