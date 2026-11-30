// pixel-crew/usage.js: PIXEL CREW · TOTAL USAGE — bottom-strip pill + "usage-hub" overlay.
// Data: telemetry.py --totals (read-only, stdlib, no network, no writes), run from a gentle timer,
// never in check mode; one result shared by every surface via setShared(TOTALS_KEY).
// Telemetry truth: subscriptions show tokens / cache % / weekly % only, never fake API $.
// BYOK shows real $ and Grok shows runs only when a local source reports them, else "—".
// Chart and bars are native divs; cache rings are pre-baked static PNGs in sprites/rings/ (no SVG,
// nothing ever written under mods/ at runtime).
import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, exec, appHome, shared, setShared, settings, window as hostWindow } from "herdr";
import { PIXEL, a8, mascot, btn } from "./ui.js";
import { cacheColor, fmtTok, GOLD, MOD } from "./data.js";

export const TOTALS_KEY = "pixel_crew.totals"; // shared: { at, data }
const RANGE_KEY = "pixel_crew.usage.range.v1"; // localStorage: "today" | "d7" | "d30"
const D30_KEY = "pixel_crew.usage.d30mode.v1"; // localStorage: "weekly" | "daily" (30-day chart)
const TAB_KEY = "pixel_crew.usage.tab.v1"; // localStorage: "overview" | "insights"
const TOTALS_MS = 90000; // background refresh (pill); the hub refreshes on open and on ↻
const st = { loading: false, err: null };

const BG = "#100e1a", PANEL = "#181528", PANEL2 = "#1f1b34", LINE = "#2d2850", INK = "#ece9ff";
const DIM = "#7c75a3", MUTED = "#a59fc9", TITLE = "#c7b8ff";
export const C_CLAUDE = "#ff8a65", C_FABLE = "#22d3ee", C_GEMINI = "#a855f7", C_BYOK = GOLD, C_GROK = "#93c5fd";
const TIER = { carbon: "#cbd5e1", neon: "#e879f9", hydrogen: "#38bdf8" };
const KEY_COLOR = {
  opus_cyber: C_CLAUDE, sonnet_4: "#60a5fa", haiku_3: "#34d399", fable_2: C_FABLE,
  gemini_carbon: TIER.carbon, gemini_neon: TIER.neon, gemini_hydrogen: TIER.hydrogen, grok_a: C_GROK, opencode: GOLD,
};
const RANGES = [["today", "Today"], ["d7", "7 Days"], ["d30", "30 Days"]];
const RANGE_WORD = { today: "today", d7: "last 7 days", d30: "last 30 days" };

const num = (n) => (n == null ? "—" : fmtTok(n) ?? "—");
const pctTxt = (p) => (p == null ? "—" : `${p.toFixed(1)}%`);
const ago = (sec) => {
  if (!sec) return "—";
  const s = Math.max(0, Date.now() / 1000 - sec);
  return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)}m ago` : s < 129600 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`;
};
const sprite = (key, size) => mascot({ key, mood: "idle", id: `u-${key}` }, size, { tight: true, pip: false });

export function totalsData() { return shared(TOTALS_KEY)?.data ?? null; }

export function getRange() {
  try { const r = localStorage.getItem(RANGE_KEY); if (r === "today" || r === "d7" || r === "d30") return r; } catch {}
  return "today";
}
function getTab() {
  try { if (localStorage.getItem(TAB_KEY) === "insights") return "insights"; } catch {}
  return "overview";
}
// The `pixel-crew.insights` command opens the hub with props.tab = "insights" (applied once in init).
export function setTabPref(t) {
  if (t !== "insights" && t !== "overview") return;
  try { localStorage.setItem(TAB_KEY, t); } catch {}
}
function setTab(t, cx) {
  try { localStorage.setItem(TAB_KEY, t); } catch {}
  cx.notify();
}
function setRange(r, cx) {
  try { localStorage.setItem(RANGE_KEY, r); } catch {}
  cx.notify();
}

// Run telemetry.py --totals (skips if fresh, hidden, or already running). Never in check mode.
export function pollTotals(cx, force = false) {
  if (checking() || st.loading) return;
  if (!force && hostWindow()?.visible === false) return;
  const last = shared(TOTALS_KEY);
  if (!force && last?.at && Date.now() - last.at < TOTALS_MS) return;
  st.loading = true;
  cx.spawn(async (cx) => {
    try {
      const r = await exec("python3", ["-I", "-B", `${appHome()}/mods/pixel-crew/telemetry.py`, "--totals"], { cwd: "/tmp", timeout: 20000 });
      if (r?.code === 0) { setShared(TOTALS_KEY, { at: Date.now(), data: JSON.parse(r.stdout) }); st.err = null; }
      else st.err = String(r?.stderr || "telemetry.py failed").slice(0, 140);
    } catch (e) { st.err = String(e).slice(0, 140); }
    st.loading = false;
    cx.notify();
  });
}

// ---------------- bottom-strip pill ----------------
export function usagePill(onOpen, h = 22) {
  const d = totalsData();
  const t = d?.all?.today;
  const p = d?.providers;
  const tipLines = d ? [
    `PIXEL CREW · TOTAL USAGE · today`,
    `All: ${num(t?.total)} tok · cache ${pctTxt(t?.cache)} · ${t?.calls ?? 0} calls`,
    `Claude: ${num(p?.claude?.today?.total)} · Fable 5.2: ${num(p?.fable?.today?.total)}`,
    `Google Gemini: ${num(p?.gemini?.today?.total)}`,
    `7d: ${num(d.all?.d7?.total)} tok · click for the Usage Hub`,
  ] : ["Scanning local session logs…", "Click for the Usage Hub"];
  return h_flex().id("st-usage").flex_none().h(h).px(8).gap(6).items_center().rounded(4)
    .bg(PANEL).border_1().border_color("#5b4b9a")
    .hover((s) => s.bg(PANEL2).border_color(TITLE))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click(() => onOpen())
    .tooltip(tipLines.join("\n"))
    .child(div().flex_none().text_size(10).font_family(PIXEL).text_color(TITLE).child("USAGE"))
    .child(div().flex_none().text_size(11).font_bold().text_color(INK).child(t ? num(t.total) : "…"))
    .child(div().flex_none().text_size(10).text_color(DIM).child("today"))
    .child(div().flex_none().text_size(10.5).font_bold().text_color(cacheColor(t?.cache)).child(t?.cache != null ? `${t.cache.toFixed(0)}% cache` : "cache —"))
    .child(div().flex_none().text_size(11).text_color(GOLD).child("▸"));
}

