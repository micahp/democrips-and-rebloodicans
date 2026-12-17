const test=require('node:test'),assert=require('node:assert/strict'),A=require('../js/illustrated-art.js');
test('all 36 unique combinations round trip and use bounded atlas cells',()=>{
 const codes=new Set();
 for(const [face] of A.categories[0].values)for(const [clothes] of A.categories[1].values)for(const [scene] of A.categories[2].values){
  const t={face,clothes,scene},code=A.encode(t);codes.add(code);assert.deepEqual(A.decode(code),t);
  const [bg,fg]=A.plans(t);assert.equal(bg.asset,'backgrounds');assert.equal(fg.asset,'characters');
  for(const {rect:[x,y,w,h]} of [bg,fg])assert.ok(x>=0&&y>=0&&x+w<=1254&&y+h<=1254);
 }
 assert.equal(codes.size,36);
});
test('invalid codes rejected; seed stable; no game identity fields',()=>{
 assert.equal(A.decode('art1-999'),null);assert.equal(A.decode('v2-123'),null);
 for(let i=0;i<1000;i++){const a=A.generate('seed-'+i);assert.ok(A.valid(a));assert.deepEqual(A.generate('seed-'+i),a);assert.deepEqual(Object.keys(a),['face','clothes','scene']);}
});
test('background changes preserve portrait cell',()=>{
 const t=A.defaultLook;assert.deepEqual(A.plans(t)[1],A.plans({...t,scene:'palms'})[1]);
});
