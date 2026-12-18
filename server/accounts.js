'use strict';
// The server controls all shared test-game rewards. Guest localStorage is never imported.
const {DatabaseSync}=require('node:sqlite'),crypto=require('node:crypto');
const C=require('../js/collection'),G=require('../js/citizen');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const secret=()=>crypto.randomBytes(32).toString('base64url');
const validSecret=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
const fail=(status,message)=>Object.assign(Error(message),{status});
const day=now=>new Date(now).toISOString().slice(0,10);
const SESSION_MS=30*86400000;
function openAccounts(file,clock=Date.now,timing={}){
 const db=new DatabaseSync(file);
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,recovery_hash TEXT NOT NULL UNIQUE,name TEXT NOT NULL,party TEXT NOT NULL,portrait TEXT NOT NULL,cash INTEGER NOT NULL CHECK(cash>=0),energy INTEGER NOT NULL CHECK(energy BETWEEN 0 AND 3),day TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS route_crew(account_id TEXT PRIMARY KEY REFERENCES accounts(id));
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS jobs(account_id TEXT NOT NULL REFERENCES accounts(id),request_id TEXT NOT NULL,created_at INTEGER NOT NULL,reward INTEGER NOT NULL,PRIMARY KEY(account_id,request_id));`);
 // Existing citizens predate the pilot and remain eligible. New citizens receive a server timestamp.
 if(!db.prepare('PRAGMA table_info(accounts)').all().some(c=>c.name==='created_at'))db.exec('ALTER TABLE accounts ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0');
 const election=require('./election').openElection(db,clock,timing);
 const stmt=sql=>db.prepare(sql);
 function transaction(cb){db.exec('BEGIN IMMEDIATE');try{const val=cb();db.exec('COMMIT');return val}catch(e){db.exec('ROLLBACK');throw e}}
 function session(id){const token=secret(),now=clock();stmt('DELETE FROM sessions WHERE expires<=?').run(now);stmt('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,now+SESSION_MS);return token}
 function accountId(token){
  if(!validSecret(token))throw fail(401,'Sign in to continue');
  const row=stmt('SELECT account_id FROM sessions WHERE hash=? AND expires>?').get(hash(token),clock());
  if(!row)throw fail(401,'Sign in to continue');return row.account_id;
 }
 function profile(id){
  const date=day(clock());
  stmt('UPDATE accounts SET energy=3,day=? WHERE id=? AND day<?').run(date,id,date);
  return {...stmt('SELECT id,name,party,portrait,cash,energy,day FROM accounts WHERE id=?').get(id)};
 }
 function portrait(code){const c=C.canonical(code);if(!c)throw fail(400,'Choose an available portrait');return c}
 function register(input){
  const name=typeof input.name==='string'?input.name.trim():'',party=input.party;
  if(!name||name.length>48||!G.PARTIES.includes(party))throw fail(400,'Enter a fictional name and valid affiliation');
  const code=portrait(input.portrait);
  return transaction(()=>{
   const id=crypto.randomUUID(),recovery=secret();
   stmt('INSERT INTO accounts(id,recovery_hash,name,party,portrait,cash,energy,day,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,hash(recovery),name,party,code,0,3,day(clock()),clock());
   return {recovery,token:session(id),profile:profile(id)};
  });
 }
 function login(recovery){
  if(!validSecret(recovery))throw fail(401,'Invalid recovery code');
  return transaction(()=>{
   const a=stmt('SELECT id FROM accounts WHERE recovery_hash=?').get(hash(recovery));
   if(!a)throw fail(401,'Invalid recovery code');return {token:session(a.id),profile:profile(a.id)};
  });
 }
 function get(token){return transaction(()=>profile(accountId(token)))}
 function setPortrait(token,code){return transaction(()=>{const id=accountId(token);stmt('UPDATE accounts SET portrait=? WHERE id=?').run(portrait(code),id);return profile(id)})}
 function work(token,requestId,job){
  if(typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))throw fail(400,'Valid job request ID required');
  return transaction(()=>{
   const id=accountId(token),p=profile(id);
   const old=stmt('SELECT reward FROM jobs WHERE account_id=? AND request_id=?').get(id,requestId);
   if(old)return {profile:p,reward:old.reward,replayed:true};
   if(!p.energy)throw fail(409,'No energy remaining today');
   const reward=election.jobReward(job);
   stmt('UPDATE accounts SET cash=cash+?,energy=energy-1 WHERE id=?').run(reward,id);
   stmt('INSERT INTO jobs VALUES(?,?,?,?)').run(id,requestId,clock(),reward);
   return {profile:profile(id),reward,replayed:false};
  });
 }
 function logout(token){if(validSecret(token))stmt('DELETE FROM sessions WHERE hash=?').run(hash(token))}
 const elective=(method,token,arg)=>transaction(()=>election[method](accountId(token),arg));
 // A pledge is permanent across sessions. Never trust local cash or respect.
 function routes(token,join=false){
  return transaction(()=>{
   let id;
   try{id=accountId(token)}catch(e){if(join||e.status!==401)throw e}
   if(join)stmt('INSERT OR IGNORE INTO route_crew(account_id) VALUES(?)').run(id);
   const count=stmt('SELECT count(*) AS n FROM route_crew').get().n;
   const goals=[3,6,9,12];
   return {count,goals,stage:goals.filter(n=>count>=n).length,signedIn:!!id,
    joined:!!id&&!!stmt('SELECT 1 FROM route_crew WHERE account_id=?').get(id)};
  });
 }
 return {routes,register,login,get,setPortrait,work,logout,election:token=>elective('view',token),file:(token,project)=>elective('file',token,project),vote:(token,candidate)=>elective('vote',token,candidate),fund:(token,project)=>elective('fund',token,project),close:()=>db.close()};
}
module.exports={openAccounts,SESSION_MS};
