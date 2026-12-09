/* Drawing the table: the seats, the pile, your hand, the message and the
   panels on the table (start screen, round results), and fitting it all to the screen. */
/* ---------- the played pile ----------
   Each card keeps the tilt and offset it landed with. They come from the round and the card's place
   in the pile, so redrawing never moves a card, and every card lands at least 12 degrees off the one
   below it, so the corners of the cards underneath stay in view. */
const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};
function pileT(i){
  let r=0,x=0,s=0;
  for(let j=0;j<=i;j++){s=(S.round||0)*977+j*31;
    if(!j){r=(rnd(s)-.5)*16;x=(rnd(s+1)-.5)*10;continue}
    const dir=r>8?-1:r<-8?1:rnd(s+5)<.5?-1:1;r+=dir*(12+6*rnd(s));          // at most 26 degrees either way
    const dx=x>6?-1:x<-6?1:dir;x+=dx*(5+7*rnd(s+1))}                         // and at most 18 px sideways
  return{r,x,y:(rnd(s+2)-.5)*14};
}
const pileN=()=>S.playedN!=null?S.playedN:S.played.length;   // cards played this round (guests get only the last few)
const tilt=(x,y,r,k)=>`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg)${k!=null?` scale(${k.toFixed(3)})`:''}`;
function pileHTML(){
  const cards=(S.played.length?S.played:[S.top]).slice(-6), base=Math.max(pileN(),cards.length)-cards.length;
  return cards.map((c,k)=>{const t=pileT(base+k);
    return cardHTML(c,'big',`tabindex="-1" ${k===cards.length-1?'aria-label="Top card"':'aria-hidden="true"'}`,`transform:${tilt(t.x,t.y,t.r)}`)}).join('');
}
const kindLabel=p=>p.left?'Left · Champion plays':BOTS[p.kind]?BOTS[p.kind].short:(p.host?'Player · host':'Player');
const shortLast=t=>t==='Played'?'':t.startsWith('Drew')?'Drew':t.replace('Folded with ','Folded ');
const chips=s=>{const k=Math.floor(s/10),w=s%10;return '<span class="chip k"></span>'.repeat(k)+'<span class="chip w"></span>'.repeat(w)};
/* phones: squeeze a long hand so every card shows, size the table to the screen */
let prevPhase=null;
function fitHand(){
  const h=$('hand'),cs=h.querySelectorAll('.card');h.style.removeProperty('--ov');
  if(cs.length<2)return;
  const big=h.parentElement.classList.contains('myturn');
  const w=parseFloat(getComputedStyle(h).getPropertyValue(big?'--cw2':'--cw'))||cs[0].offsetWidth,ov0=parseFloat(getComputedStyle(h).getPropertyValue('--ov0'))||0,
        avail=h.clientWidth-parseFloat(getComputedStyle(h).paddingLeft)-parseFloat(getComputedStyle(h).paddingRight),
        need=cs.length*w-(cs.length-1)*ov0;
  if(need>avail)h.style.setProperty('--ov',Math.min(w-18,(cs.length*w-avail)/(cs.length-1))+'px');
}
function fitTable(){
  const hd=document.querySelector('header'),wr=document.querySelector('.wrap');
  const hh=hd.getBoundingClientRect().height+parseFloat(getComputedStyle(hd).marginBottom)+parseFloat(getComputedStyle(wr).paddingTop)+4;
  document.documentElement.style.setProperty('--hh',Math.ceil(hh)+'px');
}
function toTable(any){
  if(!any&&!matchMedia('(max-width:640px), (orientation:landscape) and (max-height:520px)').matches)return;
  const t=$('table').getBoundingClientRect();
  if(t.top<-4||t.top>innerHeight*.25)$('table').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});
}
addEventListener('resize',()=>{fitTable();fitHand()});
function render(){
  if(!S)return;
  const was=glideFrom();
  if(NET.role==='host')queueShare();
  const n=S.players.length, playing=S.phase==='play';
  $('meta').innerHTML=`${S.round?'Round '+S.round:'New game'}<span class="lg"> · ${n} players · first to 40 loses</span>`;
  const order=ME<0?S.players.map((_,i)=>i):Array.from({length:n-1},(_,k)=>(ME+1+k)%n);
  $('seats').style.setProperty('--n',order.length);
  $('seats').innerHTML=order.map(i=>{const p=S.players[i];
    const st=p.status==='in'?'':`<span class="big">${p.status==='out'?'Out':'Folded'}</span>`;
    const cards=S.cfg.peek&&isBot(p.kind)&&NET.role==='solo'?p.hand.slice().sort((a,b)=>a-b).map(miniHTML).join(''):'<span class="back"></span>'.repeat(p.hand.length);
    const last=p.last?`<span class="last"><span class="lg">${p.last.t}</span><span class="sh">${shortLast(p.last.t)}</span>${p.last.c?miniHTML(p.last.c):''}</span>`:'<span class="last" style="visibility:hidden">–</span>';
    return `<div class="seat ${p.status!=='in'?p.status:''} ${playing&&S.cur===i?'turn':''}" id="seat${i}"><div class="top"><b>${esc(p.name)}</b>${clockOn()&&S.cur===i?'<span class="clk"></span>':''}<span class="kind${p.left?' leftk':''}">${esc(kindLabel(p))}</span>${st}<span class="score">${p.score} pts</span></div>
      <div class="row2"><span class="backs">${cards}</span><span class="kind">${p.hand.length}</span>${last}<span class="chips">${chips(p.score)}</span></div></div>`}).join('');
  $('deckn').innerHTML=`${S.deck.length} cards${S.anyFolded?'<span class="sr"> · drawing closed</span>':''}`;
  document.querySelector('.deck').classList.toggle('closed',!!S.anyFolded);
  document.querySelector('.mid').classList.toggle('clocked',+(S.cfg.clock||0)>0);
  clockTick();
  $('topcard').innerHTML=pileHTML();
  const me=S.players[ME]||{hand:[],score:0,status:'out'}, myTurn=playing&&S.cur===ME&&me.status==='in'&&!busy;
  const nx=nextCard(S.top), legal=new Set(me.hand.filter(c=>c===S.top||c===nx));
  let hide=busy?flying:null;   // keep the card you played out of your hand until the move is done
  // Help on: the cards that fit are outlined and only they can be picked. Help off: every card
  // can be picked on your turn, and one that doesn't fit bounces back (setup.js)
  const help=SET.help;
  $('hand').innerHTML=S.phase==='wait'?'<span class="kind">Cards are dealt when the game starts.</span>':me.hand.length?me.hand.slice().sort((a,b)=>a-b).map(c=>{const ok=myTurn&&legal.has(c),can=help?ok:myTurn;
      const gone=hide===c?(hide=null,' gone'):'';
      return cardHTML(c,(help?(ok?'ok':myTurn?'no':''):myTurn?'pl':'')+gone,can?`data-play="${c}" aria-label="Play ${c===L?'the lama':NAME[c]}"`:'disabled')}).join('')
    :'<span class="kind">No cards in hand</span>';
  trackerUI(me);
  const mine=playing&&S.cur===ME&&me.status==='in';
  document.querySelector('.me').classList.toggle('myturn',mine);$('yturn').classList.toggle('off',!mine);
  fitHand();fitTable();glide(was);
  if(S.phase==='play'&&prevPhase!=='play')toTable();
  noticeChanges(mine);
  prevPhase=S.phase;
  $('mychips').innerHTML=chips(me.score)+`<span class="score">${me.score} pts · hand worth ${hv(me.hand)}</span>`;
  const tag=$('mytag');tag.className='tag '+me.status+(me.status==='in'?' off':'');tag.textContent=me.status==='out'?'out':'folded';
  $('draw').disabled=!(myTurn&&S.deck.length&&!S.anyFolded);
  $('fold').disabled=!myTurn;
  const hb=$('hintb');hb.hidden=!hintOn();hb.disabled=!myTurn;
  const pb=$('pauseb');pb.hidden=!canPause();pb.querySelector('span').textContent=S.paused?'Resume':'Pause';
  pb.setAttribute('aria-pressed',S.paused?'true':'false');
  let m='';
  if(S.paused&&playing)m='Paused';
  else if(NET.hostGone)m='The host left<small>This game has ended. Host or join a new table below.</small>';
  else if(S.phase==='over')m=NET.role==='client'?'Game over<small>Waiting for the host.</small>':'Game over<small>Choose a new table below and press Start.</small>';
  else if(S.phase==='wait')m=NET.role==='host'?'Waiting for players<small>Share the code, then press Start the game.</small>':NET.role==='client'?'Waiting for the host<small>The game starts when the host presses Start.</small>':'Ready<small>Press Start game.</small>';
  else if(ME<0)m=`Watching<small>${esc(S.players[S.cur].name)} is playing. You can join the next game.</small>`;
  else if(!playing)m='Round over';
  else if(myTurn&&NOTE2.text&&NOTE2.until>Date.now()&&NOTE2.turn===S.turn)m=NOTE2.text;
  else if(myTurn&&!help)m=`Your turn<small>Play a card${S.deck.length&&!S.anyFolded?', draw,':''} or fold.</small>`;
  else if(myTurn)m=legal.size?`Your turn<small>Play ${NAME[S.top]} or ${NAME[nx]}, draw, or fold.</small>`
    :`Your turn<small>No card fits on ${NAME[S.top]}. ${S.deck.length&&!S.anyFolded?'Draw or fold.':'You have to fold.'}</small>`;
  else if(me.status!=='in')m=`${esc(S.players[S.cur].name)} is thinking…<small>You are ${me.status==='out'?'out':'folded'} this round.</small>`;
  else m=`${esc(S.players[S.cur].name)} is thinking…`;
  $('msg').innerHTML=m;
  $('log').innerHTML=S.log.map(e=>`<li class="${e.cls||(e.s===ME?'you':'')}">${esc(e.t)}</li>`).join('');
  const lob=!!NET.join||NET.hostGone||NET.role!=='solo'&&S.phase==='wait';
  const intro=!lob&&ready(), paused=!lob&&!!S.paused&&playing;
  const ov=$('overlay');ov.hidden=!lob&&!intro&&!paused&&(playing||!!S.dismissed||!S.result);
  $('panel').classList.toggle('intro',intro&&!NET.invite);
  // only redraw the panel when it changes, so a name being typed keeps its place
  const setPanel=h=>{const p=$('panel');if(p.dataset.k!==h){p.innerHTML=h;p.dataset.k=h}};
  if(lob)setPanel(lobbyHTML());
  else if(intro)setPanel(introHTML());
  else if(paused)setPanel(`<h2>Paused</h2><p class="sub">The bots and the turn clock are stopped${S.pauseLeft!=null&&S.cur===ME?`, with ${Math.ceil(S.pauseLeft/1000)} seconds left on your turn`:''}.</p>
    <div class="acts go"><button class="primary" id="resume">Resume</button></div><p class="sub kbd" style="font-size:13px">Shortcut: P pauses and resumes.</p>`);
  else if(!playing&&S.result){
    const rows=S.result.rows.map(r=>`<tr><td>${esc(r.name)}</td><td class="h">${r.hand.length?r.hand.map(miniHTML).join(' '):'–'}</td><td>${esc(r.status)}</td><td>${r.back?`+${r.pts} −${r.back}`:`+${r.pts}`}</td><td><b>${r.total}</b></td></tr>`).join('');
    let head=`<h2>Round ${S.round} scored</h2>`, btn='<button class="primary" id="nextr">Next round</button>';
    let table=`<div style="overflow-x:auto"><table class="res"><tr><th>Player</th><th>Hand</th><th>Ended</th><th>Points</th><th>Total</th></tr>${rows}</table></div>`;
    if(S.phase==='over'){const sc=S.players.map(p=>p.score);
      const ranked=S.players.map(p=>({p,place:1+sc.filter(s=>s<p.score).length}));
      const youPlace=(ranked[ME]||{place:0}).place, ord=n=>n+(n===1?'st':n===2?'nd':n===3?'rd':'th');
      const step=pl=>{const who=ranked.filter(r=>r.place===pl);
        if(!who.length)return '<div class="step"></div>';
        return `<div class="step s${pl}">${who.map(r=>`<div class="who"><b>${esc(r.p.name)}</b><span class="kind">${r.p===S.players[ME]?'that’s you':esc(kindLabel(r.p))}</span><span class="pts2">${r.p.score} pts</span></div>`).join('')}<div class="block">${ord(pl)}</div></div>`};
      const rest=ranked.filter(r=>r.place>3).sort((a,b)=>a.place-b.place);
      const winners=ranked.filter(r=>r.place===1).map(r=>esc(r.p.name)).join(' and ');
      head=`<h2>${ME<0||!youPlace?'Game over: '+winners+(ranked.filter(r=>r.place===1).length>1?' win':' wins'):youPlace===1?'You win!':'Game over: you placed '+ord(youPlace)}</h2>
        <div class="podium">${step(2)}${step(1)}${step(3)}</div>
        ${rest.length?`<div class="kind">${rest.map(r=>`${ord(r.place)}: ${esc(r.p.name)} · ${r.p.score} pts`).join(' · ')}</div>`:''}`;
      table=`<details><summary>Last round</summary>${table}</details>`;
      btn='<div class="acts"><button class="primary" id="again">Play again with the same table</button><button id="change">Change the table</button></div>'}
    if(NET.role==='client')btn='<p class="kind" style="margin:0">Waiting for the host to continue…</p>';
    setPanel(`${head}${table}${btn}`);
  }
}
function introHTML(){
  const c=readCfg(), inv=NET.invite;
  const clk=c.clock?`${c.clock}-second turn clock`:'No turn clock';
  if(inv)return `<h2>You’re invited to table ${esc(inv.toUpperCase())}</h2>
    <p class="sub">Type your name and press Join. The host starts the game once everyone is in.</p>
    <div class="irow"><input id="iname" maxlength="16" autocomplete="nickname" placeholder="Your name" aria-label="Your name" value="${esc(localGet('mpname'))}"><button class="primary" id="ijoin">Join table ${esc(inv.toUpperCase())}</button></div>
    <div class="acts"><button id="sgo">Play the bots instead</button></div>`;
  const rows=`<li><span class="dot"></span><b>You</b></li>`+c.bots.map((k,i)=>`<li class="bot"><span class="dot"></span><b>${esc((c.names&&c.names[i])||NAMES[i])}</b><span class="st">bot · ${esc(BOTS[k].short)}</span></li>`).join('');
  return `<h2>Ready to play?</h2>
    <ul class="lob">${rows}</ul>
    <p class="sub">${clk}. Change the bots and the clock in Table setup.</p>
    <div class="acts go"><button class="primary" id="sgo">Start game</button></div>
    <div class="acts"><button id="schange">Change the table</button><button id="sfriends">Play with friends</button></div>`;
}
function flashBox(b,f){b.scrollIntoView({behavior:calm()?'auto':'smooth',block:'center'});if(f)f.focus({preventScroll:true});
  b.animate&&!calm()&&b.animate([{boxShadow:'0 0 0 0 rgba(255,201,74,0)'},{boxShadow:'0 0 0 4px rgba(255,201,74,.9)'},{boxShadow:'0 0 0 0 rgba(255,201,74,0)'}],{duration:1400})}