// ---------------- overlay ----------------
// view: the PixelCrewLab instance (width, closeSelf). cx-free: actions get cx from handlers.
export function usageHub(view) {
  const zoom = Number(settings()?.zoom) || 1;
  const W = Math.max(760, (view.width || 1300) / zoom);
  const d = totalsData();
  const range = getRange();
  const tab = getTab();
  const cardW = Math.floor((W - 28 - 24) / 3);
  const inner = cardW - 26;
  const body = !d
    ? v_flex().flex_1().items_center().justify_center().gap(10)
      .child(h_flex().gap(6).children(["opus_cyber", "gemini_neon", "fable_2", "opencode"].map((k) => sprite(k, 52))))
      .child(div().text_size(15).font_family(PIXEL).text_color(TITLE).child(st.err ? "Telemetry error" : "Scanning session logs…"))
      .child(div().text_size(12.5).text_color(DIM).child(st.err ?? "~/.claude/projects · ~/.gemini/antigravity-cli/brain"))
    : tab === "insights" ? insightsBody(d, range, W - 28)
    : v_flex().id("uh-body").flex_1().min_h(0).overflow_y_scrollbar().p(14).gap(14)
      .child(summaryBanner(d, range))
      .child(h_flex().id("uh-cards").gap(12).items_stretch()
        .child(anthropicCard(d, range, inner))
        .child(geminiCard(d, range, inner))
        .child(byokCard(d)))
      .child(chartCard(d, range, W - 28))
      .child(sessionsCard(d, range));
  return v_flex().id("root").size_full().bg(BG).text_color(INK)
    .on_size_change((s, cx) => { if (Math.abs(s.width - view.width) > 2) { view.width = s.width; cx.notify(); } })
    .child(header(view, d, range, tab))
    .child(body);
}

function header(view, d, range, tab) {
  const tabSeg = (k, label) => {
    const on = tab === k;
    return div().id(`uh-t-${k}`).h(26).px(12).flex().items_center().rounded(3).text_size(13).font_bold()
      .text_color(on ? "#100e1a" : MUTED)
      .when(on, (el) => el.bg(GOLD))
      .when(!on, (el) => el.hover((s) => s.text_color(INK)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => setTab(k, cx))
      .child(label);
  };
  const seg = (k, label) => {
    const on = range === k;
    return div().id(`uh-r-${k}`).h(26).px(12).flex().items_center().rounded(3).text_size(13).font_bold()
      .text_color(on ? "#100e1a" : MUTED)
      .when(on, (el) => el.bg(TITLE))
      .when(!on, (el) => el.hover((s) => s.text_color(INK)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => setRange(k, cx))
      .child(label);
  };
  const updated = st.loading ? "scanning…" : d ? `updated ${ago(d.generated_at)} · ${d.files} logs · ${d.elapsed_ms} ms` : "";
  return h_flex().id("uh-head").flex_none().h(62).px(16).gap(12).items_center().bg(PANEL).border_b_2().border_color(LINE)
    .child(h_flex().flex_none().gap(2).child(sprite("opus_cyber", 38)).child(sprite("gemini_neon", 38)))
    .child(v_flex().flex_1().min_w(0).gap(3)
      .child(div().truncate().text_size(19).font_family(PIXEL).text_color(TITLE).child("PIXEL CREW · TOTAL USAGE"))
      .child(div().truncate().text_size(12).text_color(DIM).child("Subscriptions = tokens · cache · weekly % (never fake $)")))
    .child(div().flex_none().text_size(12).text_color(DIM).child(updated))
    .child(h_flex().id("uh-range").flex_none().h(32).p(2).gap(2).rounded(5).bg("#0b0914").border_1().border_color(LINE)
      .children(RANGES.map(([k, l]) => seg(k, l))))
    .child(h_flex().id("uh-tab").flex_none().h(32).p(2).gap(2).rounded(5).bg("#0b0914").border_1().border_color(LINE)
      .child(tabSeg("overview", "Overview")).child(tabSeg("insights", "Insights")))
    .child(btn("uh-refresh", st.loading ? "↻ …" : "↻ Refresh", (_e, cx) => pollTotals(cx, true),
      { h: 32, px: 12, size: 13, color: TITLE, border: "#5b4b9a", bg: PANEL2, tip: "Rescan local session logs now" }))
    .child(btn("uh-x", "×", () => view.closeSelf(), { h: 32, px: 12, size: 16, bg: PANEL2, border: LINE, tip: "Close (Esc)" }));
}

// ---- shared bits ----
const grp = (n) => (n == null ? "—" : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","));
const perCall = (tot, calls) => (calls ? `${num(tot / calls)}/call` : "—/call");
const pad2 = (n) => String(n).padStart(2, "0");
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ymd = (s) => s.split("-").map(Number);
const md = (s) => { const [, m, dd] = ymd(s); return `${pad2(m)}/${pad2(dd)}`; };
const dowOf = (s) => { const [y, m, dd] = ymd(s); return DOW[new Date(y, m - 1, dd).getDay()]; };

// Ring gauge: pre-baked static PNGs (sprites/rings, 5% steps, tier colour baked in; never written at
// runtime). The step never crosses a tier line, so the ring colour always matches the exact value.
const ringTint = (p) => (p == null ? DIM : p >= 80 ? "#34d399" : p >= 50 ? "#facc15" : "#fb7185");
function ringPath(p) {
  if (p == null || !Number.isFinite(p)) return `${MOD}/sprites/rings/ring_none.png`;
  let b = Math.round(p / 5) * 5;
  if (p < 80 && b >= 80) b = 75;
  if (p < 50 && b >= 50) b = 45;
  if (p < 100 && b >= 100) b = 95;
  if (p > 0 && b <= 0) b = 5;
  return `${MOD}/sprites/rings/ring_${pad2(Math.max(0, Math.min(100, b)))}.png`;
}
function ringGauge(id, p, size) {
  return div().id(id).relative().flex_none().size(size)
    .tooltip(p == null ? "Cache hit — no calls in range" : `Cache hit ${p.toFixed(1)}% of prompt tokens read from cache`)
    .child(image(ringPath(p)).size_full())
    .child(v_flex().absolute().inset_0().items_center().justify_center().gap(0)
      .child(div().text_size(Math.max(15, Math.round(size * 0.2))).font_bold().text_color(ringTint(p)).child(p == null ? "—" : `${p.toFixed(1)}%`))
      .child(div().text_size(9.5).font_family(PIXEL).text_color(DIM).child("CACHE")));
}

function chip(id, text, col) {
  return div().id(id).flex_none().px(7).h(20).flex().items_center().rounded(3).bg(a8(col, "1a"))
    .border_1().border_color(a8(col, "40")).text_size(12).font_semibold().text_color(col).child(text);
}

// Stacked horizontal bar: segs = [[value, colour], ...].
function stack(id, segs, w, h = 8) {
  const tot = segs.reduce((s, [v]) => s + (v || 0), 0);
  return h_flex().id(id).flex_none().w(w).h(h).rounded(2).overflow_hidden().bg("#0b0914").border_1().border_color(LINE)
    .children(segs.filter(([v]) => v > 0).map(([v, col], i) => div().id(`${id}-${i}`).h_full().w(Math.round(((w - 2) * v) / (tot || 1))).bg(col)));
}

// ---- grand summary banner ----
function summaryBanner(d, r) {
  const a = d.all[r];
  const anth = (d.providers.claude[r]?.total ?? 0) + (d.providers.fable[r]?.total ?? 0);
  const goog = d.providers.gemini[r]?.total ?? 0;
  const split = anth + goog;
  const sp = (v) => (split ? `${Math.round((100 * v) / split)}%` : "—");
  const part = (v, label, col) => h_flex().gap(4).items_end()
    .child(div().text_size(15).font_bold().text_color(col).child(num(v)))
    .child(div().pb(1).text_size(12.5).text_color(DIM).child(label));
  const dot = () => div().text_size(13).text_color(LINE).child("·");
  return h_flex().id("uh-sum").flex_none().px(20).py(14).gap(24).items_center().rounded(6).bg(PANEL)
    .border_1().border_color("#3b3370")
    .child(v_flex().flex_1().min_w(0).gap(4)
      .child(div().text_size(12).font_family(PIXEL).text_color(TITLE).child(`GRAND TOTAL · ${RANGE_WORD[r].toUpperCase()}`))
      .child(h_flex().gap(8).items_end()
        .child(div().text_size(36).font_family(PIXEL).text_color(INK).child(num(a.total)))
        .child(div().pb(6).text_size(13).text_color(DIM).child("tokens")))
      .child(h_flex().gap(8).items_end()
        .child(part(a.fresh, "fresh in", INK)).child(dot())
        .child(part(a.cr, "cached read", ringTint(a.cache))).child(dot())
        .child(part(a.out, "output", MUTED))))
    .child(ringGauge("uh-sum-ring", a.cache, 80))
    .child(v_flex().flex_none().w(320).gap(7)
      .child(h_flex().gap(6).items_end()
        .child(div().text_size(18).font_bold().text_color(INK).child(`${grp(a.calls)} calls`))
        .child(div().pb(1).text_size(13).text_color(MUTED).child(`· ${perCall(a.total, a.calls)}`)))
      .child(div().truncate().text_size(12.5).text_color(DIM).child(`${grp(a.sessions ?? 0)} sessions · Claude Code + Antigravity`))
      .child(stack("uh-sum-split", [[anth, C_CLAUDE], [goog, C_GEMINI]], 320, 10))
      .child(h_flex().gap(12)
        .child(h_flex().gap(5).items_center().child(div().size(10).rounded(1).bg(C_CLAUDE))
          .child(div().text_size(12.5).text_color(MUTED).child(`Anthropic ${sp(anth)}`)))
        .child(h_flex().gap(5).items_center().child(div().size(10).rounded(1).bg(C_GEMINI))
          .child(div().text_size(12.5).text_color(MUTED).child(`Google ${sp(goog)}`)))));
}

// ---- provider cards ----
function card(id, accent, keys, title, sub, children) {
  return v_flex().id(id).flex_1().min_w(0).rounded(6).overflow_hidden().bg(PANEL).border_1().border_color(a8(accent, "66"))
    .child(div().flex_none().h(3).bg(accent))
    .child(h_flex().flex_none().px(14).pt(12).pb(8).gap(10).items_center()
      .child(h_flex().flex_none().gap(0).children(keys.map((k) => sprite(k, 48))))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(15).font_family(PIXEL).text_color(accent).child(title))
        .child(div().truncate().text_size(12).text_color(DIM).child(sub))))
    .child(v_flex().flex_1().px(14).pb(14).gap(9).children(children));
}

