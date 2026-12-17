'use strict';
const fs=require('node:fs'),path=require('node:path'),solc=require('solc');
function compile(){
 const name='contracts/DRTestnetCollection.sol';
 const root=path.resolve(__dirname,'..');
 const input={language:'Solidity',sources:{[name]:{content:fs.readFileSync(path.join(root,name),'utf8')}},settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}};
 const out=JSON.parse(solc.compile(JSON.stringify(input),{import:file=>{try{return {contents:fs.readFileSync(path.join(root,'node_modules',file),'utf8')}}catch{return {error:'Missing import '+file}}}}));
 const errors=(out.errors||[]).filter(e=>e.severity==='error');if(errors.length)throw Error(errors.map(e=>e.formattedMessage).join('\n'));
 const contract=out.contracts[name].DRTestnetCollection;
 return {abi:contract.abi,bytecode:'0x'+contract.evm.bytecode.object};
}
if(require.main===module){const result=compile();fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/DRTestnetCollection.json',JSON.stringify(result,null,2));console.log('Compiled testnet collection');}
module.exports={compile};
