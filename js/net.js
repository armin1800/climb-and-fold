/* Playing with friends: the host runs the game and the others send moves,
   over direct connections between browsers (PeerJS). */
/* ---------- multiplayer (host runs the game, others send moves) ---------- */
const clean=s=>String(s||'').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16);
const myName=()=>clean($('mpname').value)||'Player';
function queueShare(){if(NET.shareQ)return;NET.shareQ=true;setTimeout(()=>{NET.shareQ=false;share()},0)}
// the table as one guest may see it: their own cards, and only the number of everyone else's (shown as 0s)
function pub(forPeer){
  return{seq:++NET.seq,turn:S.turn,lastAct:S.lastAct,
    players:S.players.map(p=>({name:p.name,kind:p.kind,peer:p.peer||'',host:!!p.host,left:!!p.left,hand:p.peer&&p.peer===forPeer?p.hand:p.hand.map(()=>0),status:p.status,score:p.score,draws:p.draws,last:p.last||null})),
    top:S.top,played:S.played.slice(-6),nPlayed:S.played.length,playedCnt:[1,2,3,4,5,6,7].map(c=>S.played.filter(x=>x===c).length),deckN:S.deck.length,anyFolded:S.anyFolded,cur:S.cur,starter:S.starter,round:S.round,phase:S.phase,
    result:S.result,log:S.log.slice(0,12),clock:+(S.cfg.clock||0),left:S.deadline&&S.phase==='play'?Math.max(0,S.deadline-Date.now()):null};
}
function share(){
  if(NET.role!=='host'||!NET.room||!S)return;
  for(const g of NET.room.peers().filter(p=>!p.sameTab)){
    let d=pub(g.peer);
    while(JSON.stringify(d).length>3900&&d.log.length){d.log=d.log.slice(0,d.log.length-2)}
    NET.room.emitTo(g.peer,'state',d).catch(()=>{});
  }
}
function sendMove(a){
  NET.pending={turn:S.turn,a,tries:0};
  const go=()=>{const p=NET.pending;if(!p||!NET.room)return;
    if(p.tries++>4){NET.pending=null;busy=false;render();return}
    NET.room.emit('move',{turn:p.turn,a:p.a}).catch(()=>{});
    p.t=setTimeout(go,1800)};
  go();
}
function legalFor(i,a){
  const p=S.players[i];if(!Array.isArray(a))return false;
  if(a[0]==='fold')return true;
  if(a[0]==='draw')return S.deck.length>0&&!S.anyFolded;
  if(a[0]==='play'){const c=+a[1];return p.hand.includes(c)&&(c===S.top||c===nextCard(S.top))}
  return false;
}
function onMove(msg){
  if(NET.role!=='host'||!S||S.phase!=='play')return;
  const i=S.players.findIndex(p=>p.kind==='remote'&&p.peer===msg.peer);
  const d=msg.data||{};
  if(i<0||S.cur!==i||d.turn!==S.turn||!legalFor(i,d.a))return;
  const a=d.a[0]==='play'?['play',+d.a[1]]:[d.a[0]];
  moveOnce(i,a);
}
/* everything a guest shows comes from the host: check types and ranges first,
   so a broken or tampered message can't crash the page or put markup into it */