function row(id, label, value, col = INK) {
  return h_flex().id(id).gap(8).items_center().min_h(22)
    .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(DIM).child(label))
    .child(div().flex_none().text_size(14.5).font_bold().text_color(col).child(value));
}

function bar(id, pct, w, col, h = 8) {
  const p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return div().id(id).flex_none().w(w).h(h).rounded(1).bg("#0b0914").border_1().border_color(LINE).overflow_hidden()
    .child(div().h_full().w(Math.round(((w - 2) * p) / 100)).bg(col));
}

function weekly(id, label, pct, fallback, w, col) {
  return v_flex().id(id).gap(4)
    .child(row(`${id}-t`, label, pct != null ? `${pct.toFixed(0)}%` : fallback, pct != null ? col : DIM))
    .when(pct != null, (el) => el.child(bar(`${id}-b`, pct, w, pct >= 80 ? "#fb7185" : col)));
}

// Hero: big total + fresh/cached/output on the left, cache ring on the right.
function hero(id, b, r) {
  const fresh = (b.in ?? 0) + (b.cw ?? 0);
  const line = (k, label, v, col) => h_flex().id(`${id}-${k}`).gap(7).items_center().min_h(24)
    .child(div().flex_none().size(8).rounded(1).bg(col))
    .child(div().flex_none().w(66).text_size(13.5).text_color(DIM).child(label))
    .child(div().flex_none().text_size(14.5).font_bold().text_color(INK).child(num(v)));
  return h_flex().id(id).gap(10).items_center()
    .child(v_flex().flex_1().min_w(0).gap(4)
      .child(h_flex().gap(6).items_end()
        .child(div().text_size(30).font_family(PIXEL).text_color(INK).child(num(b.total)))
        .child(div().pb(4).text_size(12).text_color(DIM).child(`tok ${RANGE_WORD[r]}`)))
      .child(line("f", "Fresh in", fresh, "#94a3b8"))
      .child(line("c", "Cached", b.cr, ringTint(b.cache)))
      .child(line("o", "Output", b.out, MUTED)))
    .child(ringGauge(`${id}-ring`, b.cache, 80));
}

const modelColor = (m) => KEY_COLOR[/fable/i.test(m) ? "fable_2" : /sonnet/i.test(m) ? "sonnet_4" : /haiku/i.test(m) ? "haiku_3" : "opus_cyber"];

