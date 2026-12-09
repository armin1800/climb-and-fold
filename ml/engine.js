// Game engine for training and testing the ML bot in Node.
// The rules helpers and every bot are taken from the game's own files (js/rules.js,
// js/bots.js), so the model learns against exactly the bots people play against.
const fs = require('fs'), path = require('path');
// the game's code: CF_ROOT, else the repo this folder sits in, else the local checkout.
// js/rules.js and js/bots.js hold no page code, so they run in Node as they are.
const ROOT = process.env.CF_ROOT || [path.join(__dirname, '..'), '/home/user/climb-and-fold'].find(d => fs.existsSync(path.join(d, 'js', 'bots.js')));
function build() {
  const head = fs.readFileSync(path.join(ROOT, 'js', 'rules.js'), 'utf8');
  const bots = fs.readFileSync(path.join(ROOT, 'js', 'bots.js'), 'utf8');
  const policy = fs.readFileSync(path.join(__dirname, 'policy.js'), 'utf8');
  // each thread writes its own copy and renames it into place, so threads never read a half-written file
  const out = path.join(__dirname, '_gen.js'), tmp = out + '.' + process.pid + '-' + require('worker_threads').threadId + '.tmp';
  fs.writeFileSync(tmp, head + '\n' + bots + '\n' + policy +
    '\nmodule.exports={botMove,hv,nextCard,fullDeck,shuffle,tokenBack,mlFeatures,mlLegal,mlForward,mlChoose,mlAction,mlPlus,ML_F,ML_A};');
  fs.renameSync(tmp, out);
  return require(out);
}
const G = build();

/* One round. kinds[i] is a bot name, 'ml', 'mlplus', 'random' or {W}. For ml seats the network W
   picks moves (eps = chance of a random legal move while training); an mlplus seat uses W
   together with the Champion's play-outs; a {W} seat plays a fixed copy of a network (an
   earlier version, in self-play); a 'random' seat picks any allowed move at random. When rec is given, each ml decision is stored as {seat, x, a}.
   Returns the points each seat takes. */
function playRound(kinds, scores, starter, W, eps, rec) {
  const n = kinds.length, deck = G.shuffle(G.fullDeck());
  const hands = kinds.map(() => deck.splice(-6));
  let top = deck.pop(); const played = [top];
  const status = Array(n).fill('in'), draws = Array(n).fill(0), dtop = Array(n).fill(0), jd = Array(n).fill(0);   // dtop: top card at each player's last draw; jd: their last move was that draw
  let anyF = false, ender = null, cur = starter, inC = n;
  while (inC) {
    if (status[cur] !== 'in') { cur = (cur + 1) % n; continue; }
    const h = hands[cur], nx = G.nextCard(top);
    const v = {me: cur, n, hand: h.slice(), top, legal: [...new Set(h.filter(c => c === top || c === nx))], canDraw: deck.length > 0 && !anyF,
      deckSize: deck.length, sizes: hands.map(x => x.length), status: status.slice(), scores: scores.slice(), draws: draws.slice(), played: played.slice(), dtop: dtop.slice(), jd: jd.slice()};
    let act; const k = kinds[cur];
    if (k === 'ml') {
      const e = typeof eps === 'number' ? eps : 0;
      const a = G.mlChoose(W, v, e);
      if (rec) rec.push({seat: cur, x: G.mlFeatures(v), a});
      act = G.mlAction(v, a);
    } else if (k && k.W) act = G.mlAction(v, G.mlChoose(k.W, v, 0));
    else if (k === 'mlplus') act = G.mlAction(v, G.mlPlus(W, v));   // the network with the Champion's play-outs
    else if (k === 'random') {
      const opts = v.legal.map(c => ['play', c]); if (v.canDraw) opts.push(['draw']); opts.push(['fold']);
      act = opts[Math.floor(Math.random() * opts.length)];
    } else act = G.botMove(k, v);
    if (act[0] === 'play') {
      if (!v.legal.includes(act[1])) throw new Error('illegal move by ' + (k.W ? 'an earlier network' : k));
      h.splice(h.indexOf(act[1]), 1); top = act[1]; played.push(top);
      if (!h.length) { status[cur] = 'out'; inC--; if (!anyF) { ender = cur; break; } }
    } else if (act[0] === 'draw') { if (!v.canDraw) throw new Error('bad draw'); h.push(deck.pop()); draws[cur]++; dtop[cur] = top; }
    else { status[cur] = 'folded'; anyF = true; inC--; }
    jd[cur] = act[0] === 'draw' ? 1 : 0;
    cur = (cur + 1) % n;
  }
  const pts = kinds.map((_, i) => (i === ender ? -G.tokenBack(scores[i]) : 0) + (hands[i].length ? G.hv(hands[i]) : 0));
  pts.ender = ender;   // who went out first (gave a token back), or null
  return pts;
}
// A whole game (first to 40 ends it); returns final scores.
function playGame(kinds, W) {
  const n = kinds.length, scores = Array(n).fill(0); let starter = 0;
  while (Math.max(...scores) < 40) {
    const pts = playRound(kinds, scores, starter, W, 0, null);
    for (let i = 0; i < n; i++) scores[i] += pts[i];
    starter = (starter + 1) % n;
  }
  return scores;
}
// Weights: plain arrays in JSON, turned into Float32Arrays here.
function loadW(file) { const j = JSON.parse(fs.readFileSync(file, 'utf8')); const W = {H: j.H};
  for (const k of ['w1', 'b1', 'w2', 'b2', 'w3', 'b3']) W[k] = Float32Array.from(j[k]); return W; }
function saveW(file, W, extra) { const j = Object.assign({H: W.H}, extra || {});
  for (const k of ['w1', 'b1', 'w2', 'b2', 'w3', 'b3']) j[k] = Array.from(W[k], v => +v.toPrecision(6)); fs.writeFileSync(file, JSON.stringify(j)); }
module.exports = {G, playRound, playGame, loadW, saveW};
