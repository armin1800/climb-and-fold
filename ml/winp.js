/* With 2 players: the chance of winning the game from each pair of scores (both under 40),
   for the ML bot's training target "win the game" (ML_WINP in train.js).
   1. Play many rounds of the network against itself from random scores, and keep how each
      round ended: both hands' points and who went out first.
   2. From scores (a, b), a round adds those points (and gives back a token for going out
      first); then the game is over (40 or more: lower score wins, a tie counts half) or it
      goes on from the new scores. Repeat until the chances settle.
   Usage: node winp.js <weights.json> <rounds> <out.json> */
const fs = require('fs');
const {G, playRound, loadW} = require('./engine');
const [, , wF, rS, out] = process.argv, R = +(rS || 200000), W = loadW(wF);
const ends = [];   // [my hand points, opponent's, 1 = I went out first, 2 = they did, 0 = nobody]
for (let r = 0; r < R; r++) {
  const scores = [0, 1].map(() => Math.random() < .15 ? 0 : Math.floor(Math.random() * 40));
  const pts = playRound(['ml', 'ml'], scores, r % 2, W, 0, null);
  const raw = pts.map((p, i) => p + (i === pts.ender ? G.tokenBack(scores[i]) : 0));
  ends.push([raw[0], raw[1], pts.ender === 0 ? 1 : pts.ender === 1 ? 2 : 0], [raw[1], raw[0], pts.ender === 1 ? 1 : pts.ender === 0 ? 2 : 0]);
}
const N = 40, P = Array.from({length: N}, () => new Float64Array(N).fill(.5));
const next = (a, b, e) => {
  const a2 = a + e[0] - (e[2] === 1 ? G.tokenBack(a) : 0), b2 = b + e[1] - (e[2] === 2 ? G.tokenBack(b) : 0);
  if (a2 >= 40 || b2 >= 40) return a2 < b2 ? 1 : a2 === b2 ? .5 : 0;
  return P[a2][b2];
};
for (let it = 0; it < 500; it++) {
  let ch = 0;
  for (let a = N - 1; a >= 0; a--) for (let b = N - 1; b >= 0; b--) {
    let s = 0; for (const e of ends) s += next(a, b, e);
    const v = s / ends.length; ch = Math.max(ch, Math.abs(v - P[a][b])); P[a][b] = v;
  }
  if (ch < 1e-5) { console.log('settled after', it + 1, 'passes'); break; }
}
fs.writeFileSync(out, JSON.stringify({rounds: R, P: P.map(r => Array.from(r, v => +v.toFixed(4)))}));
for (const [a, b] of [[0, 0], [10, 0], [20, 10], [30, 14], [14, 30], [35, 30], [38, 20], [20, 38]]) console.log(`scores ${a} vs ${b}: ${(P[a][b] * 100).toFixed(1)}% to win`);