function anthropicCard(d, r, w) {
  const c = d.providers.claude[r], f = d.providers.fable[r];
  const k = ["in", "out", "cr", "cw", "total", "calls"];
  const b = Object.fromEntries(k.map((x) => [x, (c[x] ?? 0) + (f[x] ?? 0)]));
  const den = b.in + b.cr + b.cw;
  b.cache = den ? Math.round((1000 * b.cr) / den) / 10 : null;
  const rl = d.rate_limits ?? {};
  const mix = Object.entries(c.models ?? {}).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  if (f.total > 0 && !mix.some(([m]) => /fable/i.test(m))) mix.push(["Fable 5.2", f.total]);
  return card("uc-claude", C_CLAUDE, ["opus_cyber", "fable_2"], "CLAUDE · ANTHROPIC", "Opus · Sonnet · Haiku · Fable · subscriptions", [
    hero("ucl-hero", b, r),
    row("ucl-calls", "Calls", `${grp(b.calls)} · ${perCall(b.total, b.calls)}`),
    stack("ucl-mixbar", mix.map(([m, v]) => [v, modelColor(m)]), w, 10),
    h_flex().id("ucl-mix").flex_wrap().gap(5).children(mix.map(([m, v], i) => {
      const col = modelColor(m);
      return div().id(`ucl-m${i}`).px(8).h(24).flex().items_center().rounded(3).bg(a8(col, "1f")).border_1().border_color(a8(col, "55"))
        .text_size(12).font_bold().text_color(col).child(`${m} ${num(v)}`);
    })),
    weekly("ucl-wk", "Claude sub · 7d weekly", rl.seven_day ?? null, "— · not reported", w, C_CLAUDE),
    weekly("ufb-wk", "Fable 5.2 · own 7d meter", rl.seven_day_fable ?? null, "— · separate meter", w, C_FABLE),
  ]);
}

function geminiCard(d, r, w) {
  const b = d.providers.gemini[r];
  const t = b.tiers ?? {};
  const tot = (t.carbon ?? 0) + (t.neon ?? 0) + (t.hydrogen ?? 0);
  const tierRow = (k, label) => h_flex().id(`ug-t-${k}`).gap(7).items_center().min_h(24)
    .child(div().flex_none().size(9).rounded(1).bg(TIER[k]))
    .child(div().flex_1().min_w(0).text_size(13.5).text_color(MUTED).child(label))
    .child(div().flex_none().text_size(14.5).font_bold().text_color(TIER[k]).child(num(t[k] ?? 0)))
    .child(div().flex_none().w(42).text_right().text_size(12.5).text_color(DIM).child(tot ? `${Math.round((100 * (t[k] ?? 0)) / tot)}%` : "—"));
  return card("uc-gemini", C_GEMINI, ["gemini_neon"], "GOOGLE GEMINI", "Antigravity · Gemini 4 · subscription", [
    hero("ugm-hero", b, r),
    row("ugm-calls", "Steps / calls", `${grp(b.calls)} · ${perCall(b.total, b.calls)}`),
    stack("ug-split", [[t.carbon ?? 0, TIER.carbon], [t.neon ?? 0, TIER.neon], [t.hydrogen ?? 0, TIER.hydrogen]], w, 10),
    tierRow("carbon", "Carbon"), tierRow("neon", "Neon"), tierRow("hydrogen", "Hydrogen"),
  ]);
}

function byokCard(d) {
  const spend = d.byok?.spend;
  const runs = d.grok?.runs;
  return card("uc-byok", C_BYOK, ["opencode", "grok_a"], "BYOK & GROK", "Real $ for pay-as-you-go · runs for Grok", [
    h_flex().gap(6).items_end()
      .child(div().text_size(30).font_family(PIXEL).text_color(spend != null ? GOLD : DIM).child(spend != null ? `$${spend.toFixed(2)}` : "—"))
      .child(div().pb(4).text_size(13).text_color(DIM).child("BYOK spend")),
    row("uby-oc", "OpenCode / OpenRouter", spend != null ? `$${spend.toFixed(2)}` : "— unreported", spend != null ? GOLD : DIM),
    row("uby-gr", "Grok runs", runs ? String(runs) : "—", runs ? C_GROK : DIM),
    div().pt(4).text_size(12).text_color(DIM).child(d.byok?.source || d.grok?.source ? "" : "No local BYOK spend log or Grok run log found — shown as “—”, never estimated. Subscriptions never show $."),
  ]);
}

// ---- range-reactive activity chart (native divs) ----
function getD30Mode() {
  try { if (localStorage.getItem(D30_KEY) === "daily") return "daily"; } catch {}
  return "weekly";
}
function setD30Mode(m, cx) {
  try { localStorage.setItem(D30_KEY, m); } catch {}
  cx.notify();
}

// -> { title, unit, unitPl, span, pts: [{ p, tick, sub, tip, peakLabel, future }] }
function chartModel(d, r) {
  const s = d.series?.[r];
  if (!s) return null;
  if (r === "today") {
    const now = s.now ?? 23;
    return {
      title: "HOURLY TOKENS · TODAY (24H)", unit: "hr", unitPl: "hrs", span: 24,
      pts: s.points.map((p) => ({
        p, future: p.hour > now, isNow: p.hour === now,
        tick: p.hour === now ? "NOW" : p.hour % 3 === 0 ? `${pad2(p.hour)}h` : "",
        tip: `${pad2(p.hour)}:00–${pad2((p.hour + 1) % 24)}:00`, peakLabel: `${pad2(p.hour)}:00`,
      })),
    };
  }
  if (r === "d7") {
    const last = s.points.length - 1;
    return {
      title: "DAILY TOKENS · LAST 7 DAYS", unit: "day", unitPl: "days", span: s.points.length,
      pts: s.points.map((p, i) => ({
        p, isNow: i === last, tick: i === last ? "TODAY" : dowOf(p.day).toUpperCase(), sub: md(p.day),
        tip: `${dowOf(p.day)} ${p.day}`, peakLabel: i === last ? "Today" : `${dowOf(p.day)} ${md(p.day)}`,
      })),
    };
  }
  if (getD30Mode() === "daily") {
    const pts = s.daily ?? [];
    const last = pts.length - 1;
    return {
      title: "DAILY TOKENS · LAST 30 DAYS", unit: "day", unitPl: "days", span: pts.length, toggle: true,
      pts: pts.map((p, i) => ({
        p, isNow: i === last, tick: i === last ? "TODAY" : (last - i) % 3 === 0 ? md(p.day) : "",
        tip: `${dowOf(p.day)} ${p.day}`, peakLabel: i === last ? "Today" : `${dowOf(p.day)} ${md(p.day)}`,
      })),
    };
  }
  const last = s.points.length - 1;
  return {
    title: "WEEKLY TOKENS · LAST 30 DAYS", unit: "wk", unitPl: "wks", span: s.points.length, toggle: true,
    pts: s.points.map((p, i) => ({
      p, isNow: i === last, tick: p.label.toUpperCase(), sub: `${md(p.start)}-${md(p.end)}`,
      tip: `${p.label} · ${p.start} → ${p.end}`, peakLabel: p.label,
    })),
  };
}

