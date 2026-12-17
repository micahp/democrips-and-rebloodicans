/* Exercise the production controllers with a minimal DOM and the real PFP renderer. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const P=require('../js/pfp'),R=require('../js/pfp-renderer'),G=require('../js/game-model');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
function setup(page='creator',hash='',failure=''){
 const elements=new Map(),downloads=[],handlers={},blobs={},copies=[],loads=[],loc={hash,href:'http://localhost/'+(page==='game'?'game.html':'index.html')+hash};
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 let failAsset=failure;
 class Element{
  constructor(tag,id){this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.classes=new Set();this.classList={toggle:(c,v)=>v?this.classes.add(c):this.classes.delete(c)};if(id)elements.set(id,this);}
  append(...items){for(const item of items){this.children.push(item);item.parent=this;}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getContext(){const ctx={draws:[],drawImage:(img,...coords)=>ctx.draws.push([img.src,...coords])};this.context=ctx;return ctx;}
  toBlob(fn,mime){const blob={mime,width:this.width,height:this.height,draws:this.context.draws};queueMicrotask(()=>fn(blob));}
  click(){if(this.disabled)return;if(this.onclick)this.onclick();if(this.tagName==='a')downloads.push({name:this.download,blob:blobs[this.href]});}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  select(){this.selected=true}
  focus(){document.activeElement=this}
 }
 const document={getElementById:id=>elements.get(id),createElement:tag=>new Element(tag),body:new Element('body')};
 // Use the real page IDs, so renamed/missing controls fail immediately.
 const html=read(page==='game'?'game.html':'index.html');
 for(const m of html.matchAll(/<(\w+)[^>]*?\bid="([^"]+)"/g)){new Element(m[1],m[2]);}
 const $=id=>elements.get(id);
 if(page==='game'){$('party').value='Independent';$('pledge').value='Publish every donation';$('game-portrait').hidden=true;}
 class ImageMock{
  set src(v){this._src=v;loads.push(v);const a=Object.values(P.assets).find(x=>x.path===v);this.naturalWidth=a.width;this.naturalHeight=a.height;queueMicrotask(()=>v===failAsset?this.onerror():this.onload());}
  get src(){return this._src;}
 }
 class URLMock extends URL{
  static createObjectURL(blob){const u='blob:'+Object.keys(blobs).length;blobs[u]=blob;return u;}
  static revokeObjectURL(){}
 }
 const window={DRPFP:P,addEventListener:(k,fn)=>handlers[k]=fn};
 const sandbox={DRPFP:P,DRGame:G,document,location:loc,history:{replaceState:(a,b,h)=>{loc.hash=h;loc.href=loc.href.split('#')[0]+h;}},URLSearchParams,URL:URLMock,window,setTimeout:()=>{},crypto:{getRandomValues:a=>a[0]=12345},navigator:{clipboard:{writeText:async text=>copies.push(text)}},Image:ImageMock};
 // Load actual renderer inside VM so its browserLoad uses ImageMock.
 vm.runInNewContext(read('js/pfp-renderer.js'),sandbox);
 vm.runInNewContext(read('js/'+page+'.js'),sandbox);
 return {$,flush,loads,loc,downloads,copies,handlers,allowAssets:()=>{failAsset='';}};
}
const plan=(t,size)=>P.plans(t).map(p=>[P.assets[p.asset].path,...p.rect,...p.dest.map(n=>n*size)]);
function select(h,id,v){h.$('categories').children.find(b=>b.dataset.category===id).click();h.$('options').children.find(b=>b.dataset.value===v).click();}
test('standalone creator changes every category independently, previews the chosen art, and exports a snapshot',async()=>{
 const h=setup();await h.flush();const $=h.$;
 assert.equal($('categories').children.length,5);
 let t=P.defaults.layered;
 for(const [id,v] of [['face','bun'],['clothes','track'],['headwear','maga'],['eyewear','aviators'],['scene','texas']]){
  const opts=P.options(t,id);const value=opts.some(([x])=>x===v)?v:opts.at(-1)[0];
  select(h,id,value);t={...t,[id]:value};
  assert.equal($('share-code').value,P.encode(t));assert.deepEqual($('portrait').context.draws,plan(t,623));assert.equal($('use-in-game').href,'game.html#c='+P.encode(t));
  assert.equal($('options').children.find(b=>b.dataset.value===value).attributes['aria-pressed'],'true');
 }
 $('round-preview').click();assert.ok($('portrait-stage').classes.has('is-round'));
 $('square-preview').click();assert.ok(!$('portrait-stage').classes.has('is-round'));
 $('copy-link').click();await h.flush();assert.equal(h.copies[0],'http://localhost/index.html#c='+P.encode(t));
 $('download').click();$('next-option').click();await h.flush();
 assert.equal(h.downloads[0].name,'dr-'+P.encode(t)+'.png');
 assert.equal(h.downloads[0].blob.width,1024);assert.equal(h.downloads[0].blob.height,1024);
 assert.deepEqual(h.downloads[0].blob.draws,plan(t,1024));
});
test('catalog switching preserves each draft, old code opens exactly, and cap restrictions are visible',async()=>{
 const h=setup('creator','#c=art1-012');await h.flush();const $=h.$;
 assert.equal($('share-code').value,'art1-012');assert.deepEqual($('portrait').context.draws,plan(P.decode('art1-012'),623));
 select(h,'face','trump');select(h,'clothes','golf-polo');select(h,'headwear','maga');
 assert.match($('choice-note').textContent,/Outfit changed/);
 const signature=$('share-code').value;assert.equal(P.decode(signature).clothes,'red-tie-suit');
 $('mode-layered').click();await h.flush();select(h,'face','curls');const layered=$('share-code').value;
 $('mode-portraits').click();await h.flush();assert.equal($('share-code').value,signature);
 $('mode-layered').click();await h.flush();assert.equal($('share-code').value,layered);
 h.loc.hash='#c=art1-222';h.handlers.hashchange();await h.flush();assert.equal($('share-code').value,'art1-222');
 $('seed').value='art2:houston';$('from-seed').click();await h.flush();assert.equal($('share-code').value,P.encode(P.generate('art2:houston')));
});
test('failed assets block controls and allow catalog retry',async()=>{
 const h=setup('creator','','art/modular/heads.webp');await h.flush();
 assert.match(h.$('status').textContent,/Could not load.*retry/);assert.equal(h.$('download').disabled,true);
 assert.equal(h.$('categories').children.length,0);
 h.allowAssets();h.$('mode-layered').click();await h.flush();assert.equal(h.$('download').disabled,false);assert.equal(h.$('categories').children.length,5);
});
test('game controls work without art and with an optional creator portrait',async()=>{
 for(const actual of ['', '#c='+P.encode({...P.defaults.layered,headwear:'maga'})]){
  const h=setup('game',actual),$=h.$;await h.flush();
  if(actual){assert.equal($('game-portrait').hidden,false);assert.deepEqual($('game-portrait').context.draws,plan(P.decode(actual.slice(3)),128));}
  else assert.equal(h.loads.length,0);
  assert.equal($('ad').disabled,true);for(const move of ['shift','ad','shift','ad'])$(move).click();
  assert.match($('result').textContent,/Elected/);assert.equal($('log').children.length,4);
  $('reset').click();assert.equal($('result').textContent,'');assert.equal($('log').children.length,0);
 }
});
