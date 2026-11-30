// pixel-crew/sysmap.js: the customizable System Map shown in the Agent Inspector.
// The map itself lives in sysmap.json (groups of nodes, each with a path/command regex). Edit that
// file to describe your own repo or infra; this module only loads, compiles and evaluates it.
// Pure data + deterministic inference: no timers, no exec, no LLM calls, never writes a file.
// State per node: "touched" | "planned" | "untouched", with the matching lines as detail.

import { readTextFile, appHome } from "herdr";

const SYSMAP_PATH = () => `${appHome()}/mods/pixel-crew/sysmap.json`;

// Compiled map: { title, groups: [{ label, nodes: [node] }], nodes: [node], byId: { id: node }, error }
// node = { id, name, color, host, sub, x (centre, % of width), w (px), match: RegExp|null, home: RegExp|null }
let MAP = { title: "", groups: [], nodes: [], byId: {}, error: null, loaded: false };

const rx = (s) => {
  if (!s) return null;
  try { return new RegExp(s, "i"); } catch { return null; }
};

export function compileSysMap(json) {
  const groups = [];
  for (const g of Array.isArray(json?.groups) ? json.groups : []) {
    const raw = (Array.isArray(g?.nodes) ? g.nodes : []).filter((n) => n && n.id && n.name);
    const k = raw.length;
    const nodes = raw.map((n, i) => ({
      id: String(n.id), name: String(n.name), color: n.color ?? "#94a3b8", host: n.host ?? "—", sub: n.sub ?? "",
      x: Math.round(((i + 0.5) / k) * 1000) / 10,
      w: Math.max(40, Math.min(110, Math.round(String(n.name).length * 6.4 + 16))),
      match: rx(n.match), home: rx(n.home),
    }));
    if (nodes.length) groups.push({ label: String(g.label ?? ""), nodes });
  }
  const nodes = groups.flatMap((g) => g.nodes);
  return { title: String(json?.title ?? ""), groups, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])), error: null, loaded: true };
}

// Read sysmap.json once (read-only). Calls done() afterwards so the view can re-render.
export async function loadSysMap(done) {
  try {
    const text = await readTextFile(SYSMAP_PATH());
    if (text == null) MAP = { ...MAP, loaded: true, error: "sysmap.json not found" };
    else MAP = compileSysMap(JSON.parse(text));
  } catch (e) {
    MAP = { ...MAP, loaded: true, error: `sysmap.json: ${String(e?.message ?? e).slice(0, 80)}` };
  }
  done?.();
}

export const sysMap = () => MAP;

// DEMO: each demo mascot lights a distinct, realistic slice of the default full-stack map.
// Node ids that are missing from a customized sysmap.json are simply ignored.
// { touched: { node: [files...] }, planned: { node: [files...] } }
const DEMO_MAP = {
  "d-opus": {
    touched: { api: ["src/routes/orders.ts"], tests: ["npm test -- orders"] },
    planned: { database: ["migrations/0042_orders_idx.sql"], docs: ["docs/api.md"] },
  },
  "d-sonnet": {
    touched: { database: ["docker compose up db"], infra: ["docker-compose.yml"] },
    planned: { worker: ["restart worker after db"] },
  },
  "d-haiku": {
    touched: { docs: ["CHANGELOG.md"] },
    planned: { infra: ["release tag v1.4.0"] },
  },
  "d-fable": {
    touched: { auth: ["src/auth/session.ts", "token refresh race"] },
    planned: { tests: ["tests/auth.spec.ts"], database: ["sessions table index"] },
  },
  "d-neon": {
    touched: { docs: ["docs/ARCHITECTURE.md"] },
    planned: { api: ["openapi.yaml"], frontend: ["src/app/routes.tsx"] },
  },
  "d-carbon": {
    touched: { frontend: ["package.json (deps audit)"] },
    planned: { infra: ["Dockerfile base image bump"] },
  },
  "d-hydro": {
    touched: { frontend: ["src/components/Hero.tsx"] },
    planned: { docs: ["docs/screenshots/"] },
  },
  "d-grok": {
    touched: { queue: ["jobs.yaml · nightly sweep"], worker: ["worker/sweep.py"] },
    planned: { api: ["GET /api/health"] },
  },
  "d-opencode": {
    touched: { tests: ["pytest -q · lint + typecheck"], worker: ["worker/jobs.py"] },
    planned: { queue: ["retry policy"] },
  },
};