function cleanState(d){
  if(!d||typeof d!=='object'||!Array.isArray(d.players))return null;
  const n=d.players.length;if(n<2||n>4)return null;
  const int=(v,lo,hi,def)=>{v=Math.round(+v);return Number.isFinite(v)&&v>=lo&&v<=hi?v:def};
  const card=c=>int(c,0,7,0);   // 0 = someone else's card, not shown
  const last=l=>{if(!l||typeof l.t!=='string')return null;
    if(l.t==='Played'){const c=int(l.c,1,7,0);return c?{t:'Played',c}:null}
    if(l.t==='Drew a card'||/^Folded with \d{1,3}$/.test(l.t))return{t:l.t};
    return null};
  const move=x=>Array.isArray(x)&&['play','draw','fold'].includes(x[0])?(x[0]==='play'?['play',int(x[1],1,7,1)]:[x[0]]):null;
  const players=d.players.map(p=>{p=p&&typeof p==='object'?p:{};
    return{name:String(p.name||'Player').slice(0,24),kind:String(p.kind||''),peer:String(p.peer||'').slice(0,80),host:!!p.host,left:!!p.left,
      hand:Array.isArray(p.hand)?p.hand.slice(0,56).map(card):[],status:['in','out','folded'].includes(p.status)?p.status:'in',
      score:int(p.score,0,999,0),draws:int(p.draws,0,56,0),last:last(p.last)}});
  const la=d.lastAct&&typeof d.lastAct==='object'?{n:int(d.lastAct.n,0,1e9,0),seat:int(d.lastAct.seat,0,n-1,0),a:move(d.lastAct.a)}:null;
  const res=d.result&&typeof d.result==='object'&&Array.isArray(d.result.rows)?{ender:d.result.ender==null?null:int(d.result.ender,0,n-1,null),
    rows:d.result.rows.slice(0,4).map(r=>{r=r&&typeof r==='object'?r:{};return{name:String(r.name||'').slice(0,24),hand:Array.isArray(r.hand)?r.hand.slice(0,56).map(card).filter(Boolean):[],
      pts:int(r.pts,0,999,0),back:int(r.back,0,10,0),total:int(r.total,0,999,0),status:String(r.status||'').slice(0,20)}})}:null;
  return{seq:int(d.seq,0,1e15,0),turn:int(d.turn,0,1e9,0),lastAct:la,players,top:int(d.top,1,7,1),
    played:Array.isArray(d.played)?d.played.slice(-6).map(c=>int(c,1,7,1)):[],playedCnt:Array.isArray(d.playedCnt)&&d.playedCnt.length===7?d.playedCnt.map(k=>int(k,0,8,0)):null,nPlayed:int(d.nPlayed,0,99,0),deckN:int(d.deckN,0,56,0),anyFolded:!!d.anyFolded,
    cur:int(d.cur,0,n-1,0),starter:int(d.starter,0,n-1,0),round:int(d.round,0,9999,0),phase:['wait','play','roundEnd','over'].includes(d.phase)?d.phase:'wait',result:res,
    log:Array.isArray(d.log)?d.log.slice(0,12).filter(e=>e&&typeof e.t==='string').map(e=>({t:e.t.slice(0,200),cls:e.cls==='sys'?'sys':'',s:int(e.s,-1,3,-1)})):[],
    clock:int(d.clock,0,60,0),left:typeof d.left==='number'?int(d.left,0,60000,0):null};
}
function onState(msg){
  if(NET.role!=='client')return;
  if(NET.hostPeer&&msg.peer!==NET.hostPeer)return;
  const d=cleanState(msg.data);
  if(!d||d.seq<=NET.gotSeq&&d.turn<=NET.turnSeen)return;
  NET.hostPeer=msg.peer;NET.gotSeq=d.seq;
  const rcv=Date.now();
  const newMe=d.players.findIndex(p=>p.peer===NET.myPeer);
  const la=d.lastAct, fresh=la&&S&&S.lastAct&&la.n!==S.lastAct.n||la&&S&&!S.lastAct;
  const apply=()=>{
    if(d.seq<NET.appliedSeq)return;NET.appliedSeq=d.seq;   // an older copy finished its animation late
    if(d.turn!==NET.turnSeen&&NET.pending){clearTimeout(NET.pending.t);NET.pending=null;busy=false}
    NET.turnSeen=d.turn;ME=newMe;
    const dl=typeof d.left==='number'?rcv+d.left:null;
    const keepDl=S&&S.deadline&&dl&&S.turn===d.turn&&S.cur===d.cur&&Math.abs(S.deadline-dl)<1500?S.deadline:dl;
    S={cfg:{peek:false,speed:650,clock:+d.clock||0},deadline:keepDl,players:d.players,deck:new Array(d.deckN||0),top:d.top,played:d.played,playedN:d.nPlayed,playedCnt:d.playedCnt,anyFolded:d.anyFolded,cur:d.cur,
       starter:d.starter,round:d.round,phase:d.phase,result:d.result,log:d.log||[],turn:d.turn,lastAct:d.lastAct};
    lobbyUI();render();
    if(la&&fresh&&la.a&&la.a[0]==='fold'&&la.seat!==ME)pulse(la.seat);
  };
  // an update that comes while a card is still in the air waits for it to land, so cards fly one at a time
  const after=NET.animBusy?NET.animP:null;
  if(fresh&&la.seat!==ME&&$('seat'+la.seat)&&la.a&&la.a[0]!=='fold'){
    if(NET.animN===la.n&&NET.animP){NET.animP.then(apply);return}   // this card is already in the air
    NET.animN=la.n;NET.animBusy=true;
    const p=(after||Promise.resolve()).then(()=>animate(la.seat,la.a));
    NET.animP=p;p.then(()=>{if(NET.animP===p)NET.animBusy=false;apply()})}
  else if(after)after.then(apply);
  else apply();
}
/* ---------- direct connections between players (PeerJS) ----------
   Same calls as a room: the host's page is the hub, guests connect to it and
   the hub passes every message on. */
