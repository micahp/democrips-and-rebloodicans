/* Asset-driven PFP catalog. Public figure portraits are cosmetic art, never game personas. */
(function(root){
'use strict';
const assets=Object.freeze({
 characters:'art/illustrated/characters.webp',
 characters2:'art/illustrated/characters2.webp',
 characters3:'art/illustrated/characters3.webp',
 characters4:'art/illustrated/characters4.webp',
 backgrounds:'art/illustrated/backgrounds.webp',
 backgrounds2:'art/illustrated/backgrounds2.webp'
});
const v=(clothes,label,headwear='none')=>({clothes,label,headwear});
// A look drawn in a different atlas carries its own asset/row/col.
const v4=(col,clothes,label,headwear='none',row=0)=>({clothes,label,headwear,asset:'characters4',row,col});
// Do not reorder identities, variants or scenes: their indices are versioned character codes.
const portraits=[
 {id:'close-cut',label:'Obama',publicFigure:true,asset:'characters',row:0,looks:[v('suit','Navy suit'),v('track','Red track jacket'),v('hoodie','Gray hoodie'),v4(0,'suit','Navy suit','maga'),v4(0,'track','Red track jacket','maga',1),v4(0,'hoodie','Gray hoodie','maga',2)]},
 {id:'braids',label:'Braids',asset:'characters',row:1,looks:[v('suit','Navy suit'),v('track','Red track jacket'),v('hoodie','Gray hoodie'),v4(1,'suit','Navy suit','maga'),v4(1,'track','Red track jacket','maga',1),v4(1,'hoodie','Gray hoodie','maga',2)]},
 {id:'waves',label:'Wavy hair',asset:'characters',row:2,looks:[v('suit','Navy suit'),v('track','Red track jacket'),v('hoodie','Gray hoodie'),v4(2,'suit','Navy suit','maga'),v4(2,'track','Red track jacket','maga',1),v4(2,'hoodie','Gray hoodie','maga',2)]},
 {id:'mustache',label:'Mustache',asset:'characters2',row:0,looks:[v('flannel','Red flannel'),v('canvas-jacket','Canvas jacket'),v('flannel','Red flannel','maga')]},
 {id:'brunette',label:'Brunette',asset:'characters2',row:1,looks:[v('denim','Denim shirt'),v('cream-blazer','Cream blazer'),v('denim','Denim shirt','maga')]},
 {id:'trump',label:'Trump',publicFigure:true,asset:'characters2',row:2,looks:[v('red-tie-suit','Navy suit / red tie'),v('golf-polo','Black golf polo'),v('red-tie-suit','Navy suit / red tie','maga')]},
 {id:'ginger',label:'Ginger',asset:'characters3',row:0,looks:[v('work-shirt','Olive work shirt'),v('charcoal-hoodie','Charcoal hoodie'),v('work-shirt','Olive work shirt','maga')]},
 {id:'silver-blonde',label:'Silver blonde',asset:'characters3',row:1,looks:[v('navy-blazer','Navy blazer'),v('rose-sweater','Rose sweater'),v('rose-sweater','Rose sweater','maga')]},
 {id:'ye-masked',label:'Ye / interview',publicFigure:true,asset:'characters3',row:2,looks:[v('interview-jacket','Racing jacket and orange net','mask'),v('black-hoodie','Black hoodie','mask'),v('black-bomber','Black bomber jacket','mask')]}
];
const scenes=[
 ['capitol','Capitol'],['palms','Palm sunset'],['city','City overpass'],['desert','Desert sunset'],
 ['broadcast','Broadcast studio'],['main-street','Small-town main street'],['courthouse','Courthouse'],['texas','Texas flag']
];
const headwear=[['none','None'],['maga','Red MAGA cap'],['mask','Black face mask']];
const findFace=id=>portraits.find(p=>p.id===id);
const uniquePairs=pairs=>Array.from(new Map(pairs).entries());
const categories=[
 {id:'face',label:'Portrait',values:portraits.map(p=>[p.id,p.label])},
 {id:'clothes',label:'Outfit',values:uniquePairs(portraits.flatMap(p=>p.looks.map(l=>[l.clothes,l.label])))},
 {id:'headwear',label:'Headwear',values:headwear},
 {id:'scene',label:'Background',values:scenes}
];
const defaultLook={face:'close-cut',clothes:'suit',headwear:'none',scene:'capitol'};
const variant=(p,t)=>p&&p.looks.find(l=>l.clothes===t.clothes&&l.headwear===(t.headwear??'none'));
const valid=t=>!!t&&!!variant(findFace(t.face),t)&&scenes.some(s=>s[0]===t.scene);
const make=(p,l,scene)=>({face:p.id,clothes:l.clothes,headwear:l.headwear,scene});
function encode(t){
 if(!valid(t))throw Error('Unknown or unavailable illustrated trait combination');
 const f=portraits.findIndex(p=>p.id===t.face),p=portraits[f];
 const o=p.looks.indexOf(variant(p,t)),s=scenes.findIndex(x=>x[0]===t.scene);
 // Versioned codes: art1 = original 36, art2 = expanded catalog, art3 = fourth-look cells.
 const version=o<3?(f<3&&s<4?'art1-':'art2-'):'art3-';
 return version+f+o+s;
}
function decode(s){
 const m=/^art([123])-([0-8])([0-5])([0-7])$/.exec(s||'');
 if(!m)return null;
 const [,version,face,outfit,scene]=m,f=Number(face),o=Number(outfit),b=Number(scene);
 if(version==='1'&&(f>=3||b>=4))return null;
 if(version!=='3'&&o>2)return null;
 const p=portraits[f];
 if(!p||!p.looks[o])return null;
 return make(p,p.looks[o],scenes[b][0]);
}
function options(id,t){
 const p=findFace(t.face)||portraits[0];
 if(id==='clothes')return uniquePairs(p.looks.map(l=>[l.clothes,l.label]));
 if(id==='headwear')return headwear.filter(([h])=>p.looks.some(l=>l.headwear===h));
 const cat=categories.find(c=>c.id===id);return cat?cat.values:[];
}
function resolve(t,changed){
 const p=findFace(t.face)||portraits[0],scene=scenes.some(s=>s[0]===t.scene)?t.scene:scenes[0][0];
 let l=variant(p,t);
 if(!l){
  // Give the explicitly changed control priority; never render an unillustrated combination.
  if(changed==='headwear')l=p.looks.find(x=>x.headwear===t.headwear);
  if(!l&&changed==='clothes')l=p.looks.find(x=>x.clothes===t.clothes);
  if(!l)l=p.looks.find(x=>x.clothes===t.clothes)||p.looks.find(x=>x.headwear===(t.headwear??'none'))||p.looks[0];
 }
 const next=make(p,l,scene),notes=[];
 if(changed==='headwear'&&next.clothes!==t.clothes)notes.push('Outfit changed to the illustrated version that fits this headwear.');
 if(changed==='clothes'&&next.headwear!==(t.headwear??'none'))notes.push('Headwear changed because that outfit has no matching illustrated variant.');
 if(changed==='face'&&(next.clothes!==t.clothes||next.headwear!==(t.headwear??'none')))notes.push('Showing an available illustrated outfit for this portrait.');
 return {traits:next,notes};
}
const allLooks=()=>portraits.flatMap(p=>p.looks.flatMap(l=>scenes.map(s=>make(p,l,s[0]))));
function generate(seed){
 const text=String(seed),legacy=text.startsWith('art1:'),input=legacy?text.slice(5):text;
 let h=2166136261;
 for(const ch of input){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}
 if(legacy)return decode('art1-'+((h>>>0)%3)+((h>>>8)%3)+((h>>>16)%4));
 const list=allLooks();return list[(h>>>0)%list.length];
}
function describe(t){
 if(!valid(t))throw Error('Unknown illustrated trait');
 const p=findFace(t.face),l=variant(p,t),bg=scenes.find(s=>s[0]===t.scene)[1];
 return [p.label,l.label,l.headwear==='none'?null:headwear.find(h=>h[0]===l.headwear)[1],bg].filter(Boolean).join(' · ');
}
function plans(t){
 if(!valid(t))throw Error('Unknown illustrated trait');
 const p=findFace(t.face),l=variant(p,t),c=p.looks.indexOf(l),s=scenes.findIndex(x=>x[0]===t.scene),cell=s%4;
 // Each atlas is 1254^2. Inset two px from each tile edge to bypass divider artifacts.
 // Looks drawn in their own atlas override the portrait's asset/row/column.
 const fg=l.asset||p.asset,col=l.col??c,row=l.row??p.row;
 return [{asset:s<4?'backgrounds':'backgrounds2',rect:[(cell%2)*627+2,Math.floor(cell/2)*627+2,623,623]},
 {asset:fg,rect:[col*418+2,row*418+2,414,414]}];
}
// One distinctive starting look per face. Create exposes every valid alternative.
const presetSpec=[
 [0,0,0],[1,1,1],[2,2,2],[3,2,7],[4,1,6],[5,2,0],[6,0,5],[7,2,6],[8,0,4]
];
const presets=presetSpec.map(([f,o,s])=>make(portraits[f],portraits[f].looks[o],scenes[s][0]));
const api={assets,portraits,categories,defaultLook,valid,encode,decode,options,resolve,allLooks,generate,describe,plans,presets};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRIllustrated=api;
})(typeof globalThis!=='undefined'?globalThis:this);
