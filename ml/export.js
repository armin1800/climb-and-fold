/* Pack trained weights for the game page: each weight matrix becomes 8-bit
   integers with one scale per output unit (biases stay exact), base64 encoded.
   Checks that the packed network picks the same move as the original.
   Usage: node export.js <weights.json> <out-snippet.js> <out-weights-q.json> */
const fs = require('fs');
const {G, playRound, loadW} = require('./engine');
const [, , inF, outJs, outQ] = process.argv;
const W = loadW(inF), H = W.H, F = W.w1.length / H, A = G.ML_A;   // F: the network's own number of inputs
function quant(w, rows, cols) {
  const s = new Float32Array(cols), q = new Int8Array(rows * cols);
  for (let j = 0; j < cols; j++) { let m = 0; for (let i = 0; i < rows; i++) m = Math.max(m, Math.abs(w[i * cols + j])); s[j] = m / 127 || 1; }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) q[i * cols + j] = Math.round(w[i * cols + j] / s[j]);
  return {s, q};
}
const L1 = quant(W.w1, F, H), L2 = quant(W.w2, H, H), L3 = quant(W.w3, H, A);
const b64 = q => Buffer.from(q.buffer, q.byteOffset, q.byteLength).toString('base64');
const r6 = a => Array.from(a, v => +v.toPrecision(5));
const pack = {H, q1: b64(L1.q), s1: r6(L1.s), b1: r6(W.b1), q2: b64(L2.q), s2: r6(L2.s), b2: r6(W.b2), q3: b64(L3.q), s3: r6(L3.s), b3: r6(W.b3)};
// the same decoder the page uses
const DECODE = `function mlUnpack(p){const dq=(b,s,cols)=>{const r=atob(b),w=new Float32Array(r.length);for(let i=0;i<r.length;i++){let v=r.charCodeAt(i);if(v>127)v-=256;w[i]=v*s[i%cols]}return w};
  return{H:p.H,w1:dq(p.q1,p.s1,p.H),b1:Float32Array.from(p.b1),w2:dq(p.q2,p.s2,p.H),b2:Float32Array.from(p.b2),w3:dq(p.q3,p.s3,ML_A),b3:Float32Array.from(p.b3)}}`;
const mlUnpack = new Function('atob', 'ML_A', DECODE + '\nreturn mlUnpack;')(s => Buffer.from(s, 'base64').toString('latin1'), A);
const Wq = mlUnpack(pack);
// agreement on positions from real rounds
const rec = []; let rounds = 0;
const opps = ['always', 't8', 'watch', 'counterOwn', 'counterRel'];
while (rec.length < 40000) { const n = 2 + (rounds % 3), kinds = Array.from({length: n}, (_, i) => i ? opps[(rounds + i) % opps.length] : 'ml');
  playRound(kinds, kinds.map(() => Math.floor(Math.random() * 40)), rounds % n, W, 0.05, rec); rounds++; }
let same = 0, real = 0, regret = 0;
for (const r of rec) {
  const q1 = G.mlForward(W, r.x), q2 = G.mlForward(Wq, r.x);
  // legal moves are encoded in the features: [play same, play next, draw] at offsets 16,17,18; fold always
  const ok = [r.x[16] > 0, r.x[17] > 0, r.x[18] > 0, true];
  const best = q => { let a = -1, b = -1e9; for (let i = 0; i < 4; i++) if (ok[i] && q[i] > b) { b = q[i]; a = i; } return a; };
  if (ok.filter(Boolean).length > 1) { real++; const a1 = best(q1), a2 = best(q2); if (a1 === a2) same++; else regret += q1[a1] - q1[a2]; }
}
console.log(`packed network picks the same move in ${(100 * same / real).toFixed(2)}% of ${real} positions with a choice; expected cost of the differences: ${(10 * regret / real).toFixed(4)} points per decision`);
fs.writeFileSync(outQ, JSON.stringify(Object.assign({H}, Object.fromEntries(['w1', 'b1', 'w2', 'b2', 'w3', 'b3'].map(k => [k, Array.from(Wq[k])])))));
fs.writeFileSync(outJs, `${DECODE}\nconst ML_W=mlUnpack(${JSON.stringify(pack)});\n`);
console.log('snippet', outJs, (fs.statSync(outJs).size / 1024).toFixed(1), 'KB');
