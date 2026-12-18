'use strict';
const DAY=86400000;
const PROJECTS=[
 {id:'night-bus',title:'Houston night buses',pledge:'Fund late-night buses for Houston shift workers.',cost:40000,job:'Night bus shift',reward:125},
 {id:'roads',title:'County road repairs',pledge:'Repair county roads before raising taxes.',cost:45000,job:'Road crew shift',reward:140},
 {id:'shops',title:'Small business relief',pledge:'Give neighborhood shops a break on permit fees.',cost:30000,job:'Shop shift',reward:115}
];
const fail=(status,message)=>Object.assign(Error(message),{status});
function openElection(db,clock,timing={}){
 const durations={filing:2*DAY,voting:5*DAY,term:7*DAY,...timing};
 for(const v of Object.values(durations))if(!Number.isSafeInteger(v)||v<=0)throw Error('Invalid election duration');
 db.exec(`CREATE TABLE IF NOT EXISTS texas_race(id INTEGER PRIMARY KEY CHECK(id=1),opens INTEGER NOT NULL,filing_ends INTEGER NOT NULL,voting_ends INTEGER NOT NULL,term_ends INTEGER NOT NULL,treasury INTEGER NOT NULL CHECK(treasury>=0));
 CREATE TABLE IF NOT EXISTS texas_candidates(account_id TEXT PRIMARY KEY REFERENCES accounts(id),name TEXT NOT NULL,party TEXT NOT NULL,portrait TEXT NOT NULL,project TEXT NOT NULL,filed_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS texas_ballots(voter_id TEXT PRIMARY KEY REFERENCES accounts(id),candidate_id TEXT NOT NULL REFERENCES texas_candidates(account_id),cast_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS texas_decisions(project TEXT PRIMARY KEY,governor TEXT NOT NULL REFERENCES texas_candidates(account_id),cost INTEGER NOT NULL,decided_at INTEGER NOT NULL);`);
 const q=s=>db.prepare(s);
 function race(){
  let r=q('SELECT * FROM texas_race WHERE id=1').get();
  if(!r){const now=clock(),filing=now+durations.filing,voting=filing+durations.voting;q('INSERT INTO texas_race VALUES(1,?,?,?,?,100000)').run(now,filing,voting,voting+durations.term);r=q('SELECT * FROM texas_race WHERE id=1').get()}
  return r;
 }
 function phase(r,now){return now<r.filing_ends?'filing':now<r.voting_ends?'voting':now<r.term_ends?'term':'ended'}
 function eligible(id,r){return !!q('SELECT id FROM accounts WHERE id=? AND created_at<?').get(id,r.filing_ends)}
 function candidateRows(){return q('SELECT account_id AS id,name,party,portrait,project,filed_at FROM texas_candidates ORDER BY filed_at,id').all()}
 function counts(){return q('SELECT c.account_id AS id,COUNT(b.voter_id) AS votes FROM texas_candidates c LEFT JOIN texas_ballots b ON b.candidate_id=c.account_id GROUP BY c.account_id ORDER BY votes DESC,id').all()}
 function outcome(){
  const tally=counts(),top=tally[0];const winner=top&&top.votes>0&&(!tally[1]||top.votes>tally[1].votes)?top.id:null;
  return {winner,tally,reason:winner?'elected':!top||top.votes===0?'no-votes':'tie'};
 }
 function view(id){
  const r=race(),now=clock(),stage=phase(r,now),closed=['term','ended'].includes(stage),result=closed?outcome():null;
  const candidates=candidateRows(),ballot=q('SELECT candidate_id AS candidate FROM texas_ballots WHERE voter_id=?').get(id);
  const decisions=q('SELECT project,governor,cost,decided_at FROM texas_decisions ORDER BY decided_at,project').all();
  return {phase:stage,now,filingEnds:r.filing_ends,votingEnds:r.voting_ends,termEnds:r.term_ends,treasury:r.treasury,
   candidates,projects:PROJECTS,turnout:q('SELECT COUNT(*) AS n FROM texas_ballots').get().n,
   electorate:q('SELECT COUNT(*) AS n FROM accounts WHERE created_at<?').get(r.filing_ends).n,
   eligible:eligible(id,r),myCandidate:candidates.find(c=>c.id===id)?.id||null,myVote:ballot?.candidate||null,
   result,isGovernor:stage==='term'&&result?.winner===id,decisions};
 }
 function file(id,project){
  const r=race(),now=clock();
  if(!PROJECTS.some(p=>p.id===project))throw fail(400,'Choose a campaign promise');
  const old=q('SELECT project FROM texas_candidates WHERE account_id=?').get(id);
  if(old){if(old.project===project)return view(id);throw fail(409,'Your candidacy is already registered')}
  if(phase(r,now)!=='filing'||!eligible(id,r))throw fail(409,'Candidate registration has closed');
  const a=q('SELECT name,party,portrait FROM accounts WHERE id=?').get(id);
  q('INSERT INTO texas_candidates VALUES(?,?,?,?,?,?)').run(id,a.name,a.party,a.portrait,project,now);
  return view(id);
 }
 function vote(id,candidate){
  const r=race(),now=clock();
  if(typeof candidate!=='string')throw fail(400,'Choose a candidate');
  const old=q('SELECT candidate_id FROM texas_ballots WHERE voter_id=?').get(id);
  if(old){if(old.candidate_id===candidate)return view(id);throw fail(409,'Your ballot is already recorded')}
  if(phase(r,now)!=='voting'||!eligible(id,r))throw fail(409,'Voting is unavailable for this account');
  if(!q('SELECT account_id FROM texas_candidates WHERE account_id=?').get(candidate))throw fail(400,'Unknown candidate');
  q('INSERT INTO texas_ballots VALUES(?,?,?)').run(id,candidate,now);
  return view(id);
 }
 function fund(id,project){
  const r=race(),now=clock(),p=PROJECTS.find(p=>p.id===project);
  if(!p)throw fail(400,'Unknown project');
  if(phase(r,now)!=='term'||outcome().winner!==id)throw fail(403,'Only the current governor may allocate funds');
  if(q('SELECT project FROM texas_decisions WHERE project=?').get(project))return view(id);
  if(r.treasury<p.cost)throw fail(409,'Insufficient state funds');
  q('UPDATE texas_race SET treasury=treasury-? WHERE id=1').run(p.cost);
  q('INSERT INTO texas_decisions VALUES(?,?,?,?)').run(project,id,p.cost,now);
  return view(id);
 }
 function jobReward(job){
  if(job===undefined||job==='shift')return 100;
  const p=PROJECTS.find(p=>p.id===job);
  if(!p||!q('SELECT project FROM texas_decisions WHERE project=?').get(job))throw fail(409,'That job has not been funded');
  return p.reward;
 }
 return {view,file,vote,fund,jobReward};
}
module.exports={openElection};
