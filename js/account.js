(function(){
'use strict';
const $=id=>document.getElementById(id),C=DRCollection,A=DRIllustrated;
let profile=null,selected=null,busy=false,renderVersion=0;
const msg=s=>{$('message').textContent=s};
try{selected=C.canonical(new URLSearchParams(location.hash.slice(1)).get('c'))||C.read(localStorage).active}catch{}
async function api(path,data){
 const r=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json();if(!r.ok)throw Object.assign(Error(body.error||'Request failed'),{status:r.status});return body;
}
async function draw(code){
 const v=++renderVersion,canvas=$('portrait');canvas.hidden=true;
 if(!code){$('portrait-label').textContent='Choose a portrait first.';return}
 const t=A.decode(code);$('portrait-label').textContent=A.describe(t);
 try{const layers=await Promise.all(A.plans(t).map(p=>new Promise((ok,no)=>{const img=new Image();img.onload=()=>ok([img,p.rect]);img.onerror=no;img.src=A.assets[p.asset]})));
 if(v!==renderVersion)return;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,240,240);for(const [img,r] of layers)ctx.drawImage(img,...r,0,0,240,240);canvas.hidden=false;canvas.setAttribute('aria-label',A.describe(t));
 }catch{if(v===renderVersion)$('portrait-label').textContent='Portrait image unavailable · '+code}
}
function render(){
 $('auth').hidden=!!profile;$('profile').hidden=!profile;
 $('join').disabled=busy||!selected;$('work').disabled=busy||!profile||(!profile.energy&&!pending());
 $('refresh').disabled=busy;$('change').hidden=!profile||!selected||profile.portrait===selected;
 $('change').disabled=busy;$('logout').disabled=busy||!$('new-secret').hidden;
 $('login').querySelector('button').disabled=busy;
 $('cash').textContent=profile?'$'+profile.cash:'—';$('energy').textContent=profile?profile.energy+'/3 energy':'—';
 if(profile){$('citizen-name').textContent=profile.name;$('citizen-party').textContent=profile.party}
 draw(profile?.portrait||selected);
}
function pending(){try{return profile&&localStorage.getItem('dr.pending.'+profile.id)}catch{return null}}
async function action(fn){if(busy)return;busy=true;render();try{await fn()}catch(e){if(e.status===401)profile=null;msg(e.status?e.message:'Server unavailable or connection lost. Retry after reconnecting.')}finally{busy=false;render()}}
$('register').onsubmit=e=>{e.preventDefault();action(async()=>{const r=await api('register',{name:$('name').value,party:$('party').value,portrait:selected});profile=r.profile;$('secret').textContent=r.recovery;$('new-secret').hidden=false;msg('Account created.')})};
$('login').onsubmit=e=>{e.preventDefault();action(async()=>{const r=await api('login',{recovery:$('recovery').value.trim()});$('recovery').value='';profile=r.profile;msg('Signed in.')})};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('secret').textContent);msg('Recovery code copied.')}catch{msg('Select and copy the recovery code manually.')}};
$('dismiss').onclick=()=>{$('secret').textContent='';$('new-secret').hidden=true;render()};
$('logout').onclick=()=>action(async()=>{await api('logout',{});profile=null;msg('Signed out.')});
$('change').onclick=()=>action(async()=>{profile=await api('portrait',{portrait:selected});msg('Portrait updated.')});
$('refresh').onclick=()=>action(async()=>{profile=await api('profile');msg('Balance refreshed.')});
$('work').onclick=()=>action(async()=>{
 const key='dr.pending.'+profile.id,id=pending()||crypto.randomUUID();localStorage.setItem(key,id);
 try{const r=await api('work',{requestId:id});profile=r.profile;localStorage.removeItem(key);msg(r.replayed?'Previous shift confirmed.':'Shift completed. You earned $100.')}catch(e){if(e.status===409){localStorage.removeItem(key);profile=await api('profile')}throw e}
});
action(async()=>{try{profile=await api('profile');msg('Signed in.')}catch(e){if(e.status===401)msg('Create an account or sign in.');else throw e}});
})();
