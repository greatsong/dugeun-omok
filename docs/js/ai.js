// ===== 두근두근 오목 — 컴퓨터 상대(엔진) =====
// 브라우저(window.OMOKAI) · node(require) 양쪽. 판정 · 수읽기는 rules.js(OMOK)를 쓴다.
// level: 1 입문(다섯 · 막기만 보고 나머지는 흔들림) · 2 보통(모양 점수) · 3 고수(연속 4 수읽기 + 상대 수 한 번 더 봄)
(function (root) {
  const O = typeof window !== 'undefined' ? window.OMOK : require('./rules.js');
  const { N, key, near, shapesIfPlay, makesFive, forbidden, fiveCells, solve } = O;

  // 한 칸의 모양 점수(p가 둘 때)
  function shapeScore(s) {
    if (!s) return 0;
    if (s.five) return 1e7;
    let v = 0;
    if (s.open4) v += 2e5;
    const fours = s.four + s.open4, threes = s.three;
    if (fours >= 2) v += 1.5e5;            // 4-4
    if (fours >= 1 && threes >= 1) v += 1e5; // 4-3
    if (threes >= 2) v += 4e4;             // 3-3
    v += s.four * 3000 + threes * 2500;
    return v;
  }
  // 열린 2 같은 약한 모양: 같은 줄 2칸 안 자기 돌 수
  function soft(b, c, r, p) {
    let v = 0;
    for (const [dc, dr] of O.DIRS) for (let k = -2; k <= 2; k++) if (k) {
      const x = c + dc * k, y = r + dr * k; if (!O.inb(x, y)) continue;
      const q = b[key(x, y)]; if (q === p) v += 30 / Math.abs(k); else if (q && q !== p) v -= 8;
    }
    return v + (7 - Math.max(Math.abs(c - 7), Math.abs(r - 7)));  // 가운데 조금 선호
  }
  function evalMove(b, c, r, me, opt) {
    const op = 3 - me;
    if (forbidden(b, c, r, me, opt)) return -1e9;
    const atk = shapeScore(shapesIfPlay(b, c, r, me));
    const def = forbidden(b, c, r, op, opt) ? 0 : shapeScore(shapesIfPlay(b, c, r, op));
    return atk * 1.1 + def * 0.9 + soft(b, c, r, me) + soft(b, c, r, op) * 0.5;
  }
  function candidates(b, me, opt, k = 12) {
    const cs = near(b, 2).map(([c, r]) => ({ c, r, v: evalMove(b, c, r, me, opt) })).filter(x => x.v > -1e8);
    cs.sort((x, y) => y.v - x.v);
    return cs.slice(0, k);
  }
  function first(b) { let n = 0; for (let i = 0; i < N * N; i++) if (b[i]) n++; return n === 0; }

  function pick(b, me, level = 2, opt = {}, rnd = Math.random) {
    if (first(b)) return [7, 7];
    const op = 3 - me;
    const myFive = fiveCells(b, me).filter(([c, r]) => !forbidden(b, c, r, me, opt));
    if (myFive.length) return myFive[0];
    const opFive = fiveCells(b, op);
    if (opFive.length) { const ok = opFive.filter(([c, r]) => !forbidden(b, c, r, me, opt)); if (ok.length) return ok[0]; }
    if (level >= 3) {
      const w = solve(b.slice(), me, 6, opt, 'vcf');       // 내가 연속 4로 이기면 그 길
      if (w && w[0][0] !== 'pass') return w[0];
    }
    if (level >= 4) {
      const w = solve(b.slice(), me, 3, opt, 'vct');       // 열린 3까지 섞어 3수 안에 이기는 길
      if (w && w[0][0] !== 'pass') return w[0];
      const th = solve(b.slice(), op, 2, opt, 'vct');      // 상대가 3수 안에 이기는 길이 있으면 막는 수 가운데 고름
      if (th) {
        const cs = candidates(b, me, opt, 10); let best = null;
        for (const x of cs) {
          b[key(x.c, x.r)] = me;
          const still = makesFive(b, x.c, x.r, me) ? null : solve(b.slice(), op, 2, opt, 'vct');
          b[key(x.c, x.r)] = 0;
          if (!still && (!best || x.v > best.v)) best = x;
        }
        if (best) return [best.c, best.r];
      }
    }
    const cs = candidates(b, me, opt, level >= 3 ? 10 : 12);
    if (level >= 4) level = 3;
    if (!cs.length) { const n = near(b, 1)[0]; return n || [7, 7]; }
    if (level === 1) {                                    // 입문: 위 셋 중 흔들어 고름, 큰 위협은 가끔 놓침
      const top = cs.slice(0, 4); const i = Math.floor(rnd() * top.length);
      return [top[i].c, top[i].r];
    }
    if (level === 2) { const top = cs.filter(x => x.v >= cs[0].v * 0.92).slice(0, 3); const t = top[Math.floor(rnd() * top.length)]; return [t.c, t.r]; }
    // 고수: 후보마다 상대가 연속 4로 이길 수 있는지 보고 걸러 냄 + 상대 최선 응수 점수를 뺌
    let best = null;
    for (const x of cs) {
      b[key(x.c, x.r)] = me;
      let v = x.v;
      if (makesFive(b, x.c, x.r, me)) v = 1e9;
      else {
        const threat = solve(b.slice(), op, 5, opt, 'vcf');
        if (threat) v -= 5e6;
        const reply = candidates(b, op, opt, 4)[0];
        if (reply) v -= reply.v * 0.35;
      }
      b[key(x.c, x.r)] = 0;
      if (!best || v > best.v) best = { c: x.c, r: x.r, v };
    }
    return [best.c, best.r];
  }
  // 이긴 사람 확인(마지막 수 기준) — 자유 오목: 다섯 이상
  function winnerAfter(b, c, r) { return O.isFiveAt(b, c, r) ? b[key(c, r)] : 0; }
  const OMOKAI = { pick, candidates, evalMove, winnerAfter };
  if (typeof window !== 'undefined') window.OMOKAI = OMOKAI; else module.exports = OMOKAI;
})(typeof window !== 'undefined' ? window : globalThis);
