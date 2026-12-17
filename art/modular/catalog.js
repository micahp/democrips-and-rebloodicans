/* The art3 manifest is an immutable index mapping. Imported artwork is the source of truth.
 * Rects use native source pixels; destinations use fractions of the output square.
 * Add future asset versions without reordering existing IDs. */
(function(root){
'use strict';
const tile=i=>[i%2*627+2,Math.floor(i/2)*627+2,623,623];
const head=(id,label,i)=>({id,label,asset:'heads',rect:tile(i),dest:[0,0,1,1]});
const garment=(id,label,i,offset)=>{
 const [x,y,w,h]=tile(i);
 // Lower raised collars by an asset-level offset, then clip the excess at the lower canvas edge.
 return {id,label,asset:'garments',rect:[x,y,w,h*(1-offset)],dest:[0,offset,1,1-offset]};
};
const overlay=(id,label,rect,dest)=>({id,label,asset:'accessories',rect,dest});
const catalog={
 version:'art3',
 assets:{
  heads:{path:'art/modular/heads.webp',width:1254,height:1254},
  garments:{path:'art/modular/garments.webp',width:1254,height:1254},
  accessories:{path:'art/modular/accessories.webp',width:1263,height:1246}
 },
 faces:[head('goatee','Close-cut / goatee',0),head('stubble','Swept hair / stubble',1),head('curls','Short curls',2),head('bun','Pulled-back hair',3)],
 clothes:[garment('suit','Navy suit',0,.02),garment('track','Red track jacket',1,.075),garment('flannel','Red flannel',2,.075),garment('hoodie','Gray hoodie',3,.065)],
 headwear:[
  {id:'none',label:'No hat'},
  overlay('maga','MAGA cap',[29,86,571,428],[.20,.01,.60,.32]),
  overlay('union','Union cap',[660,86,573,427],[.20,.01,.60,.32])
 ],
 eyewear:[
  {id:'none',label:'No glasses'},
  overlay('aviators','Gold aviators',[15,790,601,311],[.26,.29,.48,.19]),
  overlay('shades','Black shades',[642,801,609,303],[.26,.29,.48,.19])
 ]
};
if(typeof module!=='undefined'&&module.exports)module.exports=catalog;else root.DRModularCatalog=catalog;
})(typeof globalThis!=='undefined'?globalThis:this);