/* ---------- what changed since the last redraw: sounds and your stats ----------
   Worked out here rather than where moves happen, so a guest's page (which only gets
   the host's updates) hears and counts the same things as the host's. */
let heard={n:-1,mine:false,sec:-1};
function noticeChanges(mine){
  const la=S.lastAct;
  if(la&&la.n!==heard.n&&S.phase!=='wait'){heard.n=la.n;const p=S.players[la.seat];
    if(la.a&&la.a[0]==='play')sound.play(p&&p.status==='out'?'out':'play');else if(la.a)sound.play(la.a[0])}
  if(!la)heard.n=-1;
  if(mine&&!heard.mine)sound.play('turn');
  heard.mine=mine;
  if(prevPhase==='play'&&(S.phase==='roundEnd'||S.phase==='over')){
    noteRound(S.result?S.result.ender:null);
    if(S.phase==='over'){noteGame();const sc=S.players.map(p=>p.score);setTimeout(()=>sound.play(ME>=0&&sc[ME]===Math.min(...sc)?'win':'lose'),350)}
    else setTimeout(()=>sound.play('round'),350);
  }
}
/* ---------- a note in the message box for a few seconds: a card that doesn't fit, a hint ---------- */
const NOTE2={text:'',until:0,turn:-1};
function note(text,ms){NOTE2.text=text;NOTE2.until=Date.now()+(ms||2600);NOTE2.turn=S.turn;render();
  clearTimeout(note.t);note.t=setTimeout(()=>{if(S)render()},(ms||2600)+30)}
