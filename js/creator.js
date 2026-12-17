(function(){
'use strict';
const P=DRPFP,$=id=>document.getElementById(id),renderer=DRPFPRenderer.createRenderer(DRPFPRenderer.browserLoad);
const hashLook=()=>P.decode(new URLSearchParams(location.hash.slice(1)).get('c'));
let draft=hashLook()||{...P.defaults.layered},active='scene',images=null,request=0;
const perMode={layered:{...P.defaults.layered},portraits:{...P.defaults.portraits}};
perMode[draft.mode]=draft;
function setControls(ready){
 for(const id of ['download','shuffle','copy-link','from-seed','reset-look','prev-option','next-option'])$(id).disabled=!ready;
}
function button(text,cls,onClick){
 const b=document.createElement('button');b.type='button';if(cls)b.className=cls;b.textContent=text;b.onclick=onClick;return b;
}
function render(){
 if(!images)return;
 const code=P.encode(draft);
 renderer.paint($('portrait'),draft,623,images);
 $('share-code').value=code;$('use-in-game').href='game.html#c='+code;
 history.replaceState(null,'','#c='+code);
 perMode[draft.mode]=draft;
 $('mode-layered').setAttribute('aria-pressed',String(draft.mode==='layered'));
 $('mode-portraits').setAttribute('aria-pressed',String(draft.mode==='portraits'));
 $('catalog-note').textContent=draft.mode==='layered'?'Independent illustrated layers · change each option without redrawing the face.':'Collectible portrait variants · select compatible outfits and headwear.';
 const cats=P.categories(draft);
 if(!cats.some(c=>c.id===active))active=cats[0].id;
 $('categories').replaceChildren(...cats.map(c=>{
  const b=button('','trait-tab',()=>{active=c.id;render();$('categories').children[cats.findIndex(x=>x.id===active)]?.focus();});
  b.dataset.category=c.id;b.setAttribute('aria-pressed',String(active===c.id));
  const title=document.createElement('strong'),value=document.createElement('span');title.textContent=c.label;value.textContent=P.currentLabel(draft,c.id);b.append(title,value);return b;
 }));
 const opts=P.options(draft,active),cat=cats.find(c=>c.id===active);
 $('option-title').textContent=cat.label;$('option-count').textContent=opts.length+' option'+(opts.length===1?'':'s');
 $('options').replaceChildren(...opts.map(([id,label])=>{
  const candidate=P.choose(draft,active,id);
  const b=button('','trait-option',()=>{select(active,id);Array.from($('options').children).find(x=>x.dataset.value===id)?.focus();});
  b.dataset.value=id;b.setAttribute('aria-pressed',String(draft[active]===id));
  if(candidate.notes.length)b.title=candidate.notes.join(' ');
  const c=document.createElement('canvas');c.setAttribute('role','img');renderer.paint(c,candidate.traits,184,images);
  const title=document.createElement('span');title.textContent=label;b.append(c,title);return b;
 }));
 $('prev-option').disabled=$('next-option').disabled=opts.length<2;
}
function select(id,value){const next=P.choose(draft,id,value);draft=next.traits;$('choice-note').textContent=next.notes.join(' ');render();}
function advance(n){const opts=P.options(draft,active),i=opts.findIndex(([id])=>id===draft[active]);if(opts.length>1)select(active,opts[(i+n+opts.length)%opts.length][0]);}
async function open(t){
 if(!P.valid(t))return;
 const serial=++request;perMode[draft.mode]=draft;draft=t;perMode[t.mode]=t;
 setControls(false);$('share-code').value='';$('use-in-game').hidden=true;$('options').replaceChildren();$('categories').replaceChildren();$('status').textContent='Loading illustrations…';$('choice-note').textContent='';
 try{
  const loaded=await renderer.readiness(t.mode);if(serial!==request)return;
  images=loaded;setControls(true);$('use-in-game').hidden=false;$('status').textContent='';render();
 }catch(e){if(serial!==request)return;images=null;$('status').textContent=e.message+'. Select the catalog again to retry.';setControls(false);}
}
function onSeed(){const seed=$('seed').value.trim()||'houston';open(P.generate(seed,draft.mode));}
$('mode-layered').onclick=()=>open(perMode.layered);
$('mode-portraits').onclick=()=>open(perMode.portraits);
$('prev-option').onclick=()=>advance(-1);$('next-option').onclick=()=>advance(1);
$('from-seed').onclick=onSeed;$('seed').onkeydown=e=>{if(e.key==='Enter')onSeed();};
$('shuffle').onclick=()=>{const n=new Uint32Array(1);crypto.getRandomValues(n);$('seed').value=n[0].toString(36);onSeed();};
$('reset-look').onclick=()=>open({...P.defaults[draft.mode]});
function shape(round){$('portrait-stage').classList.toggle('is-round',round);$('round-preview').setAttribute('aria-pressed',String(round));$('square-preview').setAttribute('aria-pressed',String(!round));}
$('round-preview').onclick=()=>shape(true);$('square-preview').onclick=()=>shape(false);
$('download').onclick=()=>{
 try{
  const code=P.encode(draft),canvas=document.createElement('canvas');renderer.paint(canvas,draft,1024,images);
  canvas.toBlob(blob=>{
   if(!blob){$('status').textContent='PNG export failed.';return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dr-'+code+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   $('status').textContent='PNG ready · 1024 × 1024';
  },'image/png');
 }catch(e){$('status').textContent='PNG export failed: '+e.message;}
};
$('copy-link').onclick=async()=>{
 try{
  const url=new URL(location.href);url.hash='c='+P.encode(draft);
  if(!navigator.clipboard)throw Error('Clipboard unavailable');
  await navigator.clipboard.writeText(url.href);$('status').textContent='Share link copied.';
 }catch(e){$('status').textContent='Copy the link from your address bar or share the character code.';$('share-code').select();}
};
window.addEventListener('hashchange',()=>{if(/^#c=v[12]-/.test(location.hash)){location.replace('legacy-character-picker.html'+location.hash);return;}const t=hashLook();if(t)open(t);});
open(draft);
})();
