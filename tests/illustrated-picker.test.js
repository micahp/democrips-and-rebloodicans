/* Test the actual picker controller against a minimal DOM/Canvas harness. No browser dependency. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),A=require('../js/illustrated-art.js');
const source=fs.readFileSync(path.join(__dirname,'../js/illustrated-picker.js'),'utf8');
function setup(hash='',failAsset=''){
 const elements=new Map(),downloads=[],handlers={},canvasList=[],loc={hash},notes={};
 class Element{
  constructor(tag,id){this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.value='';this.textContent='';if(id)this.id=id;}
  set id(id){this._id=id;elements.set(id,this);}
  get id(){return this._id}
  append(...items){for(const item of items){this.children.push(item);item.parent=this;}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  querySelectorAll(tag){return this.children.filter(e=>e.tagName===tag);}
  getContext(){const ctx={draws:[],drawImage:(img,...coords)=>ctx.draws.push([img.src,...coords])};this.context=ctx;return ctx;}
  toBlob(fn,mime){const blob={mime,width:this.width,height:this.height,draws:this.context.draws};queueMicrotask(()=>fn(blob));}
  click(){if(this.onclick)this.onclick();if(this.tagName==='a')downloads.push({name:this.download,blob:notes[this.href]});}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 }
 const document={
  getElementById:id=>elements.get(id),
  createElement:tag=>{const el=new Element(tag);if(tag==='canvas')canvasList.push(el);return el;},
  body:new Element('body')
 };
 for(const id of ['controls','cast','notes','myname','meta','choose','create','tab-choose','tab-create','seed','from-seed','shuffle','png','art-status','party','pledge','stats','preview-art','avatar-art'])new Element(id.includes('-art')?'canvas':'div',id);
 elements.get('party').value='Independent';
 elements.get('stats').textContent='4 days left / $0 / 1 votes';
 class ImageMock{
  set src(v){this._src=v;this.naturalWidth=this.naturalHeight=1254;queueMicrotask(()=>v===failAsset?this.onerror():this.onload());}
  get src(){return this._src;}
 }
 const sandbox={DRIllustrated:A,document,Image:ImageMock,location:loc,history:{replaceState:(a,b,h)=>{loc.hash=h}},URLSearchParams,URL:{createObjectURL:blob=>{const uri='blob:'+Object.keys(notes).length;notes[uri]=blob;return uri;},revokeObjectURL:()=>{}},window:{addEventListener:(k,fn)=>handlers[k]=fn},setTimeout:()=>{},crypto:{getRandomValues:a=>a[0]=12345}};
 vm.runInNewContext(source,sandbox);
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 return {elements,downloads,handlers,loc,flush,canvasList};
}
test('picker loads 9 choices, exposes dynamic options, preserves game state, and exports the selected portrait',async()=>{
 const h=setup('#c=art1-012');await h.flush();
 const $=id=>h.elements.get(id);
 assert.equal($('cast').children.length,9);assert.equal($('art-status').textContent,'');assert.equal(h.loc.hash,'#c=art1-012');
 $('tab-create').click();assert.equal($('create').hidden,false);
 const set=(id,value)=>{$('choice-'+id).value=value;$('choice-'+id).onchange();};
 set('face','trump');set('clothes','golf-polo');set('headwear','maga');
 assert.equal($('choice-clothes').value,'red-tie-suit');assert.match($('notes').textContent,/Outfit changed/);
 set('scene','broadcast');const code=h.loc.hash.slice(3),t=A.decode(code);
 assert.deepEqual(t,{face:'trump',clothes:'red-tie-suit',headwear:'maga',scene:'broadcast'});
 const target=A.plans(t).map(p=>[A.assets[p.asset],...p.rect,0,0,414,414]);
 assert.deepEqual($('preview-art').context.draws,target);
 $('png').click();set('face','ye-masked');await h.flush();
 assert.equal(h.downloads.length,1);assert.equal(h.downloads[0].name,'dr-'+code+'.png');
 assert.equal(h.downloads[0].blob.width,1024);assert.equal(h.downloads[0].blob.height,1024);assert.equal(h.downloads[0].blob.mime,'image/png');
 assert.deepEqual(h.downloads[0].blob.draws,A.plans(t).map(p=>[A.assets[p.asset],...p.rect,0,0,1024,1024]));
 assert.equal($('choice-headwear').value,'mask');assert.equal($('choice-headwear').disabled,true);
 assert.equal($('party').value,'Independent');assert.equal($('stats').textContent,'4 days left / $0 / 1 votes');
});
test('all gallery buttons select their own illustrated look and legacy links keep original code',async()=>{
 const h=setup();await h.flush();
 for(const b of h.elements.get('cast').children){
  b.click();assert.equal(h.loc.hash,'#c='+b.dataset.code);assert.equal(b.attributes['aria-pressed'],'true');
 }
 h.loc.hash='#c=art1-222';h.handlers.hashchange();assert.equal(h.loc.hash,'#c=art1-222');
});
test('failed atlas load reports a retryable error instead of broken images',async()=>{
 const h=setup('','art/illustrated/characters3.webp');await h.flush();
 assert.match(h.elements.get('art-status').textContent,/Could not load.*Reload to retry/);
 assert.equal(h.elements.get('cast').children.length,0);
});
