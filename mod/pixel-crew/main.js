// pixel-crew: a modular pixel-mascot crew mod for Herdr (rail, inspector, status strip, overlays).
// Optional design-lab layouts (pixel-lab-*) are supported but not required; props.clean hides their chrome.
// props: { surface: "status"|"sidebar"|"drawer"|"overlay", variant, layoutName, overlayVariant }
// Mode [LIVE | DEMO] lives in localStorage + shared("pixel_crew.mode"); default "demo".
// Runtime: no file writes, no setTimeout, no cross-mod imports. The only process call is
// `hc read` on *blocked* live agents (permission vs question), from a gentle timer, never in check mode.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import {
  agents, terminals, spaces, machines, run, props, shared, setShared, openOverlay, closeOverlay, hc, checking,
  settings, window as hostWindow, exec, appHome, nextCommand, panes, layout,
} from "herdr";
import {
  MODE_KEY, SEL_KEY, LABS, LAB_SHORT, MOODS, NEEDS_YOU, GOLD, demoCrew, liveCrew, sortCrew,
  classifyBlocked, ctxColor, cacheColor, fmtTok, isStuck, MOOD_RANK, MOD, displayName, tidyTitle,
} from "./data.js";
import { sysMap, loadSysMap, sysMapFor, nodeState, strongest } from "./sysmap.js";
import { TOTALS_KEY, pollTotals, usagePill, usageHub, setTabPref } from "./usage.js";
import {
  PIXEL, safe, a8, avatar, cardArt, spriteFrame, moodBadge, ctxBar, ctxPill, cachePill, quotaPill, beads, trail,
  checklist, skillChips, modelLine, metricRows, tip, btn, modeToggle, mascot, startAnimClock, progressChain,
} from "./ui.js";

const BG = "#0d1018", PANEL = "#121726", LINE = "#262f45", INK = "#e2e8f0", DIM = "#64748b", MUTED = "#94a3b8";
const OVERLAY_FOR = {
  "pixel-lab-1-flight": "hangar", "pixel-lab-2-rail": "hangar", "pixel-lab-3-squad": "hangar",
  "pixel-lab-4-studio": "studio", "pixel-lab-5-balatro": "balatro", "pixel-lab-6-kanban": "kanban",
  "pixel-lab-combo-a": "studio", "pixel-lab-combo-b": "balatro", "pixel-lab-combo-c": "kanban",
  "pixel-lab-final": "kanban", "pixel-crew": "kanban",
};
const OVERLAY_TITLE = { hangar: "Crew Hangar", studio: "Cozy Pixel Studio", balatro: "Crew Deck · Tabletop", kanban: "Pixel Kanban Workshop" };
const OVERLAY_BTN = { hangar: "Hangar ▸", studio: "Studio ✦", balatro: "Tabletop ♠", kanban: "Board ▸" };
const FOLD_KEY = "pixel_crew.hier.folded.v1";
const SECT_KEY = "pixel_crew.inspector.sections.v3"; // v3 = real per-session telemetry, reopens both; localStorage: { usage: bool, map: bool } (open)
const TELEM_MS = 12000;
const KB_EXP_KEY = "pixel_crew.kanban.expanded.v1"; // localStorage: { all: bool, flip: [ids] } (default all compact)
const KB_DETAIL_H = 124; // expanded ticket drawer height (fixed so height can transition natively)
const MOODS_KEY = "pixel_crew.moods"; // shared: { blockedKind, stuckMap } from the polling surfaces (topbar reads it)
const TELEM_KEY = "pixel_crew.telemetry"; // shared: last telemetry.py result (one poller feeds every surface)
// LIVE usage, in memory only: this mod's read-only telemetry.py (per-session Antigravity transcript.jsonl
// + Claude Code session logs + statusLine rate_limits tee). Never writes, never network; unknown stays "—".
const telem = { loading: false };
const CTX_RE = /(\d{1,3})\s*%\s*(?:ctx|context)\b|\bcontext[^\n\d%]{0,12}(\d{1,3})\s*%/i;

// Machine > Workspace accents by name (anything else gets a stable hash color).
const WS_ACCENTS = [
  [/web|front|ui/i, "#a78bfa"], [/api|backend/i, "#34d399"], [/worker|jobs/i, "#fbbf24"], [/docs/i, "#38bdf8"], [/infra|ops/i, "#fb7185"],
];
const WS_PALETTE = ["#60a5fa", "#22d3ee", "#f472b6", "#a3e635", "#fb923c", "#2dd4bf", "#c084fc", "#facc15"];
function hashColor(name) {
  let h = 0;
  for (const ch of name ?? "") h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return WS_PALETTE[h % WS_PALETTE.length];
}
function wsColor(name) {
  for (const [re, c] of WS_ACCENTS) if (re.test(name ?? "")) return c;
  return hashColor(name);
}
// Machine kind drives the crew-room theme by name: local Mac studio, server racks, dev-box forge, cloud portal.
const machineKind = (m) => (!m || /^mac/i.test(m) ? "mac" : /server|hub|srv|prod/i.test(m) ? "server" : /dev|work|box|build/i.test(m) ? "forge" : /cloud|vm|grok/i.test(m) ? "cloud" : "other");
const MACHINE_COLOR = { mac: "#a78bfa", server: "#34d399", forge: "#fbbf24", cloud: "#93c5fd" };
const machineColor = (m) => MACHINE_COLOR[machineKind(m)] ?? hashColor(m);
// Crew-room themes (wall, floor tiles) + the width the right-wall props take.
const ROOM = {
  mac: { wall: "#17122b", floor: ["#2a2145", "#231b3a"], decorW: 56 },
  server: { wall: "#0b1d18", floor: ["#12352b", "#0f2c24"], decorW: 46 },
  forge: { wall: "#1e1508", floor: ["#3a2a12", "#30230f"], decorW: 52 },
  cloud: { wall: "#0f1522", floor: ["#1e2738", "#19212f"], decorW: 34 },
  other: { wall: "#121726", floor: ["#1b2233", "#171d2c"], decorW: 26 },
};
const machineLabel = (m) => m ?? "Mac";
const avatarText = (name) => /^\p{Extended_Pictographic}️?/u.exec(name ?? "")?.[0] ?? ([...(name ?? "")][0]?.toUpperCase() ?? "?");

// Top tab bar palette (Pixel Crew dark).
const TB = { bg: "#100e1a", tab: "#181528", line: "#2a2445", hover: "#221d38", tile: "#221d38", ink: "#ece9ff", muted: "#9a93bd", dim: "#6f6893", accent: "#8b7cf6" };
// Option A status channel: one 6px dot; only the 4 attention moods get one. Tints colour blocked labels.
const TB_DOT = { working: "#00d8ff", permission: "#ff9e3b", question: "#ff4fd8", stuck: "#f43f5e" };
const TB_TINT = { permission: "#f5b971", question: "#f0abfc" };
const HEADS = new Set(["opus_cyber", "sonnet_4", "haiku_3", "fable_2", "gemini_neon", "gemini_carbon", "gemini_hydrogen", "grok_a", "opencode"]);
const TB_PANELS_KEY = "pixel_crew.topbar.panels.v1"; // localStorage: space id -> open side panel
const trunc = (s, n) => { const a = [...String(s ?? "")]; return a.length > n ? `${a.slice(0, n - 1).join("").trimEnd()}…` : a.join(""); };
function findNode(node, id) {
  if (node?.id === id) return node;
  for (const ch of node?.children ?? []) { const f = findNode(ch, id); if (f) return f; }
  return null;
}

export default class PixelCrew extends View {
  init(_p, cx) {
    this.width = 0;
    this.tbScroll = ScrollHandle.new(); // topbar tab strip (must be created in init, not render)
    this.blockedKind = {};
    this.stuckMap = {};
    this.watch = {}; // address -> { text, changedAt, polls } for working agents (in memory only)
    this.watchN = 0;
    this.localMode = null;
    this.folded = new Set();
    this.screen = {};
    this.pollN = 0;
    this.open = { usage: true, map: true };
    this.kbAll = false;        // board-wide mode: false = Compact, true = Expand all
    this.kbFlip = new Set();   // per-card overrides of the board-wide mode
    try {
      const kb = JSON.parse(localStorage.getItem(KB_EXP_KEY) ?? "{}");
      this.kbAll = kb.all === true;
      for (const id of kb.flip ?? []) this.kbFlip.add(id);
    } catch {}
    try { Object.assign(this.open, JSON.parse(localStorage.getItem(SECT_KEY) ?? "{}")); } catch {}
    try { for (const k of JSON.parse(localStorage.getItem(FOLD_KEY) ?? "[]")) this.folded.add(k); } catch {}
    try { const m = localStorage.getItem(MODE_KEY); if (m === "live" || m === "demo") this.localMode = m; } catch {}
    if (this.p().variant === "usage-hub" && this.p().tab) setTabPref(this.p().tab);
    if (checking()) return;
    if (this.p().variant === "inspector-v2") cx.spawn(async (cx) => loadSysMap(() => cx.notify()));
    startAnimClock(cx); // live sprite frames (guarded by checking() inside too)
    cx.timer.every(4000, (cx) => this.poll(cx));
    // PIXEL CREW · TOTAL USAGE: the kanban-v2 strip pill and the usage-hub overlay run telemetry.py --totals
    // (read-only) in any mode; the hub forces a fresh scan on open when the shared result is >20s old.
    const pp = this.p();
    if ((pp.surface === "status" && pp.usage) || pp.variant === "usage-hub") {
      pollTotals(cx, pp.variant === "usage-hub" && Date.now() - (shared(TOTALS_KEY)?.at ?? 0) > 20000);
      cx.timer.every(15000, (cx) => pollTotals(cx));
    }
    // `pixel-crew.usage` (CLI `herdr-app do` / keys.json) opens the Usage Hub; only the strip listens.
    if (pp.surface === "status" && pp.usage) {
      // `pixel-crew.insights` opens the same hub straight on the Insights tab.
      cx.spawn(async () => {
        for (;;) {
          const c = await nextCommand();
          if (c === "usage") this.openUsage();
          else if (c === "insights") this.openUsage("insights");
        }
      });
    }
  }

  // --- state ---
  p() { return props() ?? {}; }
  // props.clean: always LIVE, no lab chrome (the shipped layout sets it on every block).
  clean() { return this.p().clean === true; }
  mode() { if (this.clean()) return "live"; const s = shared(MODE_KEY); return s === "live" || s === "demo" ? s : this.localMode ?? "demo"; }
  setMode(k, cx) {
    this.localMode = k;
    try { localStorage.setItem(MODE_KEY, k); } catch {}
    setShared(MODE_KEY, k);
    cx.notify();
  }
  labName() { return this.p().layoutName ?? shared("layout") ?? "pixel-crew"; }
  ovVariant() { return this.p().overlayVariant ?? OVERLAY_FOR[this.labName()] ?? "hangar"; }

  crew() {
    if (this.mode() === "demo") return sortCrew(demoCrew());
    return sortCrew(liveCrew({
      agents: agents(), terminals: terminals(), spaces: spaces(), telem: shared(TELEM_KEY)?.agents ?? null,
      blockedKind: { ...(shared(MOODS_KEY)?.blockedKind ?? {}), ...this.blockedKind },
      stuckMap: { ...(shared(MOODS_KEY)?.stuckMap ?? {}), ...this.stuckMap },
    }));
  }
  selected(list) {
    const id = shared(SEL_KEY);
    return list.find((c) => c.id === id) ?? list.find((c) => NEEDS_YOU(c.mood)) ?? list[0] ?? null;
  }

  // Live only: read blocked agents' screens to split permission vs question.
  poll(cx) {
    if (checking() || this.mode() !== "live" || hostWindow()?.visible === false) return;
    if (this.p().surface === "topbar") { this.pollTelemetry(cx); return; } // moods come from MOODS_KEY
    this.publishMoods();
    if (this.p().variant === "inspector-v2") this.pollInspector(cx);
    this.pollTelemetry(cx);
    this.pollStuck(cx);
    const bl = agents().filter((a) => a.status === "blocked");
    if (!bl.length) {
      if (Object.keys(this.blockedKind).length) { this.blockedKind = {}; cx.notify(); }
      return;
    }
    cx.spawn(async (cx) => {
      let changed = false;
      for (const a of bl) {
        try {
          const r = await hc(["read", a.address, "--json", "--lines", "14"]);
          if (r?.code !== 0) continue;
          const k = classifyBlocked(JSON.parse(r.stdout || "{}").text);
          if (this.blockedKind[a.address] !== k) { this.blockedKind[a.address] = k; changed = true; }
        } catch {}
      }
      if (changed) cx.notify();
    });
  }

  // Share blocked/stuck classification so the topbar needn't read screens itself.
  publishMoods() {
    const v = { blockedKind: this.blockedKind, stuckMap: this.stuckMap };
    const key = JSON.stringify(v);
    if (key !== this.moodsSent) { this.moodsSent = key; setShared(MOODS_KEY, v); }
  }

