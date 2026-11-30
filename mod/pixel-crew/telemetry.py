#!/usr/bin/env python3
"""pixel-crew telemetry: real per-session usage for live Antigravity (agy) and Claude Code agents.

Read-only, stdlib-only, zero network, zero disk writes. Run as: python3 -I -B telemetry.py ADDR:PID ...
(PID = the Herdr terminal's foreground pid from `hc get`). Prints one JSON object to stdout.

Antigravity: the agy process holds ~/.gemini/antigravity-cli/presence/<uuid>.lock for its ACTIVE
conversation (lsof), which names brain/<uuid>/.system_generated/logs/transcript.jsonl.
In those step rows `input_tokens` EXCLUDES cache reads (a full re-read shows as input=434k, cr=0; the
next step input=3k, cr=434k), so prompt = input + cache_read:
  context % = last step prompt / 1M;  cache hit % = sum(cr) / sum(input + cr).
Claude Code: ~/.claude/sessions/<pid>.json names the sessionId -> ~/.claude/projects/*/<id>.jsonl,
deduped by message id: context % = last prompt (in + cr + cw) / window; cache hit % = cr / (in + cr + cw).
"""
import calendar
import glob
import json
import os
import re
import subprocess
import sys
import time

HOME = os.path.expanduser("~")
AGY = os.path.join(HOME, ".gemini", "antigravity-cli")
CLAUDE = os.path.join(HOME, ".claude")
GEMINI_WINDOW = 1_000_000
CLAUDE_WINDOW = 200_000
RATE_FILES = [
    os.path.join(CLAUDE, "statusline", "rate_limits.json"),
    os.path.join(CLAUDE, "rate_limits.json"),
    os.path.join(HOME, ".cache", "pixel-crew", "rate_limits.json"),
]
RE_TUID = re.compile(rb'"tool_use_id":"([A-Za-z0-9_\-]{6,80})"')
UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"


def sh(args, timeout=4):
    try:
        r = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
        return r.stdout if r.returncode in (0, 1) else ""
    except Exception:
        return ""


def proc_table():
    rows = {}
    for line in sh(["ps", "-axo", "pid=,ppid=,comm="]).splitlines():
        parts = line.split(None, 2)
        if len(parts) == 3 and parts[0].isdigit():
            rows[int(parts[0])] = (int(parts[1]), os.path.basename(parts[2].strip()))
    return rows


def find_agent_pid(pid, table):
    """The pid itself if it is agy/claude, else its nearest such descendant."""
    kids = {}
    for p, (pp, _) in table.items():
        kids.setdefault(pp, []).append(p)
    queue = [pid]
    while queue:
        p = queue.pop(0)
        name = table.get(p, (0, ""))[1]
        if name in ("agy", "claude"):
            return p, name
        queue.extend(sorted(kids.get(p, [])))
    return None, None


def pct(num, den):
    return round(100.0 * num / den, 1) if den else None


# ---------------- running tasks (both sources) ----------------
# tasks: [{title, status: "in_progress"|"pending"|"done", kind: "step"|"tool"|"subagent"}]
# step = the agent's own checklist (agy update_steps / Claude TaskCreate+TaskUpdate or TodoWrite);
# tool / subagent = calls with no result yet (in flight). The UI hides in-flight rows once the agent
# is no longer working, so a call orphaned by an interrupt never shows as running.
SUBAGENT_TOOLS = {"invoke_subagent", "Agent", "Task"}
MAX_INFLIGHT = 6


def _unq(v):
    """agy args are JSON-encoded strings ('"ls -la"'); decode once, keep non-strings."""
    if isinstance(v, str):
        try:
            d = json.loads(v)
            return d if isinstance(d, str) else v
        except Exception:
            return v
    return v


def _brief(args):
    a = {k: _unq(v) for k, v in (args or {}).items()} if isinstance(args, dict) else {}
    for k in ("toolSummary", "description", "Role", "TaskDescription", "subject"):
        if isinstance(a.get(k), str) and a[k].strip():
            return a[k].strip()
    for k in ("Path", "AbsolutePath", "file_path", "notebook_path", "TargetFile"):
        if isinstance(a.get(k), str) and a[k]:
            return os.path.basename(a[k].rstrip("/"))
    for k in ("CommandLine", "command", "query", "pattern", "url", "prompt", "Prompt"):
        if isinstance(a.get(k), str) and a[k].strip():
            return a[k].strip().splitlines()[0]
    return ""


def _tool_task(name, args):
    b = _brief(args)
    title = f"{name} · {b}" if b else str(name)
    return {"title": title[:96], "status": "in_progress", "kind": "subagent" if name in SUBAGENT_TOOLS else "tool"}


def _norm_status(st):
    st = str(st or "").lower()
    return "done" if st in ("done", "completed", "complete") else "in_progress" if st in ("in_progress", "running", "active") else "pending"


