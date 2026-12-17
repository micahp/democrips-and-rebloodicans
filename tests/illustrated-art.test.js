const test=require('node:test'),assert=require('node:assert/strict'),A=require('../js/illustrated-art.js');
test('288 available looks are distinct versioned codes and bounded atlas cells',()=>{
 const codes=new Set();
 const combinations=A.allLooks();assert.equal(combinations.length,288);
 for(const t of combinations){
  assert.ok(A.valid(t));const code=A.encode(t);codes.add(code);assert.deepEqual(A.decode(code),t);
  const [bg,fg]=A.plans(t);assert.ok(bg.asset.startsWith('backgrounds'));assert.ok(fg.asset.startsWith('characters'));
  for(const {asset,rect:[x,y,w,h]} of [bg,fg]){assert.ok(A.assets[asset]);assert.ok(x>=0&&y>=0&&x+w<=1254&&y+h<=1254);}
 }
 assert.equal(codes.size,288);assert.equal(A.portraits.length,9);
});
test('nine new MAGA cells live in characters4 with art3 codes; every prior code is unchanged',()=>{
 const atlasCol={ 'close-cut':0,'braids':1,'waves':2 };
 for(const [id,col] of Object.entries(atlasCol)){
  const p=A.portraits.find(p=>p.id===id),f=A.portraits.findIndex(p=>p.id===id);
  for(const [o,row] of [[3,0],[4,1],[5,2]]){
   const look=p.looks[o];
   assert.equal(look.headwear,'maga');assert.equal(look.asset,'characters4');assert.equal(look.col,col);assert.equal(look.row,row);
   const t={face:id,clothes:look.clothes,headwear:'maga',scene:'capitol'};
   assert.ok(A.valid(t));
   assert.deepEqual(A.plans(t)[1],{asset:'characters4',rect:[col*418+2,row*418+2,414,414]});
   const code=A.encode(t);assert.equal(code,'art3-'+f+o+'0');
   assert.deepEqual(A.decode(code),t);
  }
 }
 // Prior codes keep their original cells.
 assert.deepEqual(A.plans({face:'close-cut',clothes:'suit',headwear:'none',scene:'capitol'})[1],{asset:'characters',rect:[2,2,414,414]});
 assert.equal(A.encode(A.decode('art2-304')),'art2-304');assert.equal(A.decode('art3-830'),null);assert.equal(A.decode('art3-330'),null);assert.equal(A.decode('art3-537'),null);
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
test('MAGA cap has eight independent portrait identities and is selectable; incompatible outfits resolve explicitly',()=>{
 const caps=A.allLooks().filter(t=>t.headwear==='maga');
 assert.equal(new Set(caps.map(t=>t.face)).size,8);assert.equal(caps.length,112);
 for(const face of ['mustache','brunette','trump','ginger','silver-blonde']){
  const p=A.portraits.find(p=>p.id===face),capClothes=p.looks.find(l=>l.headwear==='maga').clothes;
  const bare=p.looks.find(l=>l.clothes!==capClothes&&l.headwear==='none');
  const t={face,clothes:bare.clothes,scene:'capitol',headwear:'none'};
  assert.ok(A.options('headwear',t).some(([v])=>v==='maga'));
  const cap=A.resolve({...t,headwear:'maga'},'headwear');
  assert.equal(cap.traits.headwear,'maga');assert.ok(A.valid(cap.traits));assert.equal(cap.traits.clothes,capClothes);
  assert.ok(cap.notes.length);
  const next=A.resolve({...cap.traits,clothes:bare.clothes},'clothes');
  assert.ok(A.valid(next.traits));assert.equal(next.traits.headwear,'none');
 }
 // The three suit identities now wear the cap on every outfit: no correction, outfit preserved.
 for(const face of ['close-cut','braids','waves']){
  const p=A.portraits.find(p=>p.id===face);
  for(const outfit of ['suit','track','hoodie']){
   const t={face,clothes:outfit,scene:'capitol',headwear:'none'};
   const cap=A.resolve({...t,headwear:'maga'},'headwear');
   assert.equal(cap.traits.headwear,'maga');assert.equal(cap.traits.clothes,outfit);assert.ok(A.valid(cap.traits));
   assert.equal(cap.notes.length,0);
   const back=A.resolve({...cap.traits,headwear:'none'},'headwear');
   assert.equal(back.traits.clothes,outfit);assert.equal(back.traits.headwear,'none');
  }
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
