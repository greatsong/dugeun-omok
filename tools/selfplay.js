// 엔진끼리 대국 — 난이도 사이 강약 확인
const O = require('../docs/js/rules.js'), A = require('../docs/js/ai.js');
function game(lb, lw, seed) {
  let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const b = O.board(); let p = 1;
  for (let n = 0; n < 225; n++) {
    const t = Date.now(); const [c, r] = A.pick(b, p, p === 1 ? lb : lw, {}, rnd);
    if (b[O.key(c, r)]) throw new Error('bad move');
    b[O.key(c, r)] = p;
    if (A.winnerAfter(b, c, r)) return { w: p, n: n + 1 };
    p = 3 - p;
  }
  return { w: 0, n: 225 };
}
const [lb, lw, k] = process.argv.slice(2).map(Number);
let res = { 1: 0, 2: 0, 0: 0 }, moves = 0; const t = Date.now();
for (let i = 0; i < k; i++) { const g = game(lb, lw, 1000 + i); res[g.w]++; moves += g.n; }
console.log(`흑 L${lb} vs 백 L${lw}: 흑 ${res[1]} 백 ${res[2]} 무 ${res[0]} · 평균 ${(moves / k).toFixed(0)}수 · 한 수 ${((Date.now() - t) / moves).toFixed(1)}ms`);