// ---- LIVE inference (zero LLM calls) ----
// Only "action lines" count: tool calls, shell commands and real file paths. Casual prose on the
// screen (a chat that merely *mentions* the database) never lights a node.
// ACTION lines (tool calls / commands actually run) → TOUCHED.
const ACTION_LINE = new RegExp([
  String.raw`\b(Bash|Read|Edit|Write|Update|MultiEdit|Glob|Grep|edit_file|write_file|read_file|view_file|replace_file_content|run_command|create_file)\(`,
  String.raw`\b(edit_file|write_file|replace_file_content|run_command|view_file)\b`,
  String.raw`[✓✔✗✖⊷⊶●⏺]\s*(ReadFile|WriteFile|Edit|Shell|ReadManyFiles|ReadFolder|SearchText|FindFiles|WebFetch)\b`,
  String.raw`^\s*[⏺●⎿└│]?\s*[$❯]\s+\S`,
  String.raw`^\s*[⏺●⎿└│$❯]?\s*(ssh|scp|rsync|docker|kubectl|terraform|pytest|curl|git|python3?|uv|npm|npx|pnpm|yarn|go|cargo|make|systemctl|journalctl|herdr-app|hc|sudo)\s+\S`,
].join("|"));
// MENTION lines (a real path or file name, e.g. in a prompt or plan) → PLANNED only.
const MENTION_LINE = /(^|[\s"'(=`])(~\/|\/Users\/|\/home\/|\/etc\/|\/opt\/|\.\/)\S|\b[\w./-]+\.(py|js|ts|tsx|jsx|json|ya?ml|md|sh|toml|sql|html|css|go|rs)\b/;
const EDIT_LINE = /\b(Edit|Write|Update|MultiEdit|edit_file|write_file|replace_file_content|create_file)\(|\b(edit_file|write_file|replace_file_content)\b|[✓✔⊷⊶]\s*(WriteFile|Edit)\b/;

// The agent's own workspace node (from each node's optional "home" regex), shown PLANNED,
// or TOUCHED while it is actively editing. null when no node claims the workspace.
function homeNode(c) {
  const ws = `${c.space ?? ""} ${c.machine ?? ""}`;
  return MAP.nodes.find((n) => n.home && n.home.test(ws))?.id ?? null;
}

const snip = (l) => { const s = l.replace(/\s+/g, " ").trim(); return s.length > 64 ? `${s.slice(0, 63)}…` : s; };

export function liveSysMap(c, screen) {
  const touched = {}, planned = {};
  const all = String(screen ?? "").split("\n");
  if (c.tool) all.push(c.tool);
  const lines = all.filter((l) => ACTION_LINE.test(l));
  const mentions = all.filter((l) => !ACTION_LINE.test(l) && MENTION_LINE.test(l));
  const add = (bucket, n, l) => {
    const list = (bucket[n] ??= []);
    const s = snip(l);
    if (list.length < 4 && !list.includes(s)) list.push(s);
  };
  const grammar = MAP.nodes.filter((n) => n.match);
  for (const l of lines) for (const n of grammar) if (n.match.test(l)) add(touched, n.id, l);
  for (const l of mentions) for (const n of grammar) if (n.match.test(l) && !touched[n.id]) add(planned, n.id, `mentioned: ${l}`);
  const home = homeNode(c);
  if (home && !touched[home]) {
    const editing = c.mood === "working" && lines.some((l) => EDIT_LINE.test(l));
    const why = `${editing ? "editing in" : "home"}: ${c.machine ?? "Mac"} · ${c.space ?? "—"}`;
    if (editing) { touched[home] = [why]; delete planned[home]; }
    else planned[home] = [why, ...(planned[home] ?? [])].slice(0, 4);
  }
  return { touched, planned };
}

export function sysMapFor(c, screen) {
  if (!c) return { touched: {}, planned: {} };
  if (!c.live) return DEMO_MAP[c.id] ?? { touched: {}, planned: {} };
  return liveSysMap(c, screen);
}

export function nodeState(map, id) {
  if (map.touched?.[id]) return { state: "touched", files: map.touched[id] };
  if (map.planned?.[id]) return { state: "planned", files: map.planned[id] };
  return { state: "untouched", files: [] };
}

const RANK = { untouched: 0, planned: 1, touched: 2 };
// Strongest state among ids (drives connector tint): { state, color }.
export function strongest(map, ids) {
  let best = { state: "untouched", color: null };
  for (const id of ids) {
    const n = MAP.byId[id];
    if (!n) continue;
    const st = nodeState(map, id).state;
    if (RANK[st] > RANK[best.state]) best = { state: st, color: n.color };
  }
  return best;
}
