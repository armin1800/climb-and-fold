/* Hosting and joining a table, and the lobby shown while people gather. */
async function getRoom(){return p2pLobby()}
const NOTE='Host a table and send the invite link, or type a friend’s code and press Join. No account needed.';
function newCode(){const a='abcdefghjkmnpqrstuvwxyz23456789';let s='';for(let i=0;i<4;i++)s+=a[Math.floor(Math.random()*a.length)];return s}
async function enter(code,role){
  if(!NET.lobby)return;
  const name=myName();localSave('mpname',name);
  if(NET.joining)return;NET.joining=true;let retry=false;
  clearTimeout(timer);if(S){S.phase='wait';S.result=null;S.lastAct=null;S.dismissed=false}
  NET.join={role,code,steps:{},err:''};NET.pend=[];NET.hostGone=false;
  const hooks={step:(k,st)=>{if(NET.join){NET.join.steps[k]=st;render()}},pending:l=>{NET.pend=l;render()}};
  $('mpnote').textContent=role==='host'?'Opening a table…':'Connecting to the table…';$('mphost').disabled=$('mpjoin').disabled=true;
  render();toTable(true);
  try{
    const r=await NET.lobby.join('t-'+code,role,hooks);
    NET.join=null;$('mpnote').textContent=NOTE;
    NET.room=r;NET.role=role;NET.code=code;NET.name=name;NET.hostGone=false;NET.seq=0;NET.gotSeq=0;NET.appliedSeq=0;NET.animN=null;NET.animP=null;NET.animBusy=false;NET.turnSeen=-1;NET.hostPeer='';
    r.on('state',onState);r.on('move',onMove);
    r.onPeers(onPeersChange);
    await r.presence({name,role:role==='host'?'host':'guest'});
    const me=r.peers().find(p=>p.sameTab);NET.myPeer=me?me.peer:'';
    if(role==='host'){clearInterval(NET.hb);NET.hb=setInterval(()=>{if(S&&S.phase!=='wait')share()},3000)}
    if(role==='host'&&S){clearTimeout(timer);S.phase='wait';S.result=null;S.lastAct=null;S.dismissed=false}
    else{clearTimeout(timer);if(S){S.phase='wait';S.result=null;S.lastAct=null;S.dismissed=false}}
    lobbyUI();render();
  }catch(e){const c=e&&e.code||'error';
    if(c==='code_taken'&&role==='host')retry=true;
    else{if(NET.join)NET.join.err=c;$('mpnote').textContent=NOTE;render()}}
  finally{NET.joining=false;$('mphost').disabled=$('mpjoin').disabled=false}
  if(retry){NET.join=null;enter(newCode(),'host')}
}
/* the lobby, drawn on the table while people gather */
const WHY={server_unreachable:'Couldn’t reach the matchmaking server (PeerJS). This network may block it. Try another network, such as mobile data.',
  no_table:'There is no open table with this code. Check the code, and that the host still has the page open with the table.',
  direct_failed:'The table was found, but this device and the host’s can’t connect directly. A strict network (company or school Wi-Fi) usually causes this. Try again with both devices on mobile data or home Wi-Fi.'};
/* the bots' rows, each with a type menu and a red × to remove it, then "+ Add bot":
   in the host's lobby (count: the seats nobody has taken) and on the start screen */
