(function(){
'use strict';
const A=DRIllustrated,$=id=>document.getElementById(id);
const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Could not load '+src));image.src=src;});
const saved=()=>A.decode(new URLSearchParams(location.hash.slice(1)).get('c'));
let draft=saved()||{...A.defaultLook},images=null;
const controls=$('controls'),cast=$('cast');
function paint(canvas,t,size){
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
 for(const {asset,rect} of A.plans(t))ctx.drawImage(images[asset],...rect,0,0,size,size);
 canvas.setAttribute('aria-label',A.describe(t));
}
function update(){
 if(!images)return;
 paint($('preview-art'),draft,414);
 paint($('avatar-art'),draft,96);
 const face=A.portraits.find(p=>p.id===draft.face);
 $('myname').textContent='Your candidate · '+face.label+' portrait';
 $('meta').textContent=A.describe(draft)+' · '+A.encode(draft);
 for(const c of A.categories){
  const select=$('choice-'+c.id),opts=A.options(c.id,draft);
  select.replaceChildren(...opts.map(([id,name])=>{
   const opt=document.createElement('option');opt.value=id;opt.textContent=name;return opt;
  }));
  select.value=draft[c.id];select.disabled=opts.length===1;
 }
 for(const b of cast.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.code===A.encode(draft)));
 history.replaceState(null,'','#c='+A.encode(draft));
}
function tab(which){
 for(const name of ['choose','create']){
  $(name).hidden=which!==name;
  $('tab-'+name).setAttribute('aria-selected',String(which===name));
  $('tab-'+name).setAttribute('aria-pressed',String(which===name));
 }
}
function choose(t,changed){
 const result=A.resolve(t,changed);draft=result.traits;
 $('notes').textContent=result.notes.join(' ');update();
}
function seed(){const value=$('seed').value.trim()||'houston';choose(A.generate(value));$('notes').textContent='Built from seed '+value;}
async function init(){
 try{
  images=Object.fromEntries(await Promise.all(Object.entries(A.assets).map(async ([id,path])=>[id,await load(path)])));
  if(Object.values(images).some(i=>i.naturalWidth!==1254||i.naturalHeight!==1254))throw Error('Unexpected atlas dimensions');
  for(const c of A.categories){
   const label=document.createElement('label');label.textContent=c.label;label.htmlFor='choice-'+c.id;
   const select=document.createElement('select');select.id='choice-'+c.id;
   select.onchange=()=>choose({...draft,[c.id]:select.value},c.id);controls.append(label,select);
  }
  for(const t of A.presets){
   const b=document.createElement('button');b.type='button';b.className='pick';b.dataset.code=A.encode(t);
   const canvas=document.createElement('canvas');canvas.setAttribute('role','img');paint(canvas,t,414);
   const label=document.createElement('span');label.textContent=A.portraits.find(p=>p.id===t.face).label;
   b.append(canvas,label);b.onclick=()=>choose(t);cast.append(b);
  }
  $('tab-choose').onclick=()=>tab('choose');$('tab-create').onclick=()=>tab('create');
  $('from-seed').onclick=seed;$('seed').onkeydown=e=>{if(e.key==='Enter')seed()};
  $('shuffle').onclick=()=>{const n=new Uint32Array(1);crypto.getRandomValues(n);$('seed').value=n[0].toString(36);seed()};
  $('png').onclick=()=>{
   try{
    const canvas=document.createElement('canvas'),code=A.encode(draft);paint(canvas,draft,1024);
    canvas.toBlob(blob=>{
     if(!blob){$('notes').textContent='PNG export failed.';return;}
     const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dr-'+code+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
   }catch(e){$('notes').textContent='PNG export failed: '+e.message;}
  };
  window.addEventListener('hashchange',()=>{const t=saved();if(t)choose(t);});
  $('png').disabled=false;$('art-status').textContent='';update();
 }catch(e){images=null;$('art-status').textContent=e.message+'. Reload to retry.';}
}
init();
})();
