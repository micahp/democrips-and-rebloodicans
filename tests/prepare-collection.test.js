const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib');
const C=require('../js/collection.js'),B=require('../tools/prepare-collection.js');
function crc32(data){let crc=-1;for(const byte of data){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^-1)>>>0}
function chunk(type,data){const body=Buffer.concat([Buffer.from(type),data]),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([len,body,crc])}
function png(value=0){
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(1024,0);ihdr.writeUInt32BE(1024,4);ihdr[8]=8;
 const row=Buffer.alloc(1025,value);row[0]=0;const raw=Buffer.concat(Array(1024).fill(row));
 return 'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
test('prepares actual PNG and canonical metadata with immutable hashes; refuses duplicate and overwrite',()=>{
 const a=C.metadata('art1-000',png()),b=C.metadata('art1-001',png(1));
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dr-mint-')),out=path.join(tmp,'batch');
 try{
  const manifest=B.writeBatch([a,b],out);assert.equal(manifest.entries.length,2);
  for(const e of manifest.entries){const m=JSON.parse(fs.readFileSync(path.join(out,e.metadata),'utf8'));assert.equal(m.properties.portrait_code,e.code);assert.equal(m.properties.image_sha256,e.image_sha256);assert.equal(fs.existsSync(path.resolve(out,'metadata',m.image)),true)}
  assert.throws(()=>B.writeBatch([a],out),/EEXIST/);assert.throws(()=>B.prepare([a,a]),/Duplicate/);
  assert.throws(()=>B.prepare([a,C.metadata('art1-001',a.image)]),/Duplicate/);
  assert.throws(()=>B.prepare([{...a,image:'data:image/png;base64,AAAA'}]),/PNG/);
  assert.throws(()=>B.prepare([{...a,properties:{...a.properties,catalog_revision:'other'}}]),/revision/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('pinned batch verification matches exact image and metadata bytes; rejects substitutions',async()=>{
 const V=require('../tools/verify-pinned');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dr-pin-')),out=path.join(tmp,'batch');
 try{
  B.writeBatch([C.metadata('art1-000',png())],out);
  const [e]=V.readBatch(out),imageUri='ipfs://bafyFixture/image.png',metadataUri='ipfs://bafyFixture/metadata.json';
  const bindings=[{code:e.code,imageUri,metadataUri}];
  const image=fs.readFileSync(path.join(out,e.image)),meta=Buffer.from(JSON.stringify(V.finalMetadata(e,imageUri),null,2)+'\n');
  const result=await V.verifyPinned(out,bindings,async uri=>uri===imageUri?image:meta);
  assert.equal(result.entries[0].image_sha256,e.image_sha256);
  await assert.rejects(V.verifyPinned(out,bindings,async uri=>uri===imageUri?Buffer.from('wrong'):meta),/image hash mismatch/);
  await assert.rejects(V.verifyPinned(out,bindings,async uri=>uri===imageUri?image:Buffer.from('{}')),/metadata bytes mismatch/);
  await assert.rejects(V.verifyPinned(out,[{...bindings[0],metadataUri:'https://example.com/x'}],async()=>meta),/IPFS binding/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
