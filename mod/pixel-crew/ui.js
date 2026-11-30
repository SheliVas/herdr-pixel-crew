// pixel-crew/ui.js: shared pixel primitives (sprites, mood badges, metric bars, controls).
import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, window as hostWindow } from "herdr";
import {
  MOODS, MOD, ctxColor, cacheColor, quotaText, framePath, ANIM, WORK_FPS, BLINK, SPRITE_SIDE, GOLD, tooltipText,
} from "./data.js";

export const PIXEL = "PxPlus IBM VGA 8x16";
export const safe = (s) => String(s ?? "").replace(/[^A-Za-z0-9]/g, "_");
export const a8 = (c, a) => (/^#[0-9a-f]{6}$/i.test(c ?? "") ? `${c}${a}` : c);

// ---- live sprite animation ----
// gpui-kit's native frames() only cycles text, so image frames step on one gentle per-view
// timer: it bumps the shared clock and re-renders. Never runs in check mode or while hidden;
// no setTimeout, no file writes. Frame indices come from the clock, so every view stays in step.
const TICK_MS = 125; // 8 fps ceiling; slower moods simply hold a frame across ticks
let NOW = Date.now();
export function startAnimClock(cx) {
  if (checking()) return;
  cx.timer.every(TICK_MS, (cx) => {
    if (hostWindow()?.visible === false) return;
    NOW = Date.now();
    cx.notify();
  });
}

// Shared animation step (8 per second, derived from the clock so every view stays in step).
export const animTick = () => Math.floor(NOW / TICK_MS);

const phaseOf = (id) => { let h = 7; for (const ch of String(id ?? "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 997; };

// Path of the frame to draw now for this crew member.
export function framePathFor(c) {
  const mood = ANIM[c.mood] ? c.mood : "idle";
  const a = ANIM[mood];
  const fps = mood === "working" ? WORK_FPS[c.key] ?? 6 : a.fps;
  const t = NOW + phaseOf(c.id) * 37;
  if (mood === "working" && t % BLINK.every < BLINK.hold) return framePath(c.key, "blink", 0);
  return framePath(c.key, mood, Math.floor((t / 1000) * fps) % a.frames);
}

// Frameless animated mascot. Large sizes show the whole cell (mood mark baked in the headroom);
// small sizes crop the headroom so the body stays legible, and a mood pip carries the mood.
export function mascot(c, size, opts = {}) {
  const m = MOODS[c.mood] ?? MOODS.idle;
  const tight = opts.tight ?? size < 30;
  const side = SPRITE_SIDE[c.key] ?? 64;
  const box = div().flex_none().relative().size(size);
  let art;
  if (!tight) art = image(framePathFor(c)).absolute().left(0).top(0).size(size);
  else {
    const crop = 15; // native px of headroom to drop (keeps the hair/ears, loses the mark)
    const d = Math.round((size * side) / (side - crop));
    art = image(framePathFor(c)).absolute().left(Math.round((size - d) / 2)).top(Math.round(size - d)).size(d);
  }
  return box.when(tight, (el) => el.overflow_hidden()).child(art)
    .when(tight && opts.pip !== false, (el) => el.child(div().absolute().top(0).right(0).size(Math.max(5, Math.round(size / 4))).rounded_full()
      .bg(m.color).border_1().border_color("#0b0d14")
      .when(c.mood !== "idle" && c.mood !== "done", (d) => d.loop("opacity", { from: 0.4, to: 1, period: 1100 }))));
}

// Mascot standing on a soft mood-tinted floor shadow; no card frame, no border.
export function avatar(c, size, opts = {}) {
  const m = MOODS[c.mood] ?? MOODS.idle;
  const tight = size < 30;
  return div().flex_none().relative().size(size)
    .when(!tight, (el) => el.child(div().absolute().left(Math.round(size * 0.18)).bottom(0)
      .w(Math.round(size * 0.64)).h(Math.max(3, Math.round(size * 0.07))).rounded_full().bg(a8(m.color, opts.strong ? "40" : "2a"))))
    .child(mascot(c, size, { pip: opts.pip ?? true }));
}

// Tabletop card art: the animated mascot on a light mood wash (the card is the UI's, not the sprite's).
export function cardArt(c, h) {
  const m = MOODS[c.mood] ?? MOODS.idle;
  const w = h;
  const s = h - 6;
  return v_flex().flex_none().w(w).h(h).rounded(5).bg(a8(m.color, "1c")).items_center().justify_end().pb(4)
    .child(avatar(c, s));
}

// Status portrait frame: a crisp RPG-style box strictly around the mascot SPRITE (never a card wash).
// Outer soft glow ring (pulses for NEEDS YOU / STUCK, quiet for idle) + inner box with a mood-coloured
// border and a faint mood-tinted interior. `size` is the sprite size; the frame adds 8px inner + 4px glow.
export const FRAME_COLOR = {
  working: "#00d8ff", permission: "#ff9e3b", question: "#e879f9", stuck: "#ef4444",
  done: "#34d399", stopped: "#a78bfa", idle: "#475569",
};
// 16-bit pixel-art status badges (static 52x52 PNGs generated once, never written at runtime),
// overlaid on the frame's top-right corner. Same bitmaps/palette as the saved Asset Pack mood icons.
const BADGE_MOODS = ["permission", "question", "stuck", "done", "stopped", "idle", "working"];
const badgePath = (mood) => `${MOD}/sprites/badges/${BADGE_MOODS.includes(mood) ? mood : "idle"}.png`;
function statusBadge(c, size) {
  const px = size >= 50 ? 22 : size >= 34 ? 18 : 16;
  const pulse = c.mood === "permission" || c.mood === "question" || c.mood === "stuck";
  // working: calm static single pixel gear that gently breathes (no frame cycling).
  return image(badgePath(c.mood)).absolute().top(-5).right(-5).size(px)
    .when(pulse, (el) => el.loop("opacity", { from: 0.7, to: 1, period: 1100 }))
    .when(c.mood === "working", (el) => el.loop("opacity", { from: 0.6, to: 1, period: 1400 }));
}

export function spriteFrame(c, size) {
  const col = FRAME_COLOR[c.mood] ?? FRAME_COLOR.idle;
  const idle = !FRAME_COLOR[c.mood] || c.mood === "idle";
  const pulse = c.mood === "permission" || c.mood === "question" || c.mood === "stuck";
  const inner = size + 8, outer = inner + 4;
  // Outer wrapper stays relative with NO overflow_hidden so the corner badge never clips.
  return div().flex_none().relative().size(outer)
    .child(div().absolute().inset_0().rounded(8).bg(a8(col, idle ? "10" : "22"))
      .when(!idle, (el) => el.border_1().border_color(a8(col, "44")))
      .when(pulse, (el) => el.loop("opacity", { from: 0.45, to: 1, period: 1100 })))
    .child(div().absolute().left(2).top(2).size(inner).rounded(6).border_2().border_color(idle ? a8(col, "aa") : a8(col, "dd"))
      .bg("#0f1220").overflow_hidden().flex().items_center().justify_center()
      .child(div().absolute().inset_0().bg(a8(col, "16")))
      .child(mascot(c, size, { tight: true, pip: false })))
    .child(statusBadge(c, size));
}

export function moodBadge(id, mood, size = "md") {
  const m = MOODS[mood] ?? MOODS.idle;
  const sm = size === "sm";
  return h_flex().id(id).flex_none().self_start().items_center().px(sm ? 5 : 7).h(sm ? 16 : 20).rounded(sm ? 3 : 4)
    .bg(a8(m.color, "26")).border_1().border_color(a8(m.color, "aa"))
    .text_size(sm ? 9.5 : 10.5).font_bold().text_color(m.color).child(m.label);
}

export function ctxBar(id, pct, w, h = 5) {
  const p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return div().id(id).flex_none().w(w).h(h).rounded(1).bg("#1b2030").border_1().border_color("#2a3146").overflow_hidden()
    .child(div().h_full().w(Math.max(pct == null ? 0 : 1, Math.round(((w - 2) * p) / 100))).bg(ctxColor(pct)));
}

export function ctxPill(id, pct, w = 46) {
  return h_flex().id(id).flex_none().gap(5).items_center()
    .child(ctxBar(`${id}-b`, pct, w))
    .child(div().text_size(10.5).text_color(ctxColor(pct)).child(pct == null ? "ctx —" : `${pct.toFixed(0)}% ctx`));
}

export function cachePill(id, pct) {
  const col = cacheColor(pct);
  return h_flex().id(id).flex_none().items_center().px(6).h(18).rounded(3).bg(a8(col, "1f"))
    .text_size(10.5).text_color(col).child(pct == null ? "cache —" : `cache ${pct.toFixed(0)}%`);
}

export function quotaPill(id, c) {
  const byok = c.billing === "byok";
  const col = byok ? GOLD : c.billing === "grok" ? "#93c5fd" : "#c4b5fd";
  return h_flex().id(id).flex_none().items_center().px(6).h(18).rounded(3)
    .bg(a8(col, byok ? "2e" : "1c")).when(byok, (el) => el.border_1().border_color(a8(GOLD, "99")))
    .text_size(10.5).text_color(col).child(quotaText(c));
}

export function beads(id, c, color) {
  if (!c.steps) return div().id(id).text_size(10.5).text_color("#64748b").child("progress —");
  const n = c.steps.length, k = Math.min(c.step, n);
  const dots = Array.from({ length: n }, (_, i) => (i < k ? "●" : "○")).join("");
  return h_flex().id(id).flex_none().gap(5).items_center()
    .child(div().text_size(11).text_color(color ?? "#00d8ff").child(dots))
    .child(div().text_size(10.5).text_color("#94a3b8").child(`${k}/${n}`));
}

export function trail(id, c) {
  if (!c.steps) return div().id(id).text_size(10.5).text_color("#64748b").child("—");
  const n = c.steps.length, k = Math.min(c.step, n);
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(i < k - 1 ? "●" : i === k - 1 ? (k === n ? "●" : "◉") : "○");
  return div().id(id).text_size(11).text_color("#cbd5e1").child(parts.join("─"));
}

// v2 progress: white ●─◉─○ chain, each node with its own hover tooltip (step name + status),
// plus the active step inline ("2/5 · Stop slot"). Replaces the separate CHECKLIST box.
export function progressChain(id, c) {
  if (!c.steps?.length) return div().id(id).text_size(10.5).text_color("#64748b").child("progress —");
  const n = c.steps.length, k = Math.max(0, Math.min(c.step ?? 0, n));
  // Live agents carry exact per-step states (stepStates); demo crew derives them from `step`.
  const state = (i) => c.stepStates?.[i] ?? (k === n || i < k - 1 ? "done" : i === k - 1 ? "active" : "pending");
  const GLYPH = { done: "●", active: "◉", pending: "○" };
  const WORD = { done: "✓ Done", active: "▶ Active", pending: "○ Pending" };
  const nodes = [];
  for (let i = 0; i < n; i++) {
    const st = state(i);
    if (i > 0) nodes.push(div().flex_none().text_size(11).text_color(st === "pending" ? "#475569" : "#e2e8f0").child("─"));
    nodes.push(div().id(`${id}-n${i}`).flex_none().px(1).rounded(2).text_size(12)
      .text_color(st === "pending" ? "#94a3b8" : "#ffffff")
      .when(st === "active", (el) => el.loop("opacity", { from: 0.55, to: 1, period: 1200 }))
      .hover((s) => s.bg("#26304a"))
      .tooltip(`Step ${i + 1}/${n}: ${c.steps[i]}\n${WORD[st]}`)
      .child(GLYPH[st]));
  }
  const ai = c.stepStates ? c.stepStates.indexOf("active") : k - 1;
  const nDone = c.stepStates ? c.stepStates.filter((x) => x === "done").length : k - 1;
  const label = (c.stepStates ? nDone === n : k === n) ? `${n}/${n} · ✓ all done`
    : ai < 0 ? `${nDone}/${n} · next: ${c.steps[c.stepStates?.indexOf("pending") ?? 0] ?? c.steps[0]}`
    : `${k}/${n} · ${c.steps[ai]}`;
  return h_flex().id(id).min_w(0).gap(0).items_center()
    .child(h_flex().flex_none().items_center().children(nodes))
    .child(div().flex_1().min_w(0).pl(7).truncate().text_size(11).text_color("#cbd5e1").child(label));
}

export function checklist(id, c) {
  if (!c.steps) return div().id(id).text_size(11).text_color("#64748b").child("No checklist for live agents");
  return v_flex().id(id).gap(2).children(c.steps.map((s, i) => {
    const done = i < c.step, cur = i === c.step - 1 && c.step < c.steps.length;
    return h_flex().gap(6).items_center().text_size(11)
      .child(div().w(12).flex_none().text_color(done ? "#34d399" : "#475569").child(done ? (cur ? "◉" : "■") : "□"))
      .child(div().text_color(done ? "#e2e8f0" : "#64748b").child(s));
  }));
}

export function skillChips(id, c, max = 3) {
  const list = c.skills?.length ? c.skills.slice(0, max) : null;
  if (!list) return div().id(id).text_size(10.5).text_color("#64748b").child("skills —");
  return h_flex().id(id).flex_wrap().gap(4).children(list.map((s, i) =>
    div().id(`${id}-${i}`).px(5).h(16).flex().items_center().rounded(3).bg("#1e293b").border_1().border_color("#334155")
      .text_size(10).text_color("#a5b4fc").child(s)));
}

export const modelLine = (c) => `${c.model}${c.effort ? ` · ${c.effort}` : ""}`;

// Full 9-metric block (inspector/hangar/kanban card).
export function metricRows(id, c, opts = {}) {
  const row = (k, label, el) => h_flex().id(`${id}-${k}`).gap(8).items_center().min_h(18)
    .child(div().w(opts.labelW ?? 62).flex_none().text_size(10).text_color("#64748b").child(label))
    .child(div().flex_1().min_w(0).child(el));
  const txt = (s, col) => div().truncate().text_size(11.5).text_color(col ?? "#e2e8f0").child(s ?? "—");
  return v_flex().id(id).gap(3)
    .child(row("mo", "MODEL", txt(modelLine(c))))
    .child(row("cx", "CONTEXT", ctxPill(`${id}-ctx`, c.ctx, opts.barW ?? 70)))
    .child(row("sk", "SKILLS", skillChips(`${id}-skl`, c)))
    .child(row("tl", "TOOL", txt(c.tool, "#7dd3fc")))
    .child(row("pu", "PURPOSE", txt(c.purpose, "#cbd5e1")))
    .child(row("pr", "PROGRESS", opts.progress ? opts.progress(`${id}-prg`, c) : opts.trail ? trail(`${id}-trl`, c) : beads(`${id}-bd`, c)))
    .child(row("ca", "CACHE", cachePill(`${id}-cache`, c.cache)))
    .child(row("qt", "TOKENS", quotaPill(`${id}-q`, c)));
}

export function tip(el, c) { return el.tooltip(tooltipText(c)); }

// Generic pixel button.
export function btn(id, label, onClick, opts = {}) {
  const col = opts.color ?? "#cbd5e1";
  return div().id(id).flex_none().h(opts.h ?? 22).px(opts.px ?? 8).flex().items_center().gap(4).rounded(4)
    .bg(opts.bg ?? "#1b2030").border_1().border_color(opts.border ?? "#33405c")
    .text_size(opts.size ?? 11).font_semibold().text_color(col)
    .hover((s) => s.bg("#26304a").border_color(opts.hover ?? "#5b6b91"))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .when(!!opts.tip, (el) => el.tooltip(opts.tip))
    .on_click((e, cx) => onClick(e, cx))
    .child(label);
}

export function modeToggle(id, mode, setMode, h = 22) {
  const seg = (k, label) => {
    const on = mode === k;
    return div().id(`${id}-${k}`).h(h - 4).px(7).flex().items_center().rounded(3).text_size(10.5).font_bold()
      .text_color(on ? "#0b0d14" : "#94a3b8")
      .when(on, (el) => el.bg(k === "live" ? "#34d399" : "#f5c451"))
      .when(!on, (el) => el.hover((s) => s.text_color("#e2e8f0")))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => setMode(k, cx))
      .child(label);
  };
  return h_flex().id(id).flex_none().h(h).p(2).gap(2).rounded(5).bg("#11151f").border_1().border_color("#33405c")
    .child(seg("live", "LIVE")).child(seg("demo", "DEMO"));
}