/* ---------- the card tracker (Settings > Help): cards not seen yet this round ----------
   8 of each card, less the ones played this round and the ones in your hand */
function trackerUI(me){
  const el=$('tracker'), on=SET.tracker&&S.phase!=='wait'&&ME>=0;
  el.hidden=!on;if(!on)return;
  const seen=[0,0,0,0,0,0,0,0];
  if(S.playedCnt)S.playedCnt.forEach((k,i)=>seen[i+1]+=k);else S.played.forEach(c=>seen[c]++);
  me.hand.forEach(c=>seen[c]++);
  const html='<span class="tlab">Not seen yet</span>'+[1,2,3,4,5,6,7].map(c=>`<span class="tk${8-seen[c]<=0?' none':''}">${miniHTML(c)}<b>${Math.max(0,8-seen[c])}</b></span>`).join('');
  if(el.dataset.k!==html){el.dataset.k=html;el.innerHTML=html}
  el.setAttribute('aria-label','Cards not seen yet: '+[1,2,3,4,5,6,7].map(c=>`${Math.max(0,8-seen[c])} of ${c===L?'the lama':NAME[c]}`).join(', '));
}
/* ---------- hint (Settings > Help): the Champion's move for your cards, in games against bots ---------- */
const hintOn=()=>SET.hint&&NET.role==='solo'&&ME>=0;
function showHint(){
  if(!S||S.phase!=='play'||S.cur!==ME||busy||S.paused||!hintOn())return;
  const a=champion(view(ME)), say=a[0]==='play'?`play ${a[1]===L?'the lama':NAME[a[1]]}`:a[0]==='draw'?'draw a card':'fold';
  note(`Hint<small>The Champion would ${say}.</small>`,4000);
  const el=a[0]==='play'?document.querySelector(`#hand .card[data-n="${NAME[a[1]]}"]:not(.gone)`):$(a[0]==='draw'?'draw':'fold');
  if(el&&!calm())el.animate([{boxShadow:'0 0 0 0 rgba(255,201,74,0)'},{boxShadow:'0 0 0 6px rgba(255,201,74,.95)'},{boxShadow:'0 0 0 0 rgba(255,201,74,0)'}],{duration:900,iterations:2});
}

