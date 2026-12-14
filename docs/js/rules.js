// ===== 「두근두근 오목」 판정 · 수읽기 엔진 (2026-12-14) =====
// 브라우저(window.OMOK) · node(require) 양쪽에서 읽힌다. 화면 · 대사 · 퀴즈의 정답은 모두 이 파일의 계산을 쓴다.
// 판 15×15, 좌표 [열 c, 행 r] (0부터, 화면 표기는 열 A~O · 행 1~15, 아래가 1).
// 규칙 옵션 { ban33: true }  — 한국에서 흔한 오목(흑 · 백 모두 열린 3 두 개를 한 번에 만드는 수 금지).
// 연습 문제는 ban33 이 켜졌을 때와 꺼졌을 때(자유 오목) 답이 같은지 check_problems.js 가 확인한다.
(function (root) {
  const N = 15;
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const COLS = 'ABCDEFGHIJKLMNO';
  const key = (c, r) => r * N + c;
  const inb = (c, r) => c >= 0 && r >= 0 && c < N && r < N;
  const name = ([c, r]) => COLS[c] + (r + 1);
  const parse = s => [COLS.indexOf(s[0].toUpperCase()), parseInt(s.slice(1), 10) - 1];

  // 판: Int8Array(225), 0 빈칸 · 1 흑 · 2 백
  function board(black = [], white = []) {
    const b = new Int8Array(N * N);
    black.forEach(p => { const [c, r] = typeof p === 'string' ? parse(p) : p; b[key(c, r)] = 1; });
    white.forEach(p => { const [c, r] = typeof p === 'string' ? parse(p) : p; b[key(c, r)] = 2; });
    return b;
  }
  const at = (b, c, r) => inb(c, r) ? b[key(c, r)] : -1;   // -1 = 판 밖(벽)

  // (c,r)을 지나는 한 방향으로 같은 색이 몇 개 이어지나(자기 포함, 그 칸에 p가 있다고 보고)
  function runLen(b, c, r, dc, dr, p) {
    let n = 1;
    for (let k = 1; at(b, c + dc * k, r + dr * k) === p; k++) n++;
    for (let k = 1; at(b, c - dc * k, r - dr * k) === p; k++) n++;
    return n;
  }
  // p가 (c,r)에 두면 다섯(정확히 5)이 되는가. 장목(6 이상)은 exact=true 일 때 다섯이 아님
  function makesFive(b, c, r, p, exact = false) {
    if (b[key(c, r)] !== 0) return false;
    for (const [dc, dr] of DIRS) { const n = runLen(b, c, r, dc, dr, p); if (exact ? n === 5 : n >= 5) return true; }
    return false;
  }
  function isFiveAt(b, c, r) {      // 이미 놓인 돌이 다섯을 이루는가
    const p = b[key(c, r)]; if (!p) return false;
    for (const [dc, dr] of DIRS) if (runLen(b, c, r, dc, dr, p) >= 5) return true;
    return false;
  }
  // 한 방향 줄 위에서 p가 다섯을 만들 수 있는 빈칸(= '4'의 급소). 돌 (c,r)은 이미 놓였다고 봄
  function winCellsDir(b, c, r, dc, dr, p) {
    const out = [];
    for (let k = -4; k <= 4; k++) {
      const x = c + dc * k, y = r + dr * k;
      if (!inb(x, y) || b[key(x, y)] !== 0) continue;
      b[key(x, y)] = p; const f = runLen(b, x, y, dc, dr, p) >= 5; b[key(x, y)] = 0;
      if (f) out.push([x, y]);
    }
    return out;
  }
  // 놓인 돌 (c,r) 기준, 방향마다 모양: 'five' | 'open4'(급소 2곳 이상) | 'four'(급소 1곳) | 'three'(한 수로 열린 4) | null
  function shapeDir(b, c, r, dc, dr, p) {
    if (runLen(b, c, r, dc, dr, p) >= 5) return { kind: 'five' };
    const w = winCellsDir(b, c, r, dc, dr, p);
    if (w.length >= 2) return { kind: 'open4', cells: w };
    if (w.length === 1) return { kind: 'four', cells: w };
    // 열린 3: 이 줄 위 빈칸 하나에 두면 같은 줄에서 열린 4(급소 2곳)가 되는 칸들
    const make = [];
    for (let k = -4; k <= 4; k++) {
      const x = c + dc * k, y = r + dr * k;
      if (!inb(x, y) || b[key(x, y)] !== 0) continue;
      b[key(x, y)] = p;
      const ww = winCellsDir(b, x, y, dc, dr, p);
      b[key(x, y)] = 0;
      if (ww.length >= 2) make.push([x, y]);
    }
    if (make.length) return { kind: 'three', cells: make };
    return null;
  }
  // p가 (c,r)에 둘 때 생기는 모양 전부(두어 보고 되돌림)
  function shapesIfPlay(b, c, r, p) {
    if (b[key(c, r)] !== 0) return null;
    b[key(c, r)] = p;
    const s = DIRS.map(([dc, dr]) => shapeDir(b, c, r, dc, dr, p));
    b[key(c, r)] = 0;
    const cnt = k => s.filter(x => x && x.kind === k).length;
    return { dirs: s, five: cnt('five'), open4: cnt('open4'), four: cnt('four'), three: cnt('three') };
  }
  // 금수(ban33): 열린 3을 두 줄 이상 한꺼번에 만드는 수(다섯이 되면 예외)
  function forbidden(b, c, r, p, opt) {
    if (!opt || !opt.ban33) return false;
    const s = shapesIfPlay(b, c, r, p);
    return s && !s.five && s.three >= 2;
  }

  // 수 후보: 이미 놓인 돌에서 d칸 안의 빈칸
  function near(b, d = 2) {
    const out = [], seen = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) if (b[i]) {
      const c = i % N, r = (i / N) | 0;
      for (let y = r - d; y <= r + d; y++) for (let x = c - d; x <= c + d; x++) {
        if (!inb(x, y)) continue; const k = key(x, y);
        if (!b[k] && !seen[k]) { seen[k] = 1; out.push([x, y]); }
      }
    }
    return out;
  }
  // p가 지금 한 수로 다섯을 만드는 빈칸들(다섯 자리는 늘 돌 옆이므로 1칸 이웃만 본다)
  function fiveCells(b, p) { return near(b, 1).filter(([c, r]) => makesFive(b, c, r, p)); }
  // p가 한 수로 열린 4 또는 다섯을 만드는 빈칸들 = 지금 p에게 있는 '열린 3 이상의 위협'의 급소
  function bigCells(b, p, opt) {
    return near(b, 1).filter(([c, r]) => { if (forbidden(b, c, r, p, opt)) return false; const s = shapesIfPlay(b, c, r, p); return s.five || s.open4; });
  }

  // ---------- 수읽기 ----------
  // 공격자 a 가 '4로만'(vcf) 또는 '4와 열린 3으로'(vct) 이길 수 있는가. depth = 공격자의 남은 수.
  // 수비자 응수: 공격자의 4 → 그 급소만(수비자가 거기서 다섯이 되면 공격 실패).
  //              공격자의 열린 3 → 둔 뒤 공격자에게 '열린 4 · 다섯 자리'가 하나도 남지 않는 모든 칸 + 수비자 자신의 4.
  // 반환: 수순 배열(흑백 번갈아, 마지막은 공격자의 다섯) 또는 null. 수비자는 가장 오래 버티는 길을 고른다.
  function makeSolver(b, a, opt = {}, mode = 'vct') {
    const d = 3 - a, memo = new Map();
    const zob = new Map(); let h = 0;
    for (let i = 0; i < N * N; i++) if (b[i]) h ^= Z(i, b[i]);
    function Z(i, p) { let x = (i * 2654435761 + p * 40503) >>> 0; x ^= x >>> 13; x = Math.imul(x, 1274126177) >>> 0; return x ^ (x >>> 16); }
    function put(c, r, p) { const k = key(c, r); b[k] = p; h ^= Z(k, p); }
    function take(c, r, p) { const k = key(c, r); b[k] = 0; h ^= Z(k, p); }
    function attack(dep) {
      const mf = fiveCells(b, a).filter(([c, r]) => !forbidden(b, c, r, a, opt));
      if (mf.length) return [mf[0]];
      if (dep <= 0) return null;
      const df = fiveCells(b, d);
      if (df.length >= 2) return null;
      const mk = h + ':' + dep;
      if (memo.has(mk)) return memo.get(mk);
      let res = null;
      const cand = df.length ? df : near(b, 2);
      for (const [c, r] of cand) {
        if (forbidden(b, c, r, a, opt)) continue;
        const s = shapesIfPlay(b, c, r, a);
        const four = s.four + s.open4 > 0, three = s.three > 0;
        if (mode === 'vcf' ? !four : !(four || three)) continue;
        put(c, r, a);
        const line = defend(dep);
        take(c, r, a);
        if (line) { res = [[c, r]].concat(line); break; }
      }
      memo.set(mk, res);
      return res;
    }
    function replies() {
      if (fiveCells(b, d).length) return null;                 // 수비자가 바로 이김
      const af = fiveCells(b, a);
      if (af.length >= 2) return [];                             // 막을 수 없음
      if (af.length === 1) return forbidden(b, af[0][0], af[0][1], d, opt) ? [] : af;
      const big = bigCells(b, a, opt);
      if (!big.length) return 'none';                            // 위협이 아님 → 공격 실패
      const seen = new Set(), out = [];
      const tryCell = (c, r) => {
        const k = key(c, r); if (seen.has(k) || b[k] || !inb(c, r)) return; seen.add(k);
        if (forbidden(b, c, r, d, opt)) return;
        const sd = shapesIfPlay(b, c, r, d);
        put(c, r, d);
        const ok = sd.four || sd.open4 || sd.five || !bigCells(b, a, opt).length;
        take(c, r, d);
        if (ok) out.push([c, r]);
      };
      big.forEach(([c, r]) => { for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (inb(x, y)) tryCell(x, y); });
      near(b, 1).forEach(([c, r]) => { const sd = shapesIfPlay(b, c, r, d); if (sd.four || sd.open4) tryCell(c, r); });
      return out;
    }
    function defend(dep) {
      const rs = replies();
      if (rs === null || rs === 'none') return null;
      if (!rs.length) { const f = fiveCells(b, a)[0]; return f ? [['pass'], f] : [['pass']]; }
      let longest = null;
      for (const [c, r] of rs) {
        put(c, r, d);
        const line = attack(dep - 1);
        take(c, r, d);
        if (!line) return null;
        const full = [[c, r]].concat(line);
        if (!longest || full.length > longest.length) longest = full;
      }
      return longest;
    }
    return { attack, defend, put, take };
  }
  function solve(b, a, depth, opt, mode = 'vct') { return makeSolver(b, a, opt, mode).attack(depth); }
  // 한 수 m(공격자 a)를 둔 뒤 depth 수 안에(m 포함) 이기는가 → 수순 또는 null
  function winsAfter(b, m, a, depth, opt, mode = 'vct') {
    const [c, r] = m; if (b[key(c, r)] || forbidden(b, c, r, a, opt)) return null;
    if (makesFive(b, c, r, a)) return [m];
    const S = makeSolver(b, a, opt, mode);
    S.put(c, r, a); const line = S.defend(depth); S.take(c, r, a);
    return line ? [m].concat(line) : null;
  }
  // 이기는 첫 수 전부
  function winningMoves(b, a, depth, opt, mode = 'vct') {
    const out = [];
    for (const m of near(b, 2)) { const line = winsAfter(b, m, a, depth, opt, mode); if (line) out.push({ move: m, line }); }
    return out;
  }
  // 수비 문제: d가 둘 곳 가운데, 두고 나서 공격자 a가 depth 수 안에 못 이기는 칸들
  function safeDefenses(b, d, depth, opt, mode = 'vct') {
    const a = 3 - d, out = [];
    for (const [c, r] of near(b, 2)) {
      if (forbidden(b, c, r, d, opt)) continue;
      if (makesFive(b, c, r, d)) { out.push([c, r]); continue; }
      b[key(c, r)] = d;
      const win = solve(b, a, depth, opt, mode);
      b[key(c, r)] = 0;
      if (!win) out.push([c, r]);
    }
    return out;
  }

  // 판의 위협 목록(그림용): p의 돌들이 이루는 열린 3 · 4 · 열린 4 — 줄마다 한 번씩
  function threats(b, p) {
    const out = [], seen = new Set();
    for (let i = 0; i < N * N; i++) if (b[i] === p) {
      const c = i % N, r = (i / N) | 0;
      DIRS.forEach(([dc, dr], di) => {
        const s = shapeDir(b, c, r, dc, dr, p); if (!s) return;
        // 같은 줄의 같은 모양은 한 번만: 줄 위 돌들의 집합으로 키
        const stones = [];
        for (let k = -4; k <= 4; k++) { const x = c + dc * k, y = r + dr * k; if (at(b, x, y) === p) stones.push(key(x, y)); }
        const sk = di + ':' + s.kind + ':' + (s.cells || []).map(q => key(q[0], q[1])).sort().join(',');
        if (seen.has(sk)) return; seen.add(sk);
        out.push({ kind: s.kind, dir: [dc, dr], cells: s.cells || [], from: [c, r] });
      });
    }
    return out;
  }

  const OMOK = { N, COLS, DIRS, key, inb, name, parse, board, at, makesFive, isFiveAt, shapesIfPlay, shapeDir, forbidden,
    fiveCells, near, solve, winsAfter, winningMoves, safeDefenses, threats };
  if (typeof window !== 'undefined') window.OMOK = OMOK; else module.exports = OMOK;
})(typeof window !== 'undefined' ? window : globalThis);