function botRowsHTML(count){
  const n=+$('nopp').value, bots=readCfg().bots;let rows='';
  for(let i=0;i<count;i++)rows+=`<li class="bot"><span class="dot"></span><b>${esc(BOTN[i])}</b><span class="st">bot</span>
      <select class="lbtype" data-i="${i}" aria-label="${esc(BOTN[i])}: type of bot">${Object.entries(BOTS).map(([k,b])=>`<option value="${k}"${bots[i]===k?' selected':''}>${esc(b.short)}</option>`).join('')}</select>
      ${n>1?`<button class="lbx" data-i="${i}" aria-label="Remove ${esc(BOTN[i])}" title="Remove ${esc(BOTN[i])}">×</button>`:'<span class="lbx" aria-hidden="true"></span>'}</li>`;
  if(n<NAMES.length)rows+=`<li class="lbadd"><button id="laddbot">+ Add bot</button></li>`;
  return rows;
}
function lobbyHTML(){
  const J=NET.join;
  if(J){
    const steps=[['server','Reaching the matchmaking server']].concat(J.role==='host'?[]:[['table','Finding table '+J.code.toUpperCase()],['direct','Connecting directly to the host']]);
    const why=J.err?(WHY[J.err]||'Something went wrong ('+esc(J.err)+'). Try again.'):'';
    return `<h2>${J.role==='host'?'Opening a table':'Joining table '+esc(J.code.toUpperCase())}</h2>
      <ul class="steps">${steps.map(([k,t])=>{const st=J.steps[k]||'';return `<li class="${st}">${t}${st==='wait'?'…':''}</li>`}).join('')}</ul>
      ${why?`<p class="bad">${why}</p><div class="acts"><button class="primary" id="lretry">Try again</button><button id="lbots">Play the bots instead</button></div>`:''}`;
  }
  if(NET.hostGone)return `<h2>The host left</h2><p class="kind" style="margin:0">This table has closed.</p><div class="acts"><button class="primary" id="lbots">Play the bots</button></div>`;
  const ps=people(), host=NET.role==='host', hostP=ps.find(p=>p.role==='host');
  const order=ps.filter(p=>p.role==='host').concat(ps.filter(p=>p.role!=='host'));
  let rows=order.map(p=>`<li><span class="dot"></span><b>${esc(p.name)}</b><span class="st">${[p.role==='host'?'host':'joined',p.me?'you':''].filter(Boolean).join(' · ')}</span></li>`).join('');
  if(host){
    const known=new Set(ps.map(p=>p.peer));
    rows+=(NET.pend||[]).filter(x=>!known.has(x.peer)).map(x=>x.state==='failed'
      ?`<li class="bad"><span class="dot"></span><b>Someone</b><span class="st">couldn’t connect: a network blocks direct connections</span></li>`
      :`<li class="wait"><span class="dot"></span><b>Someone</b><span class="st">connecting…</span></li>`).join('');
    // the bots filling the empty seats: pick each one's type, remove it (×), or add one
    rows+=botRowsHTML(+$('nopp').value+1-ps.length);
  }
  const total=+$('nopp').value+1, over=host&&ps.length>total;
  return `<div class="lobhead"><h2>Table</h2><span class="lobcode">${esc(NET.code.toUpperCase())}</span></div>
    <p class="kind" style="margin:0">${host?'Send the invite link. Friends who open it type a name and press Join, and they appear here.':`You’re in. Waiting for ${esc(hostP?hostP.name:'the host')} to start the game.`}</p>
    <ul class="lob">${rows}</ul>
    ${over?`<p class="bad">${ps.length} people are here but the table has ${total} seats.${total<NAMES.length+1?' Press “Add bot” to add a seat: the people here take seats before bots do.':' 4 is the most a table holds.'}</p>`:''}
    <div class="acts lacts">${host?'<button class="primary" id="lstart">Start the game</button>':''}<button id="lcopy">Copy invite link</button><button id="lleave">Leave</button></div>
    <p class="kind" id="llink" style="margin:0;overflow-wrap:anywhere"></p>`;
}
async function leave(play){
  clearInterval(NET.hb);clearTimeout(timer);
  if(NET.pending){clearTimeout(NET.pending.t);NET.pending=null}
  const r=NET.room;NET.room=null;NET.role='solo';NET.code='';NET.hostGone=false;busy=false;
  if(r)try{await r.leave()}catch(e){}
  lobbyUI();if(play===true)newGame(readCfg());else idle();
}
function people(){
  if(!NET.room)return[];
  return NET.room.peers().filter(p=>p.kind==='viewer').map(p=>({peer:p.peer,me:p.sameTab,name:clean(p.presence&&p.presence.name)||'Player',role:p.presence&&p.presence.role}));
}
function onPeersChange(ch){
  if(!NET.peerSeenMe){const me=ch.peers.find(p=>p.sameTab);if(me)NET.myPeer=me.peer}
  if(NET.role==='host'){
    if(ch.joined.length)share();
    if(S&&S.players)ch.left.forEach(p=>{const i=S.players.findIndex(q=>q.kind==='remote'&&q.peer===p.peer);
      // whoever closes the page or loses the connection: their seat says so and the Champion plays it
      if(i>=0){const q=S.players[i];q.kind='champion';q.left=true;log(`${q.name} left. The Champion plays for them.`,'sys');step()}});
  }
  if(NET.role==='client'){
    const host=ch.peers.find(p=>p.presence&&p.presence.role==='host');
    if(host&&!NET.hostPeer)NET.hostPeer=host.peer;
    if(NET.hostPeer&&ch.left.some(p=>p.peer===NET.hostPeer)){NET.hostGone=true}
  }
  lobbyUI();render();   // redraw the table lobby too, so people who join show up there
}
function hostStart(){
  const guests=people().filter(p=>!p.me&&p.role==='guest');
  const total=+$('nopp').value+1;
  if(guests.length+1>total){$('mphint').textContent=`${guests.length+1} people are here, but the table has ${total} seats. Raise "Opponents" in Table setup.`;return}
  const cfg=readCfg();cfg.peek=false;
  const seats=[{name:NET.name,kind:'human',host:true,peer:NET.myPeer}]
    .concat(guests.map(g=>({name:g.name,kind:'remote',peer:g.peer})));
  for(let i=0;seats.length<total;i++)seats.push({name:((cfg.names&&cfg.names[i])||NAMES[i])+' (bot)',kind:cfg.bots[i]||'t8'});
  cfg.seats=seats;
  newGame(cfg);
  lobbyUI();
}
function lobbyUI(){
  const on=NET.role!=='solo';
  $('newg').hidden=NET.role==='client';$('start').disabled=NET.role==='client';
  $('mpform').hidden=on||!NET.lobby;$('mplobby').hidden=!on;
  $('mpbadge').hidden=!on;$('mpbadge').textContent=on?(NET.role==='host'?'Hosting ':'Joined ')+NET.code.toUpperCase():'';
  if(!on)return;
  $('mpcodeshow').textContent=NET.code.toUpperCase();
  const ps=people();
  $('mppeople').innerHTML=ps.map(p=>`<li>${esc(p.name)}${p.role==='host'?' · host':''}${p.me?' (you)':''}</li>`).join('');
  $('mpstart').hidden=NET.role!=='host';$('mpstart').textContent=S&&S.round&&NET.role==='host'&&S.players.some(p=>p.kind==='remote')?'Start a new game':'Start the game';
  const total=+$('nopp').value+1, humans=ps.filter(p=>p.role==='host'||p.role==='guest').length;
  $('mphint').textContent=NET.role==='host'
    ?`Send friends the invite link, or have them open this page, type ${NET.code.toUpperCase()} and press Join. ${humans} of ${total} seats are taken by people; bots fill the rest (add, remove or change them on the table).`
    :(NET.hostGone?'The host left the table.':'You are at the table. The host starts the game.');
}
function joinInvite(){const n=$('iname'), c=NET.invite;if(!c)return;
  if(n){$('mpname').value=n.value;if(!clean(n.value)){n.focus();n.placeholder='Type your name first';return}}
  $('mpcode').value=c.toUpperCase();NET.invite='';enter(c,'client')}
