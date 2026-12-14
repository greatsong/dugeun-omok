// 연습 문제 만들기: 엔진끼리 둔 판에서 '이기는 첫 수가 딱 하나'(공격) 또는 '살아남는 수가 딱 하나'(수비)인 국면을 뽑는다.
// 두 규칙(자유 오목 · 쌍삼 금지)에서 답이 같은 것만. node tools/gen_problems.js <판 수> <씨앗> > out.json
const O = require('../docs/js/rules.js'), A = require('../docs/js/ai.js');
const R0 = {}, R1 = { ban33: true };
const [GAMES = 40, SEED = 1] = process.argv.slice(2).map(Number);
let s = SEED * 7919; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const keyOf = m => O.name(m);
function minWin(b, a, opt, maxD) {          // 가장 짧은 승리 깊이(공격자 수)와 그 깊이의 이기는 첫 수들. 4수(7수 읽기)는 연속 4만
  for (let d = 1; d <= maxD; d++) {
    const w = O.winningMoves(b, a, d, opt, d >= 4 ? 'vcf' : 'vct');
    if (w.length) return { d, w };
  }
  return null;
}
function classify(b, a, line) {
  const first = line[0]; const sh = O.shapesIfPlay(b, first[0], first[1], a);
  if (line.length === 1) return 'five';
  if (sh.open4) return 'open4';
  if (sh.four + sh.open4 >= 1 && sh.three >= 1) return 'fourthree';
  if (sh.four + sh.open4 >= 2) return 'fourfour';
  if (sh.four) return 'vcf';
  return 'three';                             // 열린 3으로 시작하는 공격(VCT)
}
const out = [], seen = new Set();
function boardOf(moves) { const b = O.board(); moves.forEach(([c, r], i) => { b[O.key(c, r)] = i % 2 ? 2 : 1; }); return b; }
function tryAttack(moves) {
  const b = boardOf(moves), p = moves.length % 2 ? 2 : 1, op = 3 - p;
  if (O.fiveCells(b, op).length) return;                       // 상대 다섯 자리가 있으면 막기 문제(아래)에서
  const a = minWin(b, p, R0, 4); if (!a || a.d < 1) return;
  const a1 = minWin(b, p, R1, 4); if (!a1 || a1.d !== a.d) return;
  const k0 = a.w.map(x => keyOf(x.move)).sort().join(','), k1 = a1.w.map(x => keyOf(x.move)).sort().join(',');
  if (k0 !== k1 || a.w.length > 2) return;                     // 정답 집합이 두 규칙에서 같고 1~2개
  if (a.d === 1 && rnd() > 0.25) return;                       // 1수(다섯 만들기)는 조금만
  const sig = 'A' + moves.map(keyOf).sort().join(','); if (seen.has(sig)) return; seen.add(sig);
  const w = a.w[0];
  out.push({ type: classify(b, p, w.line), side: p, depth: w.line.length, moves: moves.map(keyOf), answers: a.w.map(x => keyOf(x.move)),
             line: w.line.map(m => m[0] === 'pass' ? 'pass' : keyOf(m)) });
}
function tryDefend(moves) {
  const b = boardOf(moves), p = moves.length % 2 ? 2 : 1, op = 3 - p;
  if (O.fiveCells(b, p).length) return;                        // 내가 바로 이기면 수비 문제가 아님
  const of = O.fiveCells(b, op);
  if (of.length === 1 && rnd() > 0.3) return;                  // 다섯 자리 하나 막기는 조금만
  const threat = O.solve(b.slice(), op, 3, R0, 'vct'); if (!threat) return;
  const s0 = O.safeDefenses(b, p, 3, R0, 'vct'); if (!s0.length || s0.length > 2) return;
  const s1 = O.safeDefenses(b, p, 3, R1, 'vct');
  if (s0.map(keyOf).sort().join() !== s1.map(keyOf).sort().join()) return;
  const sig = 'D' + moves.map(keyOf).sort().join(','); if (seen.has(sig)) return; seen.add(sig);
  out.push({ type: of.length ? 'block' : 'defend', side: p, depth: threat.length, moves: moves.map(keyOf), answers: s0.map(keyOf),
             line: threat.map(m => m[0] === 'pass' ? 'pass' : keyOf(m)) });
}
for (let g = 0; g < GAMES; g++) {
  const b = O.board(), moves = [];
  const k0 = 3 + Math.floor(rnd() * 4);
  for (let i = 0; i < k0; i++) {
    let c, r; do { c = 4 + Math.floor(rnd() * 7); r = 4 + Math.floor(rnd() * 7); } while (b[O.key(c, r)]);
    b[O.key(c, r)] = i % 2 ? 2 : 1; moves.push([c, r]);
  }
  const strong = 2 + Math.floor(rnd() * 2), weak = 1 + Math.floor(rnd() * 2), sb = rnd() < 0.5;
  const lvB = sb ? strong : weak, lvW = sb ? weak : strong;
  let won = 0;
  for (let n = moves.length; n < 44; n++) {
    const p = n % 2 ? 2 : 1;
    const [c, r] = A.pick(b, p, p === 1 ? lvB : lvW, {}, rnd);
    b[O.key(c, r)] = p; moves.push([c, r]);
    if (A.winnerAfter(b, c, r)) { won = p; break; }
  }
  if (!won) continue;
  const L = moves.length;                                        // 마지막 수가 승자의 다섯
  for (let back = 1; back <= 9 && L - back >= 8; back += 2) tryAttack(moves.slice(0, L - back));      // 승자 차례
  for (let back = 2; back <= 8 && L - back >= 8; back += 2) tryDefend(moves.slice(0, L - back));      // 진 쪽 차례
}
process.stdout.write(JSON.stringify(out));
