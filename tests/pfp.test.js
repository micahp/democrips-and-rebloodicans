const test=require('node:test'),assert=require('node:assert/strict'),P=require('../js/pfp.js'),R=require('../js/pfp-renderer.js'),old=require('../js/illustrated-art.js'),G=require('../js/game-model.js');
test('all 1,152 art3 combinations have real independent layers, unique codes and in-bounds source/dest rectangles',()=>{
 const looks=P.allLayered(),codes=new Set();
 assert.equal(looks.length,1152);
 for(const t of looks){
  assert.ok(P.valid(t));const code=P.encode(t);assert.deepEqual(P.decode(code),t);codes.add(code);
  const plans=P.plans(t);assert.deepEqual(plans.slice(1,3).map(p=>p.asset),['heads','garments']);
  for(const {asset,rect:[x,y,w,h],dest:[dx,dy,dw,dh]} of plans){
   const a=P.assets[asset];assert.ok(a);assert.ok(x>=0&&y>=0&&x+w<=a.width+1e-9&&y+h<=a.height+1e-9);
   assert.ok(dx>=0&&dy>=0&&dx+dw<=1+1e-9&&dy+dh<=1+1e-9);
  }
 }
 assert.equal(codes.size,1152);
});
test('changing any art3 trait leaves other selections and layers unchanged',()=>{
 const a={...P.defaults.layered,headwear:'maga',eyewear:'aviators'};
 for(const c of P.categories(a)){
  for(const [v] of P.options(a,c.id)){
   const b=P.choose(a,c.id,v).traits;
   assert.deepEqual(b,{...a,[c.id]:v});
   assert.ok(P.valid(b));
   const orig=P.plans(a),next=P.plans(b);
   const other=orig.filter(p=>!(c.id==='scene'?p.asset.startsWith('backgrounds'):c.id==='face'?p.asset==='heads':c.id==='clothes'?p.asset==='garments':c.id==='headwear'||c.id==='eyewear'?p.asset==='accessories':false));
   for(const layer of other)assert.ok(next.some(n=>JSON.stringify(n)===JSON.stringify(layer)));
  }
 }
});
test('all 216 art1/art2 codes reproduce exactly the original art',()=>{
 for(const t of old.allLooks()){
  const code=old.encode(t),decoded=P.decode(code);assert.equal(P.encode(decoded),code);
  assert.deepEqual(P.plans(decoded),old.plans(t).map(p=>({...p,dest:[0,0,1,1]})));
 }
 assert.equal(P.encode(P.generate('art1:houston')),old.encode(old.generate('art1:houston')));
 assert.equal(P.encode(P.generate('art2:houston')),old.encode(old.generate('houston')));
 assert.equal(P.decode('art3-99999'),null);
});
test('art3 generator stable and supports every category without force rules',()=>{
 for(let i=0;i<2000;i++){const a=P.generate('seed-'+i);assert.ok(P.valid(a));assert.deepEqual(P.generate('seed-'+i),a);}
});
test('renderer draws the same ordered plan for thumbnails and export, caches assets',async()=>{
 const loaded=[],r=R.createRenderer(async path=>{loaded.push(path);const a=Object.values(P.assets).find(x=>x.path===path);return {path,width:a.width,height:a.height}});
 const t={...P.defaults.layered,headwear:'maga',eyewear:'aviators'},img=await r.readiness('layered');
 const fake=()=>{const calls=[];return {calls,setAttribute(){},getContext(){return {drawImage:(image,...args)=>calls.push([image.path,...args])}}}};
 for(const size of [184,623,1024]){const c=fake();r.paint(c,t,size,img);assert.deepEqual(c.calls,P.plans(t).map(p=>[P.assets[p.asset].path,...p.rect,...p.dest.map(n=>n*size)]));}
 await r.readiness('layered');assert.equal(loaded.length,5);
 await r.readiness('portraits');assert.equal(loaded.length,8);
});
test('image-free game model matches the former campaign, independent of the creator',()=>{
 const initial=G.initial();assert.equal(G.canMove(initial,'ad'),false);assert.equal(G.canMove(initial,'deal'),false);
 let state=initial;for(const k of ['shift','ad','shift','ad'])state=G.move(state,k);
 assert.deepEqual(state,{days:0,cash:0,votes:9});assert.equal(G.result(state),'Elected');
 assert.equal(G.move(state,'walk'),state);
});
