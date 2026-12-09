/* The game itself: the state, dealing, moves, turns, pause, the turn clock and scoring. */
let S=null, timer=null, ME=0;
const NET={role:'solo',invite:'',room:null,lobby:null,code:'',myPeer:'',hostPeer:'',name:'',turnSeen:-1,pending:null,hb:null,seq:0,gotSeq:0,shareQ:false,hostGone:false};
/* ---------- game flow ---------- */
function log(t,cls,seat){S.log.unshift({t,cls:cls||'',s:seat==null?-1:seat});S.log=S.log.slice(0,80)}
const their=i=>(NET.role==='solo'&&i===0)?'your':'their';
function newGame(cfg,wait){
  clearTimeout(timer);clearTimeout(clockT);busy=false;flying=null;flight++;
  const players=cfg.seats||[{name:'You',kind:'human'}].concat(cfg.bots.map((k,i)=>({name:(cfg.names&&cfg.names[i])||NAMES[i],kind:k})));
  ME=0;
  S={cfg,players:players.map(p=>({...p,hand:[],status:'in',score:0,draws:0})),deck:[],top:1,played:[],
     anyFolded:false,cur:0,starter:0,round:0,phase:wait?'wait':'play',log:[],result:null,turn:0,lastAct:null};
  if(wait)render();else deal();
}
/* the start screen: the table is set but nothing is dealt until you press Start game */
const ready=()=>!!S&&NET.role==='solo'&&!NET.join&&!NET.hostGone&&S.phase==='wait';
function idle(){newGame(readCfg(),true)}
function deal(){
  S.round++;S.deck=shuffle(fullDeck());
  S.players.forEach(p=>{p.hand=S.deck.splice(-6);p.status='in';p.draws=0;p.last=null;p.dtop=0;p.jd=0});
  S.top=S.deck.pop();S.played=[S.top];S.anyFolded=false;S.cur=S.starter;S.phase='play';S.result=null;
  log(`Round ${S.round}: ${(NET.role==='solo'&&S.starter===0)?'you start':S.players[S.starter].name+' starts'}. Top card ${NAME[S.top]}.`,'sys');
  step();
}
function act(i,a){
  const p=S.players[i];
  S.turn++;S.lastAct={n:S.turn,seat:i,a};
  p.last=a[0]==='play'?{t:'Played',c:a[1]}:a[0]==='draw'?{t:'Drew a card'}:{t:`Folded with ${hv(p.hand)}`};
  p.jd=a[0]==='draw'?1:0;if(p.jd)p.dtop=S.top;   // for the ML bot: did they just draw, and on which top card
  if(a[0]==='play'){p.hand.splice(p.hand.indexOf(a[1]),1);S.top=a[1];S.played.push(a[1]);
    log(`${p.name} played ${NAME[a[1]]}.`,'',i);
    if(!p.hand.length){p.status='out';
      if(!S.anyFolded){log(`${p.name} emptied ${their(i)} hand first!`,'sys');return endRound(i)}
      log(`${p.name} emptied ${their(i)} hand (no token back after a fold).`,'',i)}}
  else if(a[0]==='draw'){p.hand.push(S.deck.pop());p.draws++;log(`${p.name} drew a card.`,'',i)}
  else{p.status='folded';S.anyFolded=true;log(`${p.name} folded with ${hv(p.hand)} points in hand.`,'',i)}
  S.cur=(i+1)%S.players.length;step();
}
function step(){
  render();
  if(S.phase!=='play')return;
  if(!S.players.some(p=>p.status==='in'))return endRound(null);
  let g=0;while(S.players[S.cur].status!=='in'&&g++<8)S.cur=(S.cur+1)%S.players.length;
  if(S.paused){render();return}   // a move that was already under way has landed; wait for Resume
  armClock();
  render();
  if(NET.role!=='client'&&isBot(S.players[S.cur].kind)){const i=S.cur;clearTimeout(timer);
    timer=setTimeout(()=>{if(S.phase!=='play'||S.cur!==i||S.moving===S.turn)return;
      moveOnce(i,botMove(S.players[i].kind,view(i)))},+S.cfg.speed)}
}
/* ---------- pause (games against bots only) ----------
   Stops the bots and the turn clock. A card already in the air still lands. */
