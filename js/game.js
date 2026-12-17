(function(){
'use strict';
const G=DRGame,$=id=>document.getElementById(id);
let state=G.initial();
function render(){
 $('stats').textContent=state.days+' days left  /  $'+state.cash+'  /  '+state.votes+' votes';
 $('result').textContent=G.result(state)?G.result(state)+' • '+$('party').value+' • '+$('pledge').value:'';
 for(const key of Object.keys(G.moves))$(key).disabled=!G.canMove(state,key);
 $('party').disabled=$('pledge').disabled=state.days<4;
}
for(const key of Object.keys(G.moves))$(key).onclick=()=>{
 const next=G.move(state,key);if(next===state)return;state=next;
 const li=document.createElement('li');li.textContent=$(key).textContent.split(' · ')[0]+' → $'+state.cash+', '+state.votes+' votes';
 $('log').append(li);render();
};
$('reset').onclick=()=>{state=G.initial();$('log').replaceChildren();render();};render();
// Import a cosmetic image only when one is supplied. Game state never needs the art loader.
const P=window.DRPFP,t=P&&P.decode(new URLSearchParams(location.hash.slice(1)).get('c'));
if(t){
 $('change-portrait').href='index.html#c='+P.encode(t);
 const renderer=DRPFPRenderer.createRenderer(DRPFPRenderer.browserLoad);
 renderer.forLook(t).then(images=>{
  renderer.paint($('game-portrait'),t,128,images);$('avatar-fallback').hidden=true;$('game-portrait').hidden=false;
 }).catch(()=>{$('portrait-status').textContent='Portrait unavailable. You can still play the game.';});
}
})();