# ---------------- Antigravity / Gemini ----------------
def gemini_name(model_id):
    """'gemini-4-neon-high' -> ('Gemini 4 Neon', 'high', 'gemini_neon')."""
    m = re.match(r"gemini-(\d+(?:\.\d+)?)-([a-z]+)(?:-([a-z]+))?", model_id or "")
    if not m:
        return model_id, None, "gemini_neon"
    ver, fam, eff = m.groups()
    key = {"carbon": "gemini_carbon", "neon": "gemini_neon", "hydrogen": "gemini_hydrogen"}.get(fam, "gemini_neon")
    eff = {"medium": "med"}.get(eff, eff)
    return f"Gemini {ver} {fam.capitalize()}", eff, key


def agy_uuid(pid):
    out = sh(["lsof", "-n", "-P", "-a", "-p", str(pid), "-Fn"])
    names = [l[1:] for l in out.splitlines() if l.startswith("n")]
    for n in names:
        m = re.search(r"/presence/(" + UUID + r")\.lock$", n)
        if m:
            return m.group(1), "presence-lock"
    # Fallback: the most recently written transcript among the brain dirs it holds open.
    held = {m.group(1) for n in names for m in [re.search(r"/brain/(" + UUID + r")", n)] if m}
    best = None
    for u in held:
        f = os.path.join(AGY, "brain", u, ".system_generated", "logs", "transcript.jsonl")
        if os.path.exists(f) and (best is None or os.path.getmtime(f) > best[1]):
            best = (u, os.path.getmtime(f))
    return (best[0], "open-dir-recency") if best else (None, None)


def _mtime(f):
    try:
        return os.path.getmtime(f)
    except OSError:
        return None


# Readable session title: strips <USER_REQUEST>/<tag> wrappers, leading quote marks, slash commands
# (/goal ...), "Read AGENTS.md, .agents/..." boilerplate and polite/filler openers ("Can you", "Please",
# "I want to", "Help me", "Act as", "my"), collapses whitespace, capitalizes the first letter and caps at
# `n` chars on a word boundary. The full raw prompt stays available via raw_title() for the tooltip.
RE_TAG = re.compile(r"</?[A-Za-z_][\w-]*(?:\s[^>]*)?>")
_FILE = r"(?:@?[\w./~-]*\.(?:md|mdx|txt|json|ya?ml|toml)\b|@?\.?agents/\S*|@\S+)"
RE_READ = re.compile(r"^(?:read|open|load|see|check|review)\s+(?:the\s+)?" + _FILE + r"(?:[\s,;]*(?:and\s+|&\s*)?" + _FILE + r")*[\s,.:;-]*", re.I)
RE_FILEONLY = re.compile(r"^" + _FILE + r"[\s,.:;-]*", re.I)
RE_LEAD = re.compile(r"^(?:(?:can|could|would|will)\s+you(?:\s+please)?|please|pls|kindly|i\s+(?:want|need|would\s+like|'d\s+like|wanna)\s+(?:you\s+)?to|i'd\s+like\s+to|help\s+me(?:\s+to)?|act\s+as(?:\s+(?:a|an|the))?|let'?s|and(?:\s+then)?|then|my|the|so|ok(?:ay)?|hey|hi)\b[\s,.:;-]*", re.I)
def strip_boiler(t):
    for _ in range(8):
        u = RE_READ.sub("", t, count=1)
        u = RE_FILEONLY.sub("", u, count=1)
        u = re.sub(r"^/[\w:-]+\s*", "", u)
        u = RE_LEAD.sub("", u, count=1)
        u = re.sub(r"^[\s>*#\-`\"',.:;]+", "", u)
        if u == t:
            break
        t = u
    return t

def cap_words(t, n):
    if len(t) <= n:
        return t
    cut = t[:n + 1].rsplit(" ", 1)[0] if " " in t[:n + 1] else t[:n]
    if len(cut) < n * 0.5:
        cut = t[:n]
    cut = re.sub(r"(?:\s+(?:the|a|an|and|or|of|to|for|in|on|with|at|by|my|then))+$", "", cut, flags=re.I)
    return cut.rstrip(" ,.;:-/(") + "…"

def clean_title(s, n=22):
    if not isinstance(s, str):
        return None
    for line in RE_TAG.sub("\n", s).splitlines():
        t = re.sub(r"^[\s>*#\-`\"']+", "", line)
        t = re.sub(r"\s+", " ", strip_boiler(t)).strip(" .:;-,")
        if len(t) < 3 or not re.search(r"[A-Za-z\u0590-\u05FF]", t):
            continue
        return cap_words(t[0].upper() + t[1:], n)
    return None

def raw_title(s, n=240):
    if not isinstance(s, str):
        return None
    t = re.sub(r"\s+", " ", RE_TAG.sub(" ", s)).strip()
    return (t[:n].rstrip() + "…") if len(t) > n else (t or None)


