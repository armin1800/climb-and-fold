/* Whole games: the ML bot against a full table of each other bot.
   Usage: node eval.js <weights.json> <games per cell> [opponents comma list] [player counts]
   Prints win rate, fair share (what an equal bot would get; ties count for every tied bot),
   and average points per round, for each opponent and player count. */
const {Worker, isMainThread, parentPort, workerData} = require('worker_threads');
if (!isMainThread) {
  const {playGame, loadW} = require('./engine');
  const {file, opp, n, from, to} = workerData; const W = loadW(file);
  // opponent 'net:<weights.json>': a full table of another network (e.g. net:model.json, the game's)
  const oppK = opp.startsWith('net:') ? {W: loadW(opp.slice(4))} : opp;
  let wins = 0, all = 0, place = 0, bust = 0;
  for (let g = from; g < to; g++) {
    const seat = g % n, kinds = Array(n).fill(oppK); kinds[seat] = process.env.ME || 'ml';   // ME=mlplus tests the ML bot with look-ahead
    const s = playGame(kinds, W), m = Math.min(...s);
    if (s[seat] === m) wins++; all += s.filter(x => x === m).length;
    place += 1 + s.filter(x => x < s[seat]).length; if (s[seat] >= 40) bust++;
  }
  parentPort.postMessage({wins, all, place, bust, games: to - from});
} else {
  const [, , file, gS, oppS, nS] = process.argv; const G = +(gS || 400);
  const opps = (oppS || 'always,t8,watch,counterOwn,counterRel,champion').split(','), ns = (nS || '2,3,4').split(',').map(Number);
  const cells = []; for (const opp of opps) for (const n of ns) cells.push({opp, n});
  const run = (cell) => new Promise(res => {
    const parts = 4, out = {wins: 0, all: 0, place: 0, bust: 0, games: 0}; let done = 0;
    for (let p = 0; p < parts; p++) {
      const w = new Worker(__filename, {workerData: {file, opp: cell.opp, n: cell.n, from: Math.floor(G * p / parts), to: Math.floor(G * (p + 1) / parts)}});
      w.on('message', m => { for (const k in out) out[k] += m[k]; if (++done === parts) res(out); });
    }
  });
  (async () => {
    const res = {};
    for (const c of cells) {
      const t = Date.now(), r = await run(c);
      const win = 100 * r.wins / r.games, fair = 100 * r.all / r.games / c.n;
      const se = 100 * Math.sqrt(fair / 100 * (1 - fair / 100) / r.games);
      const tag = win > fair + 2 * se ? 'ABOVE' : win < fair - 2 * se ? 'below' : 'level';
      console.log(`${c.opp.padEnd(11)} ${c.n}p  win ${win.toFixed(1).padStart(5)}%  fair ${fair.toFixed(1)}%  ${tag.padEnd(5)}  avg place ${(r.place / r.games).toFixed(2)}  went over 40 ${(100 * r.bust / r.games).toFixed(1)}%  (${r.games} games, ${((Date.now() - t) / 1000).toFixed(0)} s)`);
      res[c.opp + '|' + c.n] = Object.assign({}, r, {win, fair});
    }
    if (process.env.EVAL_OUT) require('fs').writeFileSync(process.env.EVAL_OUT, JSON.stringify(res));
  })();
}
