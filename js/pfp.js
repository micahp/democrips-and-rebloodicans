/* Unified image-only PFP model: legacy approved illustrations plus true layered art3. */
(function(root){
'use strict';
const S=typeof module!=='undefined'&&module.exports?require('./illustrated-art.js'):root.DRIllustrated;
const M=typeof module!=='undefined'&&module.exports?require('../art/modular/catalog.js'):root.DRModularCatalog;
const scenes=S.categories.find(c=>c.id==='scene').values.map(([id,label])=>({id,label}));
const layered=[
 {id:'scene',label:'Background',items:scenes},
 {id:'face',label:'Face',items:M.faces},
 {id:'clothes',label:'Clothing',items:M.clothes},
 {id:'headwear',label:'Headwear',items:M.headwear},
 {id:'eyewear',label:'Eyewear',items:M.eyewear}
];
const ids=['face','clothes','headwear','eyewear','scene'];
const art3Default={mode:'layered',scene:'capitol',face:'goatee',clothes:'suit',headwear:'none',eyewear:'none'};
const signature=t=>({mode:'portraits',...t});
const defaults={layered:art3Default,portraits:signature(S.defaultLook)};
const assets={...Object.fromEntries(Object.entries(S.assets).map(([id,p])=>[id,{path:p,width:1254,height:1254}])),...M.assets};
const modeAssets={
 layered:['backgrounds','backgrounds2',...Object.keys(M.assets)],
 portraits:Object.keys(S.assets)
};
const category=id=>layered.find(c=>c.id===id);
const layerItem=(id,t)=>category(id).items.find(x=>x.id===t[id]);
function valid(t){
 if(!t)return false;
 return t.mode==='layered'?ids.every(id=>!!layerItem(id,t)):t.mode==='portraits'&&S.valid(t);
}
function encode(t){
 if(!valid(t))throw Error('Unknown PFP combination');
 if(t.mode==='portraits')return S.encode(t);
 return 'art3-'+ids.map(id=>category(id).items.findIndex(x=>x.id===t[id])).join('');
}
function decode(code){
 if(/^art[12]-/.test(code||'')){const t=S.decode(code);return t&&signature(t);}
 const m=/^art3-([0-3])([0-3])([0-2])([0-2])([0-7])$/.exec(code||'');if(!m)return null;
 return {mode:'layered',...Object.fromEntries(ids.map((id,i)=>[id,category(id).items[Number(m[i+1])].id]))};
}
function categories(t){
 if(t.mode==='layered')return layered.map(({id,label})=>({id,label}));
 return ['scene','face','clothes','headwear'].map(id=>({id,label:S.categories.find(c=>c.id===id).label}));
}
function options(t,id){
 if(t.mode==='layered')return category(id).items.map(({id,label})=>[id,label]);
 return S.options(id,t);
}
function currentLabel(t,id){return options(t,id).find(([value])=>value===t[id])?.[1]||t[id];}
function choose(t,id,value){
 if(!options(t,id).some(([v])=>v===value))throw Error('Unavailable trait');
 if(t.mode==='layered')return {traits:{...t,[id]:value},notes:[]};
 const r=S.resolve({...t,[id]:value},id);return {traits:signature(r.traits),notes:r.notes};
}
function plans(t){
 if(!valid(t))throw Error('Unknown PFP combination');
 if(t.mode==='portraits')return S.plans(t).map(p=>({...p,dest:[0,0,1,1]}));
 const bg=S.plans({...S.defaultLook,scene:t.scene})[0];
 const layers=[{...bg,dest:[0,0,1,1]}];
 // The heads include neck pixels. Collars correctly occlude neck edges; hats and eyewear sit in front.
 for(const id of ['face','clothes','eyewear','headwear']){
  const item=layerItem(id,t);if(item.asset)layers.push({asset:item.asset,rect:item.rect,dest:item.dest});
 }
 return layers;
}
function describe(t){return categories(t).map(c=>currentLabel(t,c.id)).join(' · ');}
function allLayered(){
 return M.faces.flatMap(f=>M.clothes.flatMap(c=>M.headwear.flatMap(h=>M.eyewear.flatMap(e=>scenes.map(s=>({mode:'layered',face:f.id,clothes:c.id,headwear:h.id,eyewear:e.id,scene:s.id}))))));
}
function seedHash(seed){let h=2166136261;for(const c of String(seed)){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0;}
function generate(seed,mode='layered'){
 seed=String(seed);if(seed.startsWith('art1:'))return signature(S.generate(seed));
 if(seed.startsWith('art2:'))return signature(S.generate(seed.slice(5)));
 if(mode==='portraits')return signature(S.generate(seed));
 const list=allLayered();return list[seedHash(seed)%list.length];
}
const presets={
 layered:M.faces.map((f,i)=>({...art3Default,face:f.id,clothes:M.clothes[i].id,scene:scenes[i].id})),
 portraits:S.presets.map(signature)
};
const api={assets,modeAssets,defaults,presets,valid,encode,decode,categories,options,currentLabel,choose,plans,describe,allLayered,generate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRPFP=api;
})(typeof globalThis!=='undefined'?globalThis:this);
