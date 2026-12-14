"""리그 · 시험 결과 → results/report.json, ../docs/data/arena.json"""
import json, os, glob, statistics
import players as P
HERE = os.path.dirname(os.path.abspath(__file__))
def main():
    names = list(P.PLAYERS); T = {n: dict(w=0, d=0, l=0, fouls=0, bw=0, ww=0, missed_win=0, missed_block=0, invalid=0, secs=[], games=0) for n in names}
    games = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(HERE, "games", "*.json")))]
    for g in games:
        b, w = g["black"], g["white"]
        for who in (b, w):
            T[who]["games"] += 1; T[who]["missed_win"] += g["missed_win"][who]; T[who]["missed_block"] += g["missed_block"][who]; T[who]["invalid"] += g["invalid"][who]
        for t in g["times"]: T[t["who"]]["secs"].append(t["sec"])
        if g["winner"] is None: T[b]["d"] += 1; T[w]["d"] += 1; continue
        win, lose = (b, w) if g["winner"] == "black" else (w, b)
        T[win]["w"] += 1; T[lose]["l"] += 1
        if "반칙패" in g["why"]: T[lose]["fouls"] += 1
        T[win]["bw" if win == b else "ww"] += 1
    quiz = {}
    for n in names:
        f = os.path.join(HERE, "results", f"quiz_{n}.json")
        if os.path.exists(f):
            q = json.load(open(f)); by = {}
            for v in q.values(): by.setdefault(v["type"], [0, 0]); by[v["type"]][0] += v["ok"]; by[v["type"]][1] += 1
            quiz[n] = dict(ok=sum(v["ok"] for v in q.values()), n=len(q), by=by, sec=round(statistics.median([v["sec"] for v in q.values()] or [0]), 1))
    rows = []
    for n in names:
        t = T[n]; rows.append(dict(id=n, label=P.PLAYERS[n]["label"], w=t["w"], d=t["d"], l=t["l"], pts=t["w"] * 3 + t["d"], fouls=t["fouls"], games=t["games"],
            black_wins=t["bw"], white_wins=t["ww"], missed_win=t["missed_win"], missed_block=t["missed_block"], invalid=t["invalid"],
            sec=round(statistics.median(t["secs"]), 1) if t["secs"] else None))
    rows.sort(key=lambda r: (-r["pts"], -r["w"], r["l"]))
    rep = dict(games=len(games), table=rows, quiz=quiz, list=[dict(black=g["black"], white=g["white"], winner=g["winner"], why=g["why"], plies=g["plies"], moves=g["moves"]) for g in games])
    json.dump(rep, open(os.path.join(HERE, "results", "report.json"), "w"), ensure_ascii=False, indent=1)
    played = [r for r in rows if r["games"]]
    KN = {2: "두", 3: "세", 4: "네", 5: "다섯", 6: "여섯"}
    web = dict(summary=f"{KN.get(len(played), len(played))} 선수가 자유 오목으로 서로 흑백을 바꿔 {len(games)}판을 두었어요. 같은 시작 3수에서 출발했고, AI는 매 수 판 그림만 보고 답했어요.",
               table=played, note="판 수가 적은 탐색적 결과라 순위를 단정하지 않아요. AI는 도구 · 코드를 쓰지 않고 글자로 그린 판만 보고 두었어요.",
               quiz=dict(n=max([q["n"] for q in quiz.values()] or [0]), rows=[dict(label=P.PLAYERS[n]["label"], pct=round(100 * q["ok"] / q["n"]) if q["n"] else 0) for n, q in sorted(quiz.items(), key=lambda x: -x[1]["ok"])]) if quiz else None)
    json.dump(web, open(os.path.join(HERE, "..", "docs", "data", "arena.json"), "w"), ensure_ascii=False, indent=1)
    for r in rows: print(r["label"], r["w"], r["d"], r["l"], r["pts"], "반칙", r["fouls"], "놓친승", r["missed_win"], "놓친막기", r["missed_block"], r["sec"])
    for n, q in quiz.items(): print("시험", n, q["ok"], "/", q["n"], q["by"])
if __name__ == "__main__": main()
