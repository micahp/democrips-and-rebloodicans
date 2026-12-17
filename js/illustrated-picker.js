(function(){
'use strict';
const A=DRIllustrated,$=id=>document.getElementById(id);
const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Could not load '+src));image.src=src;});
let draft=A.decode(new URLSearchParams(location.hash.slice(1)).get('c'))||{...A.defaultLook};
let images=null;
const controls=$('controls'),cast=$('cast');
function paint(canvas,t,size){
 canvas.width=canvas.height=size; const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
 for(const {asset,rect} of A.plans(t))ctx.drawImage(images[asset],...rect,0,0,size,size);
 canvas.setAttribute('aria-label',A.describe(t));
}
function update(){
 if(!images)return;
 paint($('preview-art'),draft,414);
 paint($('avatar-art'),draft,96);
 $('myname').textContent=A.categories[0].values.find(v=>v[0]===draft.face)[1];
 $('meta').textContent=A.describe(draft)+' · '+A.encode(draft);
 for(const c of A.categories)$('choice-'+c.id).value=draft[c.id];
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
function choose(t){draft={...t};update();}
function seed(){const value=$('seed').value.trim()||'houston';choose(A.generate(value));$('notes').textContent='Built from seed '+value;}
async function init(){
 try{
  const [characters,backgrounds]=await Promise.all([load('art/illustrated/characters.webp'),load('art/illustrated/backgrounds.webp')]);
  if(characters.naturalWidth!==1254||characters.naturalHeight!==1254||backgrounds.naturalWidth!==1254||backgrounds.naturalHeight!==1254)throw Error('Unexpected atlas dimensions');
  images={characters,backgrounds};
  for(const c of A.categories){
   const label=document.createElement('label');label.textContent=c.label;label.htmlFor='choice-'+c.id;
   const select=document.createElement('select');select.id='choice-'+c.id;
   for(const [id,name] of c.values){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option)}
   select.onchange=()=>choose({...draft,[c.id]:select.value});controls.append(label,select);
  }
  for(const t of A.presets){
   const b=document.createElement('button');b.type='button';b.className='pick';b.dataset.code=A.encode(t);
   const canvas=document.createElement('canvas');canvas.setAttribute('role','img');paint(canvas,t,414);
   const label=document.createElement('span');label.textContent=A.categories[0].values.find(v=>v[0]===t.face)[1]+' / '+A.categories[1].values.find(v=>v[0]===t.clothes)[1];
   b.append(canvas,label);b.onclick=()=>choose(t);cast.append(b);
  }
  $('tab-choose').onclick=()=>tab('choose');$('tab-create').onclick=()=>tab('create');
  $('from-seed').onclick=seed;$('seed').onkeydown=e=>{if(e.key==='Enter')seed()};
  $('shuffle').onclick=()=>{const n=new Uint32Array(1);crypto.getRandomValues(n);$('seed').value=n[0].toString(36);seed()};
  $('png').onclick=()=>{
   try{
    const canvas=document.createElement('canvas');paint(canvas,draft,1024);
    canvas.toBlob(blob=>{
     if(!blob){$('notes').textContent='PNG export failed.';return;}
     const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dr-'+A.encode(draft)+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
   }catch(e){$('notes').textContent='PNG export failed: '+e.message;}
  };
  $('png').disabled=false;$('art-status').textContent='';update();
 }catch(e){$('art-status').textContent=e.message+'. Reload to retry.';}
}
init();
})();
