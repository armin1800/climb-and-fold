// Game engine for training and testing the ML bot in Node.
// The rules helpers and every bot are taken from the game page itself, so the
// model learns against exactly the bots people play against.
const fs = require('fs'), path = require('path');
// the game page: LAMA_PAGE, else ../index.html (inside the repo), else the local checkout
const PAGE = process.env.LAMA_PAGE || [path.join(__dirname, '..', 'index.html'), '/home/user/climb-and-fold/index.html'].find(f => fs.existsSync(f));
function build() {
  const html = fs.readFileSync(PAGE, 'utf8');
  const head = html.slice(html.indexOf('const L=7'), html.indexOf('/* ---------- bots ---------- */')).split('\n')
    .filter(l => /^const (L|VAL|NAME|nextCard|hv|shuffle|pick|fullDeck|tokenBack)\b/.test(l)).join('\n');
  const c = html.indexOf('function botMove'), bots = html.slice(html.indexOf('function finish'), html.indexOf('\n}\n', c) + 3);
  const policy = fs.readFileSync(path.join(__dirname, 'policy.js'), 'utf8');
  // each thread writes its own copy and renames it into place, so threads never read a half-written file
  const out = path.join(__dirname, '_gen.js'), tmp = out + '.' + process.pid + '-' + require('worker_threads').threadId + '.tmp';
  fs.writeFileSync(tmp, head + '\n' + bots + '\n' + policy +
    '\nmodule.exports={botMove,hv,nextCard,fullDeck,shuffle,tokenBack,mlFeatures,mlLegal,mlForward,mlChoose,mlAction,ML_F,ML_A};');
  fs.renameSync(tmp, out);
  return require(out);
}
const G = build();

/* One round. kinds[i] is a bot name or 'ml'. For ml seats the network W picks
   moves (eps = chance of a random legal move while training). When rec is given,
   each ml decision is stored as {seat, x, a}. Returns the points each seat takes. */
function playRound(kinds, scores, starter, W, eps, rec) {
  const n = kinds.length, deck = G.shuffle(G.fullDeck());
  const hands = kinds.map(() => deck.splice(-6));
  let top = deck.pop(); const played = [top];
  const status = Array(n).fill('in'), draws = Array(n).fill(0);
  let anyF = false, ender = null, cur = starter, inC = n;
  while (inC) {
    if (status[cur] !== 'in') { cur = (cur + 1) % n; continue; }
    const h = hands[cur], nx = G.nextCard(top);
    const v = {me: cur, n, hand: h.slice(), top, legal: [...new Set(h.filter(c => c === top || c === nx))], canDraw: deck.length > 0 && !anyF,
      deckSize: deck.length, sizes: hands.map(x => x.length), status: status.slice(), scores: scores.slice(), draws: draws.slice(), played: played.slice()};
    let act;
    if (kinds[cur] === 'ml') {
      const e = typeof eps === 'number' ? eps : 0;
      const a = G.mlChoose(W, v, e);
      if (rec) rec.push({seat: cur, x: G.mlFeatures(v), a});
      act = G.mlAction(v, a);
    } else act = G.botMove(kinds[cur], v);
    if (act[0] === 'play') {
      if (!v.legal.includes(act[1])) throw new Error('illegal move by ' + kinds[cur]);
      h.splice(h.indexOf(act[1]), 1); top = act[1]; played.push(top);
      if (!h.length) { status[cur] = 'out'; inC--; if (!anyF) { ender = cur; break; } }
    } else if (act[0] === 'draw') { if (!v.canDraw) throw new Error('bad draw'); h.push(deck.pop()); draws[cur]++; }
    else { status[cur] = 'folded'; anyF = true; inC--; }
    cur = (cur + 1) % n;
  }
  return kinds.map((_, i) => (i === ender ? -G.tokenBack(scores[i]) : 0) + (hands[i].length ? G.hv(hands[i]) : 0));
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
