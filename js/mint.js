(function(){
'use strict';
const $=id=>document.getElementById(id),msg=s=>{$('message').textContent=s},CHAIN=84532n;
const ABI=['function editionCount() view returns(uint256)','function locked() view returns(bool)','function portraitCode(uint256) view returns(string)','function editionURI(uint256) view returns(string)','function ownerOf(uint256) view returns(address)','function balanceOf(address) view returns(uint256)','function mint(uint256)','function safeTransferFrom(address,address,uint256)'];
let config,provider,signer,contract,address,owner,ready=false,busy=false;
const selected=()=>$('edition').value;
function controls(){
 $('connect').disabled=busy||!config?.address||!window.ethereum;
 $('edition').disabled=busy||!ready;$('refresh').disabled=busy||!ready;
 $('mint').disabled=busy||!ready||!selected()||owner!==null;
 $('transfer').disabled=busy||!ready||!owner||owner.toLowerCase()!==address?.toLowerCase();
}
async function checkChain(){const chain=BigInt(await window.ethereum.request({method:'eth_chainId'}));$('switch').hidden=chain===CHAIN;if(chain!==CHAIN)throw Error('Switch to Base Sepolia before continuing.')}
async function load(){
 ready=false;owner=undefined;controls();await checkChain();
 provider=new ethers.BrowserProvider(window.ethereum);signer=await provider.getSigner();address=await signer.getAddress();
 $('wallet').textContent=address;
 if(await provider.getCode(config.address)==='0x')throw Error('Collection contract not found on Base Sepolia.');
 contract=new ethers.Contract(config.address,ABI,signer);
 if(!await contract.locked())throw Error('Collection not open yet.');
 const count=Number(await contract.editionCount());if(!Number.isSafeInteger(count)||count<1||count>10000)throw Error('Invalid edition count');
 const old=selected();$('edition').replaceChildren();
 // Paginate by entering an edition ID in later releases; pilot batches are intentionally small.
 if(count>100)throw Error('This pilot interface supports batches of up to 100 editions.');
 for(let i=1;i<=count;i++){const o=document.createElement('option');o.value=String(i);o.textContent='#'+i+' · '+await contract.portraitCode(i);$('edition').append(o)}
 if(old&&Number(old)<=count)$('edition').value=old;ready=true;await refresh();
}
async function refresh(){
 await checkChain();const id=selected();owner=undefined;
 try{owner=await contract.ownerOf(id)}catch(e){if(e.code!=='CALL_EXCEPTION'||e.revert?.name!=='ERC721NonexistentToken'){
 // ABI includes the custom error below for reliable absence detection.
 throw e;}owner=null}
 $('owner').textContent=owner?'Owner: '+owner:'Not minted yet';
 $('balance').textContent='Tokens held: '+await contract.balanceOf(address);
 const uri=await contract.editionURI(id);$('metadata').hidden=!/^ipfs:\/\/[A-Za-z0-9]+(?:\/[A-Za-z0-9_.-]+)*$/.test(uri);
 if(!$('metadata').hidden)$('metadata').href='https://ipfs.io/ipfs/'+uri.slice(7);
}
ABI.push('error ERC721NonexistentToken(uint256 tokenId)');
async function action(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){msg(e.code==='ACTION_REJECTED'||e.code===4001?'Wallet request rejected.':e.shortMessage||e.message)}finally{busy=false;controls()}}
$('connect').onclick=()=>action(async()=>{await window.ethereum.request({method:'eth_requestAccounts'});await load();msg('Wallet connected.')});
$('switch').onclick=()=>action(async()=>{await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x14a34'}]});await load();msg('Base Sepolia connected.')});
$('refresh').onclick=$('edition').onchange=()=>action(refresh);
async function transaction(kind){
 await checkChain();
 const accounts=await window.ethereum.request({method:'eth_accounts'});
 if(!accounts.some(a=>a.toLowerCase()===address.toLowerCase()))throw Error('Wallet changed; reconnect.');
 const id=selected();let tx;
 if(kind==='mint')tx=await contract.mint(id);
 else {const to=ethers.getAddress($('recipient').value.trim());if(to===ethers.ZeroAddress)throw Error('Choose a valid recipient.');tx=await contract['safeTransferFrom(address,address,uint256)'](address,to,id)}
 $('receipt').textContent='Submitted: '+tx.hash;msg('Waiting for confirmation…');
 const receipt=await tx.wait();if(receipt.status!==1)throw Error('Transaction failed.');
 $('receipt').textContent='Confirmed: '+receipt.hash;await refresh();msg('Transaction confirmed.');
}
$('mint').onclick=()=>action(()=>transaction('mint'));$('transfer').onclick=()=>action(()=>transaction('transfer'));
function invalidate(){ready=false;owner=undefined;$('wallet').textContent='';$('balance').textContent='';$('owner').textContent='';$('metadata').hidden=true;$('switch').hidden=true;controls();msg('Wallet or network changed. Reconnect to continue.')}
if(window.ethereum){window.ethereum.on?.('accountsChanged',invalidate);window.ethereum.on?.('chainChanged',invalidate)}
action(async()=>{const r=await fetch('mint-config.json',{cache:'no-store'});if(!r.ok)throw Error('Collection configuration unavailable.');config=await r.json();if(config.chainId!==Number(CHAIN))throw Error('Invalid testnet configuration.');if(!config.address){msg('Testnet mint is not open. A reviewed batch and deployed collection are required.');return}if(!window.ethers||!ethers.isAddress(config.address))throw Error('Wallet library or collection invalid.');msg(window.ethereum?'Connect a wallet to view editions.':'Open this page in a wallet-enabled browser.')});
})();
