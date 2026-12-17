const test=require('node:test'),assert=require('node:assert/strict'),A=require('../js/illustrated-art.js');
test('216 available looks are distinct versioned codes and bounded atlas cells',()=>{
 const codes=new Set();
 const combinations=A.allLooks();assert.equal(combinations.length,216);
 for(const t of combinations){
  assert.ok(A.valid(t));const code=A.encode(t);codes.add(code);assert.deepEqual(A.decode(code),t);
  const [bg,fg]=A.plans(t);assert.ok(bg.asset.startsWith('backgrounds'));assert.ok(fg.asset.startsWith('characters'));
  for(const {asset,rect:[x,y,w,h]} of [bg,fg]){assert.ok(A.assets[asset]);assert.ok(x>=0&&y>=0&&x+w<=1254&&y+h<=1254);}
 }
 assert.equal(codes.size,216);assert.equal(A.portraits.length,9);
});
test('all prior 36 art1 links keep their original images and codes',()=>{
 for(let f=0;f<3;f++)for(let o=0;o<3;o++)for(let s=0;s<4;s++){
  const code='art1-'+f+o+s,t=A.decode(code);
  assert.equal(A.encode(t),code);assert.equal(t.headwear,'none');
  assert.deepEqual(A.plans(t),[{asset:'backgrounds',rect:[s%2*627+2,Math.floor(s/2)*627+2,623,623]},{asset:'characters',rect:[o*418+2,f*418+2,414,414]}]);
 }
 assert.equal(A.decode('art1-304'),null);assert.equal(A.decode('art2-999'),null);
 assert.equal(A.decode('v2-123'),null);
 for(const seed of ['houston','test','texas','abc']){let h=2166136261;for(const ch of seed){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}assert.equal(A.encode(A.generate('art1:'+seed)),'art1-'+((h>>>0)%3)+((h>>>8)%3)+((h>>>16)%4));}
});
test('seeded generation stable and cosmetic only, with full catalog coverage',()=>{
 const drawn=new Set();
 for(let i=0;i<2000;i++){const t=A.generate('seed-'+i);assert.ok(A.valid(t));assert.deepEqual(A.generate('seed-'+i),t);assert.deepEqual(Object.keys(t),['face','clothes','headwear','scene']);drawn.add(A.encode(t));}
 assert.ok(drawn.size>=200);
});
test('background changes preserve foreground exactly',()=>{
 for(const p of A.presets)assert.deepEqual(A.plans(p)[1],A.plans({...p,scene:'broadcast'})[1]);
});
test('MAGA cap has five independent portrait identities and is selectable; incompatible outfits resolve explicitly',()=>{
 const caps=A.allLooks().filter(t=>t.headwear==='maga');
 assert.equal(new Set(caps.map(t=>t.face)).size,5);assert.equal(caps.length,40);
 for(const face of ['mustache','brunette','trump','ginger','silver-blonde']){
  const p=A.portraits.find(p=>p.id===face),bare=p.looks.find(l=>l.clothes!==p.looks[2].clothes&&l.headwear==='none');
  const t={face,clothes:bare.clothes,scene:'capitol',headwear:'none'};
  assert.ok(A.options('headwear',t).some(([v])=>v==='maga'));
  const cap=A.resolve({...t,headwear:'maga'},'headwear');
  assert.equal(cap.traits.headwear,'maga');assert.ok(A.valid(cap.traits));assert.equal(cap.traits.clothes,p.looks[2].clothes);assert.ok(cap.notes.length);
  const next=A.resolve({...cap.traits,clothes:bare.clothes},'clothes');
  assert.ok(A.valid(next.traits));assert.equal(next.traits.headwear,'none');assert.ok(next.notes.length);
 }
});
test('Ye has interview look on broadcast background and three compatible masked variants',()=>{
 const ye=A.presets.find(t=>t.face==='ye-masked');
 assert.deepEqual(ye,{face:'ye-masked',clothes:'interview-jacket',headwear:'mask',scene:'broadcast'});
 assert.deepEqual(A.options('headwear',ye),[['mask','Black face mask']]);
 assert.equal(A.allLooks().filter(x=>x.face==='ye-masked').length,24);
 assert.ok(!A.valid({...ye,headwear:'none'}));
 assert.equal(A.resolve({...ye,face:'trump'},'face').traits.face,'trump');
});
test('every combination of UI controls resolves into an available image',()=>{
 for(const current of A.allLooks())for(const c of A.categories)for(const [value] of A.options(c.id,current)){
  const next=A.resolve({...current,[c.id]:value},c.id).traits;
  assert.ok(A.valid(next),JSON.stringify({current,c:c.id,value,next}));
  assert.equal(next[c.id],value);
 }
});
