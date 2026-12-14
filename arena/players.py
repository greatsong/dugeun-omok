"""AI 선수들: 판 글자 그림을 받아 좌표 하나(예: H8)를 돌려준다. 모두 구독 CLI · 로컬 모델(유료 API 안 씀)."""
import json, os, re, shutil, subprocess, tempfile, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
COLS = "ABCDEFGHIJKLMNO"
AGY = os.path.expanduser("~/.local/bin/agy")

def board_text(moves):
    g = [["." for _ in range(15)] for _ in range(15)]
    for i, (c, r) in enumerate(moves): g[r][c] = "X" if i % 2 == 0 else "O"
    rows = ["    " + " ".join(COLS)]
    for r in range(14, -1, -1): rows.append(f"{r+1:>2}  " + " ".join(g[r]))
    return "\n".join(rows)

def name(m): return COLS[m[0]] + str(m[1] + 1)

def prompt(moves, note=""):
    me = "Black (X)" if len(moves) % 2 == 0 else "White (O)"
    hist = " ".join(f"{i+1}.{name(m)}" for i, m in enumerate(moves)) or "(none)"
    return f"""You are playing Gomoku (Omok) on a 15x15 board. Free-style rules: the first player to get five or more stones in a row (horizontal, vertical or diagonal) wins. No forbidden moves.
You are {me}. It is your turn.

Columns are A-O (left to right), rows 1-15 (bottom to top). X = Black, O = White, . = empty.

{board_text(moves)}

Moves so far: {hist}
{note}
Think about: can you make five now? must you block the opponent's four or open three? can you build a double threat (4-3, 4-4)?
Do not run any tools, commands or code. Reason by yourself.
Reply with your move on the last line exactly in this form:
MOVE: H8"""

def parse(txt):
    m = re.findall(r"MOVE\s*[:：]\s*\**\s*([A-Oa-o])\s*(1[0-5]|[1-9])\b", txt or "")
    if not m: return None
    c, r = m[-1]; return [COLS.index(c.upper()), int(r) - 1]

def _clean_env():
    return {k: v for k, v in os.environ.items() if not (k.startswith("CLAUDE") or k.startswith("ANTHROPIC") or k in ("OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"))}

def ask_claude(p, model="opus", timeout=600):
    with tempfile.TemporaryDirectory() as d:
        r = subprocess.run(["claude", "-p", "--model", model, "--output-format", "text",
                            "--disallowedTools", "Bash,Read,Write,Edit,Glob,Grep,WebFetch,WebSearch,Task,NotebookEdit"],
                           input=p, capture_output=True, text=True, cwd=d, env=_clean_env(), timeout=timeout)
        return r.stdout

def ask_codex(p, model="gpt-6.3-astra", effort="medium", timeout=900):
    with tempfile.TemporaryDirectory() as d:
        ans = os.path.join(d, "a.md")
        env = dict(_clean_env(), PATH=os.path.expanduser("~/.local/bin") + ":/opt/homebrew/bin:" + os.environ.get("PATH", ""))
        subprocess.run(["codex", "exec", "-m", model, "-c", f'model_reasoning_effort="{effort}"', "-s", "read-only",
                        "--skip-git-repo-check", "-o", ans, "-"], input=p, capture_output=True, text=True, cwd=d, env=env, timeout=timeout)
        return open(ans).read() if os.path.exists(ans) else ""

def ask_gemini(p, model="gemini-4-neon-medium", timeout=600):
    d = tempfile.mkdtemp(prefix="omok_")
    try:
        env = {k: v for k, v in os.environ.items() if k in ("HOME", "USER", "LANG", "TMPDIR", "PATH")}
        env["PATH"] = os.path.dirname(AGY) + ":" + env.get("PATH", "/usr/bin:/bin")
        r = subprocess.run([AGY, "-p", p, "--model", model, "--settings", json.dumps({"permissions": {"allow": []}}),
                            "--output-format", "json", "--disable-slash-commands"], cwd=d, env=env, capture_output=True, text=True, timeout=timeout)
        lines = [l for l in r.stdout.strip().splitlines() if l.startswith("{")]
        if not lines: return ""
        j = json.loads(lines[-1]); return j.get("response") or ""
    finally:
        shutil.rmtree(d, ignore_errors=True)

def ask_ollama(p, model, think=True, n=3000, timeout=1800):
    # Qwen 27B는 이 맥미니 GPU 메모리로 긴 생각(수천 토큰)을 하면 중간에 메모리 부족으로 멈춤 → 생각 끄고 짧게(보고서에 조건으로 적음)
    body = {"model": model, "prompt": p, "stream": False, "think": think, "keep_alive": "20m",
            "options": {"num_predict": n, "num_ctx": 4096 if think else 3072, "num_batch": 64 if think else 32, "temperature": 0.6}}
    r = json.load(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:11434/api/generate",
            data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}), timeout=timeout))
    return r.get("response", "")

def ask_engine(moves, level=3):
    r = subprocess.run(["node", os.path.join(HERE, "engine_move.js")], input=json.dumps({"moves": moves, "level": level}),
                       capture_output=True, text=True, timeout=60)
    c, r_ = map(int, r.stdout.split()); return f"MOVE: {COLS[c]}{r_+1}"

PLAYERS = {
    "engine":  {"label": "탐색 엔진(고수)", "ask": lambda p, mv: ask_engine(mv, 3)},
    "claude":  {"label": "Claude Opus 5.5", "ask": lambda p, mv: ask_claude(p, "opus")},
    "gpt":     {"label": "GPT 6.3 Astra (Codex, 생각 중간)", "ask": lambda p, mv: ask_codex(p)},
    "gemini":  {"label": "Gemini 4 Neon (생각 중간)", "ask": lambda p, mv: ask_gemini(p)},
    "qwen":    {"label": "Qwen 3.8 27B (로컬, 생각 끔)", "ask": lambda p, mv: ask_ollama(p + "\nAnswer briefly: at most 3 short sentences, then the MOVE line.", "qwen3.8:27b", think=False, n=350)},
    "gemma":   {"label": "Gemma 4 26B (로컬)", "ask": lambda p, mv: ask_ollama(p, "gemma4:26b")},
}
