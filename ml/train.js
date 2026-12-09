/* Train the ML bot by playing rounds against the game's bots and against itself.
   Method: Deep Monte Carlo. The network guesses, for each move, the points it will end
   the round with (2 players: its points minus the opponent's; 3-4 players: its own).
   After each round, every move the network made is compared with what really happened,
   and the network is nudged toward it.
   ML_BUST=40 adds a penalty of 40 points for a round that takes it to 40 or more while
   someone else is lower (which loses the game). Tried on 9 December: it went over 40 less
   often but didn't win more, so the game's network was trained without it (see README.md).
   Self-play (no hand-written bots): ML_POOL='{"ml":1,"past":1}' plays the network against
   itself ('ml', the live network) and against earlier versions of itself ('past': a copy
   saved every ML_SNAP minutes, the last 10 kept). ML_WARM=<minutes> first plays only
   against players that pick any allowed move at random ('random').
   Usage: node train.js <minutes> <outdir> [start-weights.json] */
const {Worker, isMainThread, parentPort, workerData} = require('worker_threads');
const fs = require('fs'), path = require('path');
const F = require('./engine').G.ML_F, A = 4;
const NW = +(process.env.ML_WORKERS || 3), BUST = +(process.env.ML_BUST || 0);
const NOMEM = process.env.ML_MEM === '0';   // control runs: blank the memory inputs (features 49-75)
// ML_WINP=winp.json: with 2 players, learn the chance of winning the game after the round
// (from the table winp.js makes) instead of the points difference. 4 * (chance - 50%), so
// the numbers stay about as large as before.
const WINP = process.env.ML_WINP ? JSON.parse(fs.readFileSync(process.env.ML_WINP, 'utf8')).P : null;
const winChance = (me, opp) => me >= 40 || opp >= 40 ? (me < opp ? 1 : me === opp ? .5 : 0) : WINP[me][opp];

// who sits at the table with the learner, and how often
// (both can be changed for a run: ML_POOL='{"champion":3,...}', ML_NDIST='[0.4,0.3,0.3]' for 2, 3, 4 players)
const POOL = process.env.ML_POOL ? Object.entries(JSON.parse(process.env.ML_POOL))
  : [['always', 1], ['t8', 1.5], ['watch', 1.5], ['counterOwn', 1.5], ['counterRel', 1.5], ['champion', 1], ['ml', 2]];
const ND = process.env.ML_NDIST ? JSON.parse(process.env.ML_NDIST) : [.4, .3, .3];
const pickOpp = () => { const tot = POOL.reduce((s, p) => s + p[1], 0); let r = Math.random() * tot; for (const [k, w] of POOL) { if ((r -= w) < 0) return k; } return POOL[0][0]; };
const pickN = () => { const r = Math.random(); return r < ND[0] ? 2 : r < ND[0] + ND[1] ? 3 : 4; };

