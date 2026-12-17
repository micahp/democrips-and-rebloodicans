/* Prepare a reviewable batch of PNGs + metadata; no network, wallet or minting. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const C=require('../js/collection.js');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function prepare(drafts){
 if(!Array.isArray(drafts)||!drafts.length)throw Error('Provide at least one portrait draft');
 const codes=new Set(),images=new Set();
 return drafts.map(draft=>{
  const code=draft?.properties?.portrait_code;
  if(!code||C.canonical(code)!==code)throw Error('Invalid or noncanonical portrait code');
  const normalized=C.metadata(code,draft.image);
  if(draft.properties.catalog_revision!==normalized.properties.catalog_revision)throw Error('Catalog revision mismatch: '+code);
  const encoded=draft.image.slice('data:image/png;base64,'.length);
  const bytes=Buffer.from(encoded,'base64');
  if(!encoded||bytes.toString('base64')!==encoded||bytes.length>16*1024*1024)throw Error('Invalid PNG payload: '+code);
  const sig=Buffer.from([137,80,78,71,13,10,26,10]);
  if(bytes.length<33||!bytes.subarray(0,8).equals(sig)||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)!==1024||bytes.readUInt32BE(20)!==1024||bytes.toString('hex',bytes.length-12)!=='0000000049454e44ae426082')throw Error('Expected a complete 1024×1024 PNG: '+code);
  const digest=sha(bytes);
  if(codes.has(code)||images.has(digest))throw Error('Duplicate code or image: '+code);
  codes.add(code);images.add(digest);
  const imagePath='images/'+digest+'.png',metadataPath='metadata/'+code+'.json';
  const metadata={...normalized,image:'../'+imagePath,properties:{...normalized.properties,image_sha256:digest,status:'staged-draft'}};
  return {code,bytes,imagePath,metadataPath,metadata,digest};
 });
}
function writeBatch(drafts,out){
 const entries=prepare(drafts);
 // Refuse overwriting an existing batch. Validation runs before any files are created.
 fs.mkdirSync(out);fs.mkdirSync(path.join(out,'images'));fs.mkdirSync(path.join(out,'metadata'));
 const manifest={status:'staged-draft',entries:entries.map(e=>{
  fs.writeFileSync(path.join(out,e.imagePath),e.bytes,{flag:'wx'});
  const data=JSON.stringify(e.metadata,null,2)+'\n';
  fs.writeFileSync(path.join(out,e.metadataPath),data,{flag:'wx'});
  return {code:e.code,image:e.imagePath,image_sha256:e.digest,metadata:e.metadataPath,metadata_sha256:sha(data)};
 })};
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return manifest;
}
if(require.main===module){
 try{
  const [out,...inputs]=process.argv.slice(2);
  if(!out||!inputs.length)throw Error('Usage: node tools/prepare-collection.js NEW_OUTPUT_DIR draft.json [draft.json ...]');
  const manifest=writeBatch(inputs.map(f=>JSON.parse(fs.readFileSync(f,'utf8'))),out);
  console.log('Prepared '+manifest.entries.length+' draft(s) in '+out+'. No NFTs minted.');
 }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={prepare,writeBatch};
