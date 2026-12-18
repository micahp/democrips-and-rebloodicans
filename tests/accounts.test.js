const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{createServer}=require('../server/http');
test('HTTP account flow: two devices, idempotent jobs, day reset, restart and logout',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dr-accounts-'));const dbFile=path.join(dir,'data.db');let now=Date.UTC(2026,11,17),server,base;
 async function start(){const net=require('node:net').createServer();await new Promise(r=>net.listen(0,'127.0.0.1',r));const port=net.address().port;await new Promise(r=>net.close(r));base='http://127.0.0.1:'+port;server=createServer({dbFile,origin:base,clock:()=>now});await new Promise(r=>server.listen(port,'127.0.0.1',r))}
 async function stop(){await new Promise(r=>server.close(r));server=null}
 async function call(route,data,cookie,origin=base){const r=await fetch(base+'/api/'+route,{method:data===undefined?'GET':'POST',headers:{...(data!==undefined?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
 try{await start();
 assert.equal((await fetch(base+'/')).status,200);assert.equal((await fetch(base+'/account.html')).status,200);assert.equal((await fetch(base+'/mint.html')).status,200);assert.equal((await fetch(base+'/texas-election.html')).status,200);assert.equal((await fetch(base+'/vendor/ethers.min.js')).status,200);assert.equal((await fetch(base+'/server/accounts.js')).status,404);
 assert.equal((await call('profile')).status,401);
 assert.equal((await call('register',{name:'x',party:'Independent',portrait:'bad'})).status,400);
 const a=await call('register',{name:'Citizen',party:'Independent',portrait:'art1-000',cash:99999});assert.equal(a.status,201);assert.equal(a.body.profile.cash,0);assert.equal(a.body.recovery.length,43);
 assert.equal((await call('login',{recovery:'x'})).status,401);
 const b=await call('login',{recovery:a.body.recovery});assert.equal(b.status,200);assert.equal(b.body.profile.id,a.body.profile.id);
 const id=crypto.randomUUID(),[j,k]=await Promise.all([call('work',{requestId:id},a.cookie),call('work',{requestId:id},b.cookie)]);
 assert.equal(j.body.profile.cash,100);assert.equal(k.body.profile.cash,100);assert.notEqual(j.body.replayed,k.body.replayed);
 assert.equal((await call('work',{requestId:crypto.randomUUID()},a.cookie,'https://evil.example')).status,403);
 assert.equal((await call('portrait',{portrait:'art1-001'},b.cookie)).body.cash,100);
 for(let i=0;i<2;i++)assert.equal((await call('work',{requestId:crypto.randomUUID()},a.cookie)).status,200);
 assert.equal((await call('work',{requestId:crypto.randomUUID()},a.cookie)).status,409);
 now+=86400000;assert.equal((await call('profile',undefined,b.cookie)).body.energy,3);
 await stop();await start();const p=await call('profile',undefined,b.cookie);assert.equal(p.body.cash,300);assert.equal(p.body.portrait,'art1-001');
 assert.equal((await call('work',{requestId:id},b.cookie)).body.profile.cash,300);
 await call('logout',{},a.cookie);assert.equal((await call('profile',undefined,a.cookie)).status,401);assert.equal((await call('profile',undefined,b.cookie)).status,200);
 }finally{if(server)await stop();fs.rmSync(dir,{recursive:true,force:true})}
});
