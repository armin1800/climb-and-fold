/* ---------- ML bot: a small neural network ----------
   The same code runs in training (Node) and in the game page.
   Input: what any player can see (own hand, top card, cards played this round,
   each player's status, hand size and score, and the opponents' draws). Output: for
   each move, how good it is: with 3 or 4 players, minus the points it costs by the end
   of the round; for the 1v1 network, the chance of winning the game. Highest wins. */
const ML_F=75, ML_A=4;            // features; moves: play the same, play the next, draw, fold
// Features 49-75 are the opponents' moves this round (did they just draw, on which top card,
// how many draws). A network trained on the first 48 only still works: it reads as many
// features as it has inputs.
function mlFeatures(v){
  const x=new Float32Array(ML_F);let k=0;
  const cnt=[0,0,0,0,0,0,0,0];for(const c of v.hand)cnt[c]++;
  for(let c=1;c<=7;c++)x[k++]=cnt[c]/3;
  x[k++]=hv(v.hand)/25;x[k++]=v.hand.length/10;
  x[k+v.top-1]=1;k+=7;
  const nx=nextCard(v.top);
  x[k++]=cnt[v.top]>0?1:0;x[k++]=cnt[nx]>0?1:0;x[k++]=v.canDraw?1:0;
  x[k++]=v.deckSize/40;
  x[k++]=v.status.some(s=>s==='folded')?1:0;
  x[k+Math.min(v.n,4)-2]=1;k+=3;
  const seen=[0,0,0,0,0,0,0,0];for(const c of v.played)seen[c]++;
  for(let c=1;c<=7;c++)x[k++]=(8-seen[c]-cnt[c])/8;
  for(let j=1;j<=3;j++){
    if(j<v.n){const i=(v.me+j)%v.n;x[k]=v.status[i]==='in'?1:0;x[k+1]=v.sizes[i]/10;x[k+2]=v.scores[i]/40;x[k+3]=v.status[i]==='out'?1:0}
    k+=4}
  const sc=v.scores[v.me];x[k++]=sc/40;x[k++]=sc>=10?1:0;x[k++]=sc>0?1:0;
  let inOpp=0,minSz=10;
  for(let i=0;i<v.n;i++)if(i!==v.me&&v.status[i]==='in'){inOpp++;if(v.sizes[i]<minSz)minSz=v.sizes[i]}
  x[k++]=inOpp/3;x[k++]=minSz/10;
  // memory: for each opponent, the top card when they last drew this round, whether their
  // last move was that draw (then they likely had nothing that fit it), and their draws
  if(v.dtop)for(let j=1;j<=3;j++){
    if(j<v.n){const i=(v.me+j)%v.n;if(v.dtop[i])x[k+v.dtop[i]-1]=1;x[k+7]=v.jd[i]?1:0;x[k+8]=Math.min(v.draws[i],8)/4}
    k+=9}
  return x;
}
function mlLegal(v){
  const nx=nextCard(v.top);
  return[v.hand.includes(v.top),v.hand.includes(nx),v.canDraw,true];
}
// two hidden layers with ReLU; W = {H, w1 (F*H), b1, w2 (H*H), b2, w3 (H*A), b3}
function mlForward(W,x,keep){
  const H=W.H,F=W.w1.length/H,h1=new Float32Array(H),h2=new Float32Array(H),q=new Float32Array(ML_A);
  for(let j=0;j<H;j++){let s=W.b1[j];for(let i=0;i<F;i++)s+=x[i]*W.w1[i*H+j];h1[j]=s>0?s:0}
  for(let j=0;j<H;j++){let s=W.b2[j];for(let i=0;i<H;i++)s+=h1[i]*W.w2[i*H+j];h2[j]=s>0?s:0}
  for(let a=0;a<ML_A;a++){let s=W.b3[a];for(let i=0;i<H;i++)s+=h2[i]*W.w3[i*ML_A+a];q[a]=s}
  if(keep){keep.h1=h1;keep.h2=h2}
  return q;
}
function mlChoose(W,v,eps){
  const ok=mlLegal(v);
  let a=-1;
  if(eps&&Math.random()<eps){const opts=[0,1,2,3].filter(i=>ok[i]);a=opts[Math.floor(Math.random()*opts.length)]}
  else{const q=mlForward(W,mlFeatures(v));let best=-1e9;for(let i=0;i<ML_A;i++)if(ok[i]&&q[i]>best){best=q[i];a=i}}
  return a;
}
const mlAction=(v,a)=>a===0?['play',v.top]:a===1?['play',nextCard(v.top)]:a===2?['draw']:['fold'];

/* ---------- ML bot + look-ahead ----------
   Two estimates of what each move costs, averaged: the network's, and the Champion's (deal the
   hidden cards at random 120 times and play the round out with simple rules). The network has
   learned what the table tells about the others' hands; the play-outs see this exact position.
   Together they beat either alone at 3 or 4 players. At 2 players the play-outs only made it
   weaker (the network already plays to beat the one opponent), so there it is the ML bot. */
function mlPlus(W,v){
  if(v.n===2)return mlChoose(W,v,0);
  const ok=mlLegal(v),opts=[0,1,2,3].filter(i=>ok[i]);
  if(opts.length===1)return opts[0];
  const cnt=[0,8,8,8,8,8,8,8];for(const c of v.hand)cnt[c]--;for(const c of v.played)cnt[c]--;
  const pool=[];for(let c=1;c<=7;c++)for(let k=0;k<cnt[c];k++)pool.push(c);
  const others=v.sizes.reduce((a,b)=>a+b,0)-v.hand.length;
  if(pool.length!==others+v.deckSize)return mlChoose(W,v,0);
  const me=v.me,anyF0=v.status.some(s=>s==='folded');
  const score=r=>(r.hands[me].length?hv(r.hands[me]):0)-(me===r.ender?tokenBack(v.scores[me]):0);
  const tot=opts.map(()=>0),N=120,start=(me+1)%v.n;
  for(let s=0;s<N;s++){
    shuffle(pool);let k=0;const hands=[];
    for(let i=0;i<v.n;i++){if(i===me)hands.push(v.hand.slice());else{hands.push(pool.slice(k,k+v.sizes[i]));k+=v.sizes[i]}}
    const deck=pool.slice(k);
    opts.forEach((a,j)=>{
      const hd=hands.map(h=>h.slice()),dk=deck.slice(),st=v.status.slice();let anyF=anyF0,top=v.top,r=null;
      if(a<2){const c=a===0?top:nextCard(top);hd[me].splice(hd[me].indexOf(c),1);top=c;
        if(!hd[me].length){st[me]='out';if(!anyF)r={hands:hd,ender:me}}}
      else if(a===2)hd[me].push(dk.pop());
      else{st[me]='folded';anyF=true}
      tot[j]+=score(r||finish(hd,dk,top,st,anyF,start,me,8,8));
    });
  }
  const q=mlForward(W,mlFeatures(v));
  let b=-1,bv=1e9;opts.forEach((a,j)=>{const val=(tot[j]/N-10*q[a])/2;if(val<bv){bv=val;b=a}});
  return b;
}
