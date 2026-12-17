(function(){
'use strict';
const A=DRIllustrated,$=id=>document.getElementById(id),C=typeof DRCollection==='undefined'?null:DRCollection;
const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Could not load '+src));image.src=src;});
const saved=()=>A.decode(new URLSearchParams(location.hash.slice(1)).get('c'));
let active=null;
 try{if(C)active=A.decode(C.read(localStorage).active)}catch(e){if($('collection-status'))$('collection-status').textContent=e.message}
 let draft=saved()||active||{...A.defaultLook},images=null;
const controls=$('controls'),cast=$('cast');
// Labels are presentation only: versioned artwork IDs and metadata stay stable.
const displayLabels={'close-cut':'Obama',trump:'Trump','ye-masked':'Kanye (Ye)',mustache:'Rustic man',ginger:'Young redhead'};
const displayName=face=>displayLabels[face.id]||face.label;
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
 $('myname').textContent=displayName(face)+' portrait';
 $('meta').textContent=A.describe(draft)+' · '+A.encode(draft);
 for(const c of A.categories){
  const select=$('choice-'+c.id),opts=A.options(c.id,draft);
  select.replaceChildren(...opts.map(([id,name])=>{
   const opt=document.createElement('option');opt.value=id;opt.textContent=c.id==='face'?displayName(A.portraits.find(p=>p.id===id)):name;return opt;
  }));
  select.value=draft[c.id];select.disabled=opts.length===1;
 }
 for(const b of cast.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.face===draft.face));
 history.replaceState(null,'','#c='+A.encode(draft));
 if(C&&$('share-link'))$('share-link').value=location.href;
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
function setupCollection(){
 if(!C||!$('saved-list'))return;
 const status=text=>{$('collection-status').textContent=text};
 function show(){
  const list=$('saved-list');list.replaceChildren();
  try{
   const data=C.read(localStorage);
   if(!data.codes.length){status('No saved portraits yet.');return}
   for(const code of data.codes){
    const card=document.createElement('div'),canvas=document.createElement('canvas');
    canvas.setAttribute('role','img');paint(canvas,A.decode(code),164);
    const select=document.createElement('button');select.type='button';select.textContent=code===data.active?'Selected · '+code:'Select · '+code;
    select.onclick=()=>{choose(A.decode(code));tab('create');status('Previewing '+code+'. Save to make it active.');};
    const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>{try{C.remove(localStorage,code);show();status('Portrait removed.')}catch(e){status(e.message)}};
    card.append(canvas,select,remove);list.append(card);
   }
  }catch(e){status('Could not read collection: '+e.message)}
 }
 function save(){
  try{C.save(localStorage,A.encode(draft));show();status('Saved on this device.');return true}
  catch(e){status('Could not save: '+e.message);return false}
 }
 $('save-portrait').onclick=save;
 $('play-portrait').onclick=()=>{if(save())location.assign('game.html#c='+A.encode(draft))};
 $('copy-link').onclick=async()=>{try{await navigator.clipboard.writeText($('share-link').value);status('Link copied.')}catch(e){$('share-link').select();status('Copy the selected link manually.')}};
 $('export-draft').onclick=()=>{
  try{
   const canvas=document.createElement('canvas'),code=A.encode(draft);paint(canvas,draft,1024);
   const data=C.metadata(code,canvas.toDataURL('image/png'));
   const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dr-'+code+'.draft.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   status('Draft exported. Artwork requires clearance before minting.');
  }catch(e){status('Could not export: '+e.message)}
 };
 for(const id of ['save-portrait','play-portrait','copy-link','export-draft'])$(id).disabled=false;
 show();
}
async function init(){
 try{
  images=Object.fromEntries(await Promise.all(Object.entries(A.assets).map(async ([id,path])=>[id,await load(path)])));
  if(Object.values(images).some(i=>i.naturalWidth!==1254||i.naturalHeight!==1254))throw Error('Unexpected atlas dimensions');
  for(const c of A.categories){
   const label=document.createElement('label');label.textContent=c.label;label.htmlFor='choice-'+c.id;
   const select=document.createElement('select');select.id='choice-'+c.id;
   select.onchange=()=>choose({...draft,[c.id]:select.value},c.id);controls.append(label,select);
  }
  // Group the complete approved roster, keeping every identity visible even
  // when customization is open. No separate hard-coded three-face catalog.
  const roster=A.portraits.map(face=>({face,t:A.presets.find(p=>p.face===face.id)||A.resolve({...A.defaultLook,face:face.id},'face').traits}));
  const special=roster.filter(p=>p.face.publicFigure),base=roster.filter(p=>!p.face.publicFigure);
  $('roster-count').textContent=roster.length+' portraits';
  for(const [heading,group] of [['Special portraits',special],['Base characters',base]]){
   if(!group.length)continue;
   const title=document.createElement('h3');title.className='roster-heading';title.textContent=heading+' · '+group.length;cast.append(title);
   for(const {face,t} of group){
    const b=document.createElement('button');b.type='button';b.className='pick';b.dataset.code=A.encode(t);b.dataset.face=face.id;
    const canvas=document.createElement('canvas');canvas.setAttribute('role','img');paint(canvas,t,414);
    const label=document.createElement('span');label.textContent=displayName(face);
    b.append(canvas,label);b.onclick=()=>choose(t);cast.append(b);
   }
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
  $('png').disabled=false;$('art-status').textContent='';update();setupCollection();if(saved()&&!A.presets.some(t=>A.encode(t)===A.encode(draft)))tab('create');
 }catch(e){images=null;$('art-status').textContent=e.message+'. Reload to retry.';}
}
init();
})();

