(function(root){
'use strict';
const moves=Object.freeze({walk:[0,1],shift:[100,0],deal:[200,-1],ad:[-100,4]});
const initial=()=>({days:4,cash:0,votes:1});
function canMove(state,key){return !!moves[key]&&state.days>0&&state.cash+moves[key][0]>=0&&!(key==='deal'&&state.votes<=1);}
function move(state,key){
 if(!canMove(state,key))return state;
 const [money,support]=moves[key];return {days:state.days-1,cash:state.cash+money,votes:Math.max(0,state.votes+support)};
}
function result(state){return state.days===0?(state.votes>6?'Elected':state.votes===6?'Runoff':'Defeated'):'';}
const model={moves,initial,canMove,move,result};
if(typeof module!=='undefined'&&module.exports)module.exports=model;else root.DRGame=model;
})(typeof globalThis!=='undefined'?globalThis:this);
