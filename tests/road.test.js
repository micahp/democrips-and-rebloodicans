const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

// road.html keeps its daily rules between rules:start and rules:end so they can run here without a browser.
const html=fs.readFileSync(path.join(__dirname,'..','road.html'),'utf8');
const block=html.slice(html.indexOf('// rules:start'),html.indexOf('// rules:end'));
const raw=vm.runInNewContext(block+';({ALIEF,DAY,isAlief,visit,payout,wait})');
// Results come from another realm, so copy them before deep comparisons.
const plain=x=>JSON.parse(JSON.stringify(x));
const R={...raw,visit:(...a)=>plain(raw.visit(...a)),payout:(...a)=>plain(raw.payout(...a))};
const H=3600000;

test('rules block is present',()=>{assert.ok(block.length>100)});

test('first visit to any job pays $35; tips add $20 from 6 respect',()=>{
 assert.deepEqual(R.visit({today:[],rep:0},'0-0'),{first:true,shut:false,bonus:35});
 assert.deepEqual(R.visit({today:[],rep:6},'0-2'),{first:true,shut:false,bonus:55});
 assert.deepEqual(R.visit({today:['0-2'],rep:6},'0-2'),{first:false,shut:true,bonus:20});
});

test('Alief stops can repeat at base pay; jobs outside Alief run once a day',()=>{
 for(const id of ['0-0','0-3','0-4','0-5','0-6','0-7'])
  assert.deepEqual(R.visit({today:[id],rep:0},id),{first:false,shut:false,bonus:0},id);
 for(const id of ['0-1','0-2','1-0','1-1','1-2','2-0','2-1','2-2'])
  assert.equal(R.visit({today:[id],rep:0},id).shut,true,id);
 assert.equal(R.visit({today:['0-1'],rep:0},'0-2').first,true);
});

test('no single job beats touring Alief across six energy',()=>{
 // Base pay from road.html. A full day on one job outside Alief is now one visit.
 const alief={'0-0':120,'0-3':130,'0-4':100,'0-5':90,'0-6':110,'0-7':140};
 const tour=Object.values(alief).reduce((a,b)=>a+b+35,0);
 for(const [id,base] of Object.entries(alief)){
  const farm=base+35+5*base;
  assert.ok(farm<tour,id+' farm '+farm+' vs tour '+tour);
 }
 const portCall=155;
 assert.ok(portCall+35<tour);
});

test('businesses pay per full day, cap at seven, and say when the next payout lands',()=>{
 const start=Date.UTC(2026,11,18,12);
 assert.deepEqual(R.payout(start,25,start+10*H),{days:0,amount:0,next:14*H});
 assert.deepEqual(R.payout(start,40,start+R.DAY+H),{days:1,amount:40,next:23*H});
 assert.equal(R.payout(start,25,start+9*R.DAY).amount,175);
 assert.equal(R.payout(start,25,start+9*R.DAY).next,0);
 assert.equal(R.wait(14*H),'14h');
 assert.equal(R.wait(14*H+59*60000),'14h');
 assert.equal(R.wait(59*60000+1),'1h');
 assert.equal(R.wait(30*60000),'30m');
 assert.equal(R.wait(1),'1m');
});
