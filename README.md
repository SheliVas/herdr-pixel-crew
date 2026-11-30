<p align="center">
  <img src="docs/screenshots/hero-banner.png" alt="Herdr Pixel Crew: nine 16-bit pixel mascots in glowing status frames" width="100%">
</p>

<h1 align="center">Herdr Pixel Crew</h1>

<p align="center">
  <b>A 16-bit mission control for your AI coding agents, built as a Herdr Desktop mod.</b><br>
  See every agent's mood, context, cache hit rate and weekly quota at a glance, with no network calls and no fake dollar figures.
</p>

<p align="center">
  <img alt="Herdr mod" src="https://img.shields.io/badge/Herdr-mod-a78bfa?style=flat-square">
  <img alt="100% local" src="https://img.shields.io/badge/100%25-local-34d399?style=flat-square">
  <img alt="stdlib-only telemetry" src="https://img.shields.io/badge/telemetry-stdlib--only-7dd3fc?style=flat-square">
  <img alt="zero network calls" src="https://img.shields.io/badge/network-zero%20calls-f5c451?style=flat-square">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-c4b5fd?style=flat-square">
</p>

---

## Try without risk (1-command trial and revert)

Pixel Crew installs as its **own** layout, `pixel-crew`. Your `main` layout and your other mods are never modified.

**Try it** (install, then switch):

```bash
git clone https://github.com/SheliVas/herdr-pixel-crew.git && cd herdr-pixel-crew && ./install.sh && herdr-app do layout.switch --name pixel-crew
```

**Revert anytime** (one command):

```bash
herdr-app do layout.switch --name main
```

You can also press `⌘⇧P` and choose **Pixel Crew: Revert to main layout**.

**Uninstall completely:**

```bash
./uninstall.sh
```

This switches back to `main` if needed, then removes the mod and the layout.

---

## Highlights

- **9 pixel mascots, one per agent family:** Claude Opus, Sonnet, Haiku and Fable; Gemini Carbon, Neon and Hydrogen; Grok; and OpenCode. Each has 21 hand-sliced animation frames (198 frames in all, counting the 9 static cutouts).
- **7 moods:** `working`, `permission`, `question`, `stuck`, `stopped`, `done` and `idle`. Each mood gets a glowing RPG-style portrait frame and a 16-bit corner badge, including a calm, slowly breathing cyan gear for *working*. Permission prompts and open questions always show as separate moods.
- **Mission Control rail:** a Machine › Workspace › Agent hierarchy drawn as small pixel rooms. Local Macs get a studio desk, servers get blinking racks, dev boxes get a forge and cloud VMs get a portal.
- **Agent Inspector:** a mission card (model, skills, current tool, purpose, progress chain), the agent's **Running Tasks**, honest per-session **Usage**, and a **System Map** that lights up the parts of your stack the agent is touching or planning to touch.
- **Kanban Board:** compact one-line cards that expand on click, or all at once with *Expand all*.
- **Total Usage Hub:**
  - **Overview:** per-provider cards with circular cache-hit ring gauges (22 pre-baked rings) and the weekly quota.
  - **Insights:** a competition podium for models and workspaces, cache-health findings, and Hourly, Daily and Weekly charts that follow the selected range.
  - **Honest numbers:** subscriptions show tokens, cache % and weekly usage % only, never invented API dollars. Real `$` appears only for BYOK or pay-as-you-go pipes that report it.
- **Demo mode** shows the whole crew in every mood, so you can explore the UI before any agents are running.

<p align="center">
  <img src="docs/screenshots/mascot-roster.png" alt="Mascot roster: every animation row for every mascot" width="320">
</p>

## Install (one command)

Requirements: Herdr Desktop (`herdr-app`) on macOS, and `python3` (stdlib only) for live telemetry.

```bash
git clone https://github.com/SheliVas/herdr-pixel-crew.git && cd herdr-pixel-crew && ./install.sh
herdr-app do layout.switch --name pixel-crew
```

You can also open Herdr's **Command Palette** and type **Pixel Crew**.

`install.sh` does the following:

1. Finds your Herdr home (`~/.config/herdr-app`, or `$HERDR_APP_HOME`).
2. Backs up any existing `mods/pixel-crew` or `layouts/pixel-crew.json` to `~/.cache/pixel-crew-backups/<timestamp>/`.
3. Copies `mod/pixel-crew` → `mods/pixel-crew` and `layout/pixel-crew.json` → `layouts/pixel-crew.json`.
4. Runs `herdr-app check` on the installed mod, if `herdr-app` is on your `PATH`.

