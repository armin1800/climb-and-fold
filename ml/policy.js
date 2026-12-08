/* ---------- ML bot: a small neural network ----------
   The same code runs in training (Node) and in the game page.
   Input: what any player can see (own hand, top card, cards played this round,
   each player's status, hand size and score). Output: an estimate of how many
   points each move costs by the end of the round; the bot picks the cheapest. */
const ML_F=48, ML_A=4;            // features; moves: play the same, play the next, draw, fold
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
  return x;
}
function mlLegal(v){
  const nx=nextCard(v.top);
  return[v.hand.includes(v.top),v.hand.includes(nx),v.canDraw,true];
}
// two hidden layers with ReLU; W = {H, w1 (F*H), b1, w2 (H*H), b2, w3 (H*A), b3}
function mlForward(W,x,keep){
  const H=W.H,h1=new Float32Array(H),h2=new Float32Array(H),q=new Float32Array(ML_A);
  for(let j=0;j<H;j++){let s=W.b1[j];for(let i=0;i<ML_F;i++)s+=x[i]*W.w1[i*H+j];h1[j]=s>0?s:0}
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