  // STUCK = 3-rule detector (data.js isStuck), only for *working* agents:
  //  1 background-task immunity (screen shows tasks / telemetry in-flight tool|subagent / transcript <15 min fresh)
  //  2 screen unchanged >= 15 min and not exempt   3 stall/retry error in last 15 lines + unchanged >= 2 min, no bg task
  // Any text change resets changedAt; leaving "working" drops the entry. Every other tick (~8s), in memory only.
  pollStuck(cx) {
    if (checking()) return;
    const working = agents().filter((a) => a.status === "working");
    const live = new Set(working.map((a) => a.address));
    let changed = false;
    for (const addr of Object.keys(this.watch)) {
      if (live.has(addr)) continue;
      delete this.watch[addr];
      if (this.stuckMap[addr]) { delete this.stuckMap[addr]; changed = true; }
    }
    if (changed) cx.notify();
    if (!working.length || ++this.watchN % 2 !== 0) return;
    cx.spawn(async (cx) => {
      let flipped = false;
      for (const a of working) {
        try {
          const r = await hc(["read", a.address, "--json", "--lines", "40"]);
          if (r?.code !== 0) continue;
          const text = String(JSON.parse(r.stdout || "{}").text ?? "").slice(-6000);
          const now = Date.now();
          const w = this.watch[a.address];
          if (!w || w.text !== text) this.watch[a.address] = { text, changedAt: now, polls: w ? w.polls + 1 : 1 };
          else w.polls += 1;
          const cur = this.watch[a.address];
          const tm = shared(TELEM_KEY)?.agents?.[a.address];
          const stuck = isStuck({
            text: cur.text, unchangedMs: now - cur.changedAt, polls: cur.polls, nowMs: now,
            tasks: tm?.tasks, transcriptMtime: tm?.transcript_mtime ?? null,
          });
          if (!!this.stuckMap[a.address] !== stuck) {
            if (stuck) this.stuckMap[a.address] = true; else delete this.stuckMap[a.address];
            flipped = true;
          }
        } catch {}
      }
      if (flipped) cx.notify();
    });
  }

  // Live inspector only: the selected agent's recent screen (system-map keywords, ctx %) and
  // the shared usage numbers. Gentle: screen every 8s, usage every 60s, never in check mode.
  pollInspector(cx) {
    if (checking()) return;
    this.pollN++;
    const c = this.selected(this.crew());
    if (c?.live && this.pollN % 2 === 1) {
      cx.spawn(async (cx) => {
        try {
          const r = await hc(["read", c.address, "--json", "--lines", "40"]);
          if (r?.code !== 0) return;
          const text = String(JSON.parse(r.stdout || "{}").text ?? "").slice(-6000);
          if (this.screen[c.address] !== text) { this.screen[c.address] = text; cx.notify(); }
        } catch {}
      });
    }
  }

  // Live only, every ~12s: map each local agent terminal to its foreground pid (`hc get`), then run
  // telemetry.py once and share the result with every pixel-crew surface. Skips when another
  // surface refreshed it recently. Never in check mode, never writes files.
  pollTelemetry(cx) {
    if (checking() || telem.loading) return;
    const last = shared(TELEM_KEY);
    if (last?.at && Date.now() - last.at < TELEM_MS) return;
    const local = agents().filter((a) => !a.address.includes("/"));
    if (!local.length) return;
    telem.loading = true;
    cx.spawn(async (cx) => {
      try {
        const args = [];
        for (const a of local) {
          try {
            const r = await hc(["get", a.address]);
            const pid = r?.code === 0 ? JSON.parse(r.stdout || "{}")?.foreground?.pid : null;
            if (Number.isInteger(pid)) args.push(`${a.address}:${pid}`);
          } catch {}
        }
        if (args.length) {
          const r = await exec("python3", ["-I", "-B", `${appHome()}/mods/pixel-crew/telemetry.py`, ...args], { cwd: "/tmp", timeout: 10000 });
          if (r?.code === 0) {
            const d = JSON.parse(r.stdout);
            setShared(TELEM_KEY, { at: Date.now(), agents: d.agents ?? {}, rate_limits: d.rate_limits ?? null });
          }
        }
      } catch {}
      telem.loading = false;
      cx.notify();
    });
  }

  toggleSection(k, cx) {
    this.open[k] = this.open[k] === false;
    try { localStorage.setItem(SECT_KEY, JSON.stringify(this.open)); } catch {}
    cx.notify();
  }

