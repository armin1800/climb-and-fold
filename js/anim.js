/* Animations: a card tossed onto the pile, a draw, a fold, and the glide
   that eases cards and seats to their new places after a redraw. */
// an animation's end, or a timer if the browser never reports it (hidden tabs don't draw)
const settle=(an,ms)=>new Promise(r=>{const t=setTimeout(r,ms);an.finished.then(()=>{clearTimeout(t);r()},()=>{clearTimeout(t);r()})});
function animate(i,a){
  const seat=$('seat'+i);
  if(calm()||!seat||a[0]==='fold'||document.hidden)return Promise.resolve();
  if(a[0]==='play'){const r=(seat.querySelector('.backs')||seat).getBoundingClientRect();
    const {el,an}=throwCard(a[1],{x:r.left+r.width/2,y:r.top+r.height/2},.5,800,true);
    return settle(an,1400).then(()=>new Promise(r=>setTimeout(r,90))).then(()=>el.remove())}
  const sr=seat.getBoundingClientRect(),
        tgt=a[0]==='play'?$('topcard').firstElementChild:document.querySelector('.deck'),
        tr=tgt.getBoundingClientRect();
  const w=document.createElement('div');
  w.innerHTML=a[0]==='play'?cardHTML(a[1],'big'):'<div class="flyback"></div>';
  const el=w.firstElementChild;el.classList.add('fly');
  Object.assign(el.style,{position:'fixed',left:tr.left+'px',top:tr.top+'px',width:tr.width+'px',height:tr.height+'px'});
  document.body.appendChild(el);
  const dx=sr.left+sr.width/2-(tr.left+tr.width/2),dy=sr.top+sr.height/2-(tr.top+tr.height/2);
  const away=`translate(${dx}px,${dy}px) scale(.4) rotate(-14deg)`;
  const frames=a[0]==='play'?[{transform:away,opacity:.7},{transform:'none',opacity:1}]
                            :[{transform:'none',opacity:1},{transform:away,opacity:.5}];
  return settle(el.animate(frames,{duration:560,easing:'cubic-bezier(.2,.7,.3,1)'}),1000)
    .then(()=>new Promise(r=>setTimeout(r,a[0]==='play'?120:0))).then(()=>el.remove());
}
/* one animation per turn: a second request for the same turn (a late click
   after the clock ran out, a resent message, a re-run of the bot timer) is dropped */