function chartCard(d, r, W) {
  const m = chartModel(d, r);
  const shell = v_flex().id("uc-chart").flex_none().rounded(6).bg(PANEL).border_1().border_color(LINE).p(16).gap(12);
  if (!m) return shell.child(div().py(20).text_center().text_size(13).text_color(DIM).child("Range series not loaded yet — press ↻ Refresh"));
  const pts = m.pts, n = pts.length;
  // Two provider series matching the top cards 1:1: Claude · Anthropic (Opus+Sonnet+Haiku+Fable) and
  // Google Gemini. Legend totals read the same provider buckets as the cards, so they always agree.
  const anth = (p) => (p.claude ?? 0) + (p.fable ?? 0);
  const anthTotal = (d.providers.claude[r]?.total ?? 0) + (d.providers.fable[r]?.total ?? 0);
  const gemTotal = d.providers.gemini[r]?.total ?? 0;
  const max = Math.max(1, ...pts.map((x) => x.p.total));
  const H = 120, GAP = n > 12 ? 3 : 10;
  const colW = Math.floor((W - 28 - GAP * (n - 1)) / Math.max(1, n));
  const barW = Math.max(4, Math.min(64, Math.round(colW * (n > 12 ? 0.72 : 0.5))));
  const peakI = pts.reduce((bi, x, i) => (x.p.total > pts[bi].p.total ? i : bi), 0);
  const legend = (col, label, v) => h_flex().gap(5).items_center()
    .child(div().size(10).rounded(1).bg(col))
    .child(div().text_size(13).text_color(MUTED).child(`${label} ${num(v)}`));
  const col = (x, i) => {
    const p = x.p, t = p.total;
    const hpx = (v) => (v > 0 ? Math.max(2, Math.round((H * v) / max)) : 0);
    const showVal = t > 0 && (n <= 7 || i === peakI);
    return v_flex().id(`uc-col-${i}`).flex_1().min_w(0).items_center().gap(4)
      .tooltip(x.future ? `${x.tip}\n(later today)` :
        `${x.tip}\nClaude · Anthropic ${num(anth(p))}${p.fable > 0 ? `\n   Opus·Sonnet·Haiku ${num(p.claude)} · Fable 5.2 ${num(p.fable)}` : ""}\nGoogle Gemini ${num(p.gemini)}\nTotal ${num(t)} · ${grp(p.calls)} calls\nCache ${pctTxt(p.cache)}`)
      .child(div().h(18).text_size(13).whitespace_nowrap().font_bold().text_color(i === peakI && n > 7 ? GOLD : INK).child(showVal ? num(t) : ""))
      .child(v_flex().flex_none().h(H).w(barW).justify_end()
        .hover((s) => s.opacity(0.85))
        .when(t === 0, (el) => el.child(div().h(2).w_full().bg(x.future ? "#1c1830" : LINE)))
        .child(div().flex_none().w_full().h(hpx(p.gemini)).bg(C_GEMINI))
        .child(div().flex_none().w_full().h(hpx(anth(p))).bg(C_CLAUDE)))
      .child(div().h(16).text_size(n > 12 ? 11 : 12).whitespace_nowrap().font_family(PIXEL).text_color(x.isNow ? TITLE : x.future ? "#3d3766" : MUTED).child(x.tick || ""))
      .when(!!x.sub, (el) => el.child(div().text_size(11.5).whitespace_nowrap().text_color(DIM).child(x.sub)));
  };
  const toggleSeg = (k, label) => {
    const on = getD30Mode() === k;
    return div().id(`uc-m-${k}`).h(22).px(10).flex().items_center().rounded(3).text_size(12).font_bold()
      .text_color(on ? "#100e1a" : MUTED).when(on, (el) => el.bg(TITLE)).when(!on, (el) => el.hover((s) => s.text_color(INK)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => setD30Mode(k, cx))
      .child(label);
  };
  return shell
    .child(h_flex().gap(12).items_center()
      .child(div().flex_none().text_size(14.5).font_family(PIXEL).text_color(TITLE).child(m.title))
      .when(!!m.toggle, (el) => el.child(h_flex().id("uc-mode").flex_none().h(26).p(2).gap(2).rounded(4).bg("#0b0914")
        .border_1().border_color(LINE).child(toggleSeg("weekly", "Weekly")).child(toggleSeg("daily", "Daily"))))
      .child(div().flex_1())
      .child(legend(C_CLAUDE, "Claude · Anthropic", anthTotal))
      .child(legend(C_GEMINI, "Google Gemini", gemTotal)))
    .child(h_flex().gap(GAP).items_end().border_b_1().border_color(LINE).children(pts.map(col)))
    .child(statsStrip(d, r, m, peakI));
}

function statsStrip(d, r, m, peakI) {
  const a = d.all[r];
  const pk = m.pts[peakI];
  const act = m.pts.filter((x) => x.p.total > 0);
  const actSum = act.reduce((s, x) => s + x.p.total, 0);
  const tile = (id, label, value, col = INK) => v_flex().id(id).flex_1().min_w(0).px(12).py(9).gap(3).rounded(4).bg(PANEL2)
    .child(div().truncate().text_size(11).font_family(PIXEL).text_color(DIM).child(label))
    .child(div().truncate().text_size(16).font_bold().text_color(col).child(value));
  return h_flex().id("uc-stats").gap(8)
    .child(tile("ust-peak", "PEAK", pk && pk.p.total > 0 ? `${pk.peakLabel} · ${num(pk.p.total)}` : "—", GOLD))
    .child(tile("ust-avg", "ACTIVE AVG", act.length ? `${num(actSum / act.length)} / active ${m.unit}` : "—"))
    .child(tile("ust-span", "ACTIVE SPAN", `${act.length}/${m.span} ${m.unitPl}`))
    .child(tile("ust-call", "AVG / CALL", a.calls ? `${num(a.total / a.calls)} / call` : "—"))
    .child(tile("ust-saved", "CACHE SAVED", `${num(a.cr)} cached`, ringTint(a.cache)));
}

// ---- top sessions ----
function sessionsCard(d, r) {
  const list = d.top?.[r] ?? [];
  const max = Math.max(1, ...list.map((s) => s.total));
  const rowEl = (s, i) => {
    const col = KEY_COLOR[s.key] ?? MUTED;
    const title = s.title || (s.source === "claude" ? `session ${s.id.slice(0, 8)}` : `conversation ${s.id.slice(0, 8)}`);
    return h_flex().id(`us-${i}`).flex_none().h(56).px(12).gap(12).items_center().rounded(5)
      .bg(i % 2 ? "#141122" : PANEL2).when(i === 0, (el) => el.border_1().border_color(a8(col, "88")))
      .hover((x) => x.bg("#272142"))
      .tooltip(`${title}\n${s.source === "claude" ? "Claude Code" : "Antigravity"} · ${s.workspace ?? "—"} · ${s.id}\n${s.model}${s.effort ? ` · ${s.effort}` : ""} · ${num(s.total)} tok · ${num(s.out)} out · ${s.calls} calls · cache ${pctTxt(s.cache)}`)
      .child(div().flex_none().w(30).text_size(12).font_family(PIXEL).text_color(i < 3 ? GOLD : DIM).child(`#${i + 1}`))
      .child(sprite(s.key, 38))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(14).font_bold().text_color(INK).child(title))
        .child(div().truncate().text_size(12).text_color(DIM)
          .child([s.source === "claude" ? "Claude Code" : "Antigravity", s.source === "claude" ? s.workspace : `conv ${s.id.slice(0, 8)}`, ago(s.last)].filter(Boolean).join(" · "))))
      .child(div().flex_none().px(8).h(24).flex().items_center().rounded(3).bg(a8(col, "22")).border_1().border_color(a8(col, "77"))
        .text_size(11.5).font_bold().text_color(col).child(`${s.model}${s.effort ? ` · ${s.effort}` : ""}`))
      .child(v_flex().flex_none().w(130).gap(4).items_end()
        .child(div().text_size(14.5).font_bold().text_color(INK).child(`${num(s.total)} tok`))
        .child(bar(`us-b-${i}`, (100 * s.total) / max, 120, a8(col, "cc"), 6)))
      .child(div().flex_none().w(104).h(24).flex().items_center().justify_center().rounded(3)
        .bg(a8(cacheColor(s.cache), "1f")).border_1().border_color(a8(cacheColor(s.cache), "66"))
        .text_size(12.5).font_bold().text_color(cacheColor(s.cache)).child(`cache ${s.cache != null ? s.cache.toFixed(0) : "—"}%`));
  };
  return v_flex().id("uc-sess").flex_none().rounded(6).bg(PANEL).border_1().border_color(LINE).p(16).gap(10)
    .child(h_flex().gap(10).items_center()
      .child(div().flex_none().text_size(14.5).font_family(PIXEL).text_color(TITLE).child("TOP SESSIONS"))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(DIM)
        .child(`Claude Code + Google Antigravity · ${RANGE_WORD[r]} · by total tokens`)))
    .when(list.length === 0, (el) => el.child(div().py(14).text_center().text_size(13).text_color(DIM).child("— no sessions in this range —")))
    .children(list.map(rowEl));
}