def agy_session(uuid):
    f = os.path.join(AGY, "brain", uuid, ".system_generated", "logs", "transcript.jsonl")
    if not os.path.exists(f):
        return {"source": "antigravity", "uuid": uuid, "transcript": None}
    s_in = s_out = s_cr = 0
    last = None
    tool = None
    steps = 0
    plan = None          # latest update_steps checklist
    pending = []         # tool calls of the latest model turn still waiting for their GENERIC result
    bg = {}              # background task id -> tool task (RUNNING result since the last user input)
    title = title_raw = None  # first clean USER_INPUT line (+ its raw text for tooltips)
    with open(f, "rb") as fh:
        for raw in fh:
            if b'"USER_INPUT"' in raw:
                pending, bg = [], {}
                if title is None:
                    try:
                        _c = str(json.loads(raw).get("content") or "")
                        title, title_raw = clean_title(_c), raw_title(_c)
                    except Exception:
                        pass
                continue
            if b'"GENERIC"' in raw:  # one result row per tool call, in call order
                try:
                    d = json.loads(raw)
                except Exception:
                    continue
                call = pending.pop(0) if pending else None
                if d.get("status") == "RUNNING" and call:
                    m = re.search(r"task id: (\S+)", str(d.get("content") or ""))
                    bg[m.group(1) if m else f"step-{d.get('step_index')}"] = call
                continue
            if b'"SYSTEM_MESSAGE"' in raw and bg:  # completion notices name the background task id
                txt = raw.decode("utf-8", "replace")
                for k in [k for k in bg if k in txt]:
                    bg.pop(k)
                continue
            if b'"input_tokens"' not in raw:
                continue
            try:
                d = json.loads(raw)
            except Exception:
                continue
            if "model" not in d:
                continue
            calls = d.get("tool_calls") if isinstance(d.get("tool_calls"), list) else []
            if calls:
                pending = []
                for t in calls:
                    if not isinstance(t, dict):
                        continue
                    if t.get("name") == "update_steps":
                        try:
                            raw_steps = (t.get("args") or {}).get("steps")
                            lst = json.loads(raw_steps) if isinstance(raw_steps, str) else raw_steps
                            plan = [{"title": str(x.get("title") or "")[:96], "status": _norm_status(x.get("status")), "kind": "step"}
                                    for x in lst if isinstance(x, dict)]
                        except Exception:
                            pass
                    pending.append(_tool_task(t.get("name"), t.get("args")))
            i, o, c = int(d.get("input_tokens") or 0), int(d.get("output_tokens") or 0), int(d.get("cache_read_tokens") or 0)
            s_in += i; s_out += o; s_cr += c; steps += 1
            last = d
            for t in d.get("tool_calls") or []:
                if t.get("name"):
                    tool = t["name"]
    if not last:
        return {"source": "antigravity", "uuid": uuid, "transcript": f, "steps": 0, "title": title, "title_raw": title_raw}
    name, effort, key = gemini_name(last.get("model"))
    prompt = int(last.get("input_tokens") or 0) + int(last.get("cache_read_tokens") or 0)
    return {
        "source": "antigravity", "uuid": uuid, "transcript": f, "steps": steps, "title": title, "title_raw": title_raw,
        "model_id": last.get("model"), "model": name, "effort": effort, "key": key,
        "ctx": pct(prompt, GEMINI_WINDOW), "ctx_tokens": prompt, "ctx_max": GEMINI_WINDOW,
        "cache": pct(s_cr, s_in + s_cr),
        "tokens": {"in": s_in, "out": s_out, "cr": s_cr, "cw": 0, "total": s_in + s_out + s_cr},
        "tool": tool, "updated": last.get("created_at"), "transcript_mtime": _mtime(f),
        "tasks": (plan or []) + [x for x in pending if not x["title"].startswith("update_steps")][:MAX_INFLIGHT]
                 + list(bg.values())[:MAX_INFLIGHT],
    }


# ---------------- Claude Code ----------------
def claude_name(model_id):
    m = re.match(r"claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)", model_id or "")
    if not m:
        return model_id, "opus_cyber"
    fam, major, minor = m.groups()
    key = {"opus": "opus_cyber", "sonnet": "sonnet_4", "haiku": "haiku_3", "fable": "fable_2"}.get(fam, "opus_cyber")
    return f"{fam.capitalize()} {major}{'.' + minor if minor else ''}", key


def claude_jsonl(pid):
    sid = cwd = None
    try:
        with open(os.path.join(CLAUDE, "sessions", f"{pid}.json")) as fh:
            meta = json.load(fh)
        sid, cwd = meta.get("sessionId"), meta.get("cwd")
    except Exception:
        pass
    if sid:
        hits = glob.glob(os.path.join(CLAUDE, "projects", "*", f"{sid}.jsonl"))
        if hits:
            return hits[0], sid, "session-file"
    if cwd:  # fallback: most recent session log in this workspace
        slug = re.sub(r"[^A-Za-z0-9]", "-", cwd)
        files = glob.glob(os.path.join(CLAUDE, "projects", slug, "*.jsonl"))
        if files:
            f = max(files, key=os.path.getmtime)
            return f, os.path.basename(f)[:-6], "cwd-recency"
    return None, sid, None