if (!isMainThread) {
  const {playRound} = require('./engine');
  let W = null, eps = .15, warm = false, league = [];
  parentPort.on('message', m => { if (m.W) { W = m.W; eps = m.eps; warm = m.warm; } if (m.league) league = m.league; });
  const opponent = () => { if (warm) return 'random'; const k = pickOpp();
    return k !== 'past' ? k : league.length ? {W: league[Math.floor(Math.random() * league.length)]} : 'ml'; };
  const loop = () => {
    if (!W) return setTimeout(loop, 50);
    const xs = [], as = [], ys = []; let rounds = 0; const t = Date.now();
    while (xs.length < 3000 && Date.now() - t < 2000) {
      const n = pickN(), me = Math.floor(Math.random() * n);
      const kinds = Array.from({length: n}, (_, i) => i === me ? 'ml' : opponent());
      const scores = Array.from({length: n}, () => Math.random() < .15 ? 0 : Math.floor(Math.random() * 40));
      const rec = [], starter = Math.floor(Math.random() * n);
      const pts = playRound(kinds, scores, starter, W, eps, rec), after = scores.map((s, i) => s + pts[i]);
      for (const r of rec) {
        if (NOMEM) r.x.fill(0, 48);
        let y = n === 2 ? (WINP ? 4 * (winChance(after[r.seat], after[1 - r.seat]) - .5) : -(pts[r.seat] - pts[1 - r.seat]) / 10) : -pts[r.seat] / 10;
        // going over 40 behind someone ends the game and loses it
        if (after[r.seat] >= 40 && after[r.seat] > Math.min(...after)) y -= BUST / 10;
        xs.push(r.x); as.push(r.a); ys.push(y);
      }
      rounds++;
    }
    const X = new Float32Array(xs.length * F); xs.forEach((x, i) => X.set(x, i * F));
    parentPort.postMessage({X, a: Uint8Array.from(as), y: Float32Array.from(ys), rounds}, [X.buffer]);
    setImmediate(loop);
  };
  loop();
} else {
  const [, , minS, outdir, startW] = process.argv; const MIN = +(minS || 20);
  fs.mkdirSync(outdir, {recursive: true});
  const H = 128;
  const he = (fan, n) => Float32Array.from({length: n}, () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * Math.sqrt(2 / fan); });
  let W;
  if (startW) {
    W = require('./engine').loadW(startW);
    // a start network with fewer inputs: the new inputs start with zero weights
    const rows = W.w1.length / H; if (rows < F) { const w1 = new Float32Array(F * H); w1.set(W.w1); W.w1 = w1; console.log(`start network has ${rows} inputs, padded to ${F}`); }
  }
  else W = {H, w1: he(F, F * H), b1: new Float32Array(H), w2: he(H, H * H), b2: new Float32Array(H), w3: he(H, H * A).map(v => v * .1), b3: new Float32Array(A)};
  const KEYS = ['w1', 'b1', 'w2', 'b2', 'w3', 'b3'];
  const M = {}, V = {}, Gr = {}; for (const k of KEYS) { M[k] = new Float32Array(W[k].length); V[k] = new Float32Array(W[k].length); Gr[k] = new Float32Array(W[k].length); }
  // replay buffer (most recent samples)
  const CAP = 400000, BX = new Float32Array(CAP * F), BA = new Uint8Array(CAP), BY = new Float32Array(CAP); let bN = 0, bI = 0;
  let newSamples = 0, rounds = 0, steps = 0, lossAcc = 0, lossN = 0, retAcc = 0, retN = 0;
  const t0 = Date.now(), minutes = () => (Date.now() - t0) / 60000;
  const E0 = +(process.env.ML_EPS0 || .15), E1 = +(process.env.ML_EPS1 || .03);
  const epsNow = () => Math.max(E1, E0 - (E0 - E1) * minutes() / (MIN * .7));
  const workers = [];
  const WARM = +(process.env.ML_WARM || 0), SNAP = +(process.env.ML_SNAP || 1), league = [];
  const share = () => { for (const w of workers) w.postMessage({W: {H: W.H, w1: W.w1, b1: W.b1, w2: W.w2, b2: W.b2, w3: W.w3, b3: W.b3}, eps: epsNow(), warm: minutes() < WARM}); };
  let lastSnap = Date.now();
  const snapshot = () => {   // keep a copy of the network as it is now, as a future opponent
    league.push({H: W.H, w1: W.w1.slice(), b1: W.b1.slice(), w2: W.w2.slice(), b2: W.b2.slice(), w3: W.w3.slice(), b3: W.b3.slice()});
    if (league.length > 10) league.shift();
    for (const w of workers) w.postMessage({league});
  };
  for (let i = 0; i < NW; i++) {
    const w = new Worker(__filename);
    w.on('message', m => {
      const k = m.a.length;
      for (let i = 0; i < k; i++) { BX.set(m.X.subarray(i * F, i * F + F), bI * F); BA[bI] = m.a[i]; BY[bI] = m.y[i]; bI = (bI + 1) % CAP; if (bN < CAP) bN++; retAcc += m.y[i]; retN++; }
      newSamples += k; rounds += m.rounds;
    });
    workers.push(w);
  }
  share();
  const B = 512, LR0 = +(process.env.ML_LR || 5e-4); let lr = LR0; const b1 = .9, b2 = .999; let tAdam = 0;
  const h1 = new Float32Array(H), h2 = new Float32Array(H), d2 = new Float32Array(H), d1 = new Float32Array(H);
  function stepOnce() {
    for (const k of KEYS) Gr[k].fill(0);
    let loss = 0;
    for (let s = 0; s < B; s++) {
      const j = Math.floor(Math.random() * bN), xo = j * F, a = BA[j], y = BY[j];
      for (let u = 0; u < H; u++) { let v = W.b1[u]; for (let i = 0; i < F; i++) v += BX[xo + i] * W.w1[i * H + u]; h1[u] = v > 0 ? v : 0; }
      for (let u = 0; u < H; u++) { let v = W.b2[u]; for (let i = 0; i < H; i++) v += h1[i] * W.w2[i * H + u]; h2[u] = v > 0 ? v : 0; }
      let q = W.b3[a]; for (let i = 0; i < H; i++) q += h2[i] * W.w3[i * A + a];
      const e = q - y; loss += e * e; const dq = 2 * e / B;
      Gr.b3[a] += dq;
      for (let i = 0; i < H; i++) { Gr.w3[i * A + a] += h2[i] * dq; d2[i] = h2[i] > 0 ? W.w3[i * A + a] * dq : 0; }
      for (let i = 0; i < H; i++) { let v = 0; const r = i * H; if (h1[i] > 0) { for (let u = 0; u < H; u++) { v += W.w2[r + u] * d2[u]; Gr.w2[r + u] += h1[i] * d2[u]; } } d1[i] = v; }
      for (let u = 0; u < H; u++) Gr.b2[u] += d2[u];
      for (let i = 0; i < F; i++) { const xi = BX[xo + i]; if (xi) { const r = i * H; for (let u = 0; u < H; u++) Gr.w1[r + u] += xi * d1[u]; } }
      for (let u = 0; u < H; u++) Gr.b1[u] += d1[u];
    }
    tAdam++;
    const c1 = 1 - Math.pow(b1, tAdam), c2 = 1 - Math.pow(b2, tAdam);
    for (const k of KEYS) { const w = W[k], g = Gr[k], m = M[k], v = V[k];
      for (let i = 0; i < w.length; i++) { m[i] = b1 * m[i] + (1 - b1) * g[i]; v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i]; w[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } }
    lossAcc += loss / B; lossN++; steps++;
  }
  const {saveW} = require('./engine');
  let lastShare = Date.now(), lastLog = Date.now(), lastSave = Date.now(), trained = 0;
  const tick = () => {
    const tEnd = Date.now() + 200;
    // about 2 passes over each new sample
    while (bN > 20000 && trained < newSamples * 2 && Date.now() < tEnd) { stepOnce(); trained += B; }
    if (minutes() > MIN * .75) lr = LR0 * .4;
    if (Date.now() - lastShare > 3000) { share(); lastShare = Date.now(); }
    if (minutes() >= WARM && Date.now() - lastSnap > SNAP * 60000) { snapshot(); lastSnap = Date.now(); }
    if (Date.now() - lastLog > 30000) {
      console.log(`${minutes().toFixed(1)} min | rounds ${rounds} | samples ${newSamples} | steps ${steps} | loss ${(lossAcc / Math.max(1, lossN)).toFixed(4)} | avg return ${(retAcc / Math.max(1, retN)).toFixed(3)} | eps ${epsNow().toFixed(3)}`);
      lossAcc = lossN = retAcc = retN = 0; lastLog = Date.now();
    }
    if (Date.now() - lastSave > 300000) { saveW(path.join(outdir, `w_${Math.round(minutes())}.json`), W, {steps, rounds}); lastSave = Date.now(); }
    if (minutes() >= MIN) { saveW(path.join(outdir, 'w_final.json'), W, {steps, rounds}); console.log('done', steps, 'steps', rounds, 'rounds'); workers.forEach(w => w.terminate()); return; }
    setImmediate(tick);
  };
  tick();
}