  // --- Kanban card expansion (view state in localStorage only) ---
  kbExpanded(id) { return this.kbAll !== this.kbFlip.has(id); }
  kbSave() { try { localStorage.setItem(KB_EXP_KEY, JSON.stringify({ all: this.kbAll, flip: [...this.kbFlip] })); } catch {} }
  kbToggle(id, cx) {
    if (this.kbFlip.has(id)) this.kbFlip.delete(id); else this.kbFlip.add(id);
    this.kbSave();
    cx.notify();
  }
  kbSetAll(all, cx) {
    this.kbAll = all;
    this.kbFlip.clear();
    this.kbSave();
    cx.notify();
  }
  kbModeToggle() {
    const seg = (k, label) => {
      const on = this.kbAll === (k === "all");
      return div().id(`kbm-${k}`).h(18).px(8).flex().items_center().rounded(3).text_size(10.5).font_bold()
        .text_color(on ? "#0b0d14" : MUTED)
        .when(on, (el) => el.bg("#c7d2fe"))
        .when(!on, (el) => el.hover((x) => x.text_color(INK)))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => this.kbSetAll(k === "all", cx))
        .child(label);
    };
    return h_flex().id("kb-mode").flex_none().h(24).p(2).gap(2).rounded(4).bg("#0b0e16").border_1().border_color(LINE)
      .tooltip("Compact: 1-line cards (click a card to expand it) · Expand all: full details")
      .child(seg("compact", "Compact")).child(seg("all", "Expand all"));
  }

  // --- actions ---
  closeSelf() { const id = this.p().overlay; if (id) closeOverlay(id); }
  pick(c) {
    setShared(SEL_KEY, c.id);
    if (c.live) { this.closeSelf(); run("agent.focus", { terminal: c.address }); }
  }
  openOv(variant) {
    openOverlay({
      mod: "pixel-crew", kind: "dialog", width: 0.9, height: 0.88,
      props: { surface: "overlay", variant: variant ?? this.ovVariant(), layoutName: this.labName() },
    });
  }
  openUsage(tab) {
    openOverlay({
      mod: "pixel-crew", kind: "dialog", width: 0.94, height: 0.92,
      props: { surface: "overlay", variant: "usage-hub", layoutName: this.labName(), ...(tab ? { tab } : {}) },
    });
  }
  nextLab() {
    const i = LABS.indexOf(this.labName());
    this.closeSelf();
    run("layout.switch", { name: LABS[(i + 1) % LABS.length] });
  }
  revert() { this.closeSelf(); run("layout.switch", { name: "pixel-crew" }); }

  controls(idp, opts = {}) {
    const h = opts.h ?? 22;
    const ov = opts.overlay === false || this.ovVariant() === "kanban" ? null : this.ovVariant(); // kanban: the status pills open the Board
    return h_flex().id(`${idp}-ctl`).flex_none().gap(5).items_center()
      .when(!this.clean(), (el) => el.child(modeToggle(`${idp}-mode`, this.mode(), (k, cx) => this.setMode(k, cx), h)))
      .when(!!ov, (el) => el.child(btn(`${idp}-ov`, OVERLAY_BTN[ov], () => this.openOv(ov),
        { h, color: "#f5c451", border: "#6b5a2a", tip: `Open ${OVERLAY_TITLE[ov]}` })))
      .when(!!opts.usage, (el) => el.child(usagePill(() => this.openUsage(), h)))
      .when(!this.clean(), (el) => el
        .child(btn(`${idp}-next`, "Next Lab ▸", () => this.nextLab(), { h, tip: `Now: ${LAB_SHORT[this.labName()] ?? this.labName()}` }))
        .child(btn(`${idp}-rev`, "Revert → pixel-crew", () => this.revert(), { h, color: "#fda4af", border: "#6b2a3a", tip: "Back to layout 'pixel-crew'" })));
  }

  labTag(idp) {
    return div().id(`${idp}-lab`).flex_none().px(6).h(18).flex().items_center().rounded(3).bg("#1e1b4b")
      .border_1().border_color("#4338ca").text_size(10).font_family(PIXEL).text_color("#c7d2fe")
      .child(`LAB ${LAB_SHORT[this.labName()] ?? "?"}`);
  }

  render(cx) {
    const p = this.p();
    const list = this.crew();
    // Opened bare (palette / mod.open): an overlay for the shown lab.
    if (!p.surface && p.overlay) return this.overlay(list, this.ovVariant());
    switch (p.surface) {
      case "topbar": return this.topbar(list);
      case "sidebar": return p.variant === "rail-hier" ? this.railHier(list) : this.rail(list);
      case "drawer":
        if (p.variant === "inspector-v2") return this.inspectorV2(list);
        return p.variant === "squad" ? this.squadDrawer(list) : p.variant === "balatro-hand" ? this.handDrawer(list) : this.inspector(list);
      case "overlay": return this.overlay(list, p.variant ?? "hangar");
      default: return this.strip(list, p.variant ?? "flight");
    }
  }

  // ======================= TOP TAB BAR =======================
  // Replaces the shipped `tabs` mod in layout block "tabs" (window_drag: true). Everything clickable
  // stops mouse_down propagation so the bare strip keeps dragging the window; traffic-light padding,
  // per-space Files/Changes panel memory, wheel switching and window buttons mirror mods/tabs.
  tbWheel(e) {
    if (e.delta_lines) { if (e.delta_lines.y) run(e.delta_lines.y > 0 ? "tab.prev" : "tab.next"); return; }
    const s = this.tbSwipe ??= { acc: 0, steps: 0, at: 0, last: 0 }, now = Date.now();
    if (e.touch_phase === "started" || now - s.at > 250 || e.delta.y * s.acc < 0) Object.assign(s, { acc: 0, steps: 0 });
    s.at = now; s.acc += e.delta.y;
    const need = s.steps ? 60 : 20;
    if (Math.abs(s.acc) < need || now - s.last < 100) return;
    s.acc -= Math.sign(s.acc) * need; s.steps++; s.last = now;
    run(e.delta.y > 0 ? "tab.prev" : "tab.next");
  }

  tbSyncPanel(space, panel, body, enabled) {
    if (!space || !panel) return;
    if (!this.tbPanels) {
      try { this.tbPanels = JSON.parse(localStorage.getItem(TB_PANELS_KEY) ?? "{}"); } catch {}
      if (!this.tbPanels || typeof this.tbPanels !== "object" || Array.isArray(this.tbPanels)) this.tbPanels = {};
    }
    const now = panel.hidden ? null : body?.active ?? null;
    if (space.id !== this.tbSpace) {
      const first = this.tbSpace === undefined;
      this.tbSpace = space.id; this.tbPending = null;
      if (!(first && !(space.id in this.tbPanels))) {
        const stored = this.tbPanels[space.id] ?? null, want = enabled.includes(stored) ? stored : null;
        if (want !== now) {
          this.tbPending = { want, until: Date.now() + 1000 };
          if (want) { run("layout.select", { stack: "panel-body", child: want }); run("layout.show", { id: "panel" }); }
          else run("layout.hide", { id: "panel" });
          return;
        }
      }
    }
    if (this.tbPending) {
      if (this.tbPending.want !== now && Date.now() < this.tbPending.until) return;
      this.tbPending = null;
    }
    if (this.tbPanels[space.id] === now) return;
    this.tbPanels[space.id] = now;
    try { localStorage.setItem(TB_PANELS_KEY, JSON.stringify(this.tbPanels)); } catch {}
  }

  // Option A "Linear x Pixel": flat quiet tabs. One 16px head, one 6px status dot, nothing else.
  tbItem(tab, i, ctx) {
    const { space, shown, active, crewByTab, telemAll } = ctx;
    const c = crewByTab.get(tab.id) ?? null;
    const lead = panes().find((p) => p.tab === tab.id && p.program?.agent) ?? panes().find((p) => p.tab === tab.id);
    const prog = lead?.program;
    const folders = [space.name, space.folder, lead?.cwd];
    let name;
    if (c) name = c.name;
    else {
      const raw = tab.named ? tab.name : prog?.name ?? "Terminal";
      name = displayName({ name: raw, named: tab.named }, null, folders) || raw;
    }
    // Chosen names are only word-trimmed; auto names also lose prompt boilerplate ("Read AGENTS.md...", "Can you"...).
    const label = (tidyTitle(name, 22, !tab.named) || tidyTitle(name, 22, false)) + (tab.zoomed ? " Z" : "");
    const mood = c?.mood ?? (tab.status === "working" ? "working" : tab.status === "blocked" ? "permission" : null);
    const hovered = this.tbHover === tab.id;
    const tm = c ? telemAll?.[c.address] : null;
    const dotCol = TB_DOT[mood] ?? null; // done / idle / stopped: no dot at all (silence = calm)
    const tint = TB_TINT[mood] ?? null;
    // Compact Linear-style tooltip: title / "model · ctx · mood" / optional active step. Every line <= 44 chars.
    const cap = (t, n = 44) => { t = String(t ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
    const tipModel = c ? c.model : prog?.name;
    const tipMood = c ? MOODS[c.mood]?.label ?? c.mood : null;
    const tipSteps = c?.tasks?.filter((t) => t.kind === "step") ?? [];
    const tipActive = c?.tasks?.find((t) => t.status === "in_progress");
    const tipStep = tipActive?.title
      ? (tipSteps.length ? `${tipSteps.filter((t) => t.status === "done").length + 1}/${tipSteps.length} · ` : "") + tipActive.title
      : null;
    const tipText = [
      cap(label.replace(/ Z$/, "")),
      cap([tipModel, c?.ctx != null ? `${Math.round(c.ctx)}% ctx` : null, tipMood].filter(Boolean).join(" · ")),
      tipStep ? cap(tipStep) : null,
    ].filter(Boolean).join("\n");
    const stop = (_e, cx) => cx.stop_propagation();
    const op = tab.active ? 1 : 0.65;
    const icon = c
      ? (HEADS.has(c.key)
        ? image(`${MOD}/sprites/heads/${c.key}.png`).flex_none().size(16).opacity(op)
        : div().flex_none().size(16).opacity(op).child(mascot(c, 16, { pip: false })))
      : prog?.icon && prog.tint === undefined
        ? image(prog.icon).flex_none().size(14).opacity(op)
        : div().flex_none().text_size(11).font_family(PIXEL).text_color(TB.dim).opacity(op).child(">_");
    return h_flex().id(`tb-${tab.id}`).h(28).px(10).gap(6).items_center().flex_none().rounded(6).text_size(12.5)
      .when(i <= active, (el) => el.on_size_change((_s, cx) => { this.tbScroll.scroll_to_item(active); cx.notify(); }))
      .border_1().border_color(tab.active ? "#ffffff1f" : "#ffffff00")
      .when(tab.active, (el) => el.bg("#ffffff12").font_medium())
      .text_color(tab.active ? "#f3f4f6" : "#8b949e")
      .when(!!tint, (el) => el.text_color(tint))
      .hover((st) => st.bg("#ffffff08"))
      .tooltip(tipText)
      .on_hover((h, cx) => { const v = h ? tab.id : this.tbHover === tab.id ? null : this.tbHover; if (v !== this.tbHover) { this.tbHover = v; cx.notify(); } })
      .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); this.tbPressed = i; if (e.click_count === 2) run("tab.rename", { id: tab.id }); })
      .on_mouse_up("left", () => {
        const from = this.tbPressed; this.tbPressed = null;
        if (from != null && from !== i) run("tab.move", { id: shown[from].id, index: space.tabs.findIndex((x) => x.id === tab.id) + 1 });
        else run("tab.select", { id: tab.id });
      })
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: tab.id, space: space.id } } }); })
      .child(icon)
      .child(div().max_w(190).truncate().child(label))
      .when(!!dotCol, (el) => el.child(div().flex_none().size(6).rounded_full().bg(dotCol)
        .when(mood === "working", (d) => d.loop("opacity", { from: 0.45, to: 1, period: 1400 }))))
      .when(hovered || tab.active, (el) => el.child(div().id(`tbx-${tab.id}`).flex_none().size(16).flex().items_center().justify_center().rounded(4)
        .text_size(13).text_color("#8b949e").hover((st) => st.bg("#ffffff14").text_color("#f3f4f6"))
        .tooltip("Close tab").on_mouse_down("left", stop)
        .on_click((_e, cx) => { cx.stop_propagation(); run("tab.close", { id: tab.id }); }).child("×")));
  }

  topbar(list) {
    const space = spaces().find((x) => x.active);
    const shown = space?.tabs ?? [];
    const active = shown.findIndex((tab) => tab.active);
    const sel = shown[active]?.id;
    if (sel !== this.tbSel || active !== this.tbSelIdx) {
      this.tbSel = sel; this.tbSelIdx = active;
      if (active >= 0) this.tbScroll.scroll_to_item(active);
    }
    const crewByTab = new Map();
    for (const c of list) {
      if (!c.tabId) continue;
      const cur = crewByTab.get(c.tabId);
      if (!cur || (MOOD_RANK[c.mood] ?? 0) > (MOOD_RANK[cur.mood] ?? 0)) crewByTab.set(c.tabId, c);
    }
    const root = layout(), sidebar = findNode(root, "sidebar"), w = hostWindow();
    const lightsPad = w?.platform === "macos" && w.titlebar === "none" && !w.fullscreen && root?.traffic_lights
      ? Math.max(10, (root.traffic_lights[0] + 64) / (Number(settings()?.zoom) || 1) - (sidebar?.hidden ? 0 : sidebar?.size?.px ?? 0))
      : 10;
    const panel = findNode(root, "panel"), body = findNode(root, "panel-body");
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    this.tbSyncPanel(space, panel, body, enabled);
    const stop = (_e, cx) => cx.stop_propagation();
    const iconBtn = (id, label, tipT, action) => div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6)
      .text_size(16).text_color(TB.dim).hover((st) => st.bg(TB.hover).text_color(TB.ink)).tooltip(tipT)
      .on_mouse_down("left", stop).on_click(action).child(label);
    const panelBtn = (id, label, icon) => {
      const on = panel && !panel.hidden && body?.active === id;
      return h_flex().id(`tbp-${id}`).h(26).px(8).gap(5).flex_none().items_center().rounded(6).text_size(12)
        .bg(on ? TB.tab : TB.bg).text_color(on ? TB.ink : TB.muted).when(on, (el) => el.border_1().border_color(TB.line))
        .hover((st) => st.bg(TB.hover)).on_mouse_down("left", stop)
        .on_click(() => {
          if (on) run("layout.hide", { id: "panel" });
          else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
        }).child(svg(icon).size(14)).child(label);
    };
    const ctx = { space, shown, active, crewByTab, telemAll: shared(TELEM_KEY)?.agents ?? null };
    return h_flex().id("tb-root").size_full().min_w(0).pr(10).pl(lightsPad).gap(4).items_center().bg(TB.bg)
      .border_b_1().border_color(TB.line)
      .on_mouse_up("left", () => { this.tbPressed = null; })
      .on_scroll_wheel((e) => this.tbWheel(e))
      .child(h_flex().id("tb-scroll").flex_1().min_w(0).h_full().items_center().gap(4).overflow_x_scroll().track_scroll(this.tbScroll)
        .on_size_change((_s, cx) => { if (active >= 0) { this.tbScroll.scroll_to_item(active); cx.notify(); } })
        .children(shown.map((tab, i) => this.tbItem(tab, i, ctx)))
        .child(div().h(28).flex().items_center().flex_none()
          .child(iconBtn("tb-new", "+", `New tab in ${space?.name ?? "space"}`, () => run("tab.new", space ? { space: space.id } : {})))))
      .child(h_flex().h_full().flex_none().gap(3).items_center()
        .when(enabled.includes("files"), (el) => el.child(panelBtn("files", "Files", "mods/files/file.svg")))
        .when(enabled.includes("changes"), (el) => el.child(panelBtn("changes", "Changes", "mods/changes/changes.svg")))
        .when(!!w?.buttons, (el) => el
          .child(iconBtn("tb-min", "−", "Minimize", () => run("window.minimize")))
          .child(iconBtn("tb-max", "□", "Maximize", () => run("window.maximize")))
          .child(iconBtn("tb-close", "×", "Close window", () => run("window.close")))));
  }

  // ======================= STATUS STRIPS =======================
  strip(list, variant) {
    const zoom = Number(settings()?.zoom) || 1;
    const W = (this.width || 1000) / zoom;
    const needs = list.filter((c) => NEEDS_YOU(c.mood));
    const showNotch = variant === "flight" && needs.length > 0;
    const ctlW = 345;
    const CHIP = { flight: 82, squad: 76, perch: 34, kanban: 0, "kanban-v2": 0, controls: 0 }[variant] ?? 82;
    const room = W - ctlW - (showNotch ? 222 : 0) - 80;
    const fit = CHIP ? Math.max(0, Math.floor(room / (CHIP + 4))) : 0;
    const shown = fit >= list.length ? list : list.slice(0, Math.max(0, fit - 1));
    const rest = list.length - shown.length;

    let body;
    if (variant === "kanban") body = this.kanbanCounters(list);
    else if (variant === "kanban-v2") body = this.kanbanCounters(list, true);
    else if (variant === "controls") body = this.summary(list);
    else body = h_flex().id("chips").flex_1().min_w(0).gap(4).items_center().overflow_hidden()
      .children(shown.map((c) => variant === "squad" ? this.squadChip(c) : variant === "perch" ? this.perchChip(c) : this.flightChip(c)))
      .when(rest > 0, (el) => el.child(div().id("more").flex_none().px(6).h(20).flex().items_center().rounded(3)
        .bg("#1b2030").text_size(10.5).text_color(MUTED).tooltip(list.slice(shown.length).map((c) => c.name).join(", "))
        .child(`+${rest}`)));

    return h_flex().id("root").size_full().px(8).gap(8).items_center().bg(BG).border_t_1().border_color(LINE)
      .when(variant === "perch", (el) => el.border_t_2().border_color("#8b5e3c"))
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.width) > 2) { this.width = s.width; cx.notify(); } })
      .when(!this.clean(), (el) => el.child(this.labTag("st")))
      .when(showNotch, (el) => el.child(this.notch(needs)))
      .child(body)
      .child(this.controls("st", { h: 22, usage: !!this.p().usage }));
  }

  notch(needs) {
    const c = needs[0];
    const m = MOODS[c.mood];
    const msg = c.mood === "permission" ? `${c.name} needs permission` : `${c.name} has a question`;
    return h_flex().id("notch").flex_none().w(214).h(24).px(6).gap(6).items_center().rounded(4)
      .bg(a8(m.color, "26")).border_1().border_color(m.color)
      .hover((s) => s.bg(a8(m.color, "40")))
      .tooltip(needs.map((n) => `${MOODS[n.mood].label} · ${n.name}: ${n.purpose}`).join("\n"))
      .on_click(() => this.pick(c))
      .child(mascot(c, 20, { pip: false }))
      .child(div().flex_none().text_size(11).font_bold().text_color(m.color).loop("opacity", { from: 0.45, to: 1, period: 900 })
        .child(c.mood === "permission" ? "🔒" : "?"))
      .child(div().flex_1().min_w(0).truncate().text_size(11).font_semibold().text_color(m.color).child(msg))
      .when(needs.length > 1, (el) => el.child(div().flex_none().text_size(10).text_color(m.color).child(`+${needs.length - 1}`)));
  }

  flightChip(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return tip(h_flex().id(`fc-${id}`).flex_none().w(82).h(28).pl(3).pr(5).gap(5).items_center().rounded(4)
      .bg(c.focused ? "#1f2740" : "#141a29").border_1().border_color(a8(m.color, NEEDS_YOU(c.mood) ? "ff" : "55"))
      .hover((s) => s.bg("#1f2740"))
      .on_click(() => this.pick(c))
      .child(avatar(c, 18, { pip: true }))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(10.5).font_semibold().text_color(INK).child(c.name))
        .child(ctxBar(`fcb-${id}`, c.ctx, 44, 4))), c);
  }

  squadChip(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const hp = c.ctx == null ? null : 100 - c.ctx; // context left = HP
    const segs = 6, on = hp == null ? 0 : Math.round((hp / 100) * segs);
    return tip(h_flex().id(`sc-${id}`).flex_none().w(76).h(26).px(3).gap(4).items_center().rounded(3)
      .bg("#141a29").border_1().border_color(a8(m.color, "88"))
      .hover((s) => s.bg("#1f2740"))
      .on_click(() => this.pick(c))
      .child(avatar(c, 16))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(h_flex().gap(3).items_center()
          .child(div().flex_none().text_size(9.5).font_bold().text_color(m.color).child(m.glyph))
          .child(div().flex_1().min_w(0).truncate().text_size(10).font_family(PIXEL).text_color(INK).child(c.name.toUpperCase())))
        .child(h_flex().gap(1).children(Array.from({ length: segs }, (_, i) =>
          div().w(5).h(4).bg(i < on ? ctxColor(c.ctx) : "#263046"))))), c);
  }

  perchChip(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return tip(div().id(`pc-${id}`).flex_none().relative().w(30).h(28)
      .on_click(() => this.pick(c))
      .child(div().absolute().left(1).top(2).child(mascot(c, 26, { pip: false })))
      .child(div().absolute().right(-3).top(-1).px(2).h(13).flex().items_center().rounded(3).bg(m.color)
        .text_size(9.5).font_bold().text_color("#0b0d14").child(m.glyph)
        .when(NEEDS_YOU(c.mood), (el) => el.loop("opacity", { from: 0.4, to: 1, period: 900 }))), c);
  }

  kanbanCols(list) {
    return [
      { k: "needs", title: "NEEDS YOU", color: "#ff9e3b", items: list.filter((c) => NEEDS_YOU(c.mood)) },
      { k: "work", title: "WORKING", color: "#00d8ff", items: list.filter((c) => c.mood === "working") },
      { k: "stuck", title: "STUCK / STOPPED", color: "#f43f5e", items: list.filter((c) => c.mood === "stuck" || c.mood === "stopped") },
      { k: "done", title: "DONE", color: "#34d399", items: list.filter((c) => c.mood === "done" || c.mood === "idle") },
    ];
  }

  // v2 (clickable): each mini sprite selects its agent (and focuses its terminal in LIVE);
  // the rest of the pill opens the Board. Zero-noise: STUCK and STOPPED are separate pills and
  // any pill with a 0 count is hidden; no agents at all shows one muted "All quiet" chip.
  kanbanCounters(list, clickable = false) {
    let cols = this.kanbanCols(list);
    if (clickable) {
      cols = [
        cols[0], cols[1],
        { k: "stuck", title: "STUCK", color: "#f43f5e", items: list.filter((c) => c.mood === "stuck") },
        { k: "stop", title: "STOPPED", color: "#a78bfa", items: list.filter((c) => c.mood === "stopped") },
        cols[3],
      ].filter((col) => col.items.length > 0);
    }
    const quiet = clickable && cols.length === 0;
    return h_flex().id("kcount").flex_1().min_w(0).gap(6).items_center().overflow_hidden()
      .when(quiet, (el) => el.child(div().id("kc-quiet").flex_none().h(24).px(8).flex().items_center().rounded(4)
        .bg("#161b26").border_1().border_color("#2a3146").text_size(10).font_family(PIXEL).text_color(DIM)
        .tooltip("No agents running").child("All quiet")))
      .children(cols.map((col) => h_flex().id(`kc-${col.k}`).flex_none().h(24).px(6).gap(5).items_center()
        .rounded(4).bg(a8(col.color, "1a")).border_1().border_color(a8(col.color, "66"))
        .hover((s) => s.bg(a8(col.color, "30")))
        .on_click(() => this.openOv("kanban"))
        .tooltip(col.items.map((c) => c.name).join(", ") || "empty")
        .child(div().text_size(10).font_family(PIXEL).text_color(col.color).child(col.title))
        .child(div().text_size(11).font_bold().text_color(INK).child(String(col.items.length)))
        .child(h_flex().gap(1).children(col.items.slice(0, 3).map((c) => !clickable ? mascot(c, 18, { pip: false })
          : tip(div().id(`kcs-${safe(c.id)}`).flex_none().rounded(3).hover((s) => s.bg(a8(col.color, "40")))
            .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
            .on_click((_e, cx) => { cx.stop_propagation(); this.pick(c); })
            .child(mascot(c, 18, { pip: false })), c))))));
  }

  summary(list) {
    const n = (f) => list.filter(f).length;
    const pill = (id, text, col) => div().id(id).flex_none().px(6).h(18).flex().items_center().rounded(3)
      .bg(a8(col, "1f")).text_size(10.5).font_semibold().text_color(col).child(text);
    return h_flex().id("sum").flex_1().min_w(0).gap(5).items_center().overflow_hidden()
      .child(pill("s-p", `🔒 ${n((c) => c.mood === "permission")}`, "#ff9e3b"))
      .child(pill("s-q", `? ${n((c) => c.mood === "question")}`, "#ff4fd8"))
      .child(pill("s-w", `▶ ${n((c) => c.mood === "working")} working`, "#00d8ff"))
      .child(pill("s-d", `✓ ${n((c) => c.mood === "done")} done`, "#34d399"))
      .child(pill("s-s", `! ${n((c) => c.mood === "stuck")} stuck`, "#f43f5e"))
      .child(pill("s-x", `☠ ${n((c) => c.mood === "stopped")} stopped`, "#a78bfa"))
      .child(pill("s-i", `… ${n((c) => c.mood === "idle")} idle`, "#64748b"));
  }

  // ======================= SIDEBAR RAIL =======================
  rail(list) {
    const sel = this.selected(list);
    const sp = spaces();
    return v_flex().id("root").size_full().bg("#0e1119").text_color(INK)
      .child(h_flex().flex_none().h(36).px(10).gap(6).items_center().border_b_1().border_color(LINE)
        .child(div().flex_1().min_w(0).truncate().text_size(12).font_family(PIXEL).text_color("#a5b4fc").child("MISSION CONTROL"))
        .when(!this.clean(), (el) => el.child(modeToggle("rl-mode", this.mode(), (k, cx) => this.setMode(k, cx), 22))))
      .when(sp.length > 0, (el) => el.child(h_flex().id("rl-spaces").flex_none().flex_wrap().gap(4).px(10).py(6)
        .border_b_1().border_color(LINE)
        .children(sp.slice(0, 8).map((s) => div().id(`sp-${safe(s.id)}`).px(6).h(18).flex().items_center().rounded(3)
          .bg(s.active ? "#1f2740" : "#141a29").border_1().border_color(s.active ? "#5b6b91" : LINE)
          .text_size(10.5).text_color(s.active ? INK : MUTED).hover((x) => x.text_color(INK))
          .on_click(() => run("space.select", { id: s.id }))
          .child(s.name.length > 18 ? `${s.name.slice(0, 17)}…` : s.name)))))
      .child(v_flex().id("rl-list").flex_1().min_h(0).overflow_y_scrollbar().p(8).gap(6)
        .when(list.length === 0, (el) => el.child(this.empty()))
        .children(list.map((c) => this.railRow(c, sel && sel.id === c.id))))
      .when(!this.clean(), (el) => el.child(v_flex().flex_none().p(8).gap(5).border_t_1().border_color(LINE)
        .child(h_flex().gap(5).items_center().child(this.labTag("rl")).child(div().flex_1())
          .when(this.ovVariant() !== "kanban", (el) => el.child(btn("rl-ov", OVERLAY_BTN[this.ovVariant()], () => this.openOv(), { color: GOLD, border: "#6b5a2a" }))))
        .child(h_flex().gap(5)
          .child(btn("rl-next", "Next Lab ▸", () => this.nextLab()))
          .child(btn("rl-rev", "Revert → pixel-crew", () => this.revert(), { color: "#fda4af", border: "#6b2a3a" })))));
  }

  railRow(c, on) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return tip(h_flex().id(`rr-${id}`).flex_none().gap(10).p(7).rounded(6).items_start()
      .bg("#131726").border_1().border_color(on ? "#7c75a3" : "#262f45")
      .hover((s) => s.bg("#171c2e"))
      .on_click(() => this.pick(c))
      .child(spriteFrame(c, 38))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(h_flex().gap(5).items_center()
          .child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(c.name))
          .child(moodBadge(`rb-${id}`, c.mood, "sm")))
        .child(div().truncate().text_size(10.5).text_color(MUTED).child(modelLine(c)))
        .child(h_flex().gap(8).items_center().child(ctxPill(`rc-${id}`, c.ctx, 40)).child(beads(`rbd-${id}`, c, m.color)))), c);
  }

  // ======================= v2: HIERARCHY (Machine > Workspace > Agent) =======================
  toggleFold(key, cx) {
    if (this.folded.has(key)) this.folded.delete(key); else this.folded.add(key);
    try { localStorage.setItem(FOLD_KEY, JSON.stringify([...this.folded])); } catch {}
    cx.notify();
  }

  // LIVE: Herdr's spaces()/machines(), empty workspaces kept.
  // DEMO: derived from the crew's machine/space. Mac first, then machines by first appearance.
  hierarchy(list) {
    const live = this.mode() === "live";
    const names = [null];
    const add = (n) => { if (!names.includes(n)) names.push(n); };
    if (live) {
      const sp = spaces();
      const ready = new Map(machines().map((m) => [m.name ?? null, m.layout]));
      for (const s of sp) add(s.machine ?? null);
      for (const m of machines()) add(m.name ?? null);
      const ids = new Set(sp.map((s) => s.id));
      const sections = names.map((n) => ({
        m: n, color: machineColor(n),
        online: n === null ? true : (ready.get(n) ?? "unavailable") === "ready",
        groups: sp.filter((s) => (s.machine ?? null) === n).map((s) => ({
          key: s.id, s, name: s.name, sub: s.branch, color: wsColor(s.name), active: !!s.active, machine: n,
          list: list.filter((c) => c.spaceId === s.id),
        })),
      }));
      const orphans = list.filter((c) => !ids.has(c.spaceId));
      if (orphans.length) sections.push({ m: "Other", color: "#94a3b8", online: true, other: true,
        groups: [{ key: "__other", s: null, name: "Other agents", sub: "not in a listed space", color: "#94a3b8", machine: "Other", list: orphans }] });
      return sections;
    }
    for (const c of list) add(c.machine ?? null);
    const ORDER = { mac: 0, server: 1, forge: 2, cloud: 3, other: 4 };
    names.sort((a, b) => ORDER[machineKind(a)] - ORDER[machineKind(b)]);
    return names.map((n) => {
      const mine = list.filter((c) => (c.machine ?? null) === n);
      const ws = [];
      for (const c of mine) if (!ws.includes(c.space)) ws.push(c.space);
      return { m: n, color: machineColor(n), online: true, groups: ws.map((w) => ({
        key: `demo:${n ?? "mac"}:${w}`, s: null, name: w ?? "—", sub: null, color: wsColor(w), active: false, machine: n,
        list: mine.filter((c) => c.space === w) })) };
    }).filter((x) => x.groups.length);
  }

  railHier(list) {
    const sel = this.selected(list);
    const live = this.mode() === "live";
    const secs = this.hierarchy(list);
    return v_flex().id("root").size_full().bg("#0e1119").text_color(INK)
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.width) > 2) { this.width = s.width; cx.notify(); } })
      .child(h_flex().flex_none().h(36).px(10).gap(6).items_center().border_b_1().border_color(LINE)
        .child(div().flex_1().min_w(0).truncate().text_size(12).font_family(PIXEL).text_color("#a5b4fc").child("MISSION CONTROL"))
        .when(live, (el) => el.child(div().id("rh-new").size(22).flex_none().flex().items_center().justify_center().rounded(4)
          .text_size(14).text_color(MUTED).hover((s) => s.bg("#1f2740").text_color(INK))
          .tooltip("New space").on_click(() => run("space.new")).child("+")))
        .when(!this.clean(), (el) => el.child(modeToggle("rh-mode", this.mode(), (k, cx) => this.setMode(k, cx), 22))))
      .child(v_flex().id("rh-list").flex_1().min_h(0).overflow_y_scrollbar().p(8).gap(10)
        .when(list.length === 0 && secs.every((x) => !x.groups.length), (el) => el.child(this.empty()))
        .children(secs.map((x) => this.hierMachine(x, sel, live))))
      .when(!this.clean(), (el) => el.child(v_flex().flex_none().p(8).gap(5).border_t_1().border_color(LINE)
        .child(h_flex().gap(5).items_center().child(this.labTag("rh")).child(div().flex_1())
          .when(this.ovVariant() !== "kanban", (el) => el.child(btn("rh-ov", OVERLAY_BTN[this.ovVariant()], () => this.openOv(), { color: GOLD, border: "#6b5a2a", tip: `Open ${OVERLAY_TITLE[this.ovVariant()]}` }))))
        .child(h_flex().gap(5)
          .child(btn("rh-next", "Next Lab ▸", () => this.nextLab()))
          .child(btn("rh-rev", "Revert → pixel-crew", () => this.revert(), { color: "#fda4af", border: "#6b2a3a" })))));
  }

  hierMachine(x, sel, live) {
    const key = `m:${x.m ?? "__mac"}`;
    const sid = safe(key);
    const folded = this.folded.has(key);
    const label = machineLabel(x.m);
    const n = x.groups.reduce((s, g) => s + g.list.length, 0);
    const head = h_flex().id(`rhm-${sid}`).flex_none().h(24).pl(4).pr(2).gap(6).items_center().rounded(4)
      .hover((s) => s.bg("#161c2b"))
      .on_click((_e, cx) => this.toggleFold(key, cx))
      .tooltip(`${label}${x.online ? "" : " · offline"} · click to ${folded ? "expand" : "collapse"}`)
      .child(div().flex_none().w(9).text_size(10).text_color(DIM).child(folded ? "▸" : "▾"))
      .child(div().flex_none().size(8).rounded(1).bg(x.online ? x.color : DIM))
      .child(div().flex_1().min_w(0).truncate().text_size(11).font_family(PIXEL).text_color(x.online ? x.color : DIM)
        .child(`${label.toUpperCase()}${x.online ? "" : " · OFFLINE"}`))
      .child(div().flex_none().px(5).h(15).flex().items_center().rounded(3).bg(a8(x.color, "22")).text_size(10).font_bold().text_color(x.color).child(String(n)))
      .when(live && x.online && !x.other, (el) => el.child(div().id(`rhm-new-${sid}`).flex_none().h(18).px(5).flex().items_center().rounded(3)
        .text_size(10).text_color(MUTED).border_1().border_color(LINE).hover((s) => s.bg("#1f2740").text_color(INK))
        .tooltip(`New space on ${label}`)
        .on_click((_e, cx) => { cx.stop_propagation(); if (x.m) run("space.new", { machine: x.m }); else run("space.new"); })
        .child("+ new")));
    const sec = v_flex().flex_none().gap(5).child(head);
    if (folded) return sec;
    return sec.children(x.groups.map((g) => this.hierWorkspace({ ...g, mcolor: x.color }, sel, live)));
  }

  // Each workspace header IS its crew room: a top strip (fold ▾, name, count, + tab) over a
  // machine-themed floor with the workspace's mascots on the left and pixel props on the right.
  // Click the room to fold/unfold its agent cards; click a mascot to select (LIVE: focus) it.
  hierWorkspace(g, sel, live) {
    const folded = this.folded.has(g.key);
    const head = this.wsRoom(g, sel, folded, live && !!g.s);
    const card = v_flex().flex_none().gap(4).child(head);
    if (folded) return card;
    const kids = g.list.length ? g.list.map((c) => this.railRow(c, sel && sel.id === c.id))
      : [div().flex_none().px(6).py(3).text_size(10.5).text_color(DIM).child("No active agents")];
    return card.child(h_flex().flex_none().pl(10).items_stretch()
      .child(div().w(2).flex_none().rounded(1).bg(a8(g.color, "59")))
      .child(v_flex().flex_1().min_w(0).pl(6).gap(5).children(kids)));
  }

  wsRoom(g, sel, folded, canAdd) {
    const sid = safe(g.key);
    const kind = machineKind(g.machine === "Other" ? "other" : g.machine);
    const T = ROOM[kind];
    const col = g.mcolor ?? machineColor(g.machine);
    const W = (this.width || 296) / (Number(settings()?.zoom) || 1);
    const fit = Math.max(1, Math.floor((W - 16 - 14 - T.decorW - 10) / 30));
    const shown = g.list.length > fit ? g.list.slice(0, fit - 1) : g.list;
    const rest = g.list.length - shown.length;
    const hasSel = !!sel && g.list.some((x) => x.id === sel.id);

    const strip = h_flex().absolute().left(0).right(0).top(0).h(19).pl(6).pr(3).gap(5).items_center()
      .bg(a8(col, g.active ? "30" : "1c")).border_b_1().border_color(a8(col, "40"))
      .child(div().flex_none().w(9).text_size(10).text_color(MUTED).child(folded ? "▸" : "▾"))
      .child(div().flex_none().size(6).rounded(1).bg(g.color))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).font_semibold().text_color(g.active || hasSel ? INK : "#cbd5e1").child(g.name))
      .child(div().flex_none().px(4).h(14).flex().items_center().rounded(3).bg(a8(col, "26")).text_size(9.5).font_bold().text_color(col)
        .child(String(g.list.length)))
      .when(canAdd, (el) => el.child(div().id(`rhw-add-${sid}`).size(16).flex_none().flex().items_center().justify_center()
        .rounded(3).text_size(12).text_color(DIM).hover((s) => s.bg("#1f2740").text_color(INK))
        .tooltip(`New tab in ${g.name}`)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); run("space.select", { id: g.s.id }); run("tab.new", { space: g.s.id }); })
        .child("+")));

    const crew = h_flex().absolute().left(6).bottom(3).gap(2).items_end()
      .when(g.list.length === 0, (el) => el.child(div().mb(6).text_size(10).text_color(DIM).child("empty room")))
      .children(shown.map((x) => {
        const mm = MOODS[x.mood] ?? MOODS.idle;
        const on = sel && sel.id === x.id;
        return tip(div().id(`rhw-m-${sid}-${safe(x.id)}`).flex_none().relative().w(28).h(34).rounded(3)
          .when(on, (el) => el.bg(a8(col, "30")))
          .hover((s) => s.bg(a8(col, "40")))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click((_e, cx) => { cx.stop_propagation(); this.pick(x); })
          .child(div().absolute().left(5).bottom(1).w(18).h(3).rounded_full().bg(a8(mm.color, on ? "99" : "4d")))
          .child(div().absolute().left(1).bottom(2).child(mascot(x, 26, { pip: false, tight: true })))
          .child(div().absolute().right(0).top(1).size(6).rounded_full().bg(mm.color).border_1().border_color("#0b0d14")
            .when(x.mood !== "idle" && x.mood !== "done", (d) => d.loop("opacity", { from: 0.4, to: 1, period: 1100 }))), x);
      }))
      .when(rest > 0, (el) => el.child(div().id(`rhw-more-${sid}`).flex_none().mb(5).px(4).h(15).flex().items_center().rounded(3)
        .bg("#0d1018cc").text_size(9.5).text_color(MUTED).tooltip(g.list.slice(shown.length).map((x) => x.name).join(", "))
        .child(`+${rest}`)));

    return div().id(`rhw-${sid}`).flex_none().relative().w_full().h(62).rounded(5).overflow_hidden().bg(T.wall)
      .border_1().border_color(a8(col, g.active || hasSel ? "aa" : "55"))
      .hover((s) => s.border_color(a8(col, "cc")))
      .on_click((_e, cx) => this.toggleFold(g.key, cx))
      .tooltip(`${machineLabel(g.machine)} · ${g.name}${g.sub ? ` — ${g.sub}` : ""} · ${g.list.length} agent${g.list.length === 1 ? "" : "s"} · click to ${folded ? "expand" : "collapse"}`)
      .child(h_flex().absolute().left(0).right(0).bottom(0).h(9).border_t_2().border_color(a8(col, "88"))
        .children(Array.from({ length: 16 }, (_, i) => div().flex_1().h_full().bg(T.floor[i % 2]))))
      .child(this.roomDecor(kind, col))
      .child(crew)
      .child(strip);
  }

  // ======================= v2: INSPECTOR =======================
  // Top: clean mission block (hero + MODEL/SKILLS/TOOL/PURPOSE/PROGRESS). Below: two collapsible
  // sections, USAGE (honest telemetry) and SYSTEM MAP (sysmap.json bands, 3-state highlights).
  inspectorV2(list) {
    const c = this.selected(list);
    const ovBtn = this.ovVariant() === "kanban" ? null : btn("iv-ov", OVERLAY_BTN[this.ovVariant()], () => this.openOv(), { h: 20, color: GOLD, border: "#6b5a2a", tip: `Open ${OVERLAY_TITLE[this.ovVariant()]}` });
    const root = v_flex().id("root").size_full().bg(PANEL).text_color(INK)
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.width) > 2) { this.width = s.width; cx.notify(); } })
      .child(this.drawerHeader("iv", "AGENT INSPECTOR", ovBtn));
    if (!c) return root.child(this.empty());
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const u = this.usageModel(c, list);
    const map = sysMapFor(c, this.screen[c.address]);
    return root.child(v_flex().id("iv-body").flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(8)
      .child(h_flex().gap(12).items_center().p(10).rounded(6).bg("#131726").border_1().border_color("#262f45")
        .child(spriteFrame(c, 56))
        .child(v_flex().flex_1().min_w(0).gap(5)
          .child(div().truncate().text_size(15).font_bold().child(c.name))
          .child(h_flex().gap(5).child(moodBadge(`ivb-${id}`, c.mood)))
          .child(h_flex().gap(5).items_center().min_w(0)
            .child(div().flex_none().size(7).rounded(1).bg(machineColor(c.machine)))
            .child(div().truncate().text_size(11).text_color(MUTED).child(`${machineLabel(c.machine)} · ${c.space ?? "—"}`)))))
      .child(this.missionRows(`ivm-${id}`, c))
      .child(this.tasksSection(`ivt-${id}`, c))
      .child(this.section("usage", "USAGE", `${u.ctx == null ? "—" : `${u.ctx.toFixed(0)}%`} ctx · ${u.cache == null ? "—" : `${u.cache.toFixed(0)}%`} cache`,
        u.cache == null ? DIM : cacheColor(u.cache), () => this.usageBody(`ivu-${id}`, c, u)))
      .child(this.section("map", "SYSTEM MAP", `${Object.keys(map.touched).length} ● · ${Object.keys(map.planned).length} ○`,
        "#c4b5fd", () => this.mapBody(`ivs-${id}`, c, map))));
  }

  missionRows(id, c) {
    const row = (k, label, el) => h_flex().id(`${id}-${k}`).gap(8).items_center().min_h(17)
      .child(div().w(66).flex_none().text_size(10).text_color(DIM).child(label))
      .child(div().flex_1().min_w(0).child(el));
    const txt = (s, col) => div().truncate().text_size(11.5).text_color(col ?? INK).child(s ?? "—");
    return v_flex().id(id).gap(2).px(2)
      .child(row("mo", "MODEL", txt(modelLine(c))))
      .child(row("sk", "SKILLS", skillChips(`${id}-skl`, c)))
      .child(row("tl", "TOOL", txt(c.tool, "#7dd3fc")))
      .child(row("pu", "PURPOSE", txt(c.purpose, "#cbd5e1")))
      .child(row("pr", "PROGRESS", progressChain(`${id}-prg`, c)));
  }

  // Collapsible card: ▾/▸ header (open state persisted), summary pill only while folded.
  section(k, title, summary, sumColor, body) {
    const open = this.open[k] !== false;
    const head = h_flex().id(`ivx-${k}`).flex_none().h(26).px(8).gap(6).items_center().rounded_t(5)
      .when(!open, (el) => el.rounded_b(5))
      .bg("#161b2c").hover((s) => s.bg("#1b2236"))
      .tooltip(`${open ? "Collapse" : "Expand"} ${title.toLowerCase()}`)
      .on_click((_e, cx) => this.toggleSection(k, cx))
      .child(div().flex_none().w(10).text_size(10.5).text_color(MUTED).child(open ? "▾" : "▸"))
      .child(div().flex_1().min_w(0).truncate().text_size(11).font_family(PIXEL).text_color("#a5b4fc").child(title))
      .when(!open, (el) => el.child(div().flex_none().px(6).h(17).flex().items_center().rounded(3)
        .bg(a8(sumColor, "1f")).border_1().border_color(a8(sumColor, "55")).text_size(10).font_semibold().text_color(sumColor)
        .child(summary)));
    return v_flex().id(`ivs-${k}`).flex_none().rounded(5).border_1().border_color(LINE).bg("#0f1320")
      .child(head)
      .when(open, (el) => el.child(v_flex().px(10).pt(7).pb(9).gap(8).border_t_1().border_color(LINE).child(body())));
  }

  // ---- TASKS ----
  // Running work first (checklist step in progress · in-flight tool · sub-agent) in electric cyan with a
  // pulsing dot and a RUN / TOOL / SUB pill, then done (emerald ✓), then pending (dim ○).
  tasksSection(id, c) {
    const tasks = c.tasks ?? [];
    if (!tasks.length) {
      return h_flex().id(`${id}-none`).flex_none().h(26).px(8).gap(6).items_center().rounded(5)
        .bg("#0f1320").border_1().border_color(LINE)
        .child(div().flex_none().w(10))
        .child(div().flex_none().text_size(11).font_family(PIXEL).text_color("#4b5576").child("TASKS"))
        .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(DIM).child("No active tasks"));
    }
    const CYAN = "#00d8ff", EMERALD = "#34d399";
    const PILL = { step: "RUN", tool: "TOOL", subagent: "SUB" };
    const run_ = tasks.filter((t) => t.status === "in_progress");
    const done = tasks.filter((t) => t.status === "done");
    const pend = tasks.filter((t) => t.status !== "in_progress" && t.status !== "done");
    const ordered = [...run_, ...done, ...pend];
    const rowEl = (t, i) => {
      const on = t.status === "in_progress", ok = t.status === "done";
      return h_flex().id(`${id}-r${i}`).flex_none().h(20).gap(7).items_center()
        .tooltip(`${t.title}\n${on ? "▶ running" : ok ? "✓ done" : "○ pending"} · ${t.kind === "subagent" ? "sub-agent" : t.kind === "tool" ? "tool call in flight" : "checklist step"}`)
        .child(div().flex_none().w(12).flex().items_center().justify_center()
          .when(on, (el) => el.child(div().size(7).rounded_full().bg(CYAN).loop("opacity", { from: 0.25, to: 1, period: 900 })))
          .when(ok, (el) => el.child(div().text_size(11).font_bold().text_color(EMERALD).child("✓")))
          .when(!on && !ok, (el) => el.child(div().text_size(11).text_color("#475569").child("○"))))
        .child(div().flex_1().min_w(0).truncate().text_size(11)
          .text_color(on ? CYAN : ok ? "#94a3b8" : DIM).child(t.title || "—"))
        .when(on, (el) => el.child(div().flex_none().px(4).h(14).flex().items_center().rounded(2)
          .bg(a8(CYAN, "1f")).border_1().border_color(a8(CYAN, "66"))
          .text_size(8.5).font_family(PIXEL).text_color(CYAN).child(PILL[t.kind] ?? "RUN")));
    };
    const list = v_flex().id(`${id}-list`).gap(2).children(ordered.map(rowEl));
    const nSteps = tasks.filter((t) => t.kind === "step").length;
    const nDone = tasks.filter((t) => t.kind === "step" && t.status === "done").length;
    const summary = `${run_.length} running${nSteps ? ` · ${nDone}/${nSteps}` : ""}`;
    return this.section("tasks", "TASKS", summary, run_.length ? CYAN : DIM, () => ordered.length > 6
      ? v_flex().id(`${id}-scroll`).h(6 * 22).overflow_y_scrollbar().child(list)
      : list);
  }

  // ---- USAGE ----
  usageModel(c, list) {
    const live = !!c.live;
    let ctx = c.ctx;
    let ctxSrc = live ? null : "demo";
    if (ctx == null && live) {
      const mm = CTX_RE.exec(this.screen[c.address] ?? "");
      const v = mm ? Number(mm[1] ?? mm[2]) : NaN;
      if (Number.isFinite(v) && v >= 0 && v <= 100) { ctx = v; ctxSrc = "screen"; }
    }
    if (live && c.ctx != null) ctxSrc = "session";
    const use = c.use ?? null, useScope = use ? (live ? "session" : "demo") : null;
    const den = use ? use.cr + use.in + use.cw : 0;
    const cache = c.cache ?? (den > 0 ? (100 * use.cr) / den : null);
    let q;
    if (!live) {
      const first = (b) => list.find((x) => x.billing === b && x.weekPct != null)?.weekPct ?? null;
      const byok = list.filter((x) => x.billing === "byok" && x.spend != null);
      const grok = list.filter((x) => x.billing === "grok" && x.runs != null);
      q = { ultra: first("ultra"), fable: first("fable"),
        byok: byok.length ? byok.reduce((s, x) => s + x.spend, 0) : null,
        grok: grok.length ? grok.reduce((s, x) => s + x.runs, 0) : null };
    } else {
      const rl = shared(TELEM_KEY)?.rate_limits;
      const wk = rl?.found && Number.isFinite(rl.seven_day) ? rl.seven_day : null;
      q = { ultra: wk, fable: null, byok: null, grok: null };
    }
    return { live, ctx, ctxSrc, ctxMax: c.ctxMax ?? null, use, useScope, cache, q };
  }

  // Track + fill bar that stretches to the section width (percent-based), optional 50% mark.
  meter(id, pct, color, opts = {}) {
    const p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
    return div().id(id).relative().w_full().h(opts.h ?? 6).rounded(2).bg("#1b2030").border_1().border_color("#2a3146")
      .child(div().absolute().left(0).top(0).bottom(0).rounded(2).w(`${p.toFixed(1)}%`).bg(pct == null ? "#1b2030" : color))
      .when(!!opts.mark, (el) => el.child(div().absolute().left("50%").top(-3).w(1).h((opts.h ?? 6) + 4).bg("#e2e8f0aa")));
  }

  metric(id, label, value, valColor, bar, note) {
    return v_flex().id(id).gap(4)
      .child(h_flex().gap(6).items_center()
        .child(div().flex_none().text_size(10).font_semibold().text_color(DIM).child(label))
        .child(div().flex_1())
        .child(div().flex_none().text_size(11).font_semibold().text_color(valColor).child(value)))
      .child(bar)
      .when(!!note, (el) => el.child(div().truncate().text_size(9.5).text_color(DIM).child(note)));
  }

  usageBody(id, c, u) {
    const tok = (n) => fmtTok(n) ?? "—";
    const ctxCol = ctxColor(u.ctx);
    const used = u.ctx != null && u.ctxMax ? (u.ctx / 100) * u.ctxMax : null;
    const ratio = used != null ? `${tok(used)} / ${tok(u.ctxMax)}` : "— / —";
    const ctxTip = `Context window used${u.ctxMax ? ` of ${tok(u.ctxMax)}` : ""}\nWhite mark = 50% compaction point${u.ctxSrc === "session" ? "\nLast step's prompt tokens from this session's log (telemetry.py)" : u.ctxSrc === "screen" ? "\nRead from the agent's screen" : u.live && u.ctx == null ? "\nNo session log matched yet" : ""}`;
    const cacheCol = cacheColor(u.cache);
    const scope = u.useScope === "session" ? "this session" : u.live && !u.use ? "not reported" : null;
    const scopeTip = u.useScope === "session" ? (c.billing === "gemini" ? "This Antigravity conversation (transcript.jsonl, matched by its presence lock)" : "This Claude Code session (~/.claude/projects log, matched by pid)") : "No local session log for this agent";
    const half = (k, label, value, col, bar, l, r, tipText) => v_flex().id(`${id}-${k}`).flex_1().min_w(0).gap(3).tooltip(tipText)
      .child(h_flex().gap(4).items_center()
        .child(div().flex_none().text_size(9.5).font_semibold().text_color(DIM).child(label))
        .child(div().flex_1())
        .child(div().flex_none().text_size(12).font_bold().text_color(col).child(value)))
      .child(bar)
      .child(h_flex().gap(4).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(9.5).text_color(MUTED).child(l))
        .when(!!r, (el) => el.child(div().flex_none().text_size(9.5).text_color(DIM).child(r))));

    const cell = (k, label, v, col) => h_flex().id(`${id}-t-${k}`).flex_1().min_w(0).h(21).gap(4).px(5).items_center().rounded(4).bg("#141a29")
      .child(div().flex_none().text_size(11).font_bold().text_color(col ?? INK).child(v))
      .child(div().flex_1().min_w(0).truncate().text_size(9).text_color(DIM).child(label));
    const head = (label, right, tipText) => h_flex().gap(6).items_center()
      .child(div().flex_none().text_size(9.5).font_semibold().text_color(DIM).child(label))
      .child(div().flex_1())
      .when(!!right, (el) => el.child(div().id(`${id}-h-${safe(label)}`).flex_none().text_size(9.5).text_color(DIM)
        .when(!!tipText, (d) => d.tooltip(tipText)).child(right)));
    const tokens = v_flex().id(`${id}-tok`).gap(3)
      .child(head("TOKENS", scope, scopeTip))
      .child(h_flex().gap(4)
        .child(cell("in", "in", u.use ? tok(u.use.in) : "—"))
        .child(cell("out", "out", u.use ? tok(u.use.out) : "—"))
        .child(cell("ca", "cached", u.use ? tok(u.use.cr) : "—", "#7dd3fc"))
        .child(cell("tt", "total", u.use ? tok(u.use.in + u.use.out + u.use.cr + u.use.cw) : "—", GOLD)));

    // QUOTA / SPEND, scoped to the selected agent's OWN billing rail only (never other pipes).
    // Subscriptions = usage % only (never API $); real $ only on the BYOK pipe.
    const q = u.q;
    const pctBar = (k, pct, col) => h_flex().gap(6).items_center()
      .child(div().flex_1().min_w(0).child(this.meter(`${id}-qb-${k}`, pct, col, { h: 5 })))
      .child(div().flex_none().w(30).text_size(10.5).font_semibold().text_color(pct == null ? DIM : col).child(pct == null ? "—" : `${pct.toFixed(0)}%`));
    const chip = (text, col, strong) => h_flex().child(div().flex_none().px(6).h(15).flex().items_center().rounded(3)
      .bg(a8(col, strong ? "2e" : "14")).border_1().border_color(a8(col, strong ? "99" : "44"))
      .text_size(10.5).font_bold().text_color(strong ? col : DIM).child(text));
    const RAIL = {
      ultra: ["Claude sub · 7d", "weekly %", "Claude subscription: 7-day weekly usage % only (statusLine rate_limits tee), never API $.", () => pctBar("ul", q.ultra, "#c4b5fd")],
      fable: ["Fable 5.2 · 7d", "weekly %", "Fable 5.2 subscription: separate 7-day weekly meter, never API $.", () => pctBar("fb", q.fable, "#f0abfc")],
      gemini: ["Google AI sub", "sub", "Gemini (Antigravity) runs on a Google AI subscription: no local meter.", () => chip("Gemini sub", "#7dd3fc", true)],
      byok: ["OpenCode · BYOK", "real $", "BYOK / pay-as-you-go pipe (OpenCode · OpenRouter): real $ spend.", () => chip(q.byok == null ? "$ —" : `$${q.byok.toFixed(2)}`, GOLD, q.byok != null)],
      grok: ["Grok · runs", "run count", "Grok agents: tracked as run counts.", () => div().text_size(10.5).font_semibold().text_color(q.grok == null ? DIM : "#93c5fd")
        .child(q.grok == null ? "—" : `${q.grok.toFixed(0)} runs`)],
    }[c.billing] ?? [c.billing ? String(c.billing) : "Unknown pipe", "", "No quota meter for this agent's billing rail.", () => div().text_size(10.5).text_color(DIM).child("no meter")];
    const quota = v_flex().id(`${id}-quo`).gap(2)
      .child(head("QUOTA / SPEND", RAIL[1], RAIL[2]))
      .child(h_flex().id(`${id}-q-${safe(c.billing ?? "x")}`).gap(8).items_center().h(18).px(5).rounded(3).bg("#1a2238")
        .child(div().flex_none().w(108).truncate().text_size(10).text_color(INK).child(`▸ ${RAIL[0]}`))
        .child(div().flex_1().min_w(0).child(RAIL[3]())));

    return v_flex().id(id).gap(8)
      .child(h_flex().gap(12)
        .child(half("ctx", "CONTEXT", u.ctx == null ? "—" : `${u.ctx.toFixed(0)}%`, u.ctx == null ? DIM : ctxCol,
          this.meter(`${id}-ctxb`, u.ctx, ctxCol, { mark: true, h: 6 }), ratio, "▏50%", ctxTip))
        .child(half("cache", "CACHE HIT", u.cache == null ? "—" : `${u.cache.toFixed(0)}%`, cacheCol,
          this.meter(`${id}-cab`, u.cache, cacheCol, { h: 6 }),
          u.use ? `read ${tok(u.use.cr)} · write ${tok(u.use.cw)}` : "read — · write —", null,
          "Cache hit = cache read ÷ (read + input + cache write)\nEmerald ≥85% · amber 55–84% · rose <55%")))
      .child(tokens)
      .child(quota);
  }

  // ---- SYSTEM MAP (banded map loaded from sysmap.json: one row per group) ----
  // Nodes are centred on %-of-width anchors so the map stretches cleanly to the inspector width;
  // 1px connectors tint with the strongest state of the nodes they lead to.
  mapNode(id, n, st, who, y, h, hub = false) {
    const S = {
      touched: { bg: a8(n.color, "59"), border: n.color, text: "#ffffff", word: "● Touched / Added" },
      planned: { bg: a8(n.color, "2b"), border: a8(n.color, "73"), text: a8(n.color, "b3"), word: "○ Planned" },
      untouched: hub ? { bg: "#18202e", border: "#3b4a5e", text: "#9fb4c8", word: "■ Untouched" }
        : { bg: "#1a1829", border: "#2e2a45", text: "#5c5775", word: "■ Untouched" },
    }[st.state];
    const files = st.files.length ? st.files.map((f) => `• ${f}`).join("\n") : `Nothing touched or planned by ${who}`;
    const w = n.w, half = Math.round(w / 2);
    const node = div().id(id).absolute().left(-half).top(0).w(w).h(h).rounded(hub ? h / 2 : 4).bg("#0f1320")
      .tooltip(`${n.name} — ${n.sub}\nHost: ${n.host}\nState: ${S.word}\n${files}`)
      .child(div().relative().size_full().px(3).flex().items_center().justify_center().rounded(hub ? h / 2 : 4)
        .bg(S.bg).border_1().border_color(S.border)
        .hover((s) => s.border_color(st.state === "untouched" ? "#5b5680" : n.color))
        .child(div().truncate().text_size(hub ? 10.5 : 10).font_weight(st.state === "touched" || hub ? 700 : 500).text_color(S.text).child(n.name))
        .when(st.state === "touched", (el) => el.child(div().absolute().top(2).right(2).size(4).rounded_full().bg("#ffffff")
          .loop("opacity", { from: 0.45, to: 1, period: 1400 }))));
    return div().absolute().left(`${n.x}%`).top(y).w(0).h(h)
      .when(st.state === "touched", (el) => el.child(div().absolute().left(-half - 3).top(-3).w(w + 6).h(h + 6)
        .rounded(hub ? h / 2 + 3 : 6).bg(a8(n.color, "33")).loop("opacity", { from: 0.35, to: 0.9, period: 1600 })))
      .child(node);
  }

  mapBody(id, c, map) {
    const SM = sysMap();
    if (!SM.groups.length) {
      return div().id(id).py(10).text_size(10.5).text_color(DIM)
        .child(SM.error ?? (SM.loaded ? "sysmap.json has no nodes" : "Loading system map…"));
    }
    const legend = (k, label, bg, border) => h_flex().id(`${id}-lg-${k}`).flex_none().gap(4).items_center()
      .child(div().flex_none().size(9).rounded(2).bg(bg).border_1().border_color(border))
      .child(div().text_size(9.5).text_color(MUTED).child(label));
    const tint = (ids) => {
      const b = strongest(map, ids);
      return b.state === "touched" ? a8(b.color, "d9") : b.state === "planned" ? a8(b.color, "66") : "#2e2a45";
    };
    const H = (x1, x2, y, ids) => div().absolute().left(`${x1}%`).w(`${Math.max(0, x2 - x1)}%`).top(y).h(1).bg(tint(ids));
    const V = (x, y1, y2, ids) => div().absolute().left(`${x}%`).top(y1).w(1).h(y2 - y1).bg(tint(ids));
    // One band per group: pixel label on top, nodes on a bus; a centre spine links consecutive bands.
    const BAND = 56, LABEL = 12, NH = 22;
    const nodeY = (gi) => gi * BAND + LABEL + 4;
    const cy = (gi) => nodeY(gi) + NH / 2;
    const MAPH = SM.groups.length * BAND - 8;
    const edges = [], nodes = [], labels = [];
    SM.groups.forEach((g, gi) => {
      const ids = g.nodes.map((n) => n.id);
      const xs = g.nodes.map((n) => n.x);
      edges.push(H(Math.min(50, ...xs), Math.max(50, ...xs), cy(gi), ids));
      if (gi > 0) edges.push(V(50, cy(gi - 1), cy(gi), [...SM.groups[gi - 1].nodes.map((n) => n.id), ...ids]));
      for (const n of g.nodes) nodes.push(this.mapNode(`${id}-n-${safe(n.id)}`, n, nodeState(map, n.id), c.name, nodeY(gi), NH));
      labels.push(div().absolute().top(gi * BAND).left(0).text_size(8.5).font_family(PIXEL).text_color("#4b5570").child(g.label));
    });
    return v_flex().id(id).gap(6)
      .child(h_flex().id(`${id}-legend`).gap(10).items_center().justify_center()
        .tooltip(c.live ? "Live: only tool calls, commands & file paths on screen light a node (no prose, no LLM)\nThe agent's own workspace shows as Planned (Touched while editing)\nEdit mods/pixel-crew/sysmap.json to map your own stack" : "Demo: each mascot lights its own slice of the stack")
        .child(legend("u", "Untouched", "#1a1829", "#2e2a45"))
        .child(legend("p", "Planned", a8("#a78bfa", "2b"), a8("#a78bfa", "73")))
        .child(legend("t", "Touched", a8("#a78bfa", "59"), "#a78bfa")))
      .child(div().id(`${id}-mm`).relative().w_full().h(MAPH)
        .children(edges).children(labels).children(nodes));
  }

  // Tiny pixel architectural props on the room's right wall, standing on the floor (<=30px tall).
  roomDecor(kind, col) {
    const box = h_flex().absolute().right(6).bottom(9).gap(4).items_end();
    if (kind === "mac") {
      // studio desk: glowing violet monitor + a little lamp
      return box
        .child(v_flex().items_center()
          .child(div().w(30).h(19).rounded(2).bg("#0b0820").border_2().border_color("#4c3d7a")
            .child(div().m(1).h(11).rounded(1).bg(a8(col, "55")).loop("opacity", { from: 0.65, to: 1, period: 2400 })))
          .child(div().w(5).h(3).bg("#4c3d7a"))
          .child(div().w(40).h(4).rounded(1).bg("#5b4a8f")))
        .child(v_flex().items_center()
          .child(div().w(10).h(6).rounded(1).bg("#fde68a").loop("opacity", { from: 0.7, to: 1, period: 1800 }))
          .child(div().w(2).h(15).bg("#6b5a8f")));
    }
    if (kind === "server") {
      // two control-plane server racks with blinking emerald LEDs
      const rack = (r) => v_flex().w(16).h(30).p(2).gap(1).rounded(1).bg("#0a1411").border_1().border_color("#1f5c48")
        .children(Array.from({ length: 5 }, (_, i) => h_flex().h(4).gap(1).items_center().bg("#13261f")
          .child(div().w(2).h(2).ml(1).bg(i % 3 === r ? "#fbbf24" : col)
            .loop("opacity", { from: 0.25, to: 1, period: 700 + ((i * 37 + r * 91) % 900) }))
          .child(div().flex_1().h(1).bg("#1f5c48"))));
      return box.child(rack(0)).child(rack(1))
        .child(v_flex().items_center().child(div().w(2).h(14).bg("#1f5c48")).child(div().size(5).rounded_full().bg(col)
          .loop("opacity", { from: 0.3, to: 1, period: 1300 })));
    }
    if (kind === "forge") {
      // forge with flickering embers + an anvil
      return box
        .child(v_flex().items_center()
          .child(div().w(26).h(8).rounded_t(3).bg("#3a2a12").border_1().border_color("#6b4a1a"))
          .child(div().w(26).h(14).bg("#24180a").border_1().border_color("#6b4a1a").flex().items_center().justify_center()
            .child(div().w(16).h(6).rounded(1).bg("#f97316").loop("opacity", { from: 0.45, to: 1, period: 520 }))))
        .child(v_flex().items_center()
          .child(div().w(20).h(4).rounded(1).bg("#64748b"))
          .child(div().w(8).h(5).bg("#475569"))
          .child(div().w(16).h(4).bg("#334155")));
    }
    if (kind === "cloud") {
      // slate portal with a pulsing blue core on a little plinth
      return box.child(v_flex().items_center()
        .child(div().w(22).h(26).rounded_t(11).bg("#0b1220").border_2().border_color("#64748b").p(3)
          .child(div().size_full().rounded_t(8).bg(a8(col, "66")).loop("opacity", { from: 0.35, to: 1, period: 1600 })))
        .child(div().w(30).h(3).rounded(1).bg("#475569")));
    }
    return box.child(div().w(20).h(22).rounded(2).bg("#1b2233").border_1().border_color(a8(col, "66")));
  }

  empty() {
    return v_flex().id("empty").py(24).items_center().gap(4)
      .child(div().text_size(12).text_color(MUTED).child("No live agents right now."))
      .child(div().text_size(11).text_color(DIM).child("Switch to DEMO to see the full crew."));
  }

  // ======================= DRAWERS =======================
  drawerHeader(idp, title, extra) {
    return v_flex().flex_none().border_b_1().border_color(LINE)
      .child(h_flex().h(38).px(12).gap(6).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_family(PIXEL).text_color("#a5b4fc").child(title))
        .when(!this.clean(), (el) => el.child(modeToggle(`${idp}-mode`, this.mode(), (k, cx) => this.setMode(k, cx), 22))))
      .when(!this.clean() || !!extra, (el) => el.child(h_flex().h(30).px(12).gap(5).items_center()
        .when(!this.clean(), (e) => e.child(this.labTag(idp)))
        .child(div().flex_1())
        .when(!!extra, (e) => e.child(extra))
        .when(!this.clean(), (e) => e
          .child(btn(`${idp}-next`, "Next ▸", () => this.nextLab(), { h: 20 }))
          .child(btn(`${idp}-rev`, "↩ pixel-crew", () => this.revert(), { h: 20, color: "#fda4af", border: "#6b2a3a", tip: "Revert → pixel-crew" })))));
  }

  inspector(list) {
    const c = this.selected(list);
    const ovBtn = this.ovVariant() === "kanban" ? null : btn("in-ov", OVERLAY_BTN[this.ovVariant()], () => this.openOv(), { h: 20, color: GOLD, border: "#6b5a2a" });
    const root = v_flex().id("root").size_full().bg(PANEL).text_color(INK)
      .child(this.drawerHeader("in", "AGENT INSPECTOR", ovBtn));
    if (!c) return root.child(this.empty());
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return root.child(v_flex().id("in-body").flex_1().min_h(0).overflow_y_scrollbar().p(12).gap(12)
      .child(h_flex().gap(12).items_center().p(10).rounded(6).bg(a8(m.color, "14")).border_1().border_color(a8(m.color, "88"))
        .child(avatar(c, 64, { pip: true, strong: true }))
        .child(v_flex().flex_1().min_w(0).gap(5)
          .child(div().truncate().text_size(16).font_bold().child(c.name))
          .child(h_flex().gap(5).child(moodBadge(`ib-${id}`, c.mood)))
          .child(div().truncate().text_size(11).text_color(MUTED).child(`${c.machine ?? "Mac"} · ${c.space ?? "—"}`))))
      .child(metricRows(`im-${id}`, c, { labelW: 66, barW: 110, trail: true }))
      .child(v_flex().gap(5).p(8).rounded(5).bg("#0f1320").border_1().border_color(LINE)
        .child(div().text_size(10).font_family(PIXEL).text_color(DIM).child("CHECKLIST"))
        .child(checklist(`ick-${id}`, c)))
      .when(c.live, (el) => el.child(btn("in-focus", "Focus terminal ▸", () => run("agent.focus", { terminal: c.address }), { color: "#7dd3fc" })))
      .child(v_flex().gap(6)
        .child(div().text_size(10).font_family(PIXEL).text_color(DIM).child("CREW"))
        .child(h_flex().flex_wrap().gap(6).children(list.map((x) => tip(div().id(`ix-${safe(x.id)}`).flex_none()
          .on_click(() => this.pick(x))
          .child(avatar(x, 28, { pip: true, strong: x.id === c.id })), x))))));
  }

  squadDrawer(list) {
    const turn = list.reduce((s, c) => s + (c.step ?? 0), 0);
    const rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    const ovBtn = this.ovVariant() === "kanban" ? null : btn("sq-ov", OVERLAY_BTN[this.ovVariant()], () => this.openOv(), { h: 20, color: GOLD, border: "#6b5a2a" });
    return v_flex().id("root").size_full().bg("#0b0f1a").text_color(INK)
      .child(this.drawerHeader("sq", `SQUAD HUD · TURN ${turn}`, ovBtn))
      .child(v_flex().id("sq-body").flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(8)
        .when(list.length === 0, (el) => el.child(this.empty()))
        .children(rows.map((r, ri) => h_flex().id(`sqr-${ri}`).gap(8).items_stretch()
          .children(r.map((c) => this.unit(c)))
          .when(r.length < 2, (el) => el.child(div().flex_1().min_w(0))))));
  }

  unit(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const hp = c.ctx == null ? null : 100 - c.ctx;
    const segs = 10, on = hp == null ? 0 : Math.round((hp / 100) * segs);
    return tip(v_flex().id(`u-${id}`).flex_1().min_w(0).gap(5).p(7).rounded(3)
      .bg("#111827").border_2().border_color(a8(m.color, NEEDS_YOU(c.mood) ? "ff" : "77"))
      .hover((s) => s.bg("#172035"))
      .on_click(() => this.pick(c))
      .child(h_flex().gap(6).items_center()
        .child(avatar(c, 32, { pip: true }))
        .child(v_flex().flex_1().min_w(0).gap(3)
          .child(div().truncate().text_size(11).font_family(PIXEL).text_color(INK).child(c.name.toUpperCase()))
          .child(moodBadge(`ub-${id}`, c.mood, "sm"))))
      .child(h_flex().gap(4).items_center()
        .child(div().flex_none().w(18).text_size(9).font_bold().text_color(DIM).child("HP"))
        .child(h_flex().flex_1().gap(1).children(Array.from({ length: segs }, (_, i) =>
          div().flex_1().h(6).bg(i < on ? ctxColor(c.ctx) : "#263046"))))
        .child(div().flex_none().text_size(9.5).text_color(ctxColor(c.ctx)).child(c.ctx == null ? "—" : `${c.ctx.toFixed(0)}%`)))
      .child(h_flex().gap(4).items_center()
        .child(div().flex_none().w(18).text_size(9).font_bold().text_color(DIM).child("AP"))
        .child(beads(`uap-${id}`, c, m.color)))
      .child(div().truncate().text_size(10.5).text_color(MUTED).child(modelLine(c)))
      .child(div().truncate().text_size(10.5).text_color("#7dd3fc").child(`› ${c.tool ?? "—"}`))
      .child(h_flex().flex_wrap().gap(4).child(cachePill(`uc-${id}`, c.cache)).child(quotaPill(`uq-${id}`, c))), c);
  }

  score(c) {
    const chips = c.billing === "grok" ? (c.runs ?? 0) * 10 : Math.round((c.tokens ?? 0) / 1000);
    const mult = c.cache != null ? c.cache / 10 : 1;
    return { chips, mult, total: Math.round(chips * mult) };
  }

  handDrawer(list) {
    const rows = [];
    for (let i = 0; i < list.length; i += 3) rows.push(list.slice(i, i + 3));
    const total = list.reduce((s, c) => s + this.score(c).total, 0);
    const ovBtn = btn("hd-ov", "Tabletop ♠", () => this.openOv("balatro"), { h: 20, color: GOLD, border: "#6b5a2a" });
    return v_flex().id("root").size_full().bg("#123527").text_color(INK)
      .child(this.drawerHeader("hd", "CREW HAND", ovBtn))
      .child(v_flex().id("hd-body").flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(8)
        .child(h_flex().gap(6).items_center().px(8).h(30).rounded(4).bg("#0c2a1e").border_1().border_color("#2f6b4f")
          .child(div().text_size(10.5).font_family(PIXEL).text_color("#a7f3d0").child("HAND SCORE"))
          .child(div().flex_1())
          .child(div().text_size(14).font_bold().text_color(GOLD).child(fmtTok(total) ?? "0")))
        .children(rows.map((r, ri) => h_flex().id(`hr-${ri}`).gap(8).justify_center()
          .children(r.map((c) => this.miniCard(c))))));
  }

  miniCard(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const s = this.score(c);
    return tip(v_flex().id(`mc-${id}`).flex_none().w(100).gap(4).p(5).items_center().rounded(6)
      .bg("#f8f1e1").border_2().border_color(m.color)
      .hover((x) => x.bg("#fffaf0"))
      .on_click(() => this.pick(c))
      .child(cardArt(c, 76))
      .child(div().w_full().truncate().text_center().text_size(10.5).font_bold().text_color("#1f2937").child(c.name))
      .child(h_flex().gap(3)
        .child(div().px(4).h(15).flex().items_center().rounded(2).bg("#2563eb").text_size(9.5).font_bold().text_color("#ffffff").child(String(s.chips)))
        .child(div().px(4).h(15).flex().items_center().rounded(2).bg("#dc2626").text_size(9.5).font_bold().text_color("#ffffff").child(`×${s.mult.toFixed(1)}`)))
      .child(div().text_size(9).font_bold().text_color(m.color === "#94a3b8" ? "#475569" : m.color).child(m.label)), c);
  }

  // ======================= OVERLAYS =======================
  overlay(list, variant) {
    if (variant === "usage-hub") return usageHub(this);
    const zoom = Number(settings()?.zoom) || 1;
    const W = (this.width || 1200) / zoom;
    let body;
    if (variant === "studio") body = this.studio(list);
    else if (variant === "balatro") body = this.tabletop(list, W);
    else if (variant === "kanban") body = this.board(list);
    else body = this.hangar(list, W);
    const felt = variant === "balatro";
    return v_flex().id("root").size_full().bg(felt ? "#1b4a35" : BG).text_color(INK)
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.width) > 2) { this.width = s.width; cx.notify(); } })
      .child(h_flex().flex_none().h(52).px(16).gap(8).items_center().border_b_1().border_color(felt ? "#2f6b4f" : LINE)
        .child(div().flex_none().text_size(16).font_family(PIXEL).text_color(felt ? "#fde68a" : "#c7d2fe").child(OVERLAY_TITLE[variant] ?? "Crew"))
        .when(!this.clean(), (el) => el.child(this.labTag("ov")))
        .child(div().flex_1())
        .when(variant === "kanban", (el) => el.child(this.kbModeToggle()))
        .child(this.controls("ov", { h: 24, overlay: false }))
        .child(btn("ov-x", "✕", () => this.closeSelf(), { h: 24, px: 8, tip: "Close (Esc)" })))
      .child(body);
  }

  hangar(list, W) {
    const cols = W >= 1180 ? 3 : W >= 760 ? 2 : 1;
    const rows = [];
    for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));
    return v_flex().id("hg-body").flex_1().min_h(0).overflow_y_scrollbar().p(16).gap(12)
      .when(list.length === 0, (el) => el.child(this.empty()))
      .children(rows.map((r, ri) => h_flex().id(`hgr-${ri}`).gap(12).items_stretch()
        .children(r.map((c) => this.bay(c)))
        .children(Array.from({ length: cols - r.length }, () => div().flex_1().min_w(0)))));
  }

  bay(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return v_flex().id(`bay-${id}`).flex_1().min_w(0).rounded(6).overflow_hidden().bg(PANEL)
      .border_1().border_color(a8(m.color, NEEDS_YOU(c.mood) ? "ff" : "66"))
      .hover((s) => s.border_color(m.color))
      .on_click(() => this.pick(c))
      .child(div().h(3).flex_none().bg(m.color))
      .child(v_flex().p(12).gap(10)
        .child(h_flex().gap(10).items_center()
          .child(avatar(c, 52, { pip: true, strong: true }))
          .child(v_flex().flex_1().min_w(0).gap(4)
            .child(div().truncate().text_size(15).font_bold().child(c.name))
            .child(h_flex().gap(5).items_center().child(moodBadge(`bb-${id}`, c.mood))
              .child(div().truncate().text_size(10.5).text_color(DIM).child(c.machine ?? "Mac")))))
        .child(metricRows(`bm-${id}`, c, { labelW: 62, barW: 80 })));
  }

  studio(list) {
    const zones = [
      { k: "bench", title: "WORKBENCH", sub: "working", color: "#00d8ff", floor: "#10262a", items: list.filter((c) => c.mood === "working") },
      { k: "desk", title: "FRONT DESK", sub: "needs you · 🔒 permission / ? question", color: "#ff9e3b", floor: "#2a1a10", items: list.filter((c) => NEEDS_YOU(c.mood)) },
      { k: "porch", title: "GARDEN PORCH", sub: "done / idle", color: "#34d399", floor: "#10261b", items: list.filter((c) => c.mood === "done" || c.mood === "idle") },
      { k: "nap", title: "NAP CORNER", sub: "stuck / stopped", color: "#a78bfa", floor: "#1a1d26", items: list.filter((c) => c.mood === "stuck" || c.mood === "stopped") },
    ];
    const zone = (z) => v_flex().id(`z-${z.k}`).flex_1().min_w(0).min_h(0).rounded(8).overflow_hidden()
      .bg(z.floor).border_2().border_color(a8(z.color, "88"))
      .child(h_flex().flex_none().h(34).px(12).gap(8).items_center().bg(a8(z.color, "22")).border_b_1().border_color(a8(z.color, "55"))
        .child(div().text_size(12.5).font_family(PIXEL).text_color(z.color).child(z.title))
        .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(MUTED).child(z.sub))
        .child(div().text_size(12).font_bold().text_color(INK).child(String(z.items.length))))
      .child(v_flex().id(`zb-${z.k}`).flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(8)
        .when(z.items.length === 0, (el) => el.child(div().text_size(11).text_color(DIM).child("— empty —")))
        .child(h_flex().flex_wrap().gap(10).children(z.items.map((c) => this.resident(c)))));
    return v_flex().id("st-body").flex_1().min_h(0).p(14).gap(12)
      .child(h_flex().flex_1().min_h(0).gap(12).items_stretch().child(zone(zones[0])).child(zone(zones[1])))
      .child(h_flex().flex_1().min_h(0).gap(12).items_stretch().child(zone(zones[2])).child(zone(zones[3])));
  }

  resident(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    return tip(h_flex().id(`rs-${id}`).flex_none().w(250).gap(8).p(6).rounded(6).items_start()
      .bg("#0d1018cc").border_1().border_color(a8(m.color, "77"))
      .hover((s) => s.border_color(m.color))
      .on_click(() => this.pick(c))
      .child(avatar(c, 48, { pip: true }))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(h_flex().gap(5).items_center()
          .child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(c.name))
          .child(moodBadge(`rsb-${id}`, c.mood, "sm")))
        .child(div().px(6).py(3).rounded(5).bg("#f8f1e1").text_size(10.5).text_color("#1f2937").truncate()
          .child(`“${c.tool ?? c.purpose ?? "…"}”`))
        .child(h_flex().gap(6).items_center().child(ctxPill(`rsc-${id}`, c.ctx, 36)).child(beads(`rsp-${id}`, c, m.color)))), c);
  }

  tabletop(list, W) {
    const jokers = [...new Set(list.flatMap((c) => c.skills ?? []))].slice(0, 6);
    const total = list.reduce((s, c) => s + this.score(c).total, 0);
    const chips = list.reduce((s, c) => s + this.score(c).chips, 0);
    return v_flex().id("tb-body").flex_1().min_h(0).overflow_y_scrollbar().p(16).gap(14)
      .child(h_flex().gap(10).items_center()
        .child(div().flex_none().text_size(11).font_family(PIXEL).text_color("#a7f3d0").child("JOKERS · active skills"))
        .child(h_flex().flex_1().min_w(0).flex_wrap().gap(6).children(jokers.map((j, i) =>
          div().id(`jk-${i}`).px(8).h(24).flex().items_center().rounded(4).bg("#3b0764").border_2().border_color("#a855f7")
            .text_size(11).font_bold().text_color("#f5d0fe").child(`🃏 ${j}`))))
        .child(h_flex().flex_none().gap(6).items_center().px(10).h(34).rounded(6).bg("#0c2a1e").border_2().border_color("#2f6b4f")
          .child(div().px(6).h(22).flex().items_center().rounded(3).bg("#2563eb").text_size(12).font_bold().text_color("#fff").child(String(chips)))
          .child(div().text_size(12).text_color("#a7f3d0").child("chips →"))
          .child(div().text_size(17).font_bold().text_color(GOLD).child(fmtTok(total) ?? "0"))))
      .child(div().text_size(10.5).text_color("#86efac").child("Chips = k tokens (Grok: runs×10) · Mult = cache hit ÷ 10 · border = mood. Click a card to focus (live) or select."))
      .child(h_flex().id("tb-hand").flex_wrap().gap(14).justify_center().children(list.map((c) => this.bigCard(c))));
  }

  bigCard(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const s = this.score(c);
    return tip(v_flex().id(`bc-${id}`).flex_none().w(176).gap(6).p(8).rounded(9)
      .bg("#f8f1e1").border_3().border_color(m.color).shadow_lg()
      .hover((x) => x.bg("#fffaf0").border_color("#ffffff"))
      .on_click(() => this.pick(c))
      .child(h_flex().gap(4).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_bold().text_color("#111827").child(c.name))
        .child(div().flex_none().text_size(11).font_bold().text_color(m.color === "#94a3b8" ? "#475569" : m.color).child(m.glyph)))
      .child(h_flex().justify_center().child(cardArt(c, 150)))
      .child(div().truncate().text_size(10.5).text_color("#374151").child(modelLine(c)))
      .child(h_flex().gap(4).items_center()
        .child(div().px(5).h(18).flex().items_center().rounded(3).bg("#2563eb").text_size(11).font_bold().text_color("#fff").child(String(s.chips)))
        .child(div().px(5).h(18).flex().items_center().rounded(3).bg("#dc2626").text_size(11).font_bold().text_color("#fff").child(`×${s.mult.toFixed(1)}`))
        .child(div().flex_1())
        .child(div().text_size(10).font_bold().text_color(ctxColor(c.ctx)).child(c.ctx == null ? "ctx —" : `${c.ctx.toFixed(0)}%`)))
      .child(div().px(5).py(2).rounded(3).bg(a8(m.color, "33")).text_size(10).font_bold().text_color("#111827").child(m.label))
      .child(div().truncate().text_size(10).text_color("#1d4ed8").child(`› ${c.tool ?? "—"}`)), c);
  }

  board(list) {
    const cols = this.kanbanCols(list);
    return h_flex().id("kb-body").flex_1().min_h(0).p(14).gap(12).items_stretch()
      .children(cols.map((col) => v_flex().id(`kb-${col.k}`).flex_1().min_w(0).min_h(0).rounded(7).bg("#0f1320")
        .border_1().border_color(a8(col.color, "66"))
        .child(h_flex().flex_none().h(36).px(12).gap(8).items_center().bg(a8(col.color, "1c")).border_b_2().border_color(col.color)
          .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_family(PIXEL).text_color(col.color).child(col.title))
          .child(div().px(6).h(18).flex().items_center().rounded(3).bg(a8(col.color, "33")).text_size(11).font_bold().text_color(INK).child(String(col.items.length))))
        .child(v_flex().id(`kbl-${col.k}`).flex_1().min_h(0).overflow_y_scrollbar().p(8).gap(6)
          .when(col.items.length === 0, (el) => el.child(div().py(12).text_center().text_size(11).text_color(DIM).child("— empty —")))
          .children(col.items.map((c) => this.ticket(c))))));
  }

  // Compact by default (~48px): mascot · name · model/ctx pill · progress n/m · focus ↗ · chevron.
  // Card body toggles this card's drawer; the name or ↗ focuses the agent (live) / selects it (demo).
  ticket(c) {
    const m = MOODS[c.mood];
    const id = safe(c.id);
    const open = this.kbExpanded(c.id);
    const fam = String(c.model ?? "agent").replace(/^Gemini \d+(?:\.\d+)? /, "").split(" ")[0];
    const mini = `${fam} · ${c.ctx == null ? "—" : `${c.ctx.toFixed(0)}%`}`;
    const frac = c.steps?.length ? `${Math.min(c.step ?? 0, c.steps.length)}/${c.steps.length}` : null;
    const stop = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
    const focusTip = c.live ? "Focus this agent's terminal" : "Select (demo)";
    const sz = open ? 44 : 30;
    const head = h_flex().id(`tkh-${id}`).flex_none().h(sz + 12).gap(10).items_center()
      .child(spriteFrame(c, sz))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(h_flex().min_w(0).child(stop(div().id(`tkn-${id}`).min_w(0).truncate().text_size(12).font_semibold()
          .hover((x) => x.text_color("#c7d2fe")).tooltip(focusTip)
          .on_click((_e, cx) => { cx.stop_propagation(); this.pick(c); })
          .child(c.name))))
        .child(h_flex().gap(5).items_center()
          .child(div().flex_none().px(5).h(15).flex().items_center().rounded(3).bg(a8(m.color, "22")).border_1()
            .border_color(a8(m.color, "77")).text_size(9.5).font_bold().text_color(m.color).child(`${m.glyph} ${mini}`))
          .when(!!frac, (el) => el.child(div().flex_none().text_size(10).font_semibold().text_color(MUTED).child(frac)))))
      .child(stop(div().id(`tkf-${id}`).flex_none().size(20).flex().items_center().justify_center().rounded(3)
        .bg("#1b2030").border_1().border_color("#33405c").text_size(11).text_color("#cbd5e1")
        .hover((x) => x.bg("#26304a").border_color("#5b6b91")).tooltip(focusTip)
        .on_click((_e, cx) => { cx.stop_propagation(); this.pick(c); })
        .child("↗")))
      .child(div().flex_none().w(12).text_center().text_size(12).text_color(open ? INK : DIM).child(open ? "▾" : "▸"));
    const row = (k, label, el) => h_flex().id(`tkd-${id}-${k}`).gap(8).items_center().min_h(18)
      .child(div().w(54).flex_none().text_size(9.5).text_color(DIM).child(label))
      .child(div().flex_1().min_w(0).overflow_hidden().child(el));
    const txt = (v, col) => div().truncate().text_size(11).text_color(col ?? INK).child(v ?? "—");
    const detail = v_flex().id(`tkd-${id}`).flex_none().overflow_hidden().gap(3)
      .h(open ? KB_DETAIL_H : 0).opacity(open ? 1 : 0)
      .transition("height", { duration: 170, easing: "ease-out" })
      .transition("opacity", { duration: 170, easing: "ease-out" })
      .child(div().flex_none().h(4))
      .child(row("mw", "WHERE", txt([machineLabel(c.machine), c.space].filter(Boolean).join(" · "), machineColor(c.machine))))
      .child(row("tl", "TOOL", txt(c.tool, "#7dd3fc")))
      .child(row("pu", "PURPOSE", txt(c.purpose, "#cbd5e1")))
      .child(row("pr", "PROGRESS", progressChain(`tkd-${id}-prg`, c)))
      .child(h_flex().gap(8).items_center().min_h(22)
        .child(div().w(54).flex_none().text_size(9.5).text_color(DIM).child("CACHE"))
        .child(cachePill(`tkd-${id}-cache`, c.cache))
        .child(div().flex_1())
        .child(btn(`tkd-${id}-go`, c.live ? "Focus terminal ↗" : "Select ↗", (_e, cx) => { cx.stop_propagation(); this.pick(c); },
          { h: 22, color: "#c7d2fe", tip: focusTip })));
    return tip(v_flex().id(`tk-${id}`).flex_none().px(8).py(7).rounded(6).bg("#131726")
      .border_1().border_color(open ? "#7c75a3" : "#262f45")
      .hover((x) => x.bg("#171c2e"))
      .on_click((_e, cx) => this.kbToggle(c.id, cx))
      .child(head)
      .child(detail), c);
  }
}