$('mphost').addEventListener('click',()=>enter(newCode(),'host'));
$('mpjoin').addEventListener('click',()=>{const c=$('mpcode').value.toLowerCase().replace(/[^a-z0-9]/g,'');if(c.length>=3)enter(c,'client');else $('mpnote').textContent='Type the 4-character code from the host.'});
$('mpcode').addEventListener('keydown',e=>{if(e.key==='Enter')$('mpjoin').click()});
$('mpstart').addEventListener('click',()=>{hostStart();toTable()});
$('mpleave').addEventListener('click',()=>leave());
const invite=()=>location.origin+location.pathname+'#'+NET.code.toUpperCase();
function copyInvite(btn,out){const l=invite();
  const shown=()=>{if(out)out.textContent=l};
  try{navigator.clipboard.writeText(l).then(()=>{btn.textContent='Copied';setTimeout(()=>{btn.textContent='Copy invite link'},1800);shown()},shown)}catch(e){shown()}}
$('mpcopy').addEventListener('click',()=>copyInvite($('mpcopy'),$('mplink')));
$('panel').addEventListener('click',e=>{const id=e.target.id;
  if(id==='lcopy')copyInvite(e.target,$('llink'));
  else if(id==='lstart')hostStart();
  else if(id==='lleave'||id==='lbots'){NET.join=null;NET.hostGone=false;leave(id==='lbots')}
  else if((NET.role==='host'||ready())&&id==='laddbot'){addBot();const s=document.querySelectorAll('.lbtype');(s[s.length-1]||$('lstart')||$('sgo')).focus()}
  else if((NET.role==='host'||ready())&&e.target.closest('.lbx[data-i]')){removeBot(+e.target.closest('.lbx').dataset.i);($('laddbot')||$('lstart')||$('sgo')).focus()}
  else if(id==='lretry'){const J=NET.join;NET.join=null;enter(J.role==='host'?newCode():J.code,J.role)}
  else if(id==='sgo'){NET.invite='';newGame(readCfg());toTable()}
  else if(id==='resume')resumeGame();
  else if(id==='schange')flashBox(document.querySelector('.box.setup'),$('nopp'));
  else if(id==='sfriends')flashBox($('mpbox'),$('mpname'));
  else if(id==='ijoin')joinInvite()});
$('panel').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='iname')joinInvite()});
$('panel').addEventListener('change',e=>{if((NET.role==='host'||ready())&&e.target.classList.contains('lbtype')){const i=e.target.dataset.i;setBotType(+i,e.target.value);
  const s=document.querySelector(`.lbtype[data-i="${i}"]`);if(s)s.focus()}});
$('panel').addEventListener('input',e=>{if(e.target.id==='iname')$('mpname').value=e.target.value});
['nopp','tclock'].forEach(id=>$(id).addEventListener('change',()=>{if(ready())idle()}));
$('botsel').addEventListener('change',()=>{if(ready())idle()});
$('nopp').addEventListener('change',lobbyUI);
