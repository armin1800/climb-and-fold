/* The situation that started the retraining: the ML bot is close to 40 and the others are far behind.
   Starts games from such scores and plays them out, then reports how often the ML bot ended the game
   in the very next round (going over 40), how often it folded in that round, and its win share.
   Usage: node danger.js <weights.json> <games> [opponent] [player counts] */
const {Worker, isMainThread, parentPort, workerData} = require('worker_threads');
if (!isMainThread) {
  const {G, playRound, loadW} = require('./engine');
  const {file, opp, n, from, to} = workerData, W = loadW(file);
  let bustNext = 0, foldNext = 0, foldBust = 0, win = 0, games = 0;
  let seed = 12345 + from; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let g = from; g < to; g++) {
    const seat = g % n, kinds = Array(n).fill(opp); kinds[seat] = process.env.ME || 'ml';   // ME=champion etc. puts a bot in the seat, for comparison
    const scores = kinds.map((_, i) => i === seat ? 26 + Math.floor(rnd() * 11) : 5 + Math.floor(rnd() * 16));
    let starter = Math.floor(rnd() * n), first = true;
    while (Math.max(...scores) < 40) {
      const rec = first ? [] : null;
      const pts = playRound(kinds, scores, starter, W, 0, rec);
      for (let i = 0; i < n; i++) scores[i] += pts[i];
      if (first) {
        const folded = rec.some(r => r.seat === seat && r.a === 3);
        if (folded) foldNext++;
        if (scores[seat] >= 40) { bustNext++; if (folded) foldBust++; }
        first = false;
      }
      starter = (starter + 1) % n;
    }
    const m = Math.min(...scores); if (scores[seat] === m) win += 1 / scores.filter(x => x === m).length;
    games++;
  }
  parentPort.postMessage({bustNext, foldNext, foldBust, win, games});
} else {
  const [, , file, gS, opp = 'champion', nS = '3,4'] = process.argv, G = +(gS || 4000);
  (async () => {
    const res = {};
    for (const n of nS.split(',').map(Number)) {
      const out = {bustNext: 0, foldNext: 0, foldBust: 0, win: 0, games: 0}, parts = 4;
      await new Promise(done => { let k = 0;
        for (let p = 0; p < parts; p++) new Worker(__filename, {workerData: {file, opp, n, from: Math.floor(G * p / parts), to: Math.floor(G * (p + 1) / parts)}})
          .on('message', m => { for (const key in out) out[key] += m[key]; if (++k === parts) done(); }); });
      const pc = v => (100 * v / out.games).toFixed(1) + '%';
      console.log(`${opp} ${n}p  went over 40 next round ${pc(out.bustNext)}  folded then ${pc(out.foldNext)}  folded and went over ${pc(out.foldBust)}  won the game ${pc(out.win)}  (${out.games} games)`);
      res[n] = out;
    }
    if (process.env.DANGER_OUT) require('fs').writeFileSync(process.env.DANGER_OUT, JSON.stringify(res));
  })();
}
