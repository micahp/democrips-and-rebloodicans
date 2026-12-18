const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openAccounts}=require('../server/accounts');

test('shared travel requires distinct pledges, survives restart and includes guests',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'routes-'));
 const file=path.join(dir,'game.sqlite');
 let db=openAccounts(file);
 try{
  assert.throws(()=>db.routes(undefined,true),{status:401});
  assert.equal(db.routes().stage,0);
  for(let i=1;i<=12;i++){
   const a=db.register({name:'Player '+i,party:'Independent',portrait:'art1-000'});
   assert.equal(db.routes(a.token).joined,false);
   assert.equal(db.routes(a.token,true).count,i);
   const other=db.login(a.recovery);
   assert.equal(db.routes(other.token,true).count,i);
   assert.equal(db.routes().stage,Math.floor(i/3));
   if(i===3){db.close();db=openAccounts(file);assert.equal(db.routes().stage,1)}
  }
 }finally{db.close();fs.rmSync(dir,{recursive:true,force:true})}
});
