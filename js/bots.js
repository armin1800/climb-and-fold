/* The bots. Apart from view(), which reads the live game, no page code here:
   ml/engine.js loads this file in Node, so the ML bot trains against these same bots. */
const BOTS={
  mlplus:{label:'ML bot + look-ahead (strongest)',short:'ML + look-ahead',desc:'The ML bot with a look-ahead, the strongest bot. With 3 or 4 players, for each move it could make it asks the neural network what the move will cost, and also plays the rest of the round out 120 times with the hidden cards dealt at random, like the Champion. It averages the two and picks the cheapest move. Against one opponent it plays exactly like the ML bot, which is already the best there.'},
  champion:{label:'Champion',short:'Champion',desc:'The strongest of the hand-written bots. On every turn it tries each move it could make (each card it can play, drawing, folding) and plays the rest of the round out 120 times with the hidden cards dealt at random, then picks the move with the best average. Against one opponent it plays to beat you; with more players it keeps its own points as low as possible.'},
  ml:{label:'ML bot (neural network)',short:'ML bot',desc:"A small neural network that taught itself the game by playing 4.6 million rounds against the other bots and against itself. It sees only what you see: its own hand, the cards played this round, and everyone’s hand sizes and scores. With 3 or 4 players it predicts the points each move will cost by the end of the round, and keeps its own points low. Against one opponent it uses a second network, trained for millions of rounds more, that also remembers when you just drew a card and plays to win the game, not just the round."},
  counterRel:{label:'Card counter (relative)',short:'Card counter · relative',desc:'Tracks every card played, then simulates the rest of the round 60 times before choosing to draw or fold. Counts blocking you as a gain, so it folds to trap big hands. Strongest against careful players.'},
  counterOwn:{label:'Card counter (own points)',short:'Card counter · own points',desc:'Tracks every card played and simulates the round like the relative counter, but only cares about its own points. Strongest against players who rarely fold.'},
  watch:{label:'Watch the opponents',short:'Watch the opponents',desc:'Plays whenever it can. When stuck, folds with 8 points or less, and folds sooner (up to 10 or 12) when someone has 1–2 cards left or 30+ points.'},
  t8:{label:'Threshold 8',short:'Threshold 8',desc:'Plays whenever it can. When stuck, folds if its hand is worth 8 points or less, otherwise draws. Simple and solid.'},
  always:{label:'Always play',short:'Always play',desc:'Plays whenever it can, otherwise draws. Only folds when drawing is impossible. The easiest opponent.'}};
