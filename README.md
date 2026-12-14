# 두근두근 오목 — 몇 수 앞을 읽는 연습

「두근두근 오목」 영상 시리즈와 짝을 이루는 정적 웹앱(GitHub Pages용, 서버 없음).

- `docs/` = 웹앱(Pages 폴더). 영상 따라가기 · 수읽기 도장(5단계 + 종합 도전) · 컴퓨터와 한 판(4단계) · AI 대결 결과 · 내 기록(이 브라우저에만 저장).
- `docs/js/rules.js` 판정 · 수읽기 엔진(연속 4 · 열린 3 공격 탐색), `docs/js/ai.js` 컴퓨터 상대, `docs/js/app.js` 화면.
- `tools/gen_problems.js` 엔진끼리 둔 판에서 문제 찾기 → `tools/build_problems.js` 두 규칙(자유 오목 · 쌍삼 금지)으로 다시 검산해 `docs/data/problems.json`. 정답이 두 규칙에서 같은 판만, 정답은 모두 인정.
- `arena/` AI 오목 대결: `players.py`(선수: 탐색 엔진 · Claude · GPT · Gemini, 구독 CLI만 — Qwen · Gemma 로컬 모델 자리는 있지만 이번 대결에는 나오지 않음), `arena.py quiz|game|league|report`, `make_quiz.py`, 결과 `arena/results/`, 기보 `arena/games/`.

로컬에서 보기: `python3 -m http.server 8792 --directory docs` → http://127.0.0.1:8792

규칙: 15×15, 다섯 이상이면 승리(자유 오목). '우리 학교 규칙'을 켜면 양쪽 모두 쌍삼(열린 3 두 개 동시) 금지, 4-4는 허용 — 국제 렌주 규칙과 다름.