It never touches your other mods or layouts. Options: `--mod-only` (mod only, no layout) and `--assets-only` (installs nothing; points you to the sprite pack). Run `./install.sh --help` for details.

### Uninstall

```bash
./uninstall.sh
```

This switches back to the `main` layout if Pixel Crew is active, then removes `mods/pixel-crew` and `layouts/pixel-crew.json`. Your backups stay in `~/.cache/pixel-crew-backups/`.

### Commands

| Palette entry | Command | What it does |
|---|---|---|
| Pixel Crew: Kanban Board | `mod.open` `{ "name": "pixel-crew" }` | Opens the Kanban Board overlay |
| Pixel Crew: Total Usage | `pixel-crew.usage` | Opens the Total Usage Hub on the Overview tab |
| Pixel Crew: Usage Insights | `pixel-crew.insights` | Opens the Total Usage Hub on the Insights tab |
| Pixel Crew: Revert to main layout | `layout.switch` `{ "name": "main" }` | Switches back to your `main` layout |

You can bind any of these in `keys.json`, for example `"alt-u": "pixel-crew:usage"`.

## Use only the parts you want (mix and match)

Every Pixel Crew surface works on its own. To add surfaces to a layout you already use, install only the mod:

```bash
./install.sh --mod-only     # copies mods/pixel-crew only; no layout is added
```

Then paste any of these blocks into the `children` of a row or column in your own `layouts/<name>.json`. Herdr hot-reloads the layout when you save it.

**Left Mission Control rail only** (Machine › Workspace › Agent rooms):

```json
{
  "id": "pixel-rail", "type": "block", "size": { "px": 296 }, "min": 140,
  "content": { "mod": "pixel-crew", "props": { "surface": "sidebar", "variant": "rail-hier", "clean": true } }
}
```

**Right Agent Inspector only** (mission card, Running Tasks, Usage, System Map):

```json
{
  "id": "pixel-inspector", "type": "block", "size": { "px": 360 }, "min": 300, "max": 640,
  "content": { "mod": "pixel-crew", "props": { "surface": "drawer", "variant": "inspector-v2", "clean": true } }
}
```

**Bottom status strip only** (crew counters, Kanban Board button and Total Usage pill):

```json
{
  "id": "pixel-strip", "type": "block", "size": { "px": 32 },
  "content": { "mod": "pixel-crew", "props": { "surface": "status", "variant": "kanban-v2", "usage": true, "clean": true } }
}
```

**Usage Hub or Insights overlay on demand:**

```bash
herdr-app do pixel-crew.usage       # Total Usage Hub, Overview tab
herdr-app do pixel-crew.insights    # Total Usage Hub, Insights tab
```

These two commands are handled by the bottom strip, so keep the strip block (above) somewhere in your layout. The Kanban Board overlay needs no surface at all: run `herdr-app do mod.open --name pixel-crew`, or use the palette entry **Pixel Crew: Kanban Board**.

**Sprite asset pack on its own:** [`assets/`](assets/) is plain PNG sprite sheets and cutouts plus a `manifest.json`, and needs no install. Drop it into any app, site or mod. `./install.sh --assets-only` just prints where it lives.

## Customize

### 1. Map your own stack (30 seconds)

The System Map in the Agent Inspector is read from **`mods/pixel-crew/sysmap.json`**. It ships as a generic full-stack map:

```
COCKPITS       Frontend · Docs
CORE           API · Auth · Database · Queue
RUNTIME & QA   Worker · Tests · Infra
```

Each group becomes one row, and nodes are spaced evenly along it. A node looks like this:

```json
{ "id": "api", "name": "API", "color": "#34d399", "host": "api-server",
  "sub": "Routes · controllers · OpenAPI",
  "match": "\\bapi/|routes?/|controllers?/|openapi",
  "home": "api|backend" }
```

| Field | Meaning |
|---|---|
| `id` | Unique key |
| `name` | Label on the node (keep it short; width is automatic) |
| `color` | Node accent and glow color |
| `host`, `sub` | Tooltip details |
| `match` | Case-insensitive regex. A **tool call or shell command** on the agent's screen that matches marks the node **Touched**. A line that only **mentions** a matching path marks it **Planned**. Ordinary prose never lights a node. |
| `home` | Optional regex matched against the agent's workspace and machine name. That node shows as the agent's home (Planned, or Touched while the agent is editing). |

