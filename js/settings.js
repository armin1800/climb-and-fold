/* Settings, saved in this browser: help, sound, theme, card design, animations.
   The theme is also set by a few lines in index.html's <head>, before anything is drawn,
   so a light page never flashes dark while loading. */
const SET_KEY='cf-settings';
const SET_DEFAULT={help:true,tracker:false,hint:false,sound:true,sfx:70,music:50,theme:'dark',design:'classic',motion:'full'};
const SET=Object.assign({},SET_DEFAULT,(()=>{try{const s=JSON.parse(localGet(SET_KEY)||'{}');return s&&typeof s==='object'?s:{}}catch(e){return{}}})());
const saveSettings=()=>localSave(SET_KEY,JSON.stringify(SET));
const sysDark=matchMedia('(prefers-color-scheme: dark)');
const themeNow=()=>SET.theme==='system'?(sysDark.matches?'dark':'light'):SET.theme==='light'?'light':'dark';
function applyTheme(){
  const t=themeNow();document.documentElement.dataset.theme=t;
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='light'?'#e6ecf2':'#08192c';
}
sysDark.addEventListener('change',()=>{if(SET.theme==='system')applyTheme()});
// everything a setting changes, applied at once (on start-up and after each change)
function applySettings(){
  applyTheme();
  useDesign(SET.design);
  document.documentElement.classList.toggle('calm',SET.motion==='reduced');
  if(typeof sound!=='undefined')sound.update();
  if(S)render();
}
function setSetting(k,v){SET[k]=v;saveSettings();applySettings();settingsUI()}

/* ---------- the Settings dialog ---------- */
let pausedForSettings=false;
function openSettings(){
  const d=$('settings');if(d.open)return;
  // a game against bots waits while you change things; it carries on when you close the dialog
  if(canPause()&&!S.paused){pauseGame();pausedForSettings=true}
  settingsUI();statsUI();d.showModal();
}
function closeSettings(){const d=$('settings');if(d.open)d.close()}
$('settings').addEventListener('close',()=>{if(pausedForSettings){pausedForSettings=false;if(S&&S.paused)resumeGame()}$('setb').focus({preventScroll:true})});
// a click on the dimmed page around the dialog closes it
$('settings').addEventListener('click',e=>{if(e.target===$('settings'))closeSettings()});
function settingsUI(){
  for(const k of ['help','tracker','hint','sound'])$('s-'+k).checked=!!SET[k];
  for(const k of ['sfx','music']){$('s-'+k).value=SET[k];$('o-'+k).textContent=SET[k]+'%';$('s-'+k).disabled=!SET.sound}
  document.querySelectorAll('#settings input[name=theme]').forEach(r=>r.checked=r.value===SET.theme);
  document.querySelectorAll('#settings input[name=motion]').forEach(r=>r.checked=r.value===SET.motion);
  const sel=$('s-design');
  if(sel.options.length!==Object.keys(DESIGNS).length)sel.innerHTML=Object.entries(DESIGNS).map(([id,d])=>`<option value="${esc(id)}">${esc(d.name)}</option>`).join('');
  sel.value=DESIGNS[SET.design]?SET.design:'classic';
  $('s-preview').innerHTML=[1,2,3,4,5,6,L].map(c=>cardHTML(c,'prev','tabindex="-1" aria-hidden="true"')).join('');
  $('s-musicnote').hidden=MUSIC_FILES.length>0;
}
$('setb').addEventListener('click',openSettings);
$('settings').querySelector('.setx').addEventListener('click',closeSettings);
$('settings').addEventListener('change',e=>{const t=e.target,id=t.id||'';
  if(/^s-(help|tracker|hint|sound)$/.test(id))setSetting(id.slice(2),t.checked);
  else if(id==='s-design')setSetting('design',t.value);
  else if(t.name==='theme'||t.name==='motion')setSetting(t.name,t.value)});
$('settings').addEventListener('input',e=>{const t=e.target;
  if(t.id==='s-sfx'||t.id==='s-music'){const k=t.id.slice(2);SET[k]=+t.value;$('o-'+k).textContent=t.value+'%';saveSettings();sound.update()}});
// a short sample when you let go of the effects slider, so you hear the new level
$('s-sfx').addEventListener('change',()=>sound.play('play'));
$('s-reset').addEventListener('click',()=>{if(confirm('Reset your stats? This can’t be undone.')){resetStats();statsUI()}});

/* ---------- your stats: games against bots and online, kept in this browser ---------- */
const STATS_KEY='cf-stats';
const STATS0=()=>({games:0,wins:0,rounds:0,outFirst:0,best:null,streak:0,bestStreak:0,by:{2:[0,0],3:[0,0],4:[0,0]}});
let STATS=(()=>{try{return Object.assign(STATS0(),JSON.parse(localGet(STATS_KEY)||'{}'))}catch(e){return STATS0()}})();
const saveStats=()=>localSave(STATS_KEY,JSON.stringify(STATS));
function resetStats(){STATS=STATS0();saveStats()}
// called once when a round ends (ender = who emptied their hand first, or null) and once when a game ends
function noteRound(ender){if(ME<0)return;STATS.rounds++;if(ender===ME)STATS.outFirst++;saveStats()}
function noteGame(){
  if(ME<0||!S.players[ME])return;
  const sc=S.players.map(p=>p.score), mine=sc[ME], won=mine===Math.min(...sc), n=S.players.length;
  STATS.games++;if(won)STATS.wins++;
  STATS.streak=won?STATS.streak+1:0;STATS.bestStreak=Math.max(STATS.bestStreak,STATS.streak);
  if(STATS.best==null||mine<STATS.best)STATS.best=mine;
  const b=STATS.by[n]||(STATS.by[n]=[0,0]);b[0]++;if(won)b[1]++;
  saveStats();
}
function statsUI(){
  const s=STATS,pct=(w,g)=>g?Math.round(100*w/g)+'%':'–';
  $('s-stats').innerHTML=s.games||s.rounds?`<dl class="stats">
    <div><dt>Games</dt><dd>${s.games}</dd></div><div><dt>Won</dt><dd>${s.wins} <small>(${pct(s.wins,s.games)})</small></dd></div>
    <div><dt>Win streak</dt><dd>${s.streak} <small>best ${s.bestStreak}</small></dd></div><div><dt>Lowest final score</dt><dd>${s.best==null?'–':s.best}</dd></div>
    <div><dt>Rounds</dt><dd>${s.rounds}</dd></div><div><dt>Out first</dt><dd>${s.outFirst} <small>(${pct(s.outFirst,s.rounds)})</small></dd></div></dl>
    <p class="note">Wins by table: ${[2,3,4].map(n=>`${n} players ${s.by[n]?s.by[n][1]:0} of ${s.by[n]?s.by[n][0]:0}`).join(' · ')}</p>`
    :'<p class="note">Finish a game and your results show up here.</p>';
  $('s-reset').hidden=!(s.games||s.rounds);
}