const P2P_PREFIX='climbfold-v1-';
function p2pLobby(){return typeof Peer==='function'?{join:p2pJoin}:null}
const P2P_CONFIG={iceServers:[{urls:'stun:stun.l.google.com:19302'},
  {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478','turn:eu-0.turn.peerjs.com:3478?transport=tcp','turn:us-0.turn.peerjs.com:3478?transport=tcp'],username:'peerjs',credential:'peerjsp'}]};
function p2pJoin(name,role,hooks){
  const opts=window.P2P_OPTS||{debug:0,config:P2P_CONFIG}, HUB=P2P_PREFIX+name, isHub=role==='host';
  const H=Object.assign({step(){},pending(){}},hooks||{});
  return new Promise((resolve,reject)=>{
    const topics={},peerFns=[],pres=new Map(),seen=new Map(),conns=new Map(),pend=new Map();
    let me=null,up=null,mine={},closed=false,last=[],settled=false,tick=null,found=false,watch=null;
    H.step('server','wait');
    const peer=isHub?new Peer(HUB,opts):new Peer(opts);
    const srvTo=setTimeout(()=>{H.step('server','fail');fail('server_unreachable')},15000);
    const fail=code=>{if(settled)return;settled=true;closed=true;clearInterval(tick);clearInterval(watch);clearTimeout(srvTo);try{peer.destroy()}catch(e){}reject({code})};
    const ice=c=>{try{return c.peerConnection&&c.peerConnection.iceConnectionState||''}catch(e){return''}};
    const pendList=()=>[...pend.entries()].map(([peer,x])=>({peer,state:x.state}));
    const snap=()=>[...pres.entries()].map(([id,p])=>Object.freeze({peer:id,by:null,isMe:id===me,sameTab:id===me,kind:'viewer',guest:false,presence:Object.freeze({...p}),updatedAt:Date.now()}));
    const notify=()=>{const ps=snap(),a=new Set(last.map(p=>p.peer)),b=new Set(ps.map(p=>p.peer));
      const ch={peers:ps,joined:ps.filter(p=>!a.has(p.peer)),left:last.filter(p=>!b.has(p.peer)),updated:[]};last=ps;
      peerFns.forEach(f=>setTimeout(()=>f(ch),0))};
    const deliver=(topic,data,from)=>(topics[topic]||[]).slice().forEach(f=>{try{f({topic,data,peer:from,by:null,isMe:from===me,sameTab:from===me,kind:'viewer',guest:false})}catch(e){console.error(e)}});
    const send=(c,m)=>{try{if(c&&c.open)c.send(m)}catch(e){}};
    const size=d=>JSON.stringify(d===undefined?null:d).length;
    const roster=()=>{const list=[...pres.entries()].map(([peer,presence])=>({peer,presence}));conns.forEach(c=>send(c,{t:'peers',list}))};
    const drop=id=>{const c=conns.get(id);conns.delete(id);seen.delete(id);if(pres.delete(id)){notify();roster()}try{c&&c.close()}catch(e){}};
    const hostGone=()=>{if(closed||!up)return;up=null;for(const id of [...pres.keys()])if(id!==me)pres.delete(id);notify()};
    const room={name,
      emit:async(topic,data)=>{if(closed)return;if(size(data)>4096)throw{code:'invalid_argument'};
        deliver(topic,data,me);
        if(isHub)conns.forEach(c=>send(c,{t:'emit',topic,data,from:me}));else send(up,{t:'emit',topic,data})},
      emitTo:async(peer,topic,data)=>{if(closed||!isHub)return;if(size(data)>4096)throw{code:'invalid_argument'};
        send(conns.get(peer),{t:'emit',topic,data,from:me})},
      on:(topic,fn)=>{(topics[topic]=topics[topic]||[]).push(fn);return()=>{topics[topic]=(topics[topic]||[]).filter(f=>f!==fn)}},
      presence:async patch=>{for(const k in patch){if(patch[k]===null)delete mine[k];else mine[k]=patch[k]}
        if(me)pres.set(me,{...mine});notify();if(isHub)roster();else send(up,{t:'presence',presence:mine})},
      peers:()=>snap(),
      onPeers:fn=>{peerFns.push(fn);const ps=snap();setTimeout(()=>fn({peers:ps,joined:ps,left:[],updated:[]}),0);
        return()=>{const i=peerFns.indexOf(fn);if(i>=0)peerFns.splice(i,1)}},
      connected:()=>!closed&&(isHub||!!(up&&up.open)),
      onConnection:fn=>{setTimeout(()=>fn(room.connected()),0);return()=>{}},
      leave:async()=>{if(closed)return;closed=true;clearInterval(tick);
        if(isHub)conns.forEach(c=>send(c,{t:'bye'}));else send(up,{t:'bye'});
        setTimeout(()=>{try{peer.destroy()}catch(e){}},200)}
    };
    // keep-alive every 2.5 s; anyone silent for 10 s has left
    tick=setInterval(()=>{const now=Date.now();
      if(isHub){let ch=false;
        pend.forEach((x,id)=>{if(x.state==='connecting'&&(ice(x.c)==='failed'||now-x.t>30000)){x.state='failed';x.t=now;ch=true}
          else if(x.state==='failed'&&now-x.t>90000){pend.delete(id);ch=true}});
        if(ch)H.pending(pendList())}
      if(isHub)conns.forEach((c,id)=>{send(c,{t:'ping'});if(now-(seen.get(id)||now)>10000)drop(id)});
      else if(up){send(up,{t:'ping'});if(now-(seen.get(HUB)||now)>10000){try{up.close()}catch(e){}hostGone()}}},2500);
    addEventListener('pagehide',()=>{room.leave()});
    peer.on('error',e=>{if(settled)return;
      if(e.type==='unavailable-id')return fail('code_taken');
      if(e.type==='peer-unavailable'){H.step('table','fail');return fail('no_table')}
      if(me===null){H.step('server','fail');return fail('server_unreachable')}
      if(!isHub){H.step(found?'direct':'table','fail');fail(found?'direct_failed':'no_table')}});
    peer.on('disconnected',()=>{if(!closed)try{peer.reconnect()}catch(e){}});
    if(isHub){
      peer.on('open',id=>{clearTimeout(srvTo);H.step('server','ok');me=id;pres.set(me,{...mine});settled=true;resolve(room)});
      peer.on('connection',c=>{
        pend.set(c.peer,{c,state:'connecting',t:Date.now()});H.pending(pendList());
        const gone=()=>{const x=pend.get(c.peer);if(x&&x.state==='connecting'){x.state='failed';x.t=Date.now();H.pending(pendList())}drop(c.peer)};
        c.on('open',()=>{pend.delete(c.peer);H.pending(pendList());if(closed){c.close();return}conns.set(c.peer,c);seen.set(c.peer,Date.now());pres.set(c.peer,{});notify();roster()});
        c.on('data',m=>{if(!m||typeof m!=='object'||!conns.has(c.peer))return;seen.set(c.peer,Date.now());
          if(m.t==='presence'&&m.presence&&typeof m.presence==='object'){if(size(m.presence)>4096)return;pres.set(c.peer,m.presence);notify();roster()}
          else if(m.t==='emit'&&typeof m.topic==='string'){if(size(m.data)>4096)return;deliver(m.topic,m.data,c.peer)}   // for the host only
          else if(m.t==='bye')drop(c.peer)});
        c.on('close',gone);c.on('error',gone);
      });
    }else{
      peer.on('open',id=>{clearTimeout(srvTo);H.step('server','ok');H.step('table','wait');me=id;
        const c=peer.connect(HUB,{reliable:true});let t0=Date.now();
        // the host's answer arriving means the table exists; then the direct link has to open
        watch=setInterval(()=>{if(settled){clearInterval(watch);return}
          const pc=c.peerConnection,st=ice(c);
          if(!found&&pc&&pc.remoteDescription){found=true;t0=Date.now();H.step('table','ok');H.step('direct','wait')}
          if(found&&(st==='failed'||Date.now()-t0>25000)){H.step('direct','fail');fail('direct_failed')}
          else if(!found&&Date.now()-t0>15000){H.step('table','fail');fail('no_table')}},300);
        c.on('open',()=>{clearInterval(watch);if(closed){c.close();return}H.step('table','ok');H.step('direct','ok');
          up=c;seen.set(HUB,Date.now());pres.set(me,{...mine});settled=true;resolve(room)});
        c.on('data',m=>{if(!m||typeof m!=='object'||c!==up)return;seen.set(HUB,Date.now());
          if(m.t==='peers'&&Array.isArray(m.list)){pres.clear();
            m.list.forEach(x=>{if(x&&typeof x.peer==='string')pres.set(x.peer,x.presence&&typeof x.presence==='object'?x.presence:{})});
            pres.set(me,{...mine});notify()}
          else if(m.t==='emit'&&typeof m.topic==='string')deliver(m.topic,m.data,typeof m.from==='string'?m.from:HUB);
          else if(m.t==='bye'){try{c.close()}catch(e){}hostGone()}});
        c.on('close',()=>{if(settled)hostGone();else{H.step(found?'direct':'table','fail');fail(found?'direct_failed':'no_table')}});
      });
    }
  });
}