// ======================= INSIGHTS TAB =======================
// Deterministic findings from telemetry.py insights[range] (no LLM, no estimates). Thresholds:
// cache GOOD >= 90% with no cold sessions, WATCH >= 75%, else ACTION; routing ACTION when Opus+Fable
// > 80% of Anthropic calls; burn WATCH > 150k avg tokens/call, ACTION > 250k.
const S_GOOD = "#34d399", S_WATCH = "#fbbf24", S_ACTION = "#fb7185";
const STATUS = { good: ["GOOD", S_GOOD], watch: ["WATCH", S_WATCH], action: ["ACTION", S_ACTION] };
const TAG = { "cold-cache": ["COLD CACHE", S_ACTION], "heavy-ctx": ["HEAVY CTX", S_WATCH], "top-burn": ["TOP BURN", C_CLAUDE] };
const PROV_COLOR = { claude: C_CLAUDE, fable: C_FABLE, gemini: C_GEMINI };
const peakText = (pk) => (!pk ? "—" : pk.kind === "window" ? pk.label : `${dowOf(pk.label)} ${md(pk.label)}`);
const shareTxt = (p) => (p == null ? "—" : `${p.toFixed(0)}%`);

function badge(id, st) {
  const [label, col] = STATUS[st];
  return div().id(id).flex_none().px(9).h(24).flex().items_center().rounded(3).bg(a8(col, "22"))
    .border_1().border_color(a8(col, "88")).text_size(11.5).font_bold().font_family(PIXEL).text_color(col).child(label);
}

function section(id, title, sub, children, fit = (el) => el.flex_1()) {
  return fit(v_flex().id(id).min_w(0)).rounded(6).bg(PANEL).border_1().border_color(LINE).p(16).gap(10)
    .child(h_flex().gap(10).items_center()
      .child(div().flex_none().text_size(14.5).font_family(PIXEL).text_color(TITLE).child(title))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(DIM).child(sub)))
    .children(children);
}

function finding(id, st, icon, title, headline, lines, hint) {
  const col = STATUS[st][1];
  return v_flex().id(id).flex_1().min_w(0).rounded(6).overflow_hidden().bg(PANEL).border_1().border_color(a8(col, "66"))
    .child(div().flex_none().h(3).bg(col))
    .child(h_flex().px(14).pt(12).gap(12).items_center()
      .child(icon)
      .child(v_flex().flex_1().min_w(0).gap(4)
        .child(h_flex().gap(8).items_center()
          .child(div().flex_1().min_w(0).truncate().text_size(13).font_family(PIXEL).text_color(TITLE).child(title))
          .child(badge(`${id}-st`, st)))
        .child(div().truncate().text_size(16.5).font_bold().text_color(INK).child(headline))))
    .child(v_flex().px(14).pt(10).pb(12).gap(5)
      .children(lines.map((l, i) => div().id(`${id}-l${i}`).truncate().text_size(13).text_color(MUTED).child(l)))
      .when(!!hint, (el) => el.child(div().pt(3).truncate().text_size(13).font_semibold().text_color(col).child(`→ ${hint}`))));
}

