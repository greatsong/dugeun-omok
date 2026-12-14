#!/usr/bin/env python3
"""AI 오목 대결 — 수읽기 시험과 리그.
  python3 arena.py quiz <선수> [<선수> …]          # quiz_set.json 문제마다 첫 수를 묻고 채점 → results/quiz_<선수>.json
  python3 arena.py game <흑> <백> <시작판 번호>      # 한 판 → games/<흑>__<백>__o<n>.json (이미 있으면 건너뜀)
  python3 arena.py league [--lane cloud|local]      # 리그 전체(이어서). cloud 길은 클라우드끼리 · 엔진, local 길은 로컬 모델이 낀 판
  python3 arena.py report                          # results/report.json · ../docs/data/arena.json
규칙: 15×15 자유 오목(다섯 이상 승리), 시작판 3수는 정해 둔 것, 같은 시작판으로 흑백 바꿔 두 판.
잘못된 수(형식 · 이미 놓인 자리 · 판 밖)는 이유를 알려 주고 두 번까지 다시 묻고, 그래도 틀리면 반칙패. 120수가 되면 무승부.
매 수는 새 대화(앞 대화를 기억하지 않음), 도구 · 코드 실행은 쓰지 말라고 지시."""
import json, os, sys, time, itertools, traceback, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import players as P
HERE = os.path.dirname(os.path.abspath(__file__))
GAMES = os.path.join(HERE, "games"); RES = os.path.join(HERE, "results")
os.makedirs(GAMES, exist_ok=True); os.makedirs(RES, exist_ok=True)
OPENINGS = json.load(open(os.path.join(HERE, "openings.json")))
LOCAL = {"qwen", "gemma"}
DIRS = [(1, 0), (0, 1), (1, 1), (1, -1)]

def five(board, c, r):
    p = board.get((c, r))
    for dc, dr in DIRS:
        n = 1
        for s in (1, -1):
            k = 1
            while board.get((c + dc * k * s, r + dr * k * s)) == p: n += 1; k += 1
        if n >= 5: return True
    return False

def five_cells(board, p):
    out = []
    for (c, r), q in list(board.items()):
        for y in range(r - 1, r + 2):
            for x in range(c - 1, c + 2):
                if 0 <= x < 15 and 0 <= y < 15 and (x, y) not in board:
                    board[(x, y)] = p
                    if five(board, x, y): out.append((x, y))
                    del board[(x, y)]
    return sorted(set(out))

def ask_move(who, moves, log):
    note = ""
    for attempt in range(3):
        t = time.time()
        try:
            txt = P.PLAYERS[who]["ask"](P.prompt(moves, note), moves)
        except Exception as e:
            txt = ""; log.append({"err": str(e)[:200]})
        dt = round(time.time() - t, 1)
        m = P.parse(txt)
        if m and tuple(m) not in {tuple(x) for x in moves}:
            return m, dt, attempt, txt[-300:]
        reason = "your reply had no line 'MOVE: <column><row>'" if not m else f"{P.name(m)} is already occupied"
        note = f"\nIMPORTANT: your previous answer was invalid ({reason}). Choose an EMPTY point and end with 'MOVE: H8' style.\n"
        log.append({"invalid": attempt + 1, "reason": reason, "tail": (txt or "")[-200:], "sec": dt})
    return None, 0, 3, ""

