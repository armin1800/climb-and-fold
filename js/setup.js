/* Table setup: the bots, their names and types, speed, clock, and the
   buttons and keys you play with. */
let BOTN=NAMES.slice();   // the bots' names in seat order: a removed bot's name moves to the back, so the others keep theirs
$('tclock').addEventListener('change',()=>{if(S&&NET.role!=='client'){S.cfg.clock=+$('tclock').value;S.clockKey=null;
  if(S.paused){S.deadline=null;S.pauseLeft=null;render();return}   // the new clock starts on Resume
  armClock();render()}});
function botSelects(saved){
  const n=+$('nopp').value, base=['counterRel','t8','watch'], def=base.map((k,i)=>saved&&saved[i]||k);
  $('botsel').innerHTML=Array.from({length:n},(_,i)=>`<div class="row"><label for="b${i}">${BOTN[i]}</label><select id="b${i}">${
    Object.entries(BOTS).map(([k,b])=>`<option value="${k}" ${def[i]===k?'selected':''}>${b.label}</option>`).join('')}</select><p class="bdesc" id="d${i}"></p></div>`).join('');
  descs();
}
function descs(){document.querySelectorAll('#botsel select').forEach((s,i)=>{$('d'+i).textContent=BOTS[s.value].desc})}
function readCfg(){const n=+$('nopp').value;
  return{bots:Array.from({length:n},(_,i)=>$('b'+i).value),names:BOTN.slice(0,n),speed:$('speed').value,peek:$('peek').checked,clock:+$('tclock').value}}
// the bots as the selects in Table setup have them now (a new seat gets the usual pick)
const curBots=()=>Array.from({length:+$('nopp').value},(_,i)=>$('b'+i)?$('b'+i).value:'');
function useNames(ns){if(Array.isArray(ns))BOTN=ns.concat(NAMES.filter(n=>!ns.includes(n))).slice(0,NAMES.length)}
/* adding, removing and changing bots from the table (the hosting lobby): Table setup follows */
function setBots(types){$('nopp').value=String(types.length);botSelects(types);if(ready())idle();lobbyUI();render()}
function addBot(){const t=curBots();if(t.length>=NAMES.length)return;t.push('');setBots(t)}
function removeBot(k){const t=curBots();if(t.length<2||k<0||k>=t.length)return;t.splice(k,1);BOTN.push(BOTN.splice(k,1)[0]);setBots(t)}
function setBotType(k,v){const sel=$('b'+k);if(!sel||!BOTS[v])return;sel.value=v;descs();lobbyUI();render()}
$('nopp').addEventListener('change',()=>botSelects(curBots()));
$('botsel').addEventListener('change',descs);
$('start').addEventListener('click',()=>{if(NET.role==='solo')newGame(readCfg());else if(NET.role==='host')hostStart();toTable()});
$('pauseb').addEventListener('click',()=>{if(S&&S.paused)resumeGame();else pauseGame()});
addEventListener('keydown',e=>{if((e.key==='p'||e.key==='P')&&!$('settings').open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)){
  if(S&&S.paused){e.preventDefault();resumeGame()}else if(canPause()){e.preventDefault();pauseGame()}}});
// leaving the tab pauses a game against bots, so the clock doesn't play for you while you're away
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
$('newg').addEventListener('click',()=>{if(NET.role==='solo')newGame(readCfg());else if(NET.role==='host')hostStart()});
$('peek').addEventListener('change',()=>{if(S){S.cfg.peek=$('peek').checked;render()}});
$('speed').addEventListener('change',()=>{if(S)S.cfg.speed=$('speed').value});
$('hand').addEventListener('click',e=>{const b=e.target.closest('[data-play]');if(b)playCard(+b.dataset.play,b)});
$('hintb').addEventListener('click',showHint);
// play card c from your hand (b: its element). With Help off you can pick any card: one that
// doesn't fit shakes, and the message says why
function playCard(c,b){
  if(!S||S.phase!=='play'||S.cur!==ME||busy||S.paused)return;
  const me=S.players[ME];if(!me||me.status!=='in'||!me.hand.includes(c))return;
  if(c===S.top||c===nextCard(S.top))return meMove(['play',c],b);
  sound.play('nope');
  if(b&&!calm())b.animate([{transform:'translateX(0)'},{transform:'translateX(-7px)'},{transform:'translateX(6px)'},{transform:'translateX(-4px)'},{transform:'translateX(0)'}],{duration:320,easing:'ease-out'});
  note(`${c===L?'The lama':'A '+NAME[c]} doesn’t fit on ${S.top===L?'the lama':NAME[S.top]}<small>Play the same number or one higher (a lama on a 6, a 1 on the lama), or draw or fold.</small>`);
}
/* keys: 1-6 and L play that card, D draws, F folds, H asks for a hint, N goes on (next round,
   Start game), comma opens Settings. P (pause) is above. */
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||$('settings').open||!S)return;
  const k=e.key.toLowerCase();
  if(k===','){e.preventDefault();openSettings();return}
  if(k==='n'){const b=['nextr','sgo','again'].map($).find(x=>x&&x.offsetParent);if(b){e.preventDefault();b.click()}return}
  if(S.phase!=='play'||S.cur!==ME)return;
  const c=k==='l'||k==='7'?L:/^[1-6]$/.test(k)?+k:0;
  if(c){const b=document.querySelector(`#hand .card[data-n="${NAME[c]}"]:not(.gone)`);if(b){e.preventDefault();playCard(c,b.dataset.play?b:null)}}
  else if(k==='d'&&!$('draw').disabled){e.preventDefault();$('draw').click()}
  else if(k==='f'&&!$('fold').disabled){e.preventDefault();$('fold').click()}
  else if(k==='h'&&hintOn()){e.preventDefault();showHint()}
});
$('draw').addEventListener('click',()=>{if(S.deck.length&&!S.anyFolded)meMove(['draw'])});
$('fold').addEventListener('click',()=>{if(!busy&&S.phase==='play'&&S.cur===ME&&S.moving!==S.turn&&!S.paused&&!(clockOn()&&S.deadline<=Date.now())){if(NET.role==='client'){busy=true;render();sendMove(['fold'])}else{act(ME,['fold']);pulse(ME)}}});
$('panel').addEventListener('click',e=>{if(NET.role==='client')return;if(e.target.id==='nextr')deal();if(e.target.id==='again'){if(NET.role==='host')hostStart();else newGame(S.cfg)}
  if(e.target.id==='change'){S.dismissed=true;render();flashBox(document.querySelector('.box.setup'),$('nopp'))}});
