// pixel-crew/data.js: the crew model shared by every surface.
// Demo crew (all 7 moods, all 9 metrics, all 9 mascots) + live mapping from Herdr agents().
// Pure functions only: no timers, no exec, no file writes.

export const MOD = "mods/pixel-crew";
export const MODE_KEY = "pixel_crew.mode"; //   shared + localStorage: "demo" | "live"
export const SEL_KEY = "pixel_crew.selected"; // shared: selected crew id (inspector)

export const LABS = [
  "pixel-lab-1-flight", "pixel-lab-2-rail", "pixel-lab-3-squad", "pixel-lab-4-studio",
  "pixel-lab-5-balatro", "pixel-lab-6-kanban", "pixel-lab-combo-a", "pixel-lab-combo-b", "pixel-lab-combo-c", "pixel-lab-final",
];
export const LAB_SHORT = {
  "pixel-lab-1-flight": "1 Flight", "pixel-lab-2-rail": "2 Rail", "pixel-lab-3-squad": "3 Squad",
  "pixel-lab-4-studio": "4 Studio", "pixel-lab-5-balatro": "5 Balatro", "pixel-lab-6-kanban": "6 Kanban",
  "pixel-lab-combo-a": "Combo A", "pixel-lab-combo-b": "Combo B", "pixel-lab-combo-c": "Combo C",
  "pixel-lab-final": "FINAL",
};

// Mood palette: the 7 locked moods (strict permission vs question separation).
// Colors match the marks baked into the sprite sheets.
export const MOODS = {
  working: { color: "#00d8ff", label: "WORKING", glyph: "▶" },
  permission: { color: "#ff9e3b", label: "🔒 PERMISSION", glyph: "🔒" },
  question: { color: "#ff4fd8", label: "? QUESTION", glyph: "?" },
  done: { color: "#34d399", label: "✓ DONE", glyph: "✓" },
  stuck: { color: "#f43f5e", label: "! STUCK", glyph: "!" },
  stopped: { color: "#a78bfa", label: "☠ STOPPED", glyph: "☠" },
  idle: { color: "#64748b", label: "… IDLE", glyph: "…" },
};
export const NEEDS_YOU = (m) => m === "permission" || m === "question";
export const MOOD_RANK = { permission: 7, question: 6, stuck: 5, stopped: 4, working: 3, done: 2, idle: 1 };

export const GOLD = "#f5c451";
export const ctxColor = (p) => (p == null ? "#64748b" : p >= 75 ? "#ff7a6b" : p >= 50 ? "#fbbf24" : "#34d399");
export const cacheColor = (p) => (p == null ? "#64748b" : p >= 85 ? "#34d399" : p >= 55 ? "#fbbf24" : "#fb7185");

// Sprites: clean transparent frames sliced from the Pixel Crew sprite asset pack (assets/, manifest v1.1.0),
// each a square cell (feet on the floor, mood mark in the headroom), upscaled 4x nearest-neighbour.
export const sprite = (key) => `${MOD}/sprites/${key}.png`; // static cutout
export const framePath = (key, anim, i) => `${MOD}/sprites/${key}/${anim}_${i}.png`;
export const SPRITE_SIDE = { // native cell side (px) per mascot
  opus_cyber: 64, sonnet_4: 65, haiku_3: 66, fable_2: 69, gemini_carbon: 62,
  gemini_neon: 60, gemini_hydrogen: 62, grok_a: 63, opencode: 62,
};
// Per-mood frame count + fps (manifest), Working fps is per mascot.
export const ANIM = {
  working: { frames: 4, fps: null }, idle: { frames: 4, fps: 1.4 }, permission: { frames: 2, fps: 4 },
  question: { frames: 2, fps: 2 }, stuck: { frames: 4, fps: 4 }, done: { frames: 2, fps: 4 }, stopped: { frames: 2, fps: 6 },
};
export const WORK_FPS = {
  opus_cyber: 5.88, sonnet_4: 7.14, haiku_3: 9.09, fable_2: 4.55, gemini_carbon: 5.0,
  gemini_neon: 5.88, gemini_hydrogen: 5.26, grok_a: 7.69, opencode: 12.5,
};
export const BLINK = { every: 3200, hold: 140 }; // working only: blink_0 replaces the frame briefly

