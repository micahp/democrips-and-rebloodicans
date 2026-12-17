// Optional pixel-level audit: npm install --no-save @napi-rs/canvas
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const P=require('../js/pfp'),R=require('../js/pfp-renderer'),S=require('../js/illustrated-art');
(async()=>{
 const root=path.resolve(__dirname,'..'),renderer=R.createRenderer(p=>loadImage(path.join(root,p)));
 const all=[...P.allLayered(),...S.allLooks().map(t=>({...t,mode:'portraits'}))];
 const size=320,canvas=createCanvas(size,size),hashes=new Set();
 for(const mode of ['layered','portraits']){
  const images=await renderer.readiness(mode),looks=all.filter(t=>t.mode===mode);
  let count=0;
  for(const t of looks){
   renderer.paint(canvas,t,size,images);
   const rgba=canvas.getContext('2d').getImageData(0,0,size,size).data;
   for(let i=3;i<rgba.length;i+=4)if(rgba[i]!==255)throw Error('Transparent pixel: '+P.encode(t));
   const hash=createHash('sha256').update(rgba).digest('hex');
   if(hashes.has(hash))throw Error('Duplicate pixels: '+P.encode(t));hashes.add(hash);count++;
  }
  console.log(mode+': '+count+' opaque, pixel-distinct renders');
 }
 const images=await renderer.readiness('layered'),sheet=createCanvas(4*320,4*320),ctx=sheet.getContext('2d');
 const base=P.defaults.layered,faces=P.options(base,'face'),clothes=P.options(base,'clothes'),hats=P.options(base,'headwear'),glasses=P.options(base,'eyewear'),scenes=P.options(base,'scene');
 for(let i=0;i<16;i++){
  const t={...base,face:faces[Math.floor(i/4)][0],clothes:clothes[i%4][0],headwear:hats[(i+Math.floor(i/4))%3][0],eyewear:glasses[(i+1)%3][0],scene:scenes[i%8][0]};
  renderer.paint(canvas,t,1024,images);
  const exported=canvas.toBuffer('image/png'),decoded=await loadImage(exported);
  if(decoded.width!==1024||decoded.height!==1024)throw Error('Unexpected export dimensions');
  ctx.drawImage(decoded,i%4*320,Math.floor(i/4)*320,320,320);
 }
 fs.writeFileSync(path.join(root,'art/modular/preview.jpg'),sheet.toBuffer('image/jpeg',90));
 console.log('16 decoded 1024px PNG exports; wrote runtime portrait contact sheet.');
})().catch(e=>{console.error(e);process.exitCode=1});
