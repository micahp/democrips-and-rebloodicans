const test=require('node:test'),assert=require('node:assert/strict'),A=require('../js/illustrated-art.js'),C=require('../js/collection.js'),G=require('../js/citizen.js');
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))}};
const day='2026-12-17T20:00:00Z';
test('all 288 portraits round-trip through save, duplicate prevention, selection, metadata and reload',()=>{
 const storage=memory();
 for(const t of A.allLooks()){
  const code=A.encode(t);C.save(storage,code);assert.equal(C.save(storage,code).active,code);
  const m=C.metadata(code,'data:image/png;base64,AAAA');
  assert.equal(m.properties.portrait_code,code);assert.equal(m.attributes.length,4);assert.equal(m.properties.status,'draft-rights-review');
 }
 const data=C.read(storage);assert.equal(data.codes.length,288);assert.throws(()=>C.save(storage,'bogus'));
 assert.equal(C.remove(storage,data.active).active,null);assert.equal(C.read(storage).codes.length,287);
});
test('citizenship, work, reload and UTC refill',()=>{
 const storage=memory(),p=G.create(storage,'Fictional Citizen','Independent',day);
 assert.equal(p.energy,3);assert.throws(()=>G.create(storage,'Other','Democrips',day));
 for(let i=0;i<3;i++)G.work(storage,day);
 assert.deepEqual([G.read(storage,day).cash,G.read(storage,day).energy],[300,0]);
 assert.throws(()=>G.work(storage,day));assert.equal(G.read(storage,'2026-12-16').energy,0);
 const next=G.work(storage,'2026-12-18');assert.deepEqual([next.cash,next.energy],[400,2]);
});
test('cosmetics and affiliation do not change earnings or energy',()=>{
 const results=[];
 for(const party of G.PARTIES){
  const storage=memory();G.create(storage,'Fictional Citizen',party,day);
  for(const t of A.allLooks()){C.save(storage,A.encode(t));assert.equal(G.read(storage,day).energy,3)}
  results.push(G.work(storage,day));
 }
 for(const r of results)assert.deepEqual([r.cash,r.energy],[100,2]);
});
test('invalid names, party and storage failures are visible',()=>{
 const storage=memory();assert.throws(()=>G.create(storage,'  ','Independent',day));assert.throws(()=>G.create(storage,'Test','bogus',day));
 const bad={getItem:()=>null,setItem:()=>{throw Error('quota')}};
 assert.throws(()=>C.save(bad,'art1-000'),/quota/);assert.throws(()=>G.create(bad,'Test','Independent',day),/quota/);
 storage.setItem(C.KEY,'{');assert.throws(()=>C.read(storage));assert.throws(()=>C.save(storage,'art1-000'));
});
