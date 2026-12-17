/* Cosmetic selections and guest saves. No wallet or token ownership implied. */
(function(root){
'use strict';
const A=typeof module!=='undefined'&&module.exports?require('./illustrated-art.js'):root.DRIllustrated;
const KEY='dr.collection.v1';
function canonical(code){const traits=A.decode(code);return traits?A.encode(traits):null;}
function read(storage){
 const raw=storage.getItem(KEY);
 if(raw===null)return {active:null,codes:[]};
 const data=JSON.parse(raw);
 if(!data||!Array.isArray(data.codes))throw Error('Unreadable saved collection; export or reset your browser data before replacing it.');
 const codes=[...new Set(data.codes.map(canonical).filter(Boolean))];
 const active=canonical(data.active);
 return {active:codes.includes(active)?active:null,codes};
}
function save(storage,code){
 code=canonical(code);if(!code)throw Error('Unavailable portrait');
 const data=read(storage);
 if(!data.codes.includes(code))data.codes.push(code);
 data.active=code;
 storage.setItem(KEY,JSON.stringify(data));return data;
}
function remove(storage,code){
 code=canonical(code);const data=read(storage);
 data.codes=data.codes.filter(c=>c!==code);
 if(data.active===code)data.active=null;
 storage.setItem(KEY,JSON.stringify(data));return data;
}
function metadata(code,image){
 code=canonical(code);
 if(!code||typeof image!=='string'||!image.startsWith('data:image/png;base64,'))throw Error('A valid portrait and PNG are required');
 const traits=A.decode(code);
 return {name:'Democrips & Rebloodicans • '+code,description:'Draft collectible portrait. No token or gameplay rights conveyed.',
  image,attributes:A.categories.map(c=>({trait_type:c.label,value:c.values.find(([id])=>id===traits[c.id])[1]})),
  properties:{portrait_code:code,catalog_revision:'28962dba041510f3e20948f358095a346fe0f113',status:'draft-rights-review'}};
}
const api={KEY,canonical,read,save,remove,metadata};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRCollection=api;
})(typeof globalThis!=='undefined'?globalThis:this);