const canPause=()=>NET.role==='solo'&&!!S&&S.phase==='play';
function pauseGame(){
  if(!canPause()||S.paused)return;
  S.paused=true;clearTimeout(timer);clearTimeout(clockT);
  S.pauseLeft=S.deadline?Math.max(0,S.deadline-Date.now()):null;
  render();const r=$('resume');if(r)r.focus({preventScroll:true});
}
function resumeGame(){
  if(!S||!S.paused)return;
  S.paused=false;
  // same turn: the clock carries on from where it stopped (a new turn gets a fresh clock in step)
  if(S.pauseLeft!=null&&S.clockKey){const i=S.cur,key=S.clockKey;S.deadline=Date.now()+S.pauseLeft;clockT=setTimeout(()=>timeUp(i,key),S.pauseLeft)}
  S.pauseLeft=null;
  step();
}
/* ---------- turn clock ----------
   People get S.cfg.clock seconds per move. When it runs out the game moves for
   them with the Threshold 8 rule. The host (or the solo page) keeps the time. */
let clockT=null;
const clockOn=()=>{if(!S||S.phase!=='play'||!S.deadline)return false;const p=S.players[S.cur];return !!p&&!isBot(p.kind)&&p.status==='in'};
function armClock(){
  if(NET.role==='client')return;
  const secs=+(S.cfg.clock||0), p=S.players[S.cur], key=S.round+':'+S.turn+':'+S.cur;
  if(S.phase!=='play'||!secs||!p||isBot(p.kind)||p.status!=='in'){S.deadline=null;S.clockKey=null;clearTimeout(clockT);return}
  if(S.clockKey===key)return;
  S.clockKey=key;S.deadline=Date.now()+secs*1000;clearTimeout(clockT);
  const i=S.cur;clockT=setTimeout(()=>timeUp(i,key),secs*1000+(p.kind==='remote'?900:0));
}
function timeUp(i,key){
  if(!S||S.phase!=='play'||S.cur!==i||S.clockKey!==key||S.moving===S.turn)return;
  if(i===ME&&busy)return;   // your own move is already on its way
  const p=S.players[i], a=botMove('t8',view(i));
  log(`${p.name} ran out of time, so the game moved for ${i===ME&&NET.role==='solo'?'you':'them'}.`,'sys',i);
  if(i===ME){act(i,a);if(a[0]==='fold')pulse(i)}
  else moveOnce(i,a);
}
function clockTick(){
  const el=$('turnclock');
  if(!clockOn()){el.hidden=true;return}
  const secs=+(S.cfg.clock||10), rem=S.paused&&S.pauseLeft!=null?S.pauseLeft:Math.max(0,S.deadline-Date.now()), n=Math.ceil(rem/1000), low=n<=3;
  el.hidden=false;el.classList.toggle('low',low);el.classList.toggle('mine',S.cur===ME);
  el.querySelector('b').textContent=n;
  if(S.cur===ME&&low&&!S.paused&&n>0&&n!==heard.sec){heard.sec=n;sound.play('tick')}
  el.setAttribute('aria-label',(S.cur===ME?'Your':S.players[S.cur].name+'’s')+' time: '+n+' seconds');
  el.querySelector('.arc').style.strokeDashoffset=String(175.93*(1-Math.min(1,rem/(secs*1000))));
  document.querySelectorAll('.seat .clk').forEach(k=>{k.textContent=n+'s';k.classList.toggle('low',low)});
}
function endRound(ender){
  clearTimeout(timer);S.paused=false;S.pauseLeft=null;
  const rows=S.players.map((p,i)=>{const pts=p.hand.length?hv(p.hand):0;let back=0;
    if(i===ender){back=tokenBack(p.score);p.score-=back}p.score+=pts;
    return{name:p.name,hand:p.hand.slice().sort((a,b)=>a-b),pts,back,total:p.score,status:i===ender?'went out first':p.status}});
  S.result={rows,ender};S.starter=(S.starter+1)%S.players.length;
  S.phase=S.players.some(p=>p.score>=40)?'over':'roundEnd';
  log(`Round ${S.round} scored: `+rows.map(r=>`${r.name} ${r.pts-r.back>=0?'+':''}${r.pts-r.back}`).join(', ')+'.','sys');
  render();
}
