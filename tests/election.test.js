const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{createServer}=require('../server/http');
test('shared race across accounts and server restart: freeze, secret ballots, tally, budget and unlocked jobs',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dr-texas-')),dbFile=path.join(dir,'a.db');let now=Date.UTC(2026,11,17),server,base;
 async function start(){const net=require('node:net').createServer();await new Promise(r=>net.listen(0,'127.0.0.1',r));const port=net.address().port;await new Promise(r=>net.close(r));base='http://127.0.0.1:'+port;server=createServer({dbFile,origin:base,clock:()=>now,electionTiming:{filing:1000,voting:1000,term:1000}});await new Promise(r=>server.listen(port,'127.0.0.1',r))}
 async function stop(){await new Promise(r=>server.close(r));server=null}
 async function call(r,d,c){const response=await fetch(base+'/api/'+r,{method:d===undefined?'GET':'POST',headers:{...(d===undefined?{}:{'Content-Type':'application/json',Origin:base}),...(c?{Cookie:c}:{})},body:d===undefined?undefined:JSON.stringify(d)});return {status:response.status,b:await response.json(),c:response.headers.get('set-cookie')?.split(';')[0]}}
 async function register(name,party='Independent'){const x=await call('register',{name,party,portrait:'art1-000'});assert.equal(x.status,201);return x}
 try{await start();
 assert.equal((await fetch(base+'/texas.html')).status,200);
 assert.equal((await call('texas')).status,401);
 const a=await register('Andre','Democrips'),b=await register('Wade','Rebloodicans'),c=await register('Elena');
 const aid=a.b.profile.id,bid=b.b.profile.id;
 assert.equal((await call('texas',undefined,a.c)).b.phase,'filing');
 assert.equal((await call('texas/file',{project:'night-bus'},a.c)).status,200);
 assert.equal((await call('texas/file',{project:'night-bus'},a.c)).status,200);
 assert.equal((await call('texas/file',{project:'shops'},a.c)).status,409);
 assert.equal((await call('texas/file',{project:'roads'},b.c)).status,200);
 assert.equal((await call('texas/vote',{candidate:aid},a.c)).status,409);
 assert.equal((await call('work',{requestId:crypto.randomUUID(),job:'night-bus'},a.c)).status,409);
 now+=1000;const late=await register('Late');
 assert.equal((await call('texas/file',{project:'shops'},c.c)).status,409);
 assert.equal((await call('texas/vote',{candidate:aid},late.c)).status,409);
 assert.equal((await call('texas/vote',{candidate:aid},a.c)).status,200);
 assert.equal((await call('texas/vote',{candidate:aid},a.c)).status,200);
 assert.equal((await call('texas/vote',{candidate:bid},a.c)).status,409);
 await call('texas/vote',{candidate:bid},b.c);await call('texas/vote',{candidate:aid},c.c);
 const open=(await call('texas',undefined,b.c)).b;assert.equal(open.turnout,3);assert.equal(open.electorate,3);assert.equal(open.result,null);assert.equal(open.myVote,bid);
 now+=1000;await stop();await start();
 const result=(await call('texas',undefined,c.c)).b;assert.equal(result.result.winner,aid);assert.equal(result.result.tally[0].votes,2);
 assert.equal((await call('texas/fund',{project:'night-bus'},b.c)).status,403);
 const fund=await call('texas/fund',{project:'night-bus'},a.c);assert.equal(fund.b.treasury,60000);
 assert.equal((await call('texas/fund',{project:'night-bus'},a.c)).b.treasury,60000);
 assert.equal((await call('texas/fund',{project:'roads'},a.c)).b.treasury,15000);
 assert.equal((await call('texas/fund',{project:'shops'},a.c)).status,409);
 const req=crypto.randomUUID(),job=await call('work',{requestId:req,job:'night-bus'},b.c);assert.equal(job.b.reward,125);assert.equal(job.b.profile.cash,125);
 assert.equal((await call('work',{requestId:req,job:'roads'},b.c)).b.profile.cash,125);
 now+=1000;assert.equal((await call('texas',undefined,b.c)).b.phase,'ended');
 assert.equal((await call('texas/fund',{project:'shops'},a.c)).status,403);
 }finally{if(server)await stop();fs.rmSync(dir,{recursive:true,force:true})}
});
test('tie and zero votes produce a treasury-locked caretaker',()=>{
 const {openAccounts}=require('../server/accounts');let now=100;const a=openAccounts(':memory:',()=>now,{filing:10,voting:10,term:10});
 try{const x=a.register({name:'X',party:'Independent',portrait:'art1-000'}),y=a.register({name:'Y',party:'Independent',portrait:'art1-001'});
 a.file(x.token,'roads');a.file(y.token,'shops');now=110;a.vote(x.token,x.profile.id);a.vote(y.token,y.profile.id);now=120;assert.equal(a.election(x.token).result.reason,'tie');assert.throws(()=>a.fund(x.token,'roads'),/Only the current governor/);
 }finally{a.close()}
 now=100;const b=openAccounts(':memory:',()=>now,{filing:10,voting:10,term:10});try{const x=b.register({name:'X',party:'Independent',portrait:'art1-000'});b.election(x.token);now=120;assert.equal(b.election(x.token).result.reason,'no-votes')}finally{b.close()}
});
