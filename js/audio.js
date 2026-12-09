/* Sound: effects and music, with the volumes from Settings.
   Your own sound files are listed in assets/audio/sounds.js (see assets/audio/README.md).
   An effect with no file of its own plays a soft built-in sound made here; music plays
   only from your files. Browsers allow sound only after the first click or key press,
   so nothing plays before that. */
const sound=(()=>{
  let ctx=null, fx=null, ready=false;
  const files={}, music={el:null,i:0};
  const vol=k=>SET.sound?Math.max(0,Math.min(1,(+SET[k]||0)/100)):0;
  // your files: one <audio> per effect, cloned so the same effect can overlap itself
  for(const [k,src] of Object.entries(SOUND_FILES))if(src){const a=new Audio();a.preload='auto';a.src=src;
    a.addEventListener('error',()=>{files[k]=null});files[k]=a}
  function unlock(){
    if(ready)return;ready=true;
    try{ctx=new (window.AudioContext||window.webkitAudioContext)();fx=ctx.createGain();fx.connect(ctx.destination)}catch(e){ctx=null}
    update();
  }
  ['pointerdown','keydown'].forEach(t=>addEventListener(t,unlock,{once:true,capture:true}));
  /* the built-in sounds: short and quiet, so they sit under a game rather than on top of it */
  function tone(f,t0,dur,{type='sine',gain=.2,to=null,attack=.005}={}){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);
    if(to)o.frequency.exponentialRampToValueAtTime(to,t0+dur);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(gain,t0+attack);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
    o.connect(g);g.connect(fx);o.start(t0);o.stop(t0+dur+.02);
  }
  function noise(t0,dur,{gain=.2,freq=1800,q=.8,to=null}={}){
    const n=Math.ceil(ctx.sampleRate*dur),b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=b;f.type='bandpass';f.Q.value=q;
    f.frequency.setValueAtTime(freq,t0);if(to)f.frequency.exponentialRampToValueAtTime(to,t0+dur);
    g.gain.setValueAtTime(gain,t0);s.connect(f);f.connect(g);g.connect(fx);s.start(t0);
  }
  const SYNTH={
    play:t=>{noise(t,.07,{gain:.5,freq:1400,q:.7});tone(150,t,.09,{gain:.25,to:90})},              // a card lands on the felt
    draw:t=>noise(t,.16,{gain:.35,freq:900,to:3200,q:1.2}),                                         // slid off the deck
    fold:t=>{noise(t,.12,{gain:.3,freq:500,q:.6});tone(220,t,.22,{gain:.18,to:130,type:'triangle'})},
    turn:t=>{tone(659,t,.28,{gain:.12,type:'triangle'});tone(880,t+.11,.36,{gain:.12,type:'triangle'})},
    tick:t=>tone(1250,t,.04,{gain:.08,type:'square'}),
    nope:t=>{tone(180,t,.09,{gain:.14,type:'square'});tone(150,t+.11,.12,{gain:.14,type:'square'})},
    out:t=>[523,659,784,1047].forEach((f,i)=>tone(f,t+i*.07,.3,{gain:.11,type:'triangle'})),
    round:t=>{tone(523,t,.25,{gain:.1,type:'triangle'});tone(784,t+.12,.4,{gain:.1,type:'triangle'})},
    win:t=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,t+i*.09,.45,{gain:.11,type:'triangle'})),
    lose:t=>[392,370,311,262].forEach((f,i)=>tone(f,t+i*.14,.4,{gain:.1,type:'triangle'})),
  };
  function play(k){
    if(!ready||!vol('sfx')||document.hidden)return;
    const f=files[k];
    if(f){const a=f.cloneNode();a.volume=vol('sfx');a.play().catch(()=>{});return}
    if(!ctx||!SYNTH[k])return;
    if(ctx.state==='suspended')ctx.resume();
    fx.gain.value=vol('sfx');SYNTH[k](ctx.currentTime+.01);
  }
  // music: your tracks in order, then from the top again
  function startMusic(){
    if(!MUSIC_FILES.length)return;
    if(!music.el){music.el=new Audio();music.el.addEventListener('ended',()=>{music.i=(music.i+1)%MUSIC_FILES.length;music.el.src=MUSIC_FILES[music.i];music.el.play().catch(()=>{})});
      music.el.addEventListener('error',()=>{if(MUSIC_FILES.length>1){music.i=(music.i+1)%MUSIC_FILES.length;music.el.src=MUSIC_FILES[music.i]}});
      music.el.src=MUSIC_FILES[0]}
    music.el.play().catch(()=>{});
  }
  function update(){
    if(!ready)return;
    const v=vol('music');
    if(music.el)music.el.volume=v;
    if(v&&!document.hidden)startMusic();else if(music.el)music.el.pause();
  }
  // music rests while the page is out of sight
  document.addEventListener('visibilitychange',update);
  return{play,update,unlock};
})();