function findings(d, r, ins) {
  const a = d.all[r];
  const cold = ins.watch.filter((w) => w.tag === "cold-cache");
  const coldModels = ins.models.filter((m) => m.cache != null && m.cache < 75 && m.total >= 500000);
  const cSt = a.cache == null ? "watch" : a.cache >= 90 && !cold.length ? "good" : a.cache >= 75 ? "watch" : "action";
  const cache = finding("if-cache", cSt, ringGauge("if-cache-ring", a.cache, 76), "CACHE HEALTH",
    `${pctTxt(a.cache)} reuse · ${num(a.cr)} saved`,
    [
      cold.length ? `${cold.length} cold session${cold.length > 1 ? "s" : ""} < 75% (≥500k tok)` : "No cold-cache sessions (≥500k tok, < 75%)",
      coldModels.length ? `Low model cache: ${coldModels.map((m) => `${m.name} ${pctTxt(m.cache)}`).join(", ")}` : `Fresh prompt in: ${num(a.fresh)} tokens`,
    ],
    cold.length ? "Resume those sessions instead of restarting cold" : coldModels.length ? "Short one-off runs rarely warm the cache" : null);

  const hs = ins.heavy_share_pct;
  const rSt = hs == null ? "good" : hs > 80 ? "action" : hs > 60 ? "watch" : "good";
  const gt = ins.gem_tiers_calls ?? {};
  const gTot = (gt.carbon ?? 0) + (gt.neon ?? 0) + (gt.hydrogen ?? 0);
  const neonShare = gTot ? (100 * (gt.neon ?? 0)) / gTot : null;
  const routing = finding("if-route", rSt, h_flex().flex_none().gap(0).child(sprite("opus_cyber", 48)).child(sprite("sonnet_4", 48)),
    "MODEL ROUTING",
    hs == null ? "No Anthropic calls" : `Opus+Fable ${shareTxt(hs)} of calls`,
    [
      `Sonnet+Haiku ${hs == null ? "—" : shareTxt(100 - hs)} · ${grp(ins.anth_calls)} Anthropic calls`,
      gTot ? `Gemini Neon ${shareTxt(neonShare)} · Carbon+Hydrogen ${shareTxt(100 - neonShare)} of ${grp(gTot)} steps` : "No Gemini steps in range",
    ],
    rSt === "action" ? "Route routine edits & syncs to Sonnet / Haiku" : rSt === "watch" ? "Keep Opus for audits and complex builds" : null);

  const avg = ins.avg_per_call ?? 0;
  const bSt = avg > 250000 ? "action" : avg > 150000 ? "watch" : "good";
  const hv = ins.heaviest;
  const burn = finding("if-burn", bSt, sprite(hv?.key ?? "gemini_neon", 48), "CONTEXT & BURN",
    `${num(avg)} avg tokens / call`,
    [
      hv ? `Heaviest: ${num(hv.total)} · ${hv.title ?? hv.id.slice(0, 8)}` : "No sessions in range",
      ins.peak ? `Peak ${r === "today" ? "window" : "day"} ${peakText(ins.peak)} = ${shareTxt(ins.peak.share_pct)} of ${RANGE_WORD[r]}` : "No peak yet",
    ],
    bSt === "action" ? "/compact or split long sessions — context is very heavy" : bSt === "watch" ? "/compact long sessions before big edits" : null);
  return h_flex().id("if-strip").flex_none().gap(12).items_stretch().child(cache).child(routing).child(burn);
}

function cacheBadge(id, p, w = 70) {
  const col = cacheColor(p);
  return div().id(id).flex_none().w(w).h(24).flex().items_center().justify_center().rounded(3)
    .bg(a8(col, "1f")).border_1().border_color(a8(col, "66"))
    .text_size(12.5).font_bold().text_color(col).child(p != null ? `${p.toFixed(1)}%` : "—");
}

// ---- 16-bit competition podium (MODEL EFFICIENCY) ----
const PODIUM = {
  1: { h: 108, trim: "#fbbf24", body: "#2a2111", spr: 54, rank: 28 },
  2: { h: 82, trim: "#cbd5e1", body: "#1f2230", spr: 46, rank: 24 },
  3: { h: 66, trim: "#cd7f32", body: "#2a1c12", spr: 42, rank: 19 },
};

function podiumSlot(m, place, total) {
  const P = PODIUM[place];
  const ghost = !m;
  const col = ghost ? DIM : (KEY_COLOR[m.key] ?? PROV_COLOR[m.provider] ?? MUTED);
  const tip = ghost ? "" : `#${place} · ${m.name} · ${m.provider}\n${grp(m.total)} tokens · ${grp(m.calls)} calls\n${num(m.avg)} avg/call · cache ${pctTxt(m.cache)}`;
  const info = v_flex().flex_none().gap(3).items_center()
    .child(div().max_w("100%").truncate().text_size(13).font_bold().text_color(col).child(ghost ? "—" : m.name))
    .child(ghost ? div().h(22) : cacheBadge(`ip-c-${place}`, m.cache, 66));
  const art = h_flex().flex_none().justify_center().pt(4)
    .child(ghost ? div().size(P.spr) : sprite(m.key, P.spr));
  const ped = v_flex().flex_none().h(P.h).rounded(3).overflow_hidden().bg(ghost ? "#141122" : P.body)
    .border_1().border_color(a8(P.trim, ghost ? "33" : "88"))
    .child(div().flex_none().h(5).bg(a8(P.trim, ghost ? "55" : "ff")))
    .child(v_flex().flex_1().min_h(0).items_center().justify_center().gap(0)
      .child(div().text_size(P.rank).font_family(PIXEL).text_color(a8(P.trim, ghost ? "66" : "ff")).child(`#${place}`))
      .child(div().text_size(place === 1 ? 15 : 14).font_bold().text_color(ghost ? DIM : INK).child(ghost ? "—" : num(m.total))));
  return v_flex().id(`ip-${place}`).flex_1().min_w(0).gap(0).tooltip(tip).child(info).child(art).child(ped);
}

function modelTable(ins) {
  const ms = ins.models;
  const runners = ms.slice(3);
  const th = (t, w) => div().flex_none().w(w).text_right().text_size(11.5).font_family(PIXEL).text_color(DIM).child(t);
  const runnerRow = (m, j) => {
    const i = j + 3;
    const col = KEY_COLOR[m.key] ?? PROV_COLOR[m.provider] ?? MUTED;
    return h_flex().id(`im-${i}`).flex_none().h(40).px(8).gap(10).items_center().rounded(4)
      .bg(j % 2 ? "#141122" : PANEL2).hover((x) => x.bg("#272142"))
      .tooltip(`#${i + 1} · ${m.name} · ${m.provider}\n${grp(m.total)} tokens · ${grp(m.calls)} calls\n${num(m.avg)} avg/call · cache ${pctTxt(m.cache)}`)
      .child(div().flex_none().w(26).text_size(12).font_family(PIXEL).text_color(DIM).child(`#${i + 1}`))
      .child(sprite(m.key, 30))
      .child(div().flex_1().min_w(0).truncate().text_size(14).font_bold().text_color(col).child(m.name))
      .child(div().flex_none().w(64).text_right().text_size(14).font_bold().text_color(INK).child(num(m.total)))
      .child(div().flex_none().w(56).text_right().text_size(12.5).text_color(MUTED).child(`${grp(m.calls)}`))
      .child(div().flex_none().w(68).text_right().text_size(12.5).text_color(MUTED).child(`${num(m.avg)}/call`))
      .child(cacheBadge(`im-c-${i}`, m.cache, 62));
  };
  const podium = ms.length
    ? h_flex().id("ip-podium").flex_none().gap(10).items_end().px(6)
        .child(podiumSlot(ms[1], 2)).child(podiumSlot(ms[0], 1)).child(podiumSlot(ms[2], 3))
    : div().py(12).text_center().text_size(13).text_color(DIM).child("— no calls in this range —");
  return section("ins-models", "MODEL EFFICIENCY", "Anthropic + Gemini · by total tokens", [
    // stage: podium + runners-up centred in whatever height the stretched card has
    v_flex().flex_1().min_h(0).justify_center().gap(10)
      .child(podium)
      .children(runners.length ? [
        h_flex().px(8).pt(4).gap(10).items_center()
          .child(div().flex_none().w(26 + 30 + 20)).child(div().flex_1().min_w(0).text_size(11.5).font_family(PIXEL).text_color(DIM).child("RUNNERS-UP"))
          .child(th("TOKENS", 64)).child(th("CALLS", 56)).child(th("AVG", 68)).child(th("CACHE", 62)),
        v_flex().gap(3).children(runners.map(runnerRow)),
      ] : []),
  ], (el) => el.flex_none().w("63%"));
}

