/* Local guest game. Economy is an experiment and has no real-world value. */
(function(root){
'use strict';
const KEY='dr.citizen.v1',PARTIES=['Independent','Democrips','Rebloodicans'];
const utcDay=now=>new Date(now).toISOString().slice(0,10);
function validate(data){
 if(!data||typeof data.name!=='string'||!data.name.trim()||data.name.length>48||!PARTIES.includes(data.party)||
 !Number.isSafeInteger(data.cash)||data.cash<0||!Number.isSafeInteger(data.energy)||data.energy<0||data.energy>3||
 !/^\d{4}-\d{2}-\d{2}$/.test(data.day))throw Error('Invalid saved citizen');
 return data;
}
function today(data,now){
 validate(data);const day=utcDay(now);
 return day>data.day?{...data,day,energy:3}:data;
}
function register(name,party,now){
 return validate({name:String(name).trim(),party,cash:0,energy:3,day:utcDay(now)});
}
function read(storage,now){const raw=storage.getItem(KEY);return raw===null?null:today(JSON.parse(raw),now);}
function save(storage,data){storage.setItem(KEY,JSON.stringify(validate(data)));return data;}
function create(storage,name,party,now){if(read(storage,now))throw Error('A citizen already exists on this device');return save(storage,register(name,party,now));}
function work(storage,now){
 const citizen=read(storage,now);
 if(!citizen)throw Error('Register your citizen first');
 if(citizen.energy<1)throw Error('No energy remaining today');
 return save(storage,{...citizen,cash:citizen.cash+100,energy:citizen.energy-1});
}
const api={KEY,PARTIES,register,today,read,create,work};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DRCitizen=api;
})(typeof globalThis!=='undefined'?globalThis:this);
