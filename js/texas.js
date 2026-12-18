(function(){
'use strict';
const $=id=>document.getElementById(id),root=$('main'),A=DRIllustrated;
let state,profile,busy=false,choice=null;
const money=n=>'$'+n.toLocaleString('en-US'),date=n=>new Date(n).toLocaleString();
function el(tag,text,parent=root,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e}
function button(parent,text,fn,disabled=false,cls=''){const b=el('button',text,parent,cls);b.disabled=disabled||busy;b.onclick=fn;return b}
async function api(url,data){const r=await fetch('/api/'+url,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const b=await r.json();if(!r.ok)throw Object.assign(Error(b.error||'Request failed'),{status:r.status});return b}
const msg=s=>$('status').textContent=s;
async function action(fn){if(busy)return;busy=true;render();try{await fn()}catch(e){msg(e.status?e.message:'Connection lost. Refresh or retry.');if(e.status===401){state=null;profile=null}}finally{busy=false;render()}}
async function refresh(){profile=await api('profile');state=await api('texas');msg('Signed in as '+profile.name+'.')}
async function picture(canvas,code){try{const ctx=canvas.getContext('2d');for(const p of A.plans(A.decode(code))){const im=new Image();im.src=A.assets[p.asset];await im.decode();ctx.drawImage(im,...p.rect,0,0,200,200)}}catch{canvas.setAttribute('aria-label','Portrait unavailable')}}
function render(){
 root.replaceChildren();
 if(!state||!profile){el('h1','Texas governor');const a=el('a','Create a citizen or sign in');a.href='account.html';return}
 const s=state,projects=new Map(s.projects.map(p=>[p.id,p])),closed=!!s.result;
 const nav=el('nav');el('span',{filing:'Candidate registration',voting:'Election day',term:'Governor’s term',ended:'Term ended'}[s.phase],nav,'tag');el('span',s.phase==='filing'?'Filing open':s.phase==='voting'?'Polls open':s.phase==='term'?'Term 1':'Caretaker',nav);
 const winner=s.candidates.find(c=>c.id===s.result?.winner);
 el('h1',closed?(winner?winner.name+' wins Texas.':'Texas caretaker'):'Texas governor');
 if(!closed)el('p',(s.phase==='filing'?'Registration closes ':'Polls close ')+date(s.phase==='filing'?s.filingEnds:s.votingEnds),root,'note');
 const line=el('div',null,root,'line');el('b',s.turnout+' of '+s.electorate+' citizens voted',line);
 const bar=el('div',null,root,'bar');el('div',null,bar).style.width=(s.electorate?s.turnout/s.electorate*100:0)+'%';
 if(!s.candidates.length)el('p','No candidates have registered yet.');
 const shown=closed?[...s.candidates].sort((a,b)=>(s.result.tally.find(t=>t.id===b.id)?.votes||0)-(s.result.tally.find(t=>t.id===a.id)?.votes||0)):s.candidates;
 for(const c of shown){
  const a=el('article',null,root,(closed?s.result.winner===c.id:choice===c.id)?'selected':'');
  a.style.setProperty('--c',c.party==='Democrips'?'#23578c':c.party==='Rebloodicans'?'#a63524':'#356344');
  const canvas=el('canvas',null,a);canvas.width=canvas.height=200;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',c.name+' portrait');picture(canvas,c.portrait);
  const col=el('div',null,a);el('small',c.party,col);el('h2',c.name,col);el('p',projects.get(c.project).pledge,col);
  if(closed){const n=s.result.tally.find(t=>t.id===c.id)?.votes||0;el('b',n+(n===1?' vote':' votes'),col)}
  if(s.phase==='voting'&&s.eligible&&!s.myVote){const b=button(col,choice===c.id?'Selected':'Select candidate',()=>{choice=c.id;render()});b.setAttribute('aria-pressed',String(choice===c.id))}
  if(s.myVote===c.id)el('p','Your ballot recorded ✓',col);
 }
 if(s.phase==='filing'){
  if(s.myCandidate)el('p','Your candidacy is registered.',root,'note');
  else{const sec=el('section');el('h2','Run for governor',sec);const label=el('label','Campaign promise',sec);const select=el('select',null,label);for(const p of s.projects){const o=el('option',p.title,select);o.value=p.id}
   button(sec,'Register candidacy',()=>{const project=select.value;action(async()=>{state=await api('texas/file',{project});msg('Candidacy registered.')})},!s.eligible,'action')}
 }else if(s.phase==='voting'){
  if(!s.eligible)el('p','You joined after the registration cutoff.');
  else if(s.myVote)el('p','Your ballot is final. Results appear after the polls close.');
  else button(root,'Cast ballot',()=>action(async()=>{state=await api('texas/vote',{candidate:choice});msg('Your ballot is recorded.')}),!choice,'action');
 }
 if(closed){
  const sec=el('section');el('h2','State treasury',sec);el('div',money(s.treasury),sec,'money');
  el('p',winner?'Term ends '+date(s.termEnds):'No winner. The caretaker cannot spend the treasury.',sec,'note');
  for(const p of s.projects){
   const project=el('section',null,sec);const funded=s.decisions.some(d=>d.project===p.id);
   el('h2',p.title,project);el('p',money(p.cost)+' · Unlocks '+p.job.toLowerCase()+' ('+money(p.reward)+' per shift)',project);
   if(funded)el('p','Funded ✓',project);
   else if(s.isGovernor)button(project,'Fund '+p.title,()=>action(async()=>{state=await api('texas/fund',{project:p.id});msg('Public funding recorded.')}),s.treasury<p.cost,'action');
  }
  const ledger=el('section');el('h2','Public record',ledger);
  if(!s.decisions.length)el('p','No spending decisions yet.',ledger);
  for(const d of s.decisions)el('p',projects.get(d.project).title+' · −'+money(d.cost)+' · '+date(d.decided_at),ledger);
 }
 const jobs=el('section');el('h2','Daily jobs',jobs);el('p',money(profile.cash)+' · '+profile.energy+'/3 energy',jobs);
 let pending=null;try{pending=JSON.parse(localStorage.getItem('dr.texas.pending.'+profile.id))}catch{}
 if(pending)button(jobs,'Retry previous shift',()=>work(pending.job,pending.id),false,'action');
 else{button(jobs,'Work a shift · +$100',()=>work('shift'),!profile.energy,'action');
 for(const d of s.decisions){const p=projects.get(d.project);button(jobs,p.job+' · +'+money(p.reward),()=>work(p.id),!profile.energy)}}
}
function work(job,id=crypto.randomUUID()){
 const key='dr.texas.pending.'+profile.id;
 action(async()=>{localStorage.setItem(key,JSON.stringify({job,id}));try{const r=await api('work',{requestId:id,job});profile=r.profile;localStorage.removeItem(key);msg(r.replayed?'Previous shift confirmed.':'Earned '+money(r.reward)+'.')}catch(e){if(e.status===409){localStorage.removeItem(key);profile=await api('profile')}throw e}});
}
$('refresh').onclick=()=>action(refresh);action(refresh);
})();
