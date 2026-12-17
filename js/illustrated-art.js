/* Asset-driven PFP catalog. Appearance is independent of the game. */
(function(root){
'use strict';
const categories = [
 {id:'face',label:'Face',values:[['close-cut','Close-cut'],['braids','Braids'],['waves','Wavy hair']]},
 {id:'clothes',label:'Outfit',values:[['suit','Navy suit'],['track','Red track jacket'],['hoodie','Gray hoodie']]},
 {id:'scene',label:'Background',values:[['capitol','Capitol'],['palms','Palm sunset'],['city','City overpass'],['desert','Desert sunset']]}
];
const defaultLook={face:'close-cut',clothes:'suit',scene:'capitol'};
const valid=t=>!!t&&categories.every(c=>c.values.some(v=>v[0]===t[c.id]));
const encode=t=>{if(!valid(t))throw Error('Unknown illustrated trait');return 'art1-'+categories.map(c=>c.values.findIndex(v=>v[0]===t[c.id])).join('')};
const decode=s=>{
 const m=/^art1-([0-2])([0-2])([0-3])$/.exec(s||'');
 return m?Object.fromEntries(categories.map((c,i)=>[c.id,c.values[Number(m[i+1])][0]])):null;
};
function generate(seed){
 let h=2166136261;
 for (const ch of String(seed)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}
 return decode('art1-'+(h>>>0)%3+((h>>>8)%3)+((h>>>16)%4));
}
const describe=t=>categories.map(c=>c.values.find(v=>v[0]===t[c.id])[1]).join(' · ');
const plans=t=>{
 if(!valid(t))throw Error('Unknown illustrated trait');
 const [r,c,s]=categories.map(a=>a.values.findIndex(v=>v[0]===t[a.id]));
 // Atlas cells are 418 and 627 px. Inset two pixels to avoid tile-divider artifacts.
 return [{asset:'backgrounds',rect:[(s%2)*627+2,Math.floor(s/2)*627+2,623,623]},
 {asset:'characters',rect:[c*418+2,r*418+2,414,414]}];
};
const presets=Array.from({length:9},(_,i)=>({face:categories[0].values[Math.floor(i/3)][0],clothes:categories[1].values[i%3][0],scene:categories[2].values[(Math.floor(i/3)+i%3)%4][0]}));
const api={categories,defaultLook,valid,encode,decode,generate,describe,plans,presets};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRIllustrated=api;
})(typeof globalThis!=='undefined'?globalThis:this);
