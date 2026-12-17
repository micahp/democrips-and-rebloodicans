const test=require('node:test'),assert=require('node:assert/strict'),ganache=require('ganache'),{ethers}=require('ethers'),{compile}=require('../tools/compile-contract');
test('local EVM: testnet deployment, edition lock, duplicate mint and ERC721 transfer',async()=>{
 const rpc=ganache.provider({chain:{chainId:84532,hardfork:'shanghai'},logging:{quiet:true},wallet:{totalAccounts:3}});
 const provider=new ethers.BrowserProvider(rpc);provider.pollingInterval=20;
 try{
 const a=await provider.getSigner(0),b=await provider.getSigner(1),{abi,bytecode}=compile();
 const c=await new ethers.ContractFactory(abi,bytecode,a).deploy(2);await c.waitForDeployment();
 const uri='ipfs://bafyTestLocalFixture/metadata.json';
 await assert.rejects(c.connect(b).configureEdition.staticCall('art1-000',uri));
 await (await c.configureEdition('art1-000',uri)).wait();
 await assert.rejects(c.configureEdition.staticCall('art1-000','ipfs://another'));
 await assert.rejects(c.configureEdition.staticCall('art1-001',uri));
 await assert.rejects(c.mint.staticCall(1));
 await (await c.seal()).wait();
 await assert.rejects(c.configureEdition.staticCall('art1-001','ipfs://another'));
 await assert.rejects(c.mint.staticCall(2));
 const receipt=await (await c.mint(1)).wait();assert.equal(receipt.status,1);
 assert.equal(await c.tokenURI(1),uri);assert.equal(await c.ownerOf(1),await a.getAddress());
 await assert.rejects(c.connect(b).mint.staticCall(1));
 await (await c['safeTransferFrom(address,address,uint256)'](await a.getAddress(),await b.getAddress(),1)).wait();
 assert.equal(await c.ownerOf(1),await b.getAddress());assert.equal(await c.balanceOf(await a.getAddress()),0n);assert.equal(await c.balanceOf(await b.getAddress()),1n);
 }finally{await rpc.disconnect()}
});
