/* Start-up: runs last, once everything else is loaded. */
applySettings();   // theme, card design, animations and sound, from Settings
setInterval(clockTick,200);
$('mpname').value=localGet('mpname');
getRoom().then(r=>{
  NET.lobby=r;
  $('mpnote').textContent=r?NOTE:'The connection library didn’t load. Check your internet connection and reload. You can still play against the bots.';
  const h=location.hash.slice(1).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(r&&h.length===4){$('mpcode').value=h.toUpperCase();$('mpnote').textContent='You were invited to table '+h.toUpperCase()+'. Type your name and press Join.';
    if(ready()){NET.invite=h;render();const n=$('iname');if(n)n.focus({preventScroll:true})}}
  lobbyUI();
});

fitTable();
// the fonts arrive after the first draw: fit the table again once they are in
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{fitTable();fitHand()});
function start(saved){
  if(saved&&saved.players){S=saved;$('nopp').value=String(S.players.length-1);useNames(S.cfg.names);botSelects(S.cfg.bots);
    $('speed').value=S.cfg.speed;$('peek').checked=!!S.cfg.peek;step()}
  else{botSelects();idle()}
}
start({});