export const fmtTok = (n) => {
  if (n == null || !Number.isFinite(n)) return null;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`;
  return n.toFixed(0);
};

// Honest quota/spend line: subscriptions = weekly usage %, BYOK = real $, Grok = runs. Never fake $.
export function quotaText(c) {
  const tok = fmtTok(c.tokens);
  const head = tok ? `${tok} tok` : null;
  let q = null;
  if (c.billing === "ultra") q = c.weekPct != null ? `Claude ${c.weekPct.toFixed(0)}% wk` : "Claude sub";
  else if (c.billing === "fable") q = c.weekPct != null ? `Fable ${c.weekPct.toFixed(0)}% wk` : "Fable wk";
  else if (c.billing === "byok") q = c.spend != null ? `$${c.spend.toFixed(2)}` : "BYOK";
  else if (c.billing === "grok") return c.runs != null ? `${c.runs.toFixed(0)} runs` : "Grok runs";
  else if (c.billing === "gemini") q = "Gemini sub";
  return [head, q].filter(Boolean).join(" · ") || "—";
}

// --- the demo crew: 9 mascots, every mood, every metric ---
const DEMO = [
  { id: "d-opus", ctxMax: 200000, use: { in: 3000, out: 17000, cr: 117500, cw: 4500 }, key: "opus_cyber", name: "Opus", model: "Opus 5.5", effort: "high", mood: "working", ctx: 62,
    skills: ["code-review", "tdd"], tool: "edit_file: src/routes/orders.ts", purpose: "Add cursor pagination to the orders API",
    steps: ["Read spec", "Map routes", "Draft types", "Edit orders.ts", "npm test", "Open PR"], step: 4,
    cache: 94, tokens: 142000, billing: "ultra", weekPct: 41, machine: "dev-box", space: "api-server" },
  { id: "d-sonnet", ctxMax: 200000, use: { in: 2400, out: 1000, cr: 52800, cw: 4800 }, key: "sonnet_4", name: "Sonnet", model: "Sonnet 5.5", effort: "med", mood: "permission", ctx: 38,
    skills: ["docker-ops"], tool: "bash: docker compose up db", purpose: "Restart the local Postgres container",
    steps: ["Plan", "Stop db", "Restart", "Health", "Report"], step: 2,
    cache: 88, tokens: 61000, billing: "ultra", weekPct: 41, machine: "dev-box", space: "worker-svc" },
  { id: "d-haiku", ctxMax: 200000, use: { in: 150, out: 650, cr: 8100, cw: 100 }, key: "haiku_3", name: "Haiku", model: "Haiku 5.5", effort: "low", mood: "done", ctx: 12,
    skills: ["changelog"], tool: "git log --oneline v1.3..HEAD", purpose: "Draft the v1.4 CHANGELOG entry",
    steps: ["Read diff", "Append", "Verify"], step: 3,
    cache: 97, tokens: 9000, billing: "ultra", weekPct: 41, machine: "build-server", space: "api-server" },
  { id: "d-fable", ctxMax: 200000, use: { in: 20000, out: 27000, cr: 130000, cw: 33000 }, key: "fable_2", name: "Fable", model: "Fable 5.2", effort: "high", mood: "question", ctx: 81,
    skills: ["debugging", "prove-it-done"], tool: "read_file: src/auth/session.ts", purpose: "Break-glass: flaky session refresh bug",
    steps: ["Reproduce", "Diagnose", "Options", "Ask you", "Patch", "Verify"], step: 4,
    cache: 71, tokens: 210000, billing: "fable", weekPct: 12, machine: "build-server", space: "api-server" },
  { id: "d-neon", ctxMax: 1000000, use: { in: 14000, out: 14000, cr: 68000, cw: 0 }, key: "gemini_neon", name: "Gemini Neon", model: "Gemini 4 Neon", effort: "med", mood: "working", ctx: 47,
    skills: ["architecture-review"], tool: "view_file: docs/ARCHITECTURE.md", purpose: "Review the API design doc",
    steps: ["Pull docs", "Diff", "Check modules", "Score", "Report", "Close tab", "Sync"], step: 5,
    cache: 83, tokens: 96000, billing: "gemini", machine: null, space: "web-app" },
  { id: "d-carbon", ctxMax: 1000000, use: { in: 14000, out: 3800, cr: 15200, cw: 0 }, key: "gemini_carbon", name: "Gemini Carbon", model: "Gemini 4 Carbon", effort: "low", mood: "stuck", ctx: 55,
    skills: ["research"], tool: "web_fetch: release notes", purpose: "Dependency upgrade research",
    steps: ["Fetch", "Compare", "Score", "File"], step: 1,
    cache: 52, tokens: 33000, billing: "gemini", machine: null, space: "web-app" },
  { id: "d-hydro", ctxMax: 1000000, use: { in: 5400, out: 2000, cr: 10600, cw: 0 }, key: "gemini_hydrogen", name: "Gemini Hydrogen", model: "Gemini 4 Hydrogen", effort: "med", mood: "stopped", ctx: 22,
    skills: ["ui-polish"], tool: "render_preview", purpose: "Polish the landing-page hero",
    steps: ["Outline", "Render", "Review", "Publish", "Cleanup"], step: 3,
    cache: 66, tokens: 18000, billing: "gemini", machine: null, space: "web-app" },
  { id: "d-grok", ctxMax: 256000, use: null, key: "grok_a", name: "Grok", model: "Grok", effort: null, mood: "idle", ctx: 30,
    skills: ["scout"], tool: "curl /api/health", purpose: "Waiting for the next nightly sweep",
    steps: ["Pull", "Rank", "Summarize", "Post"], step: 0,
    cache: 79, tokens: null, billing: "grok", runs: 14, machine: "cloud-vm", space: "worker-svc" },
  { id: "d-opencode", ctxMax: 200000, use: { in: 6800, out: 600, cr: 10100, cw: 500 }, key: "opencode", name: "OpenCode", model: "OpenCode", effort: "med", mood: "working", ctx: 18,
    skills: ["lint-gate"], tool: "pytest -q", purpose: "Typecheck + lint the worker",
    steps: ["Lint", "Typecheck", "pytest", "Report"], step: 3,
    cache: 58, tokens: 18000, billing: "byok", spend: 0.14, machine: "dev-box", space: "worker-svc" },
];
export const demoCrew = () => DEMO.map((c) => {
  const d = { ...c, live: false };
  d.tasks = demoTasks(d);
  return d;
});

// ---- running tasks: [{ title, status: "in_progress"|"pending"|"done", kind: "step"|"tool"|"subagent" }] ----
const ACTIVE_MOODS = new Set(["working", "permission", "question", "stuck"]);

function demoTasks(c) {
  const steps = (c.steps ?? []).map((t, i) => ({
    title: t, kind: "step",
    status: c.step >= c.steps.length || i < c.step - 1 ? "done" : i === c.step - 1 ? "in_progress" : "pending",
  }));
  const tools = ACTIVE_MOODS.has(c.mood) && c.tool ? [{ title: c.tool, status: "in_progress", kind: "tool" }] : [];
  return [...steps, ...tools];
}

// Steps drive the PROGRESS chain: names + exact per-step states, step = done (+1 while one is active).
function stepsFrom(tasks) {
  const st = tasks.filter((t) => t.kind === "step");
  if (!st.length) return { steps: null, step: null, stepStates: null };
  const done = st.filter((t) => t.status === "done").length;
  const active = st.some((t) => t.status === "in_progress");
  return {
    steps: st.map((t) => t.title || "step"),
    stepStates: st.map((t) => (t.status === "done" ? "done" : t.status === "in_progress" ? "active" : "pending")),
    step: done === st.length ? st.length : Math.min(st.length, done + (active ? 1 : 0)),
  };
}

// Live: telemetry tasks + child terminals (core `parent` link) as sub-agents. In-flight tool rows are
// dropped once the agent is no longer working, so an interrupted call never lingers as "running".
function liveTasks(a, tm, mood, terminals) {
  const base = Array.isArray(tm?.tasks) ? tm.tasks : [];
  const active = ACTIVE_MOODS.has(mood);
  const bare = a.address.includes("/") ? a.address.split("/").pop() : a.address;
  const subs = terminals.filter((t) => t.parent && t.address !== a.address && (t.parent === a.address || t.parent === bare))
    .map((t) => ({
      title: clean(t.name) || clean(t.title) || t.agent || t.address,
      status: /work|block/.test(String(t.status ?? "")) ? "in_progress" : "done", kind: "subagent",
    }));
  return [...base.filter((t) => t.kind === "step" || active), ...subs];
}

// --- live mapping ---
function mascotFor(text) {
  const s = (text ?? "").toLowerCase();
  if (/opus/.test(s)) return "opus_cyber";
  if (/sonnet/.test(s)) return "sonnet_4";
  if (/haiku/.test(s)) return "haiku_3";
  if (/fable/.test(s)) return "fable_2";
  if (/carbon/.test(s)) return "gemini_carbon";
  if (/hydrogen/.test(s)) return "gemini_hydrogen";
  if (/gemini|antigravity|\bagy\b/.test(s)) return "gemini_neon";
  if (/grok/.test(s)) return "grok_a";
  if (/opencode|openrouter/.test(s)) return "opencode";
  return null;
}
function prettyModel(id) {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id ?? "");
  if (m) return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ""}`;
  const a = /^(opus|sonnet|haiku|fable)$/i.exec(id ?? "");
  return a ? a[1][0].toUpperCase() + a[1].slice(1).toLowerCase() : id;
}
function argvInfo(term) {
  if (!term) return {};
  let blob = "";
  try { blob = JSON.stringify([term.argv, term.command, term.cmdline, term.labels]); } catch { return {}; }
  const model = /--model[=\s",]+([A-Za-z0-9.\-[\]]+)/.exec(blob)?.[1] ?? null;
  const effort = /--effort[=\s",]+(low|medium|high|xhigh|max)/i.exec(blob)?.[1] ?? null;
  return { model: model ? prettyModel(model) : null, effort: effort ? effort.toLowerCase().replace("medium", "med") : null, blob };
}
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}[(]+/u, "").trim();

// ---- Smart auto-readable names ----
// Herdr/agent auto-names ("2", "tab 5", "t41 · my-project", or the bare workspace folder)
// say nothing; a session title from telemetry.py does. Names the person chose always win.
const base = (p) => String(p ?? "").replace(/[\\/]+$/, "").split(/[\\/]/).pop();
export function isAutoName(name, folders = []) {
  const n = String(name ?? "").trim();
  if (!n || /^\d+$/.test(n) || /^tab\s+\d+$/i.test(n)) return true;
  if (/^t(?=[a-z0-9]*\d)[a-z0-9]{1,8}\s*·/i.test(n)) return true; // "t41 · folder" (terminal id prefix)
  return folders.some((f) => f && base(f).toLowerCase() === n.toLowerCase());
}

// Deterministic tab titles: strips prompt boilerplate ("Read AGENTS.md, .agents/...", "/goal", "Can you",
// "Please", "I want to", "Help me", "Act as", leading "my"...), collapses whitespace and caps at ~22 chars
// on a word boundary (no mid-word cuts). Mirrors telemetry.py clean_title; the raw text stays in the tooltip.
const T_FILE = "(?:@?[\\w./~-]*\\.(?:md|mdx|txt|json|ya?ml|toml)\\b|@?\\.?agents/\\S*|@\\S+)";
const T_READ = new RegExp(`^(?:read|open|load|see|check|review)\\s+(?:the\\s+)?${T_FILE}(?:[\\s,;]*(?:and\\s+|&\\s*)?${T_FILE})*[\\s,.:;-]*`, "i");
const T_FILEONLY = new RegExp(`^${T_FILE}[\\s,.:;-]*`, "i");
const T_LEAD = /^(?:(?:can|could|would|will)\s+you(?:\s+please)?|please|pls|kindly|i\s+(?:want|need|would\s+like|'d\s+like|wanna)\s+(?:you\s+)?to|i'd\s+like\s+to|help\s+me(?:\s+to)?|act\s+as(?:\s+(?:a|an|the))?|let'?s|and(?:\s+then)?|then|my|the|so|ok(?:ay)?|hey|hi)\b[\s,.:;-]*/i;
export function tidyTitle(raw, n = 22, strip = true) {
  let t = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (strip) {
    for (let i = 0; i < 8; i++) {
      const u = t.replace(T_READ, "").replace(T_FILEONLY, "").replace(/^\/[\w:-]+\s*/, "").replace(T_LEAD, "").replace(/^[\s>*#\-`"',.:;]+/, "");
      if (u === t) break;
      t = u;
    }
    t = t.replace(/^[\s.:;,-]+|[\s.:;,-]+$/g, "");
    if (t) t = t[0].toUpperCase() + t.slice(1);
  }
  const chars = [...t];
  if (chars.length <= n) return t;
  const head = chars.slice(0, n + 1).join("");
  let cut = head.includes(" ") ? head.slice(0, head.lastIndexOf(" ")) : chars.slice(0, n).join("");
  if ([...cut].length < n * 0.5) cut = chars.slice(0, n).join("");
  cut = cut.replace(/(?:\s+(?:the|a|an|and|or|of|to|for|in|on|with|at|by|my|then))+$/i, "").replace(/[\s,.;:\-/(]+$/, "");
  return `${cut}…`;
}
// tab: { name, named? }, telem: telemetry.py session ({ title }) or null,
// folders: workspace names/paths the tab lives in (space name, space folder, pane cwd).
export function displayName(tab, telem, folders = []) {
  const name = String(tab?.name ?? "").trim();
  const title = typeof telem?.title === "string" ? telem.title.trim() : "";
  if (title && (tab?.named === false || isAutoName(name, folders))) return title;
  return name;
}

// blockedKind: address -> "permission" | "question" (from the screen text, see main.js)
// stuckMap: address -> true when main.js's 3-rule detector flags a *working* agent (see pollStuck)
// telem: address -> telemetry.py session result (real model, ctx %, cache %, tokens, last tool) or null
export function liveCrew({ agents, terminals, spaces, telem, blockedKind, stuckMap }) {
  const terms = new Map(terminals.map((t) => [t.address, t]));
  const sp = new Map(spaces.map((s) => [s.id, s]));
  const tabs = new Map(spaces.flatMap((s) => (s.tabs ?? []).map((tb) => [tb.id, tb])));
  return agents.map((a) => {
    const t = terms.get(a.address);
    const av = argvInfo(t);
    const tm = telem?.[a.address]?.tokens ? telem[a.address] : null;
    const hay = [av.model, av.blob, a.app, a.program?.key, a.program?.name, a.title, a.pane_name, a.tab_name].join(" ");
    const isClaude = /claude/.test(`${a.app} ${a.program?.key}`);
    const key = tm?.key ?? mascotFor(av.model) ?? mascotFor(hay) ?? (isClaude ? "opus_cyber" : "opencode");
    let mood = a.status === "working" ? "working" : a.status === "done" ? "done" : a.status === "idle" ? "idle" : "permission";
    if (a.status === "blocked") mood = blockedKind[a.address] ?? "permission";
    if (mood === "working" && stuckMap?.[a.address]) mood = "stuck";
    if (t && t.state && !/run|live|alive/i.test(String(t.state))) mood = "stopped";
    const s = sp.get(a.space);
    const tab = tabs.get(a.tab) ?? { name: a.tab_name, named: true };
    const tabLabel = clean(displayName(tab, telem?.[a.address], [s?.name, s?.folder, a.space_name]));
    const name = clean(a.pane_name) || tabLabel || a.program?.name || a.app || "agent";
    const tasks = liveTasks(a, tm ?? telem?.[a.address], mood, terminals);
    const billing = key === "fable_2" ? "fable" : /^gemini/.test(key) ? "gemini" : key === "grok_a" ? "grok" : key === "opencode" ? "byok" : "ultra";
    return {
      id: a.address, address: a.address, live: true, key, name: /^\d+$/.test(name) ? (a.program?.name ?? name) : name,
      model: tm?.model ?? av.model ?? a.program?.name ?? a.app ?? "agent", effort: tm?.effort ?? av.effort,
      mood, ctx: tm?.ctx ?? null, ctxMax: tm?.ctx_max ?? null,
      use: tm ? { in: tm.tokens.in, out: tm.tokens.out, cr: tm.tokens.cr, cw: tm.tokens.cw } : null,
      skills: [], tool: tm?.tool ?? (clean(a.title) || null),
      purpose: [s?.name ?? a.space_name, tabLabel || a.tab_name].filter(Boolean).join(" / "),
      rawTab: a.tab_name, title: telem?.[a.address]?.title ?? null, titleRaw: telem?.[a.address]?.title_raw ?? null, tabId: a.tab,
      tasks, ...stepsFrom(tasks),
      cache: tm?.cache ?? null,
      tokens: tm?.tokens?.total ?? null, billing,
      weekPct: null,
      spend: null, runs: null,
      machine: a.address.includes("/") ? a.address.split("/")[0] : null, space: s?.name ?? a.space_name, spaceId: a.space,
      focused: a.focused, transcriptMtime: tm?.transcript_mtime ?? telem?.[a.address]?.transcript_mtime ?? null,
    };
  });
}

// ---- smarter STUCK detector (pure; main.js feeds it the screen watch state) ----
export const STUCK_QUIET_MS = 15 * 60 * 1000;  // Rule 2
export const STUCK_STALL_MS = 2 * 60 * 1000;   // Rule 3
const BG_TASK_RE = [/\b\d+\s+task\(s\)/i, /\[\d\d:\d\d:\d\d\].*\brunning\b/i, /\brunning\b.*\/tasks/i];
const STALL_RE = /\b(rate.?limit|429|503|retrying|timed\s*out|ECONNREFUSED|connection\s+refused|overloaded)\b/i;
export const hasBgTask = (text) => BG_TASK_RE.some((r) => r.test(String(text ?? "")));
export function isStuck({ text, unchangedMs, polls, tasks, transcriptMtime, nowMs }) {
  if (polls < 2) return false;
  const bg = hasBgTask(text)
    || (Array.isArray(tasks) && tasks.some((t) => t.status === "in_progress" && (t.kind === "tool" || t.kind === "subagent")));
  const fresh = transcriptMtime != null && (nowMs / 1000 - transcriptMtime) < 900;
  const exempt = bg || fresh; // Rule 1: background-task immunity
  if (!exempt && unchangedMs >= STUCK_QUIET_MS) return true; // Rule 2
  const last = String(text ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(-15).join("\n");
  return !bg && unchangedMs >= STUCK_STALL_MS && STALL_RE.test(last); // Rule 3
}

export function sortCrew(list) {
  return [...list].sort((x, y) => (MOOD_RANK[y.mood] ?? 0) - (MOOD_RANK[x.mood] ?? 0));
}

// Screen text -> permission vs question.
export function classifyBlocked(text) {
  const s = String(text ?? "");
  if (/permission|allow|approve|do you want to (proceed|make|run|create|edit|write)|\(y\/n\)|yes, and don't ask|1\. yes/i.test(s)) return "permission";
  const lines = s.split("\n").map((l) => l.trim()).filter(Boolean).slice(-10);
  if (lines.some((l) => /\?\s*$/.test(l))) return "question";
  return "permission";
}

export function tooltipText(c) {
  const lines = [
    `${c.name} — ${MOODS[c.mood]?.label ?? c.mood}`,
    `Model: ${c.model}${c.effort ? ` · ${c.effort}` : ""}`,
    `Context: ${c.ctx != null ? `${c.ctx.toFixed(0)}%` : "—"}`,
    `Skills: ${c.skills?.length ? c.skills.join(", ") : "—"}`,
    `Tool: ${c.tool ?? "—"}`,
    `Purpose: ${c.purpose || "—"}`,
    `Progress: ${c.steps ? `${c.step}/${c.steps.length}` : "—"}`,
    `Cache hit: ${c.cache != null ? `${c.cache.toFixed(0)}%` : "—"}`,
    `Tokens/quota: ${quotaText(c)}`,
  ];
  return lines.join("\n");
}