const NAMES=['Ada','Bruno','Cleo'];
const isBot=k=>!!BOTS[k];
/* ---------- bots ---------- */
function view(i){
  const p=S.players[i], nx=nextCard(S.top);
  return {me:i,n:S.players.length,hand:p.hand.slice(),top:S.top,
    legal:[...new Set(p.hand.filter(c=>c===S.top||c===nx))],
    canDraw:S.deck.length>0&&!S.anyFolded,deckSize:S.deck.length,
    sizes:S.players.map(q=>q.hand.length),status:S.players.map(q=>q.status),
    scores:S.players.map(q=>q.score),draws:S.players.map(q=>q.draws),played:S.played.slice(),
    dtop:S.players.map(q=>q.dtop||0),jd:S.players.map(q=>q.jd||0)};
}
function finish(hands,deck,top,status,anyF,cur,me,tSelf,tOpp){
  const n=hands.length;let inC=status.filter(s=>s==='in').length;
  while(inC){
    if(status[cur]!=='in'){cur=(cur+1)%n;continue}
    const h=hands[cur],nx=nextCard(top),leg=h.filter(c=>c===top||c===nx);
    if(leg.length){const c=pick(leg);h.splice(h.indexOf(c),1);top=c;
      if(!h.length){status[cur]='out';inC--;if(!anyF)return{hands,ender:cur}}}
    else if(deck.length&&!anyF&&hv(h)>(cur===me?tSelf:tOpp))h.push(deck.pop());
    else{status[cur]='folded';anyF=true;inC--}
    cur=(cur+1)%n;
  }
  return{hands,ender:null};
}
function counter(v,objective){
  const cnt={};for(let c=1;c<=7;c++)cnt[c]=8;
  v.hand.forEach(c=>cnt[c]--);v.played.forEach(c=>cnt[c]--);
  const pool=[];for(let c=1;c<=7;c++)for(let k=0;k<cnt[c];k++)pool.push(c);
  const others=v.sizes.reduce((a,b)=>a+b,0)-v.hand.length;
  if(pool.length!==others+v.deckSize)return hv(v.hand)>8?'draw':'fold';
  const score=(r)=>{const pts=r.hands.map((h,i)=>(h.length?hv(h):0)-(i===r.ender?tokenBack(v.scores[i]):0));
    if(objective==='own')return pts[v.me];
    const o=pts.filter((_,i)=>i!==v.me);return pts[v.me]-o.reduce((a,b)=>a+b,0)/o.length};
  let dT=0,fT=0;const N=60,start=(v.me+1)%v.n;
  for(let s=0;s<N;s++){
    shuffle(pool);let k=0;const hands=[];
    for(let i=0;i<v.n;i++){if(i===v.me)hands.push(v.hand.slice());else{hands.push(pool.slice(k,k+v.sizes[i]));k+=v.sizes[i]}}
    const deck=pool.slice(k);
    const hd=hands.map(h=>h.slice()),dk=deck.slice();hd[v.me].push(dk.pop());
    dT+=score(finish(hd,dk,v.top,v.status.slice(),false,start,v.me,8,8));
    if(objective!=='own'){const st=v.status.slice();st[v.me]='folded';
      fT+=score(finish(hands.map(h=>h.slice()),deck.slice(),v.top,st,true,start,v.me,8,8))}
  }
  if(objective==='own')fT=hv(v.hand)*N;
  return dT<fT?'draw':'fold';
}
function champion(v){
  const opts=v.legal.map(c=>['play',c]);
  if(v.canDraw)opts.push(['draw']);
  opts.push(['fold']);
  if(opts.length===1)return opts[0];
  const cnt={};for(let c=1;c<=7;c++)cnt[c]=8;
  v.hand.forEach(c=>cnt[c]--);v.played.forEach(c=>cnt[c]--);
  const pool=[];for(let c=1;c<=7;c++)for(let k=0;k<cnt[c];k++)pool.push(c);
  const others=v.sizes.reduce((a,b)=>a+b,0)-v.hand.length;
  if(pool.length!==others+v.deckSize)return v.legal.length?['play',pick(v.legal)]:v.canDraw&&hv(v.hand)>8?['draw']:['fold'];
  const rel=v.n===2, me=v.me, anyF0=v.status.some(s=>s==='folded');
  const score=r=>{const pts=r.hands.map((h,i)=>(h.length?hv(h):0)-(i===r.ender?tokenBack(v.scores[i]):0));
    return rel?pts[me]-pts[1-me]:pts[me]};
  const tot=opts.map(()=>0), N=120, start=(me+1)%v.n;
  for(let s=0;s<N;s++){
    shuffle(pool);let k=0;const hands=[];
    for(let i=0;i<v.n;i++){if(i===me)hands.push(v.hand.slice());else{hands.push(pool.slice(k,k+v.sizes[i]));k+=v.sizes[i]}}
    const deck=pool.slice(k);
    opts.forEach((o,j)=>{
      const hd=hands.map(h=>h.slice()),dk=deck.slice(),st=v.status.slice();let anyF=anyF0,top=v.top,r=null;
      if(o[0]==='play'){hd[me].splice(hd[me].indexOf(o[1]),1);top=o[1];
        if(!hd[me].length){st[me]='out';if(!anyF)r={hands:hd,ender:me}}}
      else if(o[0]==='draw')hd[me].push(dk.pop());
      else{st[me]='folded';anyF=true}
      tot[j]+=score(r||finish(hd,dk,top,st,anyF,start,me,8,8));
    });
  }
  let b=0;for(let j=1;j<opts.length;j++)if(tot[j]<tot[b])b=j;
  return opts[b];
}
function botMove(kind,v){
  if(kind==='ml')return mlAction(v,mlChoose(mlNet(v),v,0));
  if(kind==='mlplus')return mlAction(v,mlPlus(mlNet(v),v));
  if(kind==='champion')return champion(v);
  if(v.legal.length)return['play',pick(v.legal)];
  if(!v.canDraw)return['fold'];
  const val=hv(v.hand);
  if(kind==='always')return['draw'];
  if(kind==='t8')return[val>8?'draw':'fold'];
  if(kind==='watch'){let t=8;
    if(v.status.some((s,i)=>i!==v.me&&s==='in'&&v.sizes[i]<=2))t+=2;
    if(v.scores.some((s,i)=>i!==v.me&&s>=30))t+=2;
    return[val>t?'draw':'fold']}
  return[counter(v,kind==='counterOwn'?'own':'relative')];
}