Edit the file and Herdr hot-reloads the mod. To keep your edits across reinstalls, change `mod/pixel-crew/sysmap.json` in your clone instead.

### 2. Weekly quota % (the rate-limit tee)

Claude subscriptions report weekly usage through Claude Code's `statusLine` input (`rate_limits`). Pixel Crew reads the **first file it finds** from:

```
~/.claude/statusline/rate_limits.json
~/.claude/rate_limits.json
~/.cache/pixel-crew/rate_limits.json
```

To fill it, add a tee to your own statusLine script. The script receives the statusLine JSON on stdin:

```bash
input="$(cat)"
mkdir -p ~/.cache/pixel-crew
printf '%s' "$input" | jq '.rate_limits // empty' > ~/.cache/pixel-crew/rate_limits.json 2>/dev/null || true
# …then print your normal status line
```

If no file exists, the quota shows `—`. It is never estimated.

### 3. Layout

`layout/pixel-crew.json` is a normal Herdr layout with three Pixel Crew blocks:

| Block | `surface` / `variant` | Role |
|---|---|---|
| `pixel-rail` (sidebar) | `sidebar` / `rail-hier` | Mission Control hierarchy |
| `pixel-drawer` (right) | `drawer` / `inspector-v2` | Agent Inspector |
| `pixel-strip` (bottom) | `status` / `kanban-v2` + `usage: true` | Crew strip, Board, Total Usage pill |

All three set `"clean": true`, which means live data only and none of the design-lab chrome (mode toggle, lab switcher). Remove `clean` to get the **LIVE | DEMO** toggle back, for example to try the full demo crew. You can resize, move or drop any of the blocks. Every surface works on its own.

## Architecture

```
mod/pixel-crew/
├── mod.json        palette entries + overlay size
├── main.js         the View: rail, inspector, strip, Kanban, overlays, live polling
├── data.js         crew model: demo crew, live mapping from Herdr agents(), mood + stuck detection
├── ui.js           pixel primitives: animated sprites, mood badges, meters, pills, buttons
├── usage.js        Total Usage Hub: Overview, Insights podium, range-reactive charts
├── sysmap.js       loads sysmap.json, infers Touched / Planned nodes (pure regex, no LLM)
├── sysmap.json     your System Map
├── telemetry.py    read-only usage reader (stdlib only)
└── sprites/        9 × 21 animation frames + 9 cutouts, 7 mood badges, 22 cache rings
```

- **Live agents** come from Herdr's own `agents()`, `terminals()` and `spaces()`. Permission and question are told apart by reading a blocked agent's last screen lines with `hc read`.
- **Stuck detection** is deterministic: an agent counts as stuck if its screen is unchanged for at least 15 minutes with no background task running, or if it shows a stall or retry error (429, 503, timeout) and has been unchanged for at least 2 minutes.
- **Telemetry** (`telemetry.py`) reads Claude Code session logs (`~/.claude/sessions`, `~/.claude/projects`) and Antigravity transcripts (`~/.gemini/antigravity-cli`). It works out context %, cache hit % and token totals per session, then prints a single JSON object to stdout. One poller shares that result with every surface.

## Privacy guarantees

- **100% local.** Nothing leaves your machine. There are no HTTP clients, sockets or analytics in the mod or in `telemetry.py`.
- **Read-only telemetry.** `telemetry.py` uses only the Python standard library and opens files only for reading. Its only subprocesses are `ps` and `lsof`, which it uses to match a terminal's PID to its session log. It runs with `python3 -I -B`, so it writes no bytecode and ignores user site-packages.
- **Zero runtime disk writes.** The mod never writes files. UI preferences (folded rooms, open sections, chart range) live in Herdr's per-mod `localStorage`, and live data stays in memory or `setShared()`.
- **Check-mode safe.** All process calls and timers are skipped while `herdr-app check` loads the mod.
- **Unknown means "—".** Missing numbers are shown as missing. They are never estimated or turned into dollar figures.

## Sprite asset pack

[`assets/`](assets/) contains the original 16-bit sprite sheets, transparent cutouts and a `manifest.json` with cell geometry, frame counts and FPS for every animation. Use them in your own projects; see [`assets/README.md`](assets/README.md).

To regenerate the hero banner (needs Pillow), run `python3 tools/make_hero.py`.

## License

[MIT](LICENSE) © 2026 SheliVas