def claude_session(pid):
    f, sid, how = claude_jsonl(pid)
    if not f:
        return {"source": "claude", "session": sid, "transcript": None}
    seen = {}
    order = []
    tool = None
    todos = None            # latest TodoWrite list
    tasks = {}              # TaskCreate/TaskUpdate state: id -> task (ids are sequential per session)
    calls = {}              # tool_use id -> in-flight task (popped when its tool_result arrives)
    named = prompt1 = prompt1_raw = None  # latest customTitle/aiTitle (custom wins), first clean user prompt
    custom = False
    with open(f, "rb") as fh:
        for raw in fh:
            if b'Title":"' in raw and (b'"customTitle"' in raw or b'"aiTitle"' in raw):
                for m in RE_TITLE2.finditer(raw):
                    is_custom = m.group(1) == b"customTitle"
                    if is_custom or not custom:
                        named, custom = clean_title(_unesc(m.group(2))) or named, custom or is_custom
                continue
            if prompt1 is None and b'"type":"user"' in raw and b'"tool_result"' not in raw and b'"isMeta":true' not in raw:
                try:
                    c = (json.loads(raw).get("message") or {}).get("content")
                    if isinstance(c, list):
                        c = next((x.get("text") for x in c if isinstance(x, dict) and x.get("type") == "text"), None)
                    if isinstance(c, str) and not c.lstrip().startswith(("<command", "<local-command", "Caveat:")):
                        prompt1, prompt1_raw = clean_title(c), raw_title(c)
                except Exception:
                    pass
            if b'"tool_result"' in raw:
                for m in RE_TUID.finditer(raw):
                    calls.pop(m.group(1).decode(), None)
            if b'"assistant"' not in raw or b'"usage"' not in raw:
                continue
            try:
                d = json.loads(raw)
            except Exception:
                continue
            if d.get("type") != "assistant" or d.get("isSidechain"):
                continue
            m = d.get("message") or {}
            u = m.get("usage") or {}
            mid = m.get("id") or d.get("uuid")
            if mid not in seen:
                order.append(mid)
            seen[mid] = (m.get("model"), u)
            for c in m.get("content") or []:
                if isinstance(c, dict) and c.get("type") == "tool_use" and c.get("name"):
                    tool = c["name"]
                    inp = c.get("input") if isinstance(c.get("input"), dict) else {}
                    if tool == "TodoWrite" and isinstance(inp.get("todos"), list):
                        todos = [{"title": str((x.get("activeForm") if _norm_status(x.get("status")) == "in_progress" else None)
                                               or x.get("content") or "")[:96],
                                  "status": _norm_status(x.get("status")), "kind": "step"}
                                 for x in inp["todos"] if isinstance(x, dict)]
                    elif tool == "TaskCreate":
                        tid = str(len(tasks) + 1)
                        tasks[tid] = {"title": str(inp.get("subject") or inp.get("description") or "task")[:96],
                                      "active": inp.get("activeForm"), "status": "pending", "kind": "step"}
                    elif tool == "TaskUpdate" and str(inp.get("taskId")) in tasks:
                        t_ = tasks[str(inp.get("taskId"))]
                        if inp.get("status") == "deleted":
                            tasks.pop(str(inp.get("taskId")))
                        else:
                            if inp.get("status"):
                                t_["status"] = _norm_status(inp["status"])
                            if inp.get("subject"):
                                t_["title"] = str(inp["subject"])[:96]
                            if inp.get("activeForm"):
                                t_["active"] = inp["activeForm"]
                    if c.get("id") and tool not in ("TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "TaskGet"):
                        calls[c["id"]] = _tool_task(tool, inp)
    if not order:
        return {"source": "claude", "session": sid, "transcript": f, "messages": 0, "title": named or prompt1, "title_raw": prompt1_raw}
    t_in = t_out = t_cr = t_cw = 0
    for mid in order:
        u = seen[mid][1]
        t_in += int(u.get("input_tokens") or 0); t_out += int(u.get("output_tokens") or 0)
        t_cr += int(u.get("cache_read_input_tokens") or 0); t_cw += int(u.get("cache_creation_input_tokens") or 0)
    model_id, lu = seen[order[-1]]
    if model_id == "<synthetic>":
        model_id = next((seen[x][0] for x in reversed(order) if seen[x][0] != "<synthetic>"), model_id)
    prompt = int(lu.get("input_tokens") or 0) + int(lu.get("cache_read_input_tokens") or 0) + int(lu.get("cache_creation_input_tokens") or 0)
    window = CLAUDE_WINDOW if prompt <= CLAUDE_WINDOW and "[1m]" not in (model_id or "") else 1_000_000
    name, key = claude_name(model_id)
    return {
        "source": "claude", "session": sid, "match": how, "transcript": f, "messages": len(order),
        "title": named or prompt1, "title_raw": prompt1_raw,
        "model_id": model_id, "model": name, "key": key,
        "ctx": pct(prompt, window), "ctx_tokens": prompt, "ctx_max": window,
        "cache": pct(t_cr, t_in + t_cr + t_cw),
        "tokens": {"in": t_in, "out": t_out, "cr": t_cr, "cw": t_cw, "total": t_in + t_out + t_cr + t_cw},
        "tool": tool, "transcript_mtime": _mtime(f),
        "tasks": claude_tasks(todos, tasks, calls),
    }


def claude_tasks(todos, tasks, calls):
    if tasks:
        steps = [{"title": str((t["active"] if t["status"] == "in_progress" and t.get("active") else t["title"]))[:96],
                  "status": t["status"], "kind": "step"} for t in tasks.values()]
    else:
        steps = todos or []
    return steps + list(calls.values())[-MAX_INFLIGHT:]


def rate_limits():
    for p in RATE_FILES:
        try:
            with open(p) as fh:
                raw = json.load(fh)
        except Exception:
            continue
        rl = raw.get("rate_limits", raw) if isinstance(raw, dict) else {}
        out = {"found": True, "file": p, "age_s": round(time.time() - os.path.getmtime(p))}
        for k in ("seven_day", "five_hour", "seven_day_fable"):
            v = rl.get(k) if isinstance(rl, dict) else None
            if isinstance(v, dict):
                p_ = v.get("used_percentage", v.get("utilization", v.get("pct")))
                if isinstance(p_, (int, float)):
                    out[k] = float(p_)
            elif isinstance(v, (int, float)):
                out[k] = float(v)
        return out
    return {"found": False}


# ---------------- --totals: aggregate usage across every local session ----------------
# Scans ~/.claude/projects/*/*.jsonl and brain/*/.system_generated/logs/transcript.jsonl touched in
# the last 31 days (mtime). Claude: dedupe by message id, total = in + out + cr + cw, cache = cr/(in+cr+cw).
# Gemini (exact formula): total = input + cache_read + output, cache = cr / (input + cr).
# Fable is its own provider (separate weekly meter), never folded into the Claude total.
# insights[range]: models (per display name), workspaces (top 6), watch (<=6 sessions tagged cold-cache /
# top-burn / heavy-ctx), peak (today: best 3-hour window; 7d/30d: peak day), avg_per_call, heavy_share_pct
# (Opus+Fable share of Anthropic calls). Same single scan, no extra reads.
# BYOK $ and Grok runs have no standard local log: reported as null (UI shows "—"), never invented.
RANGES = ("today", "d7", "d30")
RE_USAGE = re.compile(rb'"(input_tokens|output_tokens|cache_read_input_tokens|cache_creation_input_tokens)":(\d+)')
RE_MODEL = re.compile(rb'"model":"([^"]{1,80})"')
RE_MSGID = re.compile(rb'"id":"(msg_[^"]{1,80})"')
RE_TS = re.compile(rb'"timestamp":"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)')
RE_TITLE = re.compile(rb'"(?:customTitle|aiTitle)":"((?:[^"\\]|\\.){1,160})"')
RE_TITLE2 = re.compile(rb'"(customTitle|aiTitle)":"((?:[^"\\]|\\.){1,160})"')
RE_CWD = re.compile(rb'"cwd":"((?:[^"\\]|\\.){1,300})"')


def _epoch(iso):
    try:
        return calendar.timegm(time.strptime(iso[:19], "%Y-%m-%dT%H:%M:%S"))
    except Exception:
        return None


def _bucket():
    return {"in": 0, "out": 0, "cr": 0, "cw": 0, "total": 0, "calls": 0}


def _add(b, i, o, cr, cw, total):
    b["in"] += i; b["out"] += o; b["cr"] += cr; b["cw"] += cw; b["total"] += total; b["calls"] += 1


def _unesc(raw):
    try:
        return json.loads(b'"' + raw + b'"')
    except Exception:
        return raw.decode("utf-8", "replace")


def claude_file_rows(f):
    """-> (rows [(epoch, model, in, out, cr, cw)], title, cwd). Regex on raw bytes: no full json.loads."""
    # Whole-buffer find() jumps between assistant rows and never splits the huge request-blob lines
    # (splitting ~450 MB into lines is what made a line loop slow).
    msgs = {}
    with open(f, "rb") as fh:
        buf = fh.read()
    pos = 0
    while True:
        i = buf.find(b'"type":"assistant"', pos)
        if i < 0:
            break
        s = buf.rfind(b"\n", 0, i) + 1
        e = buf.find(b"\n", i)
        e = len(buf) if e < 0 else e
        pos = e
        raw = buf[s:e]
        k = raw.rfind(b'"usage":{')
        if k < 0:
            continue
        mm = RE_MODEL.search(raw)
        if not mm or mm.group(1) == b"<synthetic>":
            continue
        u = {}
        for m in RE_USAGE.finditer(raw, k, k + 600):
            u.setdefault(m.group(1), int(m.group(2)))  # first = top-level (before iterations[])
        ts = RE_TS.search(raw)
        mid = RE_MSGID.search(raw)
        key = mid.group(1) if mid else len(msgs)
        msgs[key] = (_epoch(ts.group(1).decode()) if ts else None, mm.group(1).decode(),
                     u.get(b"input_tokens", 0), u.get(b"output_tokens", 0),
                     u.get(b"cache_read_input_tokens", 0), u.get(b"cache_creation_input_tokens", 0))
    title = cwd = None
    tail = max(0, len(buf) - 2_000_000)  # titles repeat through the log: latest one is near the end
    hits = list(RE_TITLE.finditer(buf, tail)) or [m for m in [RE_TITLE.search(buf)] if m]
    if hits:
        title = _unesc(hits[-1].group(1))
    c = RE_CWD.search(buf, 0, 200000)
    if c:
        cwd = _unesc(c.group(1))
    return list(msgs.values()), title, cwd


def gemini_file_rows(f):
    rows, title = [], None
    with open(f, "rb") as fh:
        for raw in fh:
            if title is None and b'"USER_INPUT"' in raw:
                try:
                    c = str(json.loads(raw).get("content") or "")
                    c = re.sub(r"</?USER_REQUEST>", "", c).strip().splitlines()
                    title = (c[0] if c else "").strip()[:80] or None
                except Exception:
                    pass
                continue
            if b'"input_tokens"' not in raw:
                continue
            try:
                d = json.loads(raw)
            except Exception:
                continue
            if "model" not in d:
                continue
            rows.append((_epoch(d.get("created_at") or ""), d.get("model") or "",
                         int(d.get("input_tokens") or 0), int(d.get("output_tokens") or 0),
                         int(d.get("cache_read_tokens") or 0), 0))
    return rows, title


def totals():
    t0 = time.time()
    now = time.time()
    lt = time.localtime(now)
    midnight = time.mktime((lt.tm_year, lt.tm_mon, lt.tm_mday, 0, 0, 0, 0, 0, -1))
    days30 = [time.strftime("%Y-%m-%d", time.localtime(midnight - 86400 * k + 43200)) for k in range(29, -1, -1)]
    days = days30[-7:]
    starts = {"today": midnight, "d7": midnight - 6 * 86400, "d30": midnight - 29 * 86400}
    cutoff = now - 31 * 86400
    prov = {p: {r: _bucket() for r in RANGES} for p in ("claude", "fable", "gemini")}
    tiers = {r: {"carbon": 0, "neon": 0, "hydrogen": 0} for r in RANGES}
    claude_models = {r: {} for r in RANGES}
    model_b = {r: {} for r in RANGES}  # raw model id -> bucket (Insights: per-model efficiency)
    # Range series (one pass): 24 local hours today, 30 local days (7-day view = last 7), 5 weekly buckets.
    # Each point: per-provider tokens + calls + cache numerator/denominator (cache % = cr / den).
    pt = lambda: {"claude": 0, "fable": 0, "gemini": 0, "calls": 0, "cr": 0, "den": 0}
    hourly = [pt() for _ in range(24)]
    daily = {d: pt() for d in days30}
    sessions = []
    scanned = 0

    def ingest(rows, provider_of, sess):
        for ep, model, i, o, cr, cw in rows:
            if ep is None or ep < starts["d30"]:
                continue
            p = provider_of(model)
            total = i + o + cr + cw
            den = i + cr + (0 if p == "gemini" else cw)
            day = time.strftime("%Y-%m-%d", time.localtime(ep))
            pts = [daily[day]] if day in daily else []
            if ep >= midnight:
                pts.append(hourly[min(23, time.localtime(ep).tm_hour)])
            for q in pts:
                q[p] += total; q["calls"] += 1; q["cr"] += cr; q["den"] += den
            for r in RANGES:
                if ep >= starts[r]:
                    _add(prov[p][r], i, o, cr, cw, total)
                    _add(sess["r"][r], i, o, cr, cw, total)
                    mb = model_b[r].get(model)
                    if mb is None:
                        mb = model_b[r][model] = _bucket()
                    _add(mb, i, o, cr, cw, total)
                    if p == "gemini":
                        fam = (re.match(r"gemini-[\d.]+-([a-z]+)", model) or [None, "neon"])[1]
                        if fam in tiers[r]:
                            tiers[r][fam] += total
                    else:
                        claude_models[r][model] = claude_models[r].get(model, 0) + total
            sess["last"] = max(sess["last"], ep)
            sess["models"][model] = sess["models"].get(model, 0) + total

    for f in glob.glob(os.path.join(CLAUDE, "projects", "*", "*.jsonl")):
        try:
            if os.path.getmtime(f) < cutoff:
                continue
            rows, title, cwd = claude_file_rows(f)
        except Exception:
            continue
        scanned += 1
        sess = {"source": "claude", "id": os.path.basename(f)[:-6], "title": title,
                "workspace": os.path.basename(cwd) if cwd else None, "last": 0, "models": {},
                "r": {r: _bucket() for r in RANGES}}
        ingest(rows, lambda m: "fable" if "fable" in m else "claude", sess)
        sessions.append(sess)

    for f in glob.glob(os.path.join(AGY, "brain", "*", ".system_generated", "logs", "transcript.jsonl")):
        try:
            if os.path.getmtime(f) < cutoff:
                continue
            rows, title = gemini_file_rows(f)
        except Exception:
            continue
        scanned += 1
        uuid = f.split(os.sep + "brain" + os.sep)[1].split(os.sep)[0]
        sess = {"source": "antigravity", "id": uuid, "title": title, "workspace": "Antigravity",
                "last": 0, "models": {}, "r": {r: _bucket() for r in RANGES}}
        ingest(rows, lambda m: "gemini", sess)
        sessions.append(sess)

    def finish(b, gem):
        den = b["in"] + b["cr"] + (0 if gem else b["cw"])
        return dict(b, cache=pct(b["cr"], den))

    out_prov = {p: {r: finish(prov[p][r], p == "gemini") for r in RANGES} for p in prov}
    for r in RANGES:
        out_prov["gemini"][r]["tiers"] = tiers[r]
        mix = {}  # display name -> tokens, summed (several raw ids can share a name); incl. Fable for the merged card
        for m, v in claude_models[r].items():
            mix[claude_name(m)[0]] = mix.get(claude_name(m)[0], 0) + v
        out_prov["claude"][r]["models"] = mix

    def sess_entry(s, r):
        mid = max(s["models"], key=s["models"].get)
        if s["source"] == "claude":
            name, key = claude_name(mid)
            effort = None
        else:
            name, effort, key = gemini_name(mid)
        b = finish(s["r"][r], s["source"] == "antigravity")
        return {"source": s["source"], "id": s["id"], "title": s["title"], "workspace": s["workspace"],
                "model": name, "effort": effort, "key": key, "total": b["total"], "out": b["out"],
                "calls": b["calls"], "cache": b["cache"], "last": s["last"],
                "avg": round(b["total"] / b["calls"]) if b["calls"] else 0}

    top = {}
    for r in RANGES:
        ranked = sorted((s for s in sessions if s["r"][r]["total"] > 0), key=lambda s: -s["r"][r]["total"])[:8]
        top[r] = [sess_entry(s, r) for s in ranked]

    all_r = {}
    for r in RANGES:
        bs = [out_prov[p][r] for p in out_prov]
        cr = sum(b["cr"] for b in bs)
        cw = out_prov["claude"][r]["cw"] + out_prov["fable"][r]["cw"]
        den = sum(b["in"] + b["cr"] for b in bs) + cw
        fresh_in = sum(b["in"] for b in bs) + cw  # uncached prompt tokens (input + cache writes)
        all_r[r] = {"total": sum(b["total"] for b in bs), "out": sum(b["out"] for b in bs),
                    "fresh": fresh_in, "cr": cr,
                    "calls": sum(b["calls"] for b in bs), "cache": pct(cr, den),
                    "sessions": sum(1 for s in sessions if s["r"][r]["total"] > 0)}

    def fin(q, **kw):
        q = dict(q, **kw)
        q["total"] = q["claude"] + q["fable"] + q["gemini"]
        q["cache"] = pct(q.pop("cr"), q.pop("den"))
        return q

    lt_now = time.localtime(now)
    series_daily = [fin(dict(daily[d]), day=d) for d in days30]
    weekly = []
    for w in range(5):
        chunk = days30[w * 7:(w + 1) * 7]
        q = pt()
        for d in chunk:
            for k in q:
                q[k] += daily[d][k]
        weekly.append(fin(q, label=f"Wk {w + 1}", start=chunk[0], end=chunk[-1]))
    series = {
        "today": {"unit": "hour", "now": lt_now.tm_hour,
                  "points": [fin(dict(hourly[h]), hour=h) for h in range(24)]},
        "d7": {"unit": "day", "points": series_daily[-7:]},
        "d30": {"unit": "week", "points": weekly, "daily": series_daily},
    }

    # ---- Insights (deterministic; same scan, no extra file reads) ----
    def model_id_name(m):
        if m.startswith("gemini"):
            name, _, key = gemini_name(m)
            return name, key, "gemini"
        name, key = claude_name(m)
        return name, key, ("fable" if "fable" in m else "claude")

    insights = {}
    for r in RANGES:
        mods = {}
        for m, b in model_b[r].items():
            name, key, prov_ = model_id_name(m)
            e = mods.setdefault(name, {"name": name, "key": key, "provider": prov_, **_bucket()})
            for k in ("in", "out", "cr", "cw", "total", "calls"):
                e[k] += b[k]
        models = []
        for e in sorted(mods.values(), key=lambda x: -x["total"]):
            if e["total"] <= 0:
                continue
            den = e["in"] + e["cr"] + (0 if e["provider"] == "gemini" else e["cw"])
            models.append({"name": e["name"], "key": e["key"], "provider": e["provider"], "total": e["total"],
                           "calls": e["calls"], "avg": round(e["total"] / e["calls"]) if e["calls"] else 0,
                           "cache": pct(e["cr"], den)})
        anth_calls = sum(m["calls"] for m in models if m["provider"] != "gemini")
        heavy_calls = sum(m["calls"] for m in models if m["provider"] != "gemini" and m["key"] in ("opus_cyber", "fable_2"))

        ws = {}
        for s in sessions:
            b = s["r"][r]
            if b["total"] <= 0:
                continue
            name = s["workspace"] or "—"
            w = ws.setdefault(name, {"name": name, "sessions": 0, "total": 0, "calls": 0, "cr": 0, "den": 0})
            w["sessions"] += 1; w["total"] += b["total"]; w["calls"] += b["calls"]; w["cr"] += b["cr"]
            w["den"] += b["in"] + b["cr"] + (0 if s["source"] == "antigravity" else b["cw"])
        workspaces = [{"name": w["name"], "sessions": w["sessions"], "total": w["total"], "calls": w["calls"],
                       "cache": pct(w["cr"], w["den"])}
                      for w in sorted(ws.values(), key=lambda x: -x["total"])[:6]]

        live = [s for s in sessions if s["r"][r]["total"] > 0]
        ents = [sess_entry(s, r) for s in live]
        cold = sorted((e for e in ents if e["total"] >= 500_000 and e["cache"] is not None and e["cache"] < 75),
                      key=lambda e: e["cache"])
        heavy = sorted((e for e in ents if e["calls"] >= 3), key=lambda e: -e["avg"])
        burn = sorted(ents, key=lambda e: -e["total"])
        watch, seen_ids = [], set()
        for tag, lst, cap in (("cold-cache", cold, 2), ("top-burn", burn, 2), ("heavy-ctx", heavy, 2),
                              ("cold-cache", cold, 6), ("heavy-ctx", heavy, 6), ("top-burn", burn, 6)):
            n = sum(1 for w in watch if w["tag"] == tag)
            for e in lst:
                if len(watch) >= 6 or n >= cap:
                    break
                if e["id"] in seen_ids:
                    continue
                seen_ids.add(e["id"]); watch.append(dict(e, tag=tag)); n += 1

        tot_r = all_r[r]["total"]
        if r == "today":
            hs = [p["total"] for p in series["today"]["points"]]
            best = max(range(22), key=lambda h: sum(hs[h:h + 3]))
            v = sum(hs[best:best + 3])
            peak = {"kind": "window", "label": f"{best:02d}:00-{(best + 3) % 24:02d}:00", "total": v,
                    "share_pct": pct(v, tot_r)} if v else None
        else:
            pts = series_daily[-7:] if r == "d7" else series_daily
            pk = max(pts, key=lambda p: p["total"]) if pts else None
            peak = {"kind": "day", "label": pk["day"], "total": pk["total"], "share_pct": pct(pk["total"], tot_r)} \
                if pk and pk["total"] else None
        insights[r] = {
            "models": models, "workspaces": workspaces, "watch": watch, "peak": peak,
            "avg_per_call": round(tot_r / all_r[r]["calls"]) if all_r[r]["calls"] else 0,
            "heavy_share_pct": pct(heavy_calls, anth_calls),
            "anth_calls": anth_calls,
            "gem_tiers_calls": {t: sum(m["calls"] for m in models if m["key"] == f"gemini_{t}") for t in ("carbon", "neon", "hydrogen")},
            "heaviest": burn[0] if burn else None,
        }

    return {
        "generated_at": now, "elapsed_ms": round((time.time() - t0) * 1000), "files": scanned,
        "all": all_r, "providers": out_prov, "series": series,
        "daily": [{k: v for k, v in x.items() if k in ("day", "claude", "fable", "gemini")} for x in series_daily[-7:]],
        "top": top, "insights": insights, "rate_limits": rate_limits(),
        "byok": {"spend": None, "source": None}, "grok": {"runs": None, "source": None},
    }


def main(argv):
    if argv[:1] == ["--totals"]:
        print(json.dumps(totals()))
        return
    table = proc_table()
    agents = {}
    for arg in argv:
        addr, _, pid = arg.rpartition(":")
        if not addr or not pid.isdigit():
            continue
        apid, kind = find_agent_pid(int(pid), table)
        if not apid:
            agents[addr] = {"source": None, "pid": int(pid)}
            continue
        try:
            if kind == "agy":
                uuid, how = agy_uuid(apid)
                res = agy_session(uuid) if uuid else {"source": "antigravity", "uuid": None}
                res["match"] = how
            else:
                res = claude_session(apid)
        except Exception as e:  # never let one agent break the rest
            res = {"source": kind, "error": str(e)[:200]}
        res["pid"] = apid
        agents[addr] = res
    print(json.dumps({"generated_at": time.time(), "agents": agents, "rate_limits": rate_limits()}))


if __name__ == "__main__":
    main(sys.argv[1:])
