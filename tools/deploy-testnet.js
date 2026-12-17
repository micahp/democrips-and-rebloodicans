'use strict';
// Explicit operator command. No deployment occurs in tests or on npm start.
const fs=require('node:fs'),{ethers}=require('ethers'),{compile}=require('./compile-contract'),{verifyPinned,gatewayDownload}=require('./verify-pinned');
async function deploy(signer,entries,onProgress=()=>{}){
 const chain=(await signer.provider.getNetwork()).chainId;
 if(chain!==84532n)throw Error('Base Sepolia only');
 if(!entries.length||entries.length>100)throw Error('Pilot batch must contain 1–100 editions');
 const {abi,bytecode}=compile();
 const contract=await new ethers.ContractFactory(abi,bytecode,signer).deploy(entries.length);
 await contract.waitForDeployment();onProgress('Deployed '+await contract.getAddress());
 for(const e of entries){await (await contract.configureEdition(e.code,e.metadataUri)).wait();onProgress('Configured '+e.code)}
 await (await contract.seal()).wait();onProgress('Collection locked');
 return contract;
}
if(require.main===module)(async()=>{
 const [dir,bindingsFile,out,confirm]=process.argv.slice(2);
 if(!dir||!bindingsFile||!out||confirm!=='--confirm-testnet'||!process.env.BASE_SEPOLIA_RPC||!process.env.TESTNET_PRIVATE_KEY)throw Error('Usage: BASE_SEPOLIA_RPC=... TESTNET_PRIVATE_KEY=... node tools/deploy-testnet.js BATCH BINDINGS NEW_CONFIG --confirm-testnet');
 if(fs.existsSync(out))throw Error('Output config already exists');
 const verified=await verifyPinned(dir,JSON.parse(fs.readFileSync(bindingsFile)),gatewayDownload);
 const provider=new ethers.JsonRpcProvider(process.env.BASE_SEPOLIA_RPC),signer=new ethers.NonceManager(new ethers.Wallet(process.env.TESTNET_PRIVATE_KEY,provider));
 const contract=await deploy(signer,verified.entries,console.log);
 fs.writeFileSync(out,JSON.stringify({chainId:84532,address:await contract.getAddress()},null,2)+'\n',{flag:'wx'});
})().catch(()=>{console.error('Deployment stopped. Check inputs, wallet/network, and any deployment address already printed before retrying.');process.exitCode=1});
module.exports={deploy};
