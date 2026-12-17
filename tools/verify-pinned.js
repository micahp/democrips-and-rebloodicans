'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../js/collection');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const isURI=s=>typeof s==='string'&&/^ipfs:\/\/[A-Za-z0-9]+(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/.test(s);
function readBatch(dir){
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 if(manifest.status!=='staged-draft'||!manifest.entries?.length||manifest.entries.length>100)throw Error('Expected staged batch of 1–100 editions');
 const seen=new Set(),images=new Set();
 return manifest.entries.map(e=>{
  if(C.canonical(e.code)!==e.code||seen.has(e.code)||images.has(e.image_sha256)||!(/^[a-f0-9]{64}$/.test(e.image_sha256))||e.image!=='images/'+e.image_sha256+'.png'||e.metadata!=='metadata/'+e.code+'.json')throw Error('Invalid staged edition');
  seen.add(e.code);images.add(e.image_sha256);
  const image=fs.readFileSync(path.join(dir,e.image)),raw=fs.readFileSync(path.join(dir,e.metadata));
  if(sha(image)!==e.image_sha256||sha(raw)!==e.metadata_sha256)throw Error('Staged hash mismatch: '+e.code);
  const m=JSON.parse(raw),expected=C.metadata(e.code,'data:image/png;base64,'+image.toString('base64'));
  if(JSON.stringify(m.attributes)!==JSON.stringify(expected.attributes)||m.properties.portrait_code!==e.code||m.properties.catalog_revision!==expected.properties.catalog_revision||m.properties.image_sha256!==e.image_sha256)throw Error('Staged traits mismatch');
  return {...e,m};
 });
}
function finalMetadata(entry,imageUri){
 if(!isURI(imageUri))throw Error('Invalid image IPFS URI');
 const m=entry.m;
 return {...m,description:'Testnet collectible portrait. No gameplay rights or financial value.',image:imageUri,properties:{...m.properties,status:'testnet-edition'}};
}
async function verifyPinned(dir,bindings,download){
 const batch=readBatch(dir);
 if(!Array.isArray(bindings)||bindings.length!==batch.length)throw Error('One binding per staged edition required');
 const byCode=new Map(bindings.map(b=>[b.code,b])),uris=new Set(),entries=[];
 for(const e of batch){
  const b=byCode.get(e.code);
  if(!b||!isURI(b.metadataUri)||!isURI(b.imageUri)||uris.has(b.metadataUri))throw Error('Invalid or duplicate IPFS binding');
  uris.add(b.metadataUri);
  const image=await download(b.imageUri),raw=await download(b.metadataUri),expected=finalMetadata(e,b.imageUri);
  if(sha(image)!==e.image_sha256)throw Error('Pinned image hash mismatch: '+e.code);
  if(sha(raw)!==sha(Buffer.from(JSON.stringify(expected,null,2)+'\n')))throw Error('Pinned metadata bytes mismatch: '+e.code);
  entries.push({code:e.code,imageUri:b.imageUri,metadataUri:b.metadataUri,image_sha256:e.image_sha256,metadata_sha256:sha(raw)});
 }
 return {chainId:84532,status:'verified-testnet-batch',entries};
}
function gatewayDownload(uri){
 const gateway=process.env.IPFS_GATEWAY||'https://ipfs.io/ipfs/';
 if(!isURI(uri)||!gateway.startsWith('https://')||!gateway.endsWith('/'))throw Error('HTTPS IPFS gateway required');
 return fetch(gateway+uri.slice(7),{signal:AbortSignal.timeout(30000),redirect:'error'}).then(async r=>{
  if(!r.ok)throw Error('IPFS download failed: '+r.status);
  const reader=r.body.getReader(),chunks=[];let total=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>16*1024*1024)throw Error('IPFS response too large');chunks.push(Buffer.from(value));}}finally{await reader.cancel()}
  return Buffer.concat(chunks);
 });
}
if(require.main===module)(async()=>{
 const [mode,dir,arg,out]=process.argv.slice(2);
 if(mode==='metadata'){
  const e=readBatch(dir).find(e=>e.code===arg);const uri=process.argv[6];if(!e||!out||!uri)throw Error('Usage: node tools/verify-pinned.js metadata BATCH CODE OUTPUT IMAGE_URI');
  fs.writeFileSync(out,JSON.stringify(finalMetadata(e,uri),null,2)+'\n',{flag:'wx'});
 }else if(mode==='verify'&&dir&&arg&&out){
  const verified=await verifyPinned(dir,JSON.parse(fs.readFileSync(arg)),gatewayDownload);
  fs.writeFileSync(out,JSON.stringify(verified,null,2)+'\n',{flag:'wx'});console.log('Verified '+verified.entries.length+' pinned testnet editions');
 }else throw Error('Usage: node tools/verify-pinned.js verify BATCH BINDINGS_JSON OUTPUT');
})().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={readBatch,finalMetadata,verifyPinned,gatewayDownload};
