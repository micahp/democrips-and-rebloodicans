const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../js/illustrated-art.js'),C=require('../js/collection.js'),G=require('../js/citizen.js');
const src=fs.readFileSync(require.resolve('../js/game.js'),'utf8');
function setup(storage,hash=''){
 const nodes=Object.fromEntries(['message','portrait-label','edit-portrait','campaign','portrait','register','profile','join','cash','energy','work','citizen-name','citizen-party','name','party'].map(id=>[id,{id,hidden:false,value:'',textContent:'',getContext:()=>({drawImage(){}}),setAttribute(){}}]));
 const events={};
 class Image{set src(s){queueMicrotask(()=>this.onload())}}
 vm.runInNewContext(src,{DRIllustrated:A,DRCollection:C,DRCitizen:G,localStorage:storage,location:{hash},URLSearchParams,Image,Date,document:{getElementById:id=>nodes[id]},window:{addEventListener:(event,fn)=>{events[event]=fn}}});
 return nodes;
}
test('game controller loads saved portrait, registers and earns cash, reloads without resetting and preserves identity on art swap',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 let n=setup(storage);assert.equal(n.join.disabled,true);
 C.save(storage,'art3-057');n=setup(storage);
 assert.equal(n.join.disabled,false);assert.match(n['edit-portrait'].href,/art3-057/);
 n.name.value='Test Citizen';n.party.value='Independent';n.register.onsubmit({preventDefault(){}});
 assert.equal(n['citizen-name'].textContent,'Test Citizen');n.work.onclick();assert.equal(n.cash.textContent,'$100');
 C.save(storage,'art2-304');n=setup(storage);
 assert.equal(n['citizen-name'].textContent,'Test Citizen');assert.equal(n.cash.textContent,'$100');assert.equal(n.energy.textContent,'2/3 energy');
 n.work.onclick();n.work.onclick();assert.equal(n.work.disabled,true);n.work.onclick();assert.equal(n.cash.textContent,'$300');assert.match(n.message.textContent,/No energy/);
});
