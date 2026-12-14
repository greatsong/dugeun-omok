// ===== 두근두근 오목 웹앱 =====
// 화면 넷: 영상 따라가기 · 수읽기 도장 · 컴퓨터와 한 판 · AI 대결 · 내 기록. 서버 없음, 기록은 localStorage.
(() => {
  const O = window.OMOK, AI = window.OMOKAI, N = O.N;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const view = $('#view');
  const DATA = { problems: [], episodes: [], arena: null };
  const KEY = 'dgomok.v1';
  const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  store.solved = store.solved || {}; store.games = store.games || [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };

  const LEVELS = [
    { id: 1, name: '1단계 · 발견', what: '한 수로 끝나는 자리 — 내 다섯, 상대 다섯 막기' },
    { id: 2, name: '2단계 · 예상', what: '3수 — 열린 4 만들기, 상대 열린 3 막기' },
    { id: 3, name: '3단계 · 교차', what: '5수 — 4-3으로 두 곳을 한꺼번에' },
    { id: 4, name: '4단계 · 반격', what: '상대의 긴 공격을 미리 끊기, 열린 3을 섞은 공격' },
    { id: 5, name: '5단계 · 추적', what: '연속 4로 5~9수 끝까지 읽기' },
  ];
  const TYPE_ASK = {
    five: n => '한 수로 다섯을 만드세요.',
    block: n => '상대가 다음 차례에 다섯을 만들어요. 어디를 막을까요?',
    open4: n => `${n}수 안에 이기세요. (내가 두고 → 상대가 막고 → 내가 다섯)`,
    fourthree: n => `${n}수 안에 이기세요. 한 수로 두 줄을 동시에!`,
    vcf: n => `${n}수 안에 이기세요. 상대가 꼭 막아야 하는 수로 몰아붙여요.`,
    three: n => `${n}수 안에 이기세요. 열린 3과 4를 섞어서.`,
    defend: n => `상대가 ${n}수 안에 이기려고 해요. 단 하나의 막는 자리는?`,
  };
  const TYPE_HINT1 = {
    five: '내 돌 네 개가 이어진(또는 한 칸 빈) 줄을 찾아보세요.',
    block: '상대 돌 네 개짜리 줄을 찾아보세요. 빈칸은 한 곳뿐이에요.',
    open4: '두고 나면 다섯을 만들 자리가 두 곳이 되는 수를 찾아요. 상대는 한 곳만 막을 수 있어요.',
    fourthree: '한 수로 4(꼭 막아야 함)와 열린 3을 함께 만드는 교차점을 찾아요.',
    vcf: '4를 치면 상대는 그 자리만 막을 수 있어요. 막은 뒤에도 내 다음 4가 이어지는 순서를 찾아요.',
    three: '상대가 막아야 하는 수를 이어 가다 보면 두 곳 위협이 생겨요.',
    defend: '상대가 다음에 두고 싶은 자리, 즉 상대의 공격이 만나는 급소를 먼저 차지해요.',
  };
  const CAST = { T: { img: 'img/chorong.png', name: '초롱 쌤' }, S: { img: 'img/dugeun.png', name: '두근' }, E: { img: 'img/eunha.png', name: '은하 쌤' } };
  const say = (who, html, cls = '') => `<div class="say ${cls}"><img src="${CAST[who].img}" alt="${CAST[who].name}"><div class="b"><b>${CAST[who].name}</b><br>${html}</div></div>`;

  // ---------- 판 그리기 ----------
  const CELL = 40, PAD = 34, SZ = PAD * 2 + CELL * (N - 1);
  const X = c => PAD + c * CELL, Y = r => PAD + (N - 1 - r) * CELL;      // 행 1이 아래
  function boardSVG(st) {
    // st: { b, nums:{key:n}, marks:[{c,r,kind,color}], last, ghost:[[c,r,p,n]] }
    let s = `<svg class="board" viewBox="0 0 ${SZ} ${SZ}" xmlns="http://www.w3.org/2000/svg">`;
    s += `<rect x="0" y="0" width="${SZ}" height="${SZ}" fill="transparent"/>`;
    for (let i = 0; i < N; i++) {
      s += `<line x1="${X(0)}" y1="${Y(i)}" x2="${X(N - 1)}" y2="${Y(i)}" stroke="#6b4a22" stroke-width="1.2"/>`;
      s += `<line x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(N - 1)}" stroke="#6b4a22" stroke-width="1.2"/>`;
      s += `<text x="${X(i)}" y="${SZ - 8}" font-size="13" text-anchor="middle" fill="#5a3d18">${O.COLS[i]}</text>`;
      s += `<text x="12" y="${Y(i) + 4}" font-size="13" text-anchor="middle" fill="#5a3d18">${i + 1}</text>`;
    }
    [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].forEach(([c, r]) => s += `<circle cx="${X(c)}" cy="${Y(r)}" r="4" fill="#6b4a22"/>`);
    const b = st.b;
    (st.marks || []).filter(m => m.under).forEach(m => s += mark(m));
    for (let i = 0; i < N * N; i++) if (b[i]) s += stone(i % N, (i / N) | 0, b[i], st.nums && st.nums[i], st.dim && st.dim[i]);
    (st.ghost || []).forEach(([c, r, p, n]) => s += stone(c, r, p, n, false, true));
    if (st.last) s += `<circle cx="${X(st.last[0])}" cy="${Y(st.last[1])}" r="5" fill="#e8505b"/>`;
    (st.marks || []).filter(m => !m.under).forEach(m => s += mark(m));
    // 누를 칸
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) s += `<rect data-c="${c}" data-r="${r}" x="${X(c) - CELL / 2}" y="${Y(r) - CELL / 2}" width="${CELL}" height="${CELL}" fill="transparent"/>`;
    return s + '</svg>';
  }
  function stone(c, r, p, n, dim, ghost) {
    const f = p === 1 ? 'url(#gb)' : 'url(#gw)';
    const op = ghost ? 0.55 : dim ? 0.45 : 1;
    let s = `<g opacity="${op}"><circle cx="${X(c) + 1.5}" cy="${Y(r) + 2.5}" r="17" fill="rgba(0,0,0,.25)"/>` +
      `<circle cx="${X(c)}" cy="${Y(r)}" r="17" fill="${p === 1 ? '#1d1d1f' : '#f8f8f6'}" stroke="${p === 1 ? '#000' : '#bdb8ad'}" stroke-width="1"/>` +
      `<circle cx="${X(c) - 5}" cy="${Y(r) - 6}" r="5" fill="${p === 1 ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.9)'}"/>`;
    if (n) s += `<text x="${X(c)}" y="${Y(r) + 5.5}" font-size="15" font-weight="800" text-anchor="middle" fill="${p === 1 ? '#fff' : '#222'}">${n}</text>`;
    return s + '</g>';
  }
  function mark(m) {
    const col = m.color || '#e8505b';
    if (m.kind === 'ring') return `<circle cx="${X(m.c)}" cy="${Y(m.r)}" r="16" fill="none" stroke="${col}" stroke-width="3.5"/>`;
    if (m.kind === 'dash') return `<circle cx="${X(m.c)}" cy="${Y(m.r)}" r="15" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="5 4"/>`;
    if (m.kind === 'x') return `<g stroke="${col}" stroke-width="4" stroke-linecap="round"><line x1="${X(m.c) - 10}" y1="${Y(m.r) - 10}" x2="${X(m.c) + 10}" y2="${Y(m.r) + 10}"/><line x1="${X(m.c) + 10}" y1="${Y(m.r) - 10}" x2="${X(m.c) - 10}" y2="${Y(m.r) + 10}"/></g>`;
    if (m.kind === 'area') return `<rect x="${X(m.c) - CELL * 1.5}" y="${Y(m.r) - CELL * 1.5}" width="${CELL * 3}" height="${CELL * 3}" rx="10" fill="rgba(58,111,216,.16)" stroke="${col}" stroke-width="2" stroke-dasharray="6 5"/>`;
    if (m.kind === 'dot') return `<circle cx="${X(m.c)}" cy="${Y(m.r)}" r="7" fill="${col}" opacity=".85"/>`;
    return '';
  }
  const COARSE = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  let armed = null;   // 휴대폰: 처음 누른 자리(미리보기), 같은 자리를 한 번 더 누르면 놓는다
  function bindClicks(el, fn) {
    const svg = el.querySelector('svg.board');
    svg.addEventListener('click', e => {
      const t = e.target.closest('rect[data-c]'); if (!t) return;
      const c = +t.dataset.c, r = +t.dataset.r;
      if (COARSE) {
        if (!armed || armed[0] !== c || armed[1] !== r) {
          armed = [c, r]; svg.querySelectorAll('.arm').forEach(x => x.remove());
          svg.insertAdjacentHTML('beforeend', `<g class="arm" pointer-events="none"><circle cx="${X(c)}" cy="${Y(r)}" r="17" fill="rgba(58,111,216,.35)" stroke="#3a6fd8" stroke-width="3"/><text x="${X(c)}" y="${Y(r) - 26}" font-size="14" font-weight="800" text-anchor="middle" fill="#1e3f86">한 번 더 누르면 놓여요</text></g>`);
          return;
        }
      }
      armed = null; fn(c, r);
    });
  }
  const P = s => O.parse(s), NM = m => O.name(m);
  function boardFrom(moves) { const b = O.board(); moves.forEach((m, i) => { const [c, r] = P(m); b[O.key(c, r)] = i % 2 ? 2 : 1; }); return b; }
  const colorName = p => p === 1 ? '흑' : '백';
  const turnDot = p => `<span class="turn"><span class="dot ${p === 1 ? 'b' : 'w'}"></span>${colorName(p)} 차례</span>`;

  // ---------- 문제 ----------
  function levelOf(p) {
    if (p.level) return p.level;
    if (p.type === 'five' || p.type === 'block') return 1;
    if (p.type === 'open4' || (p.type === 'defend' && p.depth <= 3)) return 2;
    if (p.type === 'fourthree' && p.depth <= 5) return 3;
    if (p.type === 'defend' || p.type === 'three') return 4;
    return 5;
  }
  // 풀이 줄을 둘 수 있는 수로 펼친다('pass' = 상대가 두 곳을 다 못 막음 → 한 곳을 막는 것으로 보여 줌)
  function expandLine(p) {
    const b = boardFrom(p.moves); const a = p.type === 'defend' || p.type === 'block' ? 3 - p.side : p.side;
    let who = p.type === 'defend' || p.type === 'block' ? a : p.side;
    const out = [];
    for (let i = 0; i < p.line.length; i++) {
      let m = p.line[i];
      if (m === 'pass') {
        const fc = O.fiveCells(b, a); const nxt = p.line[i + 1];
        const pick = fc.map(NM).find(x => x !== nxt) || (fc[0] && NM(fc[0]));
        if (!pick) continue; m = pick;
      }
      const [c, r] = P(m); if (b[O.key(c, r)]) break;
      b[O.key(c, r)] = who; out.push([c, r, who]); who = 3 - who;
    }
    return out;
  }

  let cur = null;      // 지금 푸는 문제 상태
  function openProblem(p, list) {
    cur = { p, list, b: boardFrom(p.moves), tries: 0, hint: 0, done: false, ghost: [], marks: [], msg: '', onClick: null };
    location.hash = '#/p/' + p.id;
  }
  function renderProblem() {
    const { p } = cur; const lv = levelOf(p);
    const idx = cur.list ? cur.list.indexOf(p) : -1;
    const lastMove = p.moves.length ? P(p.moves[p.moves.length - 1]) : null;
    const st = { b: cur.b, ghost: cur.ghost, marks: cur.marks, last: cur.ghost.length ? null : lastMove };
    view.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <div class="row"><a href="#/dojo/${lv}">← ${LEVELS[lv - 1].name}</a>${p.ep ? `<span class="chip">영상 ${p.ep}편 문제</span>` : ''}<span class="chip">${p.id}</span>${store.solved[p.id] ? '<span class="chip ok">푼 문제</span>' : ''}</div>
        ${idx >= 0 ? `<span class="small">${idx + 1} / ${cur.list.length}</span>` : ''}
      </div>
      <div class="solve">
        <div class="boardwrap" id="bw">${boardSVG(st)}</div>
        <div class="side">
          <div class="card"><div>${turnDot(p.side)}</div><div class="ask">${esc(p.ask || TYPE_ASK[p.type](p.depth))}</div></div>
          <div class="card small"><b>두기 전에 네 가지</b><ol class="check4"><li>내가 지금 이길 수 있나? (가로 · 세로 · 대각선 둘, 네 방향)</li><li>상대가 지금 이길 수 있나?</li><li>상대가 내 계획을 가장 잘 망가뜨리려면 어디에 둘까?</li><li>그다음에도 내 계획이 살아 있나?</li></ol></div>
          <div id="msg">${cur.msg}</div>
          <div class="row">
            <button id="hint" class="soft" ${cur.done ? 'disabled' : ''}>힌트 ${cur.hint < 3 ? cur.hint + 1 + '/3' : '끝'}</button>
            <button id="sol" class="soft">풀이 보기</button>
            <button id="reset" class="soft">처음 판으로</button>
            ${idx >= 0 && idx < cur.list.length - 1 ? '<button id="next" class="main">다음 문제 →</button>' : ''}
          </div>
        </div>
      </div>`;
    bindClicks($('#bw'), onProblemClick);
    $('#hint').onclick = giveHint; $('#sol').onclick = () => showSolution(true);
    $('#reset').onclick = () => { cur.b = boardFrom(cur.p.moves); cur.ghost = []; cur.marks = []; cur.msg = ''; cur.done = false; cur.onClick = null; renderProblem(); };
    const nx = $('#next'); if (nx) nx.onclick = () => openProblem(cur.list[idx + 1], cur.list);
  }
  function giveHint() {
    const p = cur.p; cur.hint = Math.min(3, cur.hint + 1);
    const ans = P(p.answers[0]);
    if (cur.hint === 1) cur.msg = say('T', TYPE_HINT1[p.type]);
    if (cur.hint === 2) { cur.marks = [{ ...{ c: Math.min(13, Math.max(1, ans[0])), r: Math.min(13, Math.max(1, ans[1])) }, kind: 'area', color: '#3a6fd8', under: true }]; cur.msg = say('T', '파란 네모 안을 잘 보세요. 답은 이 안에 있어요.'); }
    if (cur.hint === 3) {
      const near = O.near(cur.b, 1).filter(([c, r]) => !p.answers.includes(NM([c, r])));
      const s = near.map(([c, r]) => ({ c, r, v: AI.evalMove(cur.b, c, r, p.side, {}) })).sort((a, b) => b.v - a.v).slice(0, 2);
      const cands = s.concat(p.answers.map(P).map(([c, r]) => ({ c, r }))).sort(() => Math.random() - 0.5);
      cur.marks = cands.map((x, i) => ({ c: x.c, r: x.r, kind: 'dash', color: '#3a6fd8' }));
      cur.msg = say('T', `후보는 점선 ${cands.length}곳이에요. 각각 두면 상대가 어떻게 받을지 세 단계로 읽어 보세요.`);
    }
    renderProblem();
  }
  function onProblemClick(c, r) {
    if (cur.onClick) return cur.onClick(c, r);
    if (cur.done) return;
    const p = cur.p, k = O.key(c, r);
    if (cur.b[k]) return;
    const nm = NM([c, r]);
    cur.tries++;
    if (p.answers.includes(nm)) {
      cur.done = true;
      if (!store.solved[p.id]) { store.solved[p.id] = { t: Date.now(), first: cur.tries === 1, hint: cur.hint }; save(); }
      if (p.depth >= 3 && p.type !== 'defend' && p.type !== 'block') return startFollow(c, r, nm);
      showSolution(false, nm);
      return;
    }
    refute([c, r]);
  }
  // 수순 이어 두기: 첫 수를 맞힌 뒤 상대의 응수와 내 다음 수까지 학생이 직접 둔다
  function startFollow(c, r, nm) {
    const p = cur.p; cur.done = false;
    cur.f = { b: boardFrom(p.moves), seq: [], turn: 3 - p.side, left: Math.ceil(p.depth / 2) - 1 };
    cur.f.b[O.key(c, r)] = p.side; cur.f.seq.push([c, r, p.side]);
    cur.onClick = followClick; followAsk(say('S', `${esc(nm)} 정답! 이제 끝까지 둬 볼까요?`, 'good'));
  }
  function followAsk(head) {
    const f = cur.f, p = cur.p, a = p.side, d = 3 - a;
    cur.ghost = f.seq.map(([c, r, w], j) => [c, r, w, j + 1]); cur.marks = [];
    if (f.turn === d) {
      const fc = O.fiveCells(f.b, a);
      if (!fc.length) {   // 강제수가 아니면(열린 3) 은하 쌤이 풀이 줄대로 막는다
        const seq = expandLine(p); const m = seq[f.seq.length];
        if (m) { f.b[O.key(m[0], m[1])] = d; f.seq.push([m[0], m[1], d]); f.turn = a; return followAsk(head + say('E', `열린 3이니 저는 ${NM(m)}에 막을게요.`)); }
      }
      cur.msg = head + `<div class="card"><b>이번엔 은하 쌤 자리에서</b> — ${colorName(d)}이 꼭 막아야 할 곳은? (판을 눌러요)</div>`;
    } else cur.msg = head + `<div class="card"><b>다시 내 차례</b> — 다음 수는? (이기기까지 남은 내 수 ${f.left})</div>`;
    renderProblem();
  }
  function followClick(c, r) {
    const f = cur.f, p = cur.p, a = p.side, d = 3 - a, k = O.key(c, r);
    if (f.b[k]) return;
    if (f.turn === d) {
      const fc = O.fiveCells(f.b, a);
      if (!fc.some(x => x[0] === c && x[1] === r)) { cur.msg = say('T', `거기에 두면 ${colorName(a)}이 ${NM(fc[0])}에서 바로 다섯이에요. 다섯 자리를 막아야 해요.`, 'bad'); return renderProblem(); }
      f.b[k] = d; f.seq.push([c, r, d]); f.turn = a;
      return followAsk(fc.length > 1 ? say('E', `${NM([c, r])}에 막았지만, 다섯 자리가 ${fc.length}곳이라 하나만 막을 수 있어요!`)
                                     : say('E', `맞아요, ${NM([c, r])}이 유일한 막는 자리예요.`));
    }
    f.b[k] = a;
    if (O.isFiveAt(f.b, c, r)) { f.seq.push([c, r, a]); cur.onClick = null; cur.done = true; cur.ghost = f.seq.map(([x, y, w], j) => [x, y, w, j + 1]);
      cur.msg = say('S', `다섯! ${f.seq.length}수를 끝까지 읽었어요.`, 'good') + `<div class="card small">${f.seq.map(([x, y, w], j) => `${j + 1}. ${colorName(w)} ${NM([x, y])}`).join(' → ')}<br><b>${solutionNote(p)}</b></div>`;
      return renderProblem(); }
    const still = f.left >= 1 && O.winningMoves(f.b.map((v, i) => i === k ? 0 : v), a, f.left, {}, 'vct').some(x => x.move[0] === c && x.move[1] === r);
    if (!still) { f.b[k] = 0; cur.msg = say('E', `${NM([c, r])}에 두면 제가 버틸 수 있어요. 상대가 꼭 막아야 하는 수를 찾아보세요.`, 'bad') + say('T', '힌트: 4를 만들면 상대는 그 자리만 막을 수 있어요.'); return renderProblem(); }
    f.seq.push([c, r, a]); f.left--; f.turn = d; followAsk(say('S', `${NM([c, r])}!`, 'good'));
  }
  // 틀린 수: 상대가 실제로 어떻게 받는지 보여 준다
  function refute(m) {
    const p = cur.p; const b = boardFrom(p.moves); const me = p.side, op = 3 - me;
    b[O.key(m[0], m[1])] = me;
    const ghost = [[m[0], m[1], me, 1]];
    let text;
    const myFive = O.fiveCells(b, op); let slow = false;
    const defend = p.type === 'defend' || p.type === 'block';
    if (defend) {
      const win = O.solve(b.slice(), op, 4, {}, 'vct');
      if (win) {
        let who = op; const bb = b.slice();
        for (const x of win) { if (x[0] === 'pass') { const f = O.fiveCells(bb, op); const pick = f.find(q => NM(q) !== NM(win[win.length - 1])) || f[0]; if (!pick) continue; bb[O.key(pick[0], pick[1])] = me; ghost.push([pick[0], pick[1], me, ghost.length + 1]); who = op; continue; }
          bb[O.key(x[0], x[1])] = who; ghost.push([x[0], x[1], who, ghost.length + 1]); who = 3 - who; }
        text = `여기에 두면 은하 쌤이 ${ghost.length > 1 ? NM(ghost[1]) : ''}부터 이어서 이겨요. 상대가 두고 싶은 자리를 먼저 찾아보세요.`;
      } else text = '그 자리도 버틸 수는 있어요. 그런데 문제가 바라는 단 하나의 자리는 따로 있어요. 상대의 공격이 만나는 곳을 찾아보세요.';
    } else {
      const reply = myFive.length ? myFive[0] : AI.pick(b, op, 3, {});
      ghost.push([reply[0], reply[1], op, 2]);
      b[O.key(reply[0], reply[1])] = op;
      if (myFive.length) text = '앗, 상대가 먼저 다섯을 만들어요. 내 공격보다 상대의 다섯 자리를 먼저 보세요.';
      else {
        const still = O.winningMoves(b, me, Math.min(4, Math.ceil(p.depth / 2) + 1), {}, 'vct');
        if (still.length) slow = true;
        text = still.length ? `${NM(reply)}에 받아도 아직 이길 길이 있어요. 틀린 수는 아니에요! 그런데 ${Math.ceil(p.depth / 2)}번 만에 이기는 더 빠른 길이 있어요.` :
          `은하 쌤이 ${NM(reply)}에 받으니 ${Math.ceil(p.depth / 2)}수 안에 이길 길이 사라졌어요. 다른 첫 수를 찾아보세요.`;
      }
    }
    cur.ghost = ghost; cur.marks = [{ c: m[0], r: m[1], kind: slow ? 'ring' : 'x', color: slow ? '#f0b429' : '#e8505b' }];
    cur.msg = say(slow ? 'T' : 'E', esc(text), slow ? '' : 'bad') + `<div class="row" style="margin-top:8px"><button id="again" class="main">다시 생각하기</button></div>`;
    renderProblem();
    $('#again').onclick = () => { cur.ghost = []; cur.marks = []; cur.msg = ''; renderProblem(); };
  }
  function showSolution(asked, nm) {
    const p = cur.p; const seq = expandLine(p);
    cur.done = true; cur.ghost = []; cur.marks = [];
    let i = 0;
    const step = () => {
      cur.ghost = seq.slice(0, i).map(([c, r, w], j) => [c, r, w, j + 1]);
      const head = asked ? say('T', '풀이를 한 수씩 볼게요.') : say('S', `정답! ${esc(nm)}${p.answers.length > 1 ? ` (다른 정답: ${p.answers.filter(x => x !== nm).join(', ')})` : ''}`, 'good');
      const lines = seq.slice(0, i).map(([c, r, w], j) => `${j + 1}. ${colorName(w)} ${NM([c, r])}`).join(' → ');
      cur.msg = head + `<div class="card small" style="margin-top:8px">${lines || '…'}${i >= seq.length ? `<br><b>${solutionNote(p)}</b>` : ''}</div>`;
      renderProblem();
      if (i < seq.length) { i++; setTimeout(step, 750); }
    };
    step();
  }
  function solutionNote(p) {
    if (p.type === 'defend' || p.type === 'block') return '막지 않으면 상대가 이렇게 이겨요. 그래서 답 자리를 먼저 차지해야 해요.';
    if (p.type === 'five') return '다섯 완성!';
    if (p.type === 'open4') return '열린 4: 다섯을 만들 자리가 두 곳이라 한 번에 다 못 막아요.';
    if (p.type === 'fourthree') return '4-3: 4를 막는 사이 열린 3이 열린 4가 돼요.';
    return '상대가 꼭 막아야 하는 수를 이어 가면 먼 수도 외길로 읽혀요.';
  }

  // ---------- 화면: 영상 따라가기 ----------
  function renderHome() {
    const eps = DATA.episodes;
    view.innerHTML = `
      <div class="hero"><img src="img/chorong.png" alt="초롱 쌤"><div class="bubble"><b>초롱 쌤</b><br>규칙은 이미 알죠? 여기서는 <b>몇 수 앞을 읽는 연습</b>을 해요. 영상 한 편을 보고, 그 편의 문제를 풀고, 컴퓨터와 한 판 둬 보세요.</div></div>
      <h1>초보에서 중급까지 다섯 걸음</h1>
      <p class="lead">중급의 기준: 처음 보는 판에서 양쪽의 이길 자리를 모두 찾고, 상대의 응수까지 3수 · 5수를 읽고, 연속 4를 끝까지 따라가요.</p>
      <div class="grid">${eps.map(e => {
        const ps = DATA.problems.filter(p => p.ep === e.no); const solved = ps.filter(p => store.solved[p.id]).length;
        return `<div class="card ep"><div class="no">${e.no ? e.no + '편' : '번외편'}</div><div class="t">${esc(e.title)}</div><div class="q">${esc(e.goal)}</div>
          <div class="words">${(e.words || []).map(w => `<span class="chip">${esc(w)}</span>`).join('')}</div>
          ${ps.length ? `<div class="meter"><i style="width:${Math.round(100 * solved / ps.length)}%"></i></div><div class="small">문제 ${solved} / ${ps.length}</div>` : ''}
          <div class="row">${e.video ? `<a href="${esc(e.video)}" target="_blank" rel="noopener"><button class="soft">영상 보기</button></a>` : '<span class="small">영상 준비 중</span>'}
          ${ps.length ? `<a href="#/ep/${e.no}"><button class="main">문제 풀기</button></a>` : e.no === 0 ? '<a href="#/arena"><button class="main">결과 보기</button></a>' : ''}</div></div>`; }).join('')}</div>`;
  }
  function renderEp(no) {
    const e = DATA.episodes.find(x => x.no === no); const ps = DATA.problems.filter(p => p.ep === no);
    view.innerHTML = `<a href="#/">← 영상 따라가기</a><h1>${no}편 · ${esc(e.title)}</h1><p class="lead">${esc(e.goal)}</p>${probList(ps)}`;
    bindList(ps);
  }
  function probList(ps) {
    return `<div class="grid">${ps.map((p, i) => `<div class="card ep" data-i="${i}" style="cursor:pointer"><div class="no">${p.video ? '영상 속 문제' : TYPE_LABEL[p.type]} · ${p.depth}수</div>
      <div class="t">${i + 1}. ${esc(p.title || TYPE_LABEL[p.type])}</div><div class="q">${turnDot(p.side)} ${store.solved[p.id] ? '<span class="chip ok">풂</span>' : ''}</div></div>`).join('')}</div>`;
  }
  const TYPE_LABEL = { five: '다섯 만들기', block: '다섯 막기', open4: '열린 4 만들기', fourthree: '4-3', vcf: '연속 4', three: '3과 4 섞기', defend: '급소 막기' };
  function bindList(ps) { view.querySelectorAll('[data-i]').forEach(el => el.onclick = () => openProblem(ps[+el.dataset.i], ps)); }

  // ---------- 화면: 수읽기 도장 ----------
  function renderDojo(lv) {
    lv = lv || 1;
    const ps = DATA.problems.filter(p => levelOf(p) === lv && !p.video);
    const solved = ps.filter(p => store.solved[p.id]).length;
    view.innerHTML = `<h1>수읽기 도장</h1><p class="lead">단계마다 ${'80%'}를 풀면 도장을 받아요. 다섯 도장을 모두 모으면 중급!</p>
      <div class="lvls">${LEVELS.map(L => `<a href="#/dojo/${L.id}"><button class="${L.id === lv ? 'on' : ''}">${L.name}</button></a>`).join('')}<a href="#/mix"><button>종합 도전</button></a></div>
      <div class="card" style="margin-bottom:14px"><b>${LEVELS[lv - 1].name}</b> — ${LEVELS[lv - 1].what}<div class="meter" style="margin-top:8px"><i style="width:${ps.length ? Math.round(100 * solved / ps.length) : 0}%"></i></div><div class="small">${solved} / ${ps.length}</div></div>
      ${probList(ps)}`;
    bindList(ps);
  }
  function renderMix() {
    const pool = DATA.problems.filter(p => !p.video);
    const pick = []; const used = new Set();
    for (const L of LEVELS) { const xs = pool.filter(p => levelOf(p) === L.id); for (let k = 0; k < 4 && xs.length; k++) { const p = xs[Math.floor(Math.random() * xs.length)]; if (!used.has(p.id)) { used.add(p.id); pick.push(p); } } }
    view.innerHTML = `<h1>종합 도전</h1><p class="lead">유형을 알려 주지 않는 ${pick.length}문제. 처음 보는 판에서 스스로 네 가지를 물어 보세요.</p>${probList(pick.map(p => ({ ...p, type: p.type })))}`;
    bindList(pick);
  }

  // ---------- 화면: 컴퓨터와 한 판 ----------
  const OPP = [{ lv: 1, name: '두근이', who: 'S', note: '다섯과 막기만 봐요' }, { lv: 2, name: '연습 상대', who: 'S', note: '모양 점수로 둬요' },
               { lv: 3, name: '은하 쌤', who: 'E', note: '연속 4를 읽어요' }, { lv: 4, name: '초롱 쌤', who: 'T', note: '열린 3 공격까지 읽어요' }];
  let game = null;
  function newGame(opt) {
    game = { lv: opt.lv, me: opt.me, ban33: opt.ban33, moves: [], b: O.board(), over: 0, hint: false, msg: '' };
    if (game.me === 2) aiMove();
  }
  function renderPlay() {
    if (!game) newGame({ lv: 2, me: 1, ban33: false });
    const g = game, opp = OPP[g.lv - 1];
    const last = g.moves.length ? g.moves[g.moves.length - 1] : null;
    const marks = [];
    if (g.hint && !g.over) {
      O.fiveCells(g.b, g.me).forEach(([c, r]) => marks.push({ c, r, kind: 'ring', color: '#2f9e6a' }));
      O.fiveCells(g.b, 3 - g.me).forEach(([c, r]) => marks.push({ c, r, kind: 'ring', color: '#e8505b' }));
    }
    const nums = {}; if (g.over) g.moves.forEach((m, i) => nums[O.key(m[0], m[1])] = i + 1);
    view.innerHTML = `<div class="solve"><div class="boardwrap" id="bw">${boardSVG({ b: g.b, last, marks, nums })}</div>
      <div class="side">
        <div class="card"><b>상대</b><div class="row" style="margin-top:6px">${OPP.map(o => `<button data-lv="${o.lv}" class="${o.lv === g.lv ? 'main' : 'soft'}">${o.name}</button>`).join('')}</div>
          <div class="small" style="margin-top:6px">${opp.name}: ${opp.note}</div>
          <div class="row" style="margin-top:10px"><span class="seg"><button data-me="1" class="${g.me === 1 ? 'on' : ''}">내가 흑(먼저)</button><button data-me="2" class="${g.me === 2 ? 'on' : ''}">내가 백</button></span>
          <span class="seg"><button data-ban="0" class="${!g.ban33 ? 'on' : ''}">자유 오목</button><button data-ban="1" class="${g.ban33 ? 'on' : ''}">쌍삼 금지</button></span></div></div>
        ${say(opp.who, esc(g.msg || (g.moves.length ? `${g.moves.length}수째. ${turnText(g)}` : '한 판 둬요! 판을 눌러 돌을 놓아요.')), g.over === g.me ? 'good' : g.over && g.over !== g.me ? 'bad' : '')}
        <div class="row"><button id="undo" class="soft" ${g.moves.length < 2 || g.over ? 'disabled' : ''}>무르기</button>
          <button id="hintg" class="soft">${g.hint ? '다섯 자리 끄기' : '다섯 자리 보기'}</button><button id="newg" class="main">새 판</button></div>
        <div id="review">${g.over ? reviewHTML(g) : ''}</div>
      </div></div>`;
    bindClicks($('#bw'), onPlayClick);
    view.querySelectorAll('[data-lv]').forEach(el => el.onclick = () => { newGame({ ...g, lv: +el.dataset.lv }); renderPlay(); });
    view.querySelectorAll('[data-me]').forEach(el => el.onclick = () => { newGame({ ...g, me: +el.dataset.me }); renderPlay(); });
    view.querySelectorAll('[data-ban]').forEach(el => el.onclick = () => { newGame({ ...g, ban33: el.dataset.ban === '1' }); renderPlay(); });
    $('#undo').onclick = () => { g.moves.splice(-2); g.b = O.board(); g.moves.forEach((m, i) => g.b[O.key(m[0], m[1])] = i % 2 ? 2 : 1); g.msg = '두 수를 물렀어요.'; renderPlay(); };
    $('#hintg').onclick = () => { g.hint = !g.hint; renderPlay(); };
    $('#newg').onclick = () => { newGame(g); renderPlay(); };
  }
  const turnText = g => (g.moves.length % 2 ? 2 : 1) === g.me ? '내 차례예요.' : '생각 중…';
  function onPlayClick(c, r) {
    const g = game; if (g.over) return;
    const p = g.moves.length % 2 ? 2 : 1; if (p !== g.me) return;
    if (g.b[O.key(c, r)]) return;
    if (O.forbidden(g.b, c, r, p, { ban33: g.ban33 })) { g.msg = '쌍삼 금지: 열린 3 두 개를 한꺼번에 만드는 자리예요.'; renderPlay(); return; }
    put(c, r, p);
    if (!g.over) { g.msg = '생각 중…'; renderPlay(); setTimeout(() => { aiMove(); renderPlay(); }, 60); } else renderPlay();
  }
  function put(c, r, p) {
    const g = game; g.b[O.key(c, r)] = p; g.moves.push([c, r]);
    if (O.isFiveAt(g.b, c, r)) { g.over = p; g.msg = p === g.me ? '이겼어요! 아래에서 판을 다시 볼 수 있어요.' : '제가 이겼어요. 아래 “다시 생각해 볼 장면”을 보세요.'; finish(); }
    else if (g.moves.length >= N * N) { g.over = 3; g.msg = '무승부예요.'; finish(); }
  }
  function aiMove() {
    const g = game; const p = g.moves.length % 2 ? 2 : 1; if (g.over || p === g.me) return;
    const [c, r] = AI.pick(g.b, p, g.lv, { ban33: g.ban33 }); put(c, r, p);
    if (!g.over) g.msg = `${O.name([c, r])}에 뒀어요. ${turnText(g)}`;
  }
  function finish() {
    const g = game; store.games.push({ t: Date.now(), lv: g.lv, me: g.me, ban33: g.ban33, win: g.over === g.me, n: g.moves.length, moves: g.moves.map(NM).join(' ') });
    store.games = store.games.slice(-50); save();
  }
  // 복기: 내가 놓친 다섯 · 상대 다섯을 안 막은 수 · 상대에게 열린 4를 허락한 수
  function reviewHTML(g) {
    const out = []; const b = O.board();
    g.moves.forEach((m, i) => {
      const p = i % 2 ? 2 : 1;
      if (p === g.me) {
        const mine = O.fiveCells(b, p), theirs = O.fiveCells(b, 3 - p);
        if (mine.length && !mine.some(x => x[0] === m[0] && x[1] === m[1])) out.push(`${i + 1}수: ${NM(mine[0])}에 두면 바로 다섯이었어요.`);
        else if (theirs.length && !theirs.some(x => x[0] === m[0] && x[1] === m[1])) out.push(`${i + 1}수: 상대 다섯 자리 ${NM(theirs[0])}를 먼저 막아야 했어요.`);
        else if (!(s0 => s0 && (s0.five || s0.four || s0.open4))(O.shapesIfPlay(b, m[0], m[1], p))) {   // 내가 4로 몰아붙인 수는 짚지 않음
          const big = O.near(b, 1).filter(([c, r]) => { const s = O.shapesIfPlay(b, c, r, 3 - p); return s && s.open4; });
          if (big.length && !big.some(x => x[0] === m[0] && x[1] === m[1])) out.push(`${i + 1}수: 상대 열린 3이 있었어요. ${NM(big[0])} 쪽을 막을 차례였어요.`);
        }
      }
      b[O.key(m[0], m[1])] = p;
    });
    if (!out.length) return `<div class="card small">놓친 장면이 없어요. 잘 뒀어요!</div>`;
    return `<div class="card small"><b>다시 생각해 볼 장면</b><ul>${out.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }

  // ---------- 화면: AI 대결 ----------
  function renderArena() {
    const a = DATA.arena;
    if (!a) { view.innerHTML = `<h1>AI 오목 대결</h1><p class="lead">여러 AI가 같은 문제를 풀고 서로 대국한 결과가 여기에 올라와요. (준비 중)</p>`; return; }
    view.innerHTML = `<h1>AI 오목 대결</h1><p class="lead">${esc(a.summary || '')}</p>
      <div class="card" style="margin-bottom:14px"><h2>대국 순위</h2><table><tr><th>순위</th><th>선수</th><th>승</th><th>무</th><th>패</th><th>승점</th><th>반칙패</th></tr>
      ${a.table.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.label)}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td><b>${x.pts}</b></td><td>${x.fouls}</td></tr>`).join('')}</table></div>
      ${a.quiz ? `<div class="card"><h2>수읽기 시험 (같은 ${a.quiz.n}문제)</h2>${a.quiz.rows.map(x => `<div class="bar"><span class="lab">${esc(x.label)}</span><span class="m"><i style="width:${x.pct}%"></i></span><b>${x.pct}%</b></div>`).join('')}</div>` : ''}
      <p class="small">${esc(a.note || '')}</p>`;
  }

  // ---------- 화면: 내 기록 ----------
  function renderMe() {
    const lvRows = LEVELS.map(L => { const ps = DATA.problems.filter(p => levelOf(p) === L.id && !p.video); const s = ps.filter(p => store.solved[p.id]).length; return { L, s, n: ps.length, stamp: ps.length && s / ps.length >= 0.8 }; });
    const wins = store.games.filter(g => g.win).length;
    view.innerHTML = `<h1>내 기록</h1><p class="lead">이 브라우저에만 저장돼요. 다른 기기로 옮기려면 내보내기 → 가져오기.</p>
      <div class="card" style="margin-bottom:14px"><h2>도장</h2><div class="row">${lvRows.map(x => `<div style="text-align:center"><div class="stamp ${x.stamp ? '' : 'off'}">${x.L.id}단계<br>${x.stamp ? '통과' : x.s + '/' + x.n}</div></div>`).join('')}</div>
      ${lvRows.every(x => x.stamp) ? '<p><b>다섯 도장 완성 — 두근두근 오목 중급!</b></p>' : ''}</div>
      <div class="card" style="margin-bottom:14px"><h2>대국</h2>${store.games.length} 판 · ${wins} 승<table><tr><th>상대</th><th>나</th><th>결과</th><th>수</th></tr>${store.games.slice(-8).reverse().map(g => `<tr><td>${OPP[g.lv - 1].name}</td><td>${colorName(g.me)}</td><td>${g.win ? '승' : '패'}</td><td>${g.n}</td></tr>`).join('')}</table></div>
      <div class="row"><button id="exp" class="soft">기록 내보내기(JSON)</button><label><button id="impb" class="soft">기록 가져오기</button><input id="imp" type="file" accept=".json" hidden></label><button id="clr" class="soft">기록 지우기</button></div>`;
    $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store)], { type: 'application/json' })); a.download = 'dugeun-omok-기록.json'; a.click(); };
    $('#impb').onclick = () => $('#imp').click();
    $('#imp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); store.solved = d.solved || {}; store.games = d.games || []; save(); renderMe(); } catch { alert('읽을 수 없는 파일이에요.'); } }); };
    $('#clr').onclick = () => { if (confirm('이 브라우저의 기록을 모두 지울까요?')) { store.solved = {}; store.games = []; save(); renderMe(); } };
  }

  // ---------- 길 찾기 ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, ''); const [a, b] = h.split('/');
    const tab = { '': 'home', ep: 'home', dojo: 'dojo', mix: 'dojo', p: 'dojo', play: 'play', arena: 'arena', me: 'me' }[a || ''] || 'home';
    document.querySelectorAll('#tabs a').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
    if (a === 'ep') return renderEp(+b);
    if (a === 'dojo') return renderDojo(+b || 1);
    if (a === 'mix') return renderMix();
    if (a === 'p') { const p = DATA.problems.find(x => x.id === b); if (!p) return renderDojo(1);
      if (!cur || cur.p !== p) { const lst = p.ep && p.video ? DATA.problems.filter(x => x.ep === p.ep) : DATA.problems.filter(x => levelOf(x) === levelOf(p) && !x.video); cur = { p, list: lst, b: boardFrom(p.moves), tries: 0, hint: 0, done: false, ghost: [], marks: [], msg: '' }; }
      return renderProblem(); }
    if (a === 'play') return renderPlay();
    if (a === 'arena') return renderArena();
    if (a === 'me') return renderMe();
    renderHome();
  }
  Promise.all([fetch('data/problems.json').then(r => r.json()), fetch('data/episodes.json').then(r => r.json()),
               fetch('data/arena.json').then(r => r.ok ? r.json() : null).catch(() => null)])
    .then(([p, e, a]) => { DATA.problems = p; DATA.episodes = e; DATA.arena = a; window.addEventListener('hashchange', route); route(); })
    .catch(err => { view.innerHTML = `<p>자료를 읽지 못했어요: ${esc(err)}</p>`; });
})();