function moveOnce(i,a){
  if(S.moving===S.turn)return;
  const s=S,turn=S.turn;s.moving=turn;
  animate(i,a).then(()=>{if(s.moving===turn)s.moving=null;
    if(S===s&&S.phase==='play'&&S.cur===i&&S.turn===turn){act(i,a);if(a[0]==='fold')pulse(i)}});
}
let busy=false, flying=null, flight=0, drawEnd=null;   // flying: the card you just played, while it is in the air
function flyMe(a,src){
  if(calm()||document.hidden)return Promise.resolve();
  if(a[0]==='play'&&src){const r=src.getBoundingClientRect(), b=$('topcard').getBoundingClientRect();
    src.style.visibility='hidden';
    const {el,an}=throwCard(a[1],{x:r.left+r.width/2,y:r.top+r.height/2},r.width/b.width,650,false);
    return settle(an,1250).then(()=>el.remove())}
  const top=$('topcard').firstElementChild, deck=document.querySelector('.deck'), hand=$('hand');
  const fromR=(a[0]==='play'?src:deck).getBoundingClientRect(), toR=a[0]==='play'?top.getBoundingClientRect():drawSlot(hand);
  const w=document.createElement('div');
  w.innerHTML=a[0]==='play'?cardHTML(a[1],'big'):'<div class="flyback"></div>';
  const el=w.firstElementChild;el.classList.add('fly');
  const box=a[0]==='play'?toR:fromR;
  Object.assign(el.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  document.body.appendChild(el);
  if(src)src.style.visibility='hidden';
  const cx=r=>r.left+r.width/2, cy=r=>r.top+r.height/2;
  const frames=a[0]==='play'
    ?[{transform:`translate(${cx(fromR)-cx(toR)}px,${cy(fromR)-cy(toR)}px) scale(${fromR.width/toR.width}) rotate(8deg)`},{transform:'none'}]
    :[{transform:'none',opacity:1},{transform:`translate(${cx(toR)-cx(fromR)}px,${cy(toR)-cy(fromR)}px) scale(${(toR.width/fromR.width).toFixed(3)}) rotate(4deg)`,opacity:.7}];
  // a drawn card: the new card in your hand starts where the card back stopped (see glide)
  return settle(el.animate(frames,{duration:420,easing:'cubic-bezier(.2,.7,.3,1)'}),900).then(()=>{if(a[0]==='draw')drawEnd={r:toR,until:performance.now()+600};el.remove()});
}
/* where the card you draw will sit in your (sorted) hand, so the card back flies to that spot
   and the new card fades in right there. A guest doesn't know the card yet: the middle of the hand. */
function drawSlot(hand){
  const cards=[...hand.querySelectorAll('.card:not(.gone)')], hr=hand.getBoundingClientRect();
  const val=e=>e.dataset.n==='L'?L:+e.dataset.n, c=NET.role!=='client'&&S.deck.length?S.deck[S.deck.length-1]:0;
  if(!c||!cards.length){const w=cards.length?cards[0].getBoundingClientRect().width:76;return{left:hr.left+hr.width/2-w/2,top:hr.top+hr.height/2-w*.7,width:w,height:w*1.4}}
  const at=cards.find(e=>val(e)>c), r=(at||cards[cards.length-1]).getBoundingClientRect();
  // before the first bigger card, or just past the last one (cards overlap by about a quarter)
  return at?r:{left:r.left+r.width*.75,top:r.top,width:r.width,height:r.height};
}
function meMove(a,src){
  if(busy||S.phase!=='play'||S.cur!==ME||S.moving===S.turn||S.paused)return;
  if(clockOn()&&S.deadline<=Date.now())return;
  busy=true;flying=a[0]==='play'?a[1]:null;
  const s=S,turn=S.turn,id=++flight;
  if(NET.role==='client'){flyMe(a,src).then(()=>{if(id!==flight)return;if(S.turn===turn)sendMove(a);else{busy=false;render()}});return}
  // the move only counts in the game and turn it was made in (not after New game)
  flyMe(a,src).then(()=>{if(id===flight)busy=false;
    if(S===s&&S.turn===turn&&S.phase==='play'&&S.cur===ME){act(ME,a);if(a[0]==='fold')pulse(ME)}else render()});
}
function pulse(i){const seat=$('seat'+i);if(!seat||calm())return;
  seat.animate([{transform:'scale(1)',boxShadow:'0 0 0 0 #ff6b5b'},{transform:'scale(1.04)',boxShadow:'0 0 0 10px rgba(255,107,91,.55)'},{transform:'scale(1)',boxShadow:'0 0 0 0 rgba(255,107,91,0)'}],{duration:700,easing:'ease-out'})}
/* A relaxed toss onto the pile: the card floats over in a low arc (a little bigger, with a longer
   shadow, as it rises toward you), turns lazily into its tilt, lands just short of its spot and
   slides into the place it keeps in the pile. A bot's card turns at most a quarter turn; yours
   turns only from how it sat in your hand to its tilt on the pile. */
function throwCard(c,from,s0,ms,fromSeat){
  const box=$('topcard').getBoundingClientRect(), t=pileT(pileN());
  const w=document.createElement('div');w.innerHTML=cardHTML(c,'big');
  const el=w.firstElementChild;el.classList.add('fly');
  Object.assign(el.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  document.body.appendChild(el);
  const dx=from.x-(box.left+box.width/2), dy=from.y-(box.top+box.height/2), d=Math.hypot(dx,dy)||1;
  const slide=Math.min(14,d*.06), lift=Math.min(18,d*.08), sg=rnd(pileN()*7+(S.round||0)*3)<.5?-1:1;
  const r0=fromSeat?t.r-sg*(50+40*rnd(pileN()*3+1)):0, r1=r0+(t.r-r0)*.92;   // at most 90 degrees in all
  const sx=t.x+dx, sy=t.y+dy, tx=t.x+dx/d*slide, ty=t.y+dy/d*slide, AIR=.72, K=[];
  for(let k=0;k<=8;k++){const f=k/8, h=Math.sin(Math.PI*f), q=f*(1.3-.3*f);   // eases off a little before landing
    K.push({offset:f*AIR,transform:tilt(sx+(tx-sx)*q,sy+(ty-sy)*q-lift*h,r0+(r1-r0)*q,s0+(1-s0)*q+.07*h),
      boxShadow:`0 ${(2+12*h).toFixed(1)}px ${(6+14*h).toFixed(1)}px rgba(0,0,0,.45)`})}
  if(fromSeat){K[0].opacity=0;K[1].opacity=1}
  K[8].easing='cubic-bezier(.2,.6,.35,1)';
  K.push({offset:1,transform:tilt(t.x,t.y,t.r,1),boxShadow:'0 2px 6px rgba(0,0,0,.45)'});
  return{el,an:el.animate(K,{duration:ms,fill:'forwards'})};   // held until the pile card replaces it
}
/* Redrawing your hand and the seats makes new elements, so a change of size or place (your cards
   growing on your turn, the gap closing after you play, a seat's card backs growing on its turn)
   would jump. glideFrom() takes where things were before a redraw; glide() then eases each one from
   there to where it is now. */
function glideEls(){
  const m=new Map(), seen={};
  document.querySelectorAll('#seats .seat').forEach(s=>{
    s.querySelectorAll('.backs>*').forEach((e,k)=>m.set(s.id+' b'+k,[e,1]));
    ['.top .kind','.top .score','.top .big','.row2>.kind','.row2 .last','.row2 .chips'].forEach(q=>{const e=s.querySelector(q);if(e)m.set(s.id+q,[e,0])})});
  document.querySelectorAll('#hand .card').forEach(e=>{if(e.classList.contains('gone')||e.style.visibility==='hidden')return;
    const v=e.dataset.n;seen[v]=(seen[v]||0)+1;m.set('h'+v+'#'+seen[v],[e,1])});
  return m;
}
function glideFrom(){
  if(!S||calm()||document.hidden)return null;
  const r=new Map();for(const [k,[e]] of glideEls())r.set(k,e.getBoundingClientRect());
  return{S,round:S.round,phase:S.phase,r};
}
function glide(was){
  if(!was||was.S!==S||was.round!==S.round||was.phase!==S.phase)return;
  const handBefore=[...was.r.keys()].some(k=>k[0]==='h');
  for(const [k,[e,sc]] of glideEls()){let a=was.r.get(k);
    if(!a&&k[0]==='h'&&handBefore&&drawEnd&&drawEnd.until>performance.now()){a=drawEnd.r;drawEnd=null}   // the card you just drew
    if(!a){if(k[0]==='h'&&handBefore)e.animate([{opacity:0,transform:'translateY(10px) scale(.9)'},{opacity:1,transform:getComputedStyle(e).transform}],{duration:220,easing:'ease-out'});continue}   // a card you just drew
    const b=e.getBoundingClientRect();
    if(!a.width||!b.width||Math.max(Math.abs(a.left-b.left),Math.abs(a.top-b.top),Math.abs(a.width-b.width),Math.abs(a.height-b.height))<.5)continue;
    const cs=getComputedStyle(e).transform, m=cs==='none'?new DOMMatrix():new DOMMatrix(cs), lx=b.left-m.e, ly=b.top-m.f;
    const from=`translate(${(a.left-lx).toFixed(1)}px,${(a.top-ly).toFixed(1)}px)`+(sc?` scale(${(a.width/b.width).toFixed(3)},${(a.height/b.height).toFixed(3)})`:'');
    e.animate([{transformOrigin:'0 0',transform:from},{transformOrigin:'0 0',transform:`translate(${m.e}px,${m.f}px)`}],{duration:260,easing:'cubic-bezier(.2,.7,.3,1)'});
  }
}