function workspaceBars(ins) {
  const tot = ins.workspaces.reduce((s, w) => s + w.total, 0) || 1;
  const max = Math.max(1, ...ins.workspaces.map((w) => w.total));
  const PAL = ["#c7b8ff", "#60a5fa", "#22d3ee", "#f472b6", "#a3e635", "#fb923c"];
  const rowEl = (w, i) => {
    const col = w.name === "Antigravity" ? C_GEMINI : PAL[i % PAL.length];
    const share = Math.round((100 * w.total) / tot);
    return v_flex().id(`iw-${i}`).flex_none().gap(6).px(10).py(9).rounded(5).bg(i % 2 ? "#141122" : PANEL2)
      .border_1().border_color(LINE).hover((x) => x.bg("#272142"))
      .tooltip(`${w.name}\n${w.sessions} sessions · ${grp(w.calls)} calls\n${grp(w.total)} tokens · cache ${pctTxt(w.cache)}`)
      .child(h_flex().gap(8).items_center()
        .child(div().flex_none().text_size(12).font_family(PIXEL).text_color(i < 3 ? GOLD : DIM).child(`#${i + 1}`))
        .child(div().flex_1().min_w(0).truncate().text_size(14).font_bold().text_color(INK).child(w.name))
        .child(div().flex_none().text_size(20).font_bold().text_color(col).child(`${share}%`)))
      .child(h_flex().h(10).rounded(3).bg("#0b0914").border_1().border_color(LINE).overflow_hidden()
        .child(div().h_full().flex_none().w(`${Math.max(2, Math.round((100 * w.total) / max))}%`).bg(col)))
      .child(h_flex().gap(8).items_center()
        .child(div().flex_none().text_size(12.5).font_bold().text_color(INK).child(num(w.total)))
        .child(div().flex_none().text_size(12.5).text_color(DIM).child("·"))
        .child(div().flex_none().text_size(12.5).text_color(MUTED).child(`${w.sessions} sess`))
        .child(div().flex_none().text_size(12.5).text_color(DIM).child("·"))
        .child(div().flex_1().min_w(0).text_size(12.5).font_bold().text_color(cacheColor(w.cache)).child(`cache ${pctTxt(w.cache)}`)));
  };
  return section("ins-ws", "WORKSPACES & PROJECTS", "top 6 · share of tokens", [
    ins.workspaces.length ? v_flex().gap(6).children(ins.workspaces.map(rowEl))
      : div().py(12).text_center().text_size(13).text_color(DIM).child("— no sessions in this range —"),
  ], (el) => el.flex_1());
}

function watchlist(ins) {
  const rowEl = (s, i) => {
    const [tl, tc] = TAG[s.tag] ?? ["WATCH", S_WATCH];
    const title = s.title || (s.source === "claude" ? `session ${s.id.slice(0, 8)}` : `conversation ${s.id.slice(0, 8)}`);
    return h_flex().id(`iwl-${i}`).flex_none().h(56).px(12).gap(12).items_center().rounded(5)
      .bg(i % 2 ? "#141122" : PANEL2).hover((x) => x.bg("#272142"))
      .tooltip(`${title}\n${s.source === "claude" ? "Claude Code" : "Antigravity"} · ${s.workspace ?? "—"} · ${s.model}\n${grp(s.total)} tok · ${grp(s.calls)} calls · ${num(s.avg)}/call · cache ${pctTxt(s.cache)}`)
      .child(sprite(s.key, 38))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(14).font_bold().text_color(INK).child(title))
        .child(div().truncate().text_size(12).text_color(DIM).child([s.model, s.workspace, ago(s.last)].filter(Boolean).join(" · "))))
      .child(div().flex_none().w(112).h(24).flex().items_center().justify_center().rounded(3).bg(a8(tc, "1f"))
        .border_1().border_color(a8(tc, "77")).text_size(11.5).font_bold().font_family(PIXEL).text_color(tc).child(tl))
      .child(div().flex_none().w(96).text_right().text_size(13.5).text_color(MUTED).child(`${num(s.avg)}/call`))
      .child(div().flex_none().w(80).text_right().text_size(14.5).font_bold().text_color(INK).child(num(s.total)))
      .child(cacheBadge(`iwl-c-${i}`, s.cache));
  };
  return v_flex().id("ins-watch").flex_none().rounded(6).bg(PANEL).border_1().border_color(LINE).p(16).gap(8)
    .child(h_flex().gap(10).items_center()
      .child(div().flex_none().text_size(14.5).font_family(PIXEL).text_color(TITLE).child("EFFICIENCY WATCHLIST"))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(DIM)
        .child("cold cache = ≥500k tok & < 75% · heavy ctx = highest avg/call · top burn = largest total")))
    .when(ins.watch.length === 0, (el) => el.child(div().py(12).text_center().text_size(13).text_color(DIM).child("— nothing to watch in this range —")))
    .children(ins.watch.map(rowEl));
}

function insightsBody(d, r, W) {
  const ins = d.insights?.[r];
  if (!ins) {
    return v_flex().flex_1().items_center().justify_center().gap(8)
      .child(div().text_size(15).font_family(PIXEL).text_color(TITLE).child("Insights not loaded yet"))
      .child(div().text_size(13).text_color(DIM).child("Press ↻ Refresh to rescan with the Insights fields"));
  }
  return v_flex().id("ins-body").flex_1().min_h(0).overflow_y_scrollbar().p(14).gap(14)
    .child(findings(d, r, ins))
    .child(h_flex().id("ins-row").flex_none().gap(12).items_stretch()
      .child(modelTable(ins))
      .child(workspaceBars(ins)))
    .child(watchlist(ins));
}
