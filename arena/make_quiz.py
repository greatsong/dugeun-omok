"""웹앱 문제(docs/data/problems.json)에서 AI 수읽기 시험 30문제를 고른다(학생과 AI가 같은 문제를 푼다).
1수 6 · 3수(열린 4 · 짧은 수비) 8 · 5수(4-3) 8 · 긴 수읽기(연속 4 · 긴 수비) 8. 정답이 여럿이면 모두 인정."""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(HERE, "..", "docs", "data", "problems.json")))
random.seed(1214)
def pick(f, n):
    xs = [p for p in P if f(p) and not p.get("video")]; random.shuffle(xs); return xs[:n]
groups = [("1수", lambda p: p["depth"] == 1, 6),
          ("3수", lambda p: (p["type"] == "open4") or (p["type"] == "defend" and p["depth"] <= 3), 8),
          ("5수", lambda p: p["type"] == "fourthree", 8),
          ("긴 수읽기", lambda p: p["type"] in ("vcf", "three") or (p["type"] == "defend" and p["depth"] >= 4), 8)]
out = []
for g, f, n in groups:
    for p in pick(f, n): out.append(dict(id=p["id"], group=g, type=p["type"], depth=p["depth"], moves=p["moves"], answers=p["answers"]))
json.dump(out, open(os.path.join(HERE, "quiz_set.json"), "w"), ensure_ascii=False, indent=1)
print(len(out), {g: sum(1 for q in out if q["group"] == g) for g, _, _ in groups})
