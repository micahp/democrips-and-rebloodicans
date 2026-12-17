(function(){
'use strict';
const A=DRIllustrated,C=DRCollection,G=DRCitizen,$=id=>document.getElementById(id);
const msg=text=>{$('message').textContent=text};
let code=null;
function setupPortrait(){
 try{
  const requested=C.canonical(new URLSearchParams(location.hash.slice(1)).get('c'));
  code=requested||C.read(localStorage).active;
  if(!code){$('portrait-label').textContent='No portrait selected. Create or choose one first.';$('edit-portrait').textContent='Choose a portrait';return}
  const t=A.decode(code);$('portrait-label').textContent=A.describe(t);$('edit-portrait').href='index.html#c='+code;$('campaign').href='campaign.html#c='+code;
  const canvas=$('portrait'),ctx=canvas.getContext('2d');
  Promise.all(A.plans(t).map(p=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve({img,rect:p.rect});img.onerror=()=>reject(Error('Portrait unavailable'));img.src=A.assets[p.asset]}))).then(layers=>{
   for(const {img,rect} of layers)ctx.drawImage(img,...rect,0,0,240,240);
   canvas.setAttribute('aria-label',A.describe(t));canvas.hidden=false;
  }).catch(e=>{$('portrait-label').textContent=e.message+' · '+code});
 }catch(e){msg(e.message)}
}
function render(){
 try{
  const citizen=G.read(localStorage,Date.now());
  $('register').hidden=!!citizen;$('profile').hidden=!citizen;$('join').disabled=!code;
  $('cash').textContent=citizen?'$'+citizen.cash:'—';
  $('energy').textContent=citizen?citizen.energy+'/3 energy':'—';
  $('work').disabled=!citizen||!code||citizen.energy===0;
  if(citizen){$('citizen-name').textContent=citizen.name;$('citizen-party').textContent=citizen.party;}
 }catch(e){$('work').disabled=true;$('join').disabled=true;msg(e.message)}
}
$('register').onsubmit=e=>{e.preventDefault();if(!code)return;try{G.create(localStorage,$('name').value,$('party').value,Date.now());msg('Citizenship registered.');render()}catch(e){msg(e.message)}};
$('work').onclick=()=>{try{G.work(localStorage,Date.now());msg('Shift completed. You earned $100.');render()}catch(e){msg(e.message);render()}};
window.addEventListener('storage',e=>{if(e.key===G.KEY)render()});
setupPortrait();render();
})();
