// 생성된 문제(tools/out/*.json) + 영상 속 문제를 모아 docs/data/problems.json 을 만든다. 모든 정답을 두 규칙으로 다시 검산한다.
const fs = require('fs'), O = require('../docs/js/rules.js');
const R0 = {}, R1 = { ban33: true };
const P = s => O.parse(s), NM = m => O.name(m);
function boardFrom(moves) { const b = O.board(); moves.forEach((m, i) => { const [c, r] = P(m); b[O.key(c, r)] = i % 2 ? 2 : 1; }); return b; }
// 다시 검산: 공격 문제 = 가장 짧은 승리 깊이에서 이기는 첫 수 집합이 answers 와 같다(두 규칙) · 수비 문제 = 안전한 수 집합이 answers 와 같다
function minWin(b, a, opt) { for (let d = 1; d <= 4; d++) { const w = O.winningMoves(b, a, d, opt, d >= 4 ? 'vcf' : 'vct'); if (w.length) return w.map(x => NM(x.move)).sort().join(); } return ''; }
function verify(p) {
  const b = boardFrom(p.moves); const side = p.moves.length % 2 ? 2 : 1;
  if (side !== p.side) return '차례 어긋남';
  const want = p.answers.slice().sort().join();
  if (p.type === 'defend' || p.type === 'block') {
    const d = 3;
    for (const opt of [R0, R1]) { const s = O.safeDefenses(b, side, d, opt, 'vct').map(NM).sort().join(); if (s !== want) return '수비 답 다름 ' + s; }
    return '';
  }
  for (const opt of [R0, R1]) { const s = minWin(b, side, opt); if (s !== want) return '공격 답 다름 ' + s; }
  return '';
}
const VIDEO = [
  { id: 'E1-1', ep: 1, video: true, title: '네 알을 어느 쪽으로', type: 'open4', side: 1, depth: 3,
    moves: ['H8', 'F8', 'I8', 'G6', 'J8', 'G7', 'I5', 'G9'], answers: ['K8'], line: ['K8', 'pass', 'L8'] },
  { id: 'E1-2', ep: 1, video: true, title: '백돌 하나만 옮기면', type: 'block', side: 1, depth: 1,
    moves: ['H8', 'G5', 'I8', 'G6', 'J8', 'G7', 'I5', 'G9'], answers: ['G8'], line: ['G8'] },
  {"id": "E2-1", "ep": 2, "video": true, "title": "4-3 자리 찾기", "type": "fourthree", "side": 1, "depth": 5, "moves": ["H8", "F8", "I8", "J9", "J8", "I7", "K6", "L8", "K7", "H10"], "answers": ["K8"], "line": ["K8", "G8", "K5", "pass", "K4"]},   // 영상 2편 연습 문제(dugeun-theater topics/omok/problems2.js)
  {"id": "E2-2", "ep": 2, "video": true, "title": "띈 4로 만드는 4-3", "type": "fourthree", "side": 1, "depth": 5, "moves": ["H8", "H11", "H9", "G7", "H10", "J9", "F4", "E5", "G5", "K10"], "answers": ["H6"], "line": ["H6", "H7", "E3", "pass", "D2"]},   // 영상 2편 연습 문제(dugeun-theater topics/omok/problems2.js)
  {"id": "E2-3", "ep": 2, "video": true, "title": "가짜 4-3 함정", "type": "fourthree", "side": 1, "depth": 5, "moves": ["G8", "F8", "H8", "H10", "I8", "N4", "K7", "E10", "L6", "K10", "L9", "D6", "M10", "I5"], "answers": ["K8"], "line": ["K8", "J8", "J7", "pass", "I6"]},   // 영상 2편 연습 문제(dugeun-theater topics/omok/problems2.js)
  {"id": "E3-1", "ep": 3, "video": true, "title": "막으며 4를 만들었다면", "type": "open4", "side": 1, "depth": 3, "moves": ["E8", "D8", "F8", "J7", "G8", "K6", "H6", "L5", "H7", "I7", "M4", "I9", "H8", "I8"], "answers": ["H9"], "line": ["H9", "pass", "H5"]},   // 영상 3편 연습 문제(dugeun-theater topics/omok/problems3.js)
  {"id": "E4-1", "ep": 4, "video": true, "title": "5수 끝내기", "type": "vcf", "side": 1, "depth": 5, "moves": ["G7", "H8", "H9", "G8", "J8", "E8", "F8", "H6", "F7", "H7", "F9", "F10", "G9", "E9", "E7", "D6", "C7", "D7", "I9", "J9"], "answers": ["H10"], "line": ["H10", "I11", "K7", "pass", "L6"]},   // 영상 4편 연습 문제(dugeun-theater topics/omok/problems4.js)
  {"id": "E4-2", "ep": 4, "video": true, "title": "7수 끝내기", "type": "vcf", "side": 1, "depth": 7, "moves": ["G7", "H8", "H9", "G8", "J8", "E8", "F8", "H6", "F7", "H7", "F9", "F10", "G9", "E9", "E7", "D6", "C7", "D7"], "answers": ["H10", "I9"], "line": ["H10", "I11", "I9", "J9", "K7", "pass", "L6"]},   // 영상 4편 연습 문제(dugeun-theater topics/omok/problems4.js)
  {"id": "E4-3", "ep": 4, "video": true, "title": "순서가 승부", "type": "vcf", "side": 1, "depth": 5, "moves": ["I6", "J9", "H7", "K11", "H6", "H5", "I7", "I8", "G6", "F6", "G7", "J7", "G5", "J8", "E3", "F4", "G3", "G4"], "answers": ["G8"], "line": ["G8", "G9", "J5", "pass", "K4"]},   // 영상 4편 연습 문제(dugeun-theater topics/omok/problems4.js)
  {"id": "E5-1", "ep": 5, "video": true, "title": "졸업 문제", "type": "vcf", "side": 1, "depth": 7, "moves": ["F8", "E8", "G8", "I9", "H8", "I10", "J7", "I11", "K6", "G10", "H10", "M4"], "answers": ["I8"], "line": ["I8", "J8", "H9", "L5", "H7", "pass", "H6"]},   // 영상 5편 연습 문제(dugeun-theater topics/omok/problems5.js)
];
let gen = [];
for (const f of fs.readdirSync(__dirname + '/out')) { const t = fs.readFileSync(__dirname + '/out/' + f, 'utf8'); if (t) gen = gen.concat(JSON.parse(t)); }
// 중복 제거(같은 돌 배치), 돌이 적은 판 먼저
const seen = new Set(); gen = gen.filter(p => { const k = p.type + ':' + p.moves.slice().sort().join(); if (seen.has(k)) return false; seen.add(k); return true; });
gen.sort((a, b) => a.moves.length - b.moves.length);
const lvOf = p => (p.type === 'five' || p.type === 'block') ? 1 : (p.type === 'open4' || (p.type === 'defend' && p.depth <= 3)) ? 2 : (p.type === 'fourthree' && p.depth <= 5) ? 3 : (p.type === 'defend' || p.type === 'three') ? 4 : 5;
const CAP = { 1: 24, 2: 30, 3: 30, 4: 24, 5: 24 };
const out = [], cnt = {}, bad = [];
for (const p of gen) {
  const lv = lvOf(p); if ((cnt[lv] || 0) >= CAP[lv]) continue;
  if (p.moves.length > 34) continue;
  const v = verify(p); if (v) { bad.push(v); continue; }
  cnt[lv] = (cnt[lv] || 0) + 1;
  out.push({ id: `L${lv}-${String(cnt[lv]).padStart(2, '0')}`, type: p.type, side: p.side, depth: p.depth, moves: p.moves, answers: p.answers, line: p.line });
}
for (const v of VIDEO) { const e = verify(v); if (e) throw new Error(v.id + ' ' + e); }
// 편에 묶기: 1편 = 열린 4 · 다섯 · 막기, 2편 = 4-3, 3편 = 급소 막기, 4편 = 연속 4 · 3과 4
const EP = { 1: ['open4', 'five', 'block'], 2: ['fourthree'], 3: ['defend'], 4: ['vcf', 'three'] };
for (const [ep, types] of Object.entries(EP)) out.filter(p => types.includes(p.type)).slice(0, 8).forEach(p => p.ep = +ep);
// 5편(판 짜기 + 졸업) = 아직 편이 없는 5단계 문제 가운데 긴 수읽기 8개
out.filter(p => !p.ep && p.id.startsWith('L5-')).slice(-8).forEach(p => p.ep = 5);
const all = VIDEO.concat(out);
fs.writeFileSync(__dirname + '/../docs/data/problems.json', JSON.stringify(all));
console.log('문제', all.length, '단계별', cnt, '검산 탈락', bad.length, bad.slice(0, 3));
const t = {}; out.forEach(p => t[p.type + '/' + p.depth] = (t[p.type + '/' + p.depth] || 0) + 1); console.log(t);