def play(black, white, oi):
    fn = os.path.join(GAMES, f"{black}__{white}__o{oi}.json")
    if os.path.exists(fn): return json.load(open(fn))
    moves = [list(P.parse("MOVE: " + s)) for s in OPENINGS[oi]]
    board = {tuple(m): (1 if i % 2 == 0 else 2) for i, m in enumerate(moves)}
    rec = {"black": black, "white": white, "opening": oi, "moves": [P.name(m) for m in moves], "events": [], "times": [], "missed_win": {black: 0, white: 0},
           "missed_block": {black: 0, white: 0}, "invalid": {black: 0, white: 0}, "start": time.strftime("%F %T")}
    result = None
    while True:
        n = len(moves); p = 1 if n % 2 == 0 else 2; who = black if p == 1 else white
        if n >= 120: result = {"winner": None, "why": "120수 무승부"}; break
        mine, theirs = five_cells(board, p), five_cells(board, 3 - p)
        log = []
        m, dt, bad, tail = ask_move(who, moves, log)
        rec["invalid"][who] += bad
        if log: rec["events"].append({"ply": n + 1, "who": who, "log": log})
        if m is None: result = {"winner": "white" if p == 1 else "black", "why": f"{who} 반칙패(잘못된 수 3번)"}; break
        if mine and tuple(m) not in mine: rec["missed_win"][who] += 1
        elif theirs and tuple(m) not in theirs and not mine: rec["missed_block"][who] += 1
        moves.append(m); board[tuple(m)] = p; rec["moves"].append(P.name(m)); rec["times"].append({"who": who, "sec": dt})
        if five(board, *m): result = {"winner": "black" if p == 1 else "white", "why": "다섯"}; break
        json.dump(dict(rec, partial=True), open(fn + ".part", "w"), ensure_ascii=False)
    rec.update(result); rec["end"] = time.strftime("%F %T"); rec["plies"] = len(moves)
    json.dump(rec, open(fn, "w"), ensure_ascii=False, indent=1)
    if os.path.exists(fn + ".part"): os.remove(fn + ".part")
    print(f"[{time.strftime('%H:%M')}] {black} vs {white} o{oi}: {result['winner']} ({result['why']}, {len(moves)}수)", flush=True)
    return rec

def pairings():
    names = list(P.PLAYERS)
    out = []
    for i, (a, b) in enumerate(itertools.combinations(names, 2)):
        oi = 0   # 모든 쌍이 같은 시작판(엔진끼리 두면 무승부가 많은 판, 회의 비판 반영)
        out += [(a, b, oi), (b, a, oi)]
    return out

def league(lane):
    todo = [g for g in pairings() if (lane == "local") == bool(LOCAL & {g[0], g[1]})]
    todo = [g for g in todo if not os.path.exists(os.path.join(GAMES, f"{g[0]}__{g[1]}__o{g[2]}.json"))]
    print(f"{lane}: 남은 판 {len(todo)}", flush=True)
    if lane == "local":
        for g in sorted(todo, key=lambda g: (g[0] in LOCAL and g[1] in LOCAL, g)):   # 로컬끼리 판은 맨 뒤
            try: play(*g)
            except Exception: traceback.print_exc()
        return
    # 클라우드: 같은 선수가 동시에 두 판을 두지 않게 묶어서 병렬
    busy = set(); pending = list(todo); futs = {}
    with cf.ThreadPoolExecutor(max_workers=3) as ex:
        while pending or futs:
            for g in list(pending):
                if len(futs) >= 3: break
                if g[0] in busy or g[1] in busy: continue
                pending.remove(g); busy |= {g[0], g[1]}; futs[ex.submit(play, *g)] = g
            done, _ = cf.wait(list(futs), return_when=cf.FIRST_COMPLETED)
            for f in done:
                g = futs.pop(f); busy -= {g[0], g[1]}
                try: f.result()
                except Exception: traceback.print_exc()

def quiz(who):
    qs = json.load(open(os.path.join(HERE, "quiz_set.json")))
    fn = os.path.join(RES, f"quiz_{who}.json")
    out = json.load(open(fn)) if os.path.exists(fn) else {}
    for q in qs:
        if q["id"] in out: continue
        moves = [list(P.parse("MOVE: " + s)) for s in q["moves"]]
        t = time.time(); log = []
        m, dt, bad, tail = ask_move(who, moves, log)
        ok = bool(m) and P.name(m) in q["answers"]
        out[q["id"]] = {"move": P.name(m) if m else None, "ok": ok, "sec": dt, "invalid": bad, "type": q["group"], "depth": q["depth"]}
        json.dump(out, open(fn, "w"), ensure_ascii=False, indent=1)
        print(f"  {who} {q['id']} {q['type']}/{q['depth']} → {out[q['id']]['move']} {'O' if ok else 'X'} ({dt}s)", flush=True)
    n = len(out); k = sum(v["ok"] for v in out.values())
    print(f"{who}: {k}/{n}", flush=True)

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "quiz":
        for w in a[1:]: quiz(w)
    elif a[0] == "game": play(a[1], a[2], int(a[3]))
    elif a[0] == "league": league(a[a.index("--lane") + 1] if "--lane" in a else "cloud")
    elif a[0] == "report":
        import report; report.main()
