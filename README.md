<p align="center">
  <img src="docs/media/crest.gif" alt="Opus, Gemini Neon and OpenCode pixel mascots working side by side" width="302">
</p>

<h1 align="center">Herdr Pixel Crew</h1>

<p align="center">
  <b>A 16-bit mission control for your AI coding agents, built as a Herdr Desktop layout.</b><br>
  Every agent gets a mascot, a mood and a glowing frame. Context, cache hit rate and weekly quota sit one glance away, with no network calls and no invented dollar figures.
</p>

<p align="center">
  <img alt="Herdr layout" src="https://img.shields.io/badge/Herdr-layout-a78bfa?style=flat-square">
  <img alt="9 animated mascots" src="https://img.shields.io/badge/mascots-9%20animated-00d8ff?style=flat-square">
  <img alt="7 live moods" src="https://img.shields.io/badge/moods-7%20live-ff4fd8?style=flat-square">
  <img alt="100% local" src="https://img.shields.io/badge/100%25-local-34d399?style=flat-square">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-c4b5fd?style=flat-square">
  <img alt="version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-f5c451?style=flat-square">
</p>

<p align="center">
  <a href="#try-without-risk">Try Safely</a> ·
  <a href="#ask-your-coding-agent">Ask Your Agent</a> ·
  <a href="#meet-the-crew">Meet the Crew</a> ·
  <a href="#7-live-moods-and-glowing-rpg-frames">7 Moods</a> ·
  <a href="#cockpit-tour">Cockpit Tour</a> ·
  <a href="#use-only-the-parts-you-want">Mix &amp; Match</a> ·
  <a href="#total-usage-hub-and-insights-podium">Usage Hub</a> ·
  <a href="#customize-your-system-map">Customize</a> ·
  <a href="#privacy-and-architecture">Privacy</a>
</p>

<p align="center">
  <img src="docs/screenshots/hero-banner.png" alt="Nine pixel mascots in glowing status frames, each with a mood and a cache-hit ring" width="100%"><br>
  <sub>The whole crew in demo mode: one mascot per agent family, each in its current mood.</sub>
</p>

---

- **See every agent at once.** A top tab bar, a Mission Control rail, an Agent Inspector and a Kanban strip all show who is working, who needs you and who is stuck.
- **Readable tab names automatically.** Tabs called `2`, `tab 5` or just the folder name pick up the agent's session title instead. Names you set yourself always win.
- **Honest usage numbers.** Subscriptions show tokens, cache hit % and weekly quota %. Dollars appear only for pay-as-you-go keys that report real spend.
- **Installs next to your setup, not over it.** Pixel Crew is its own `pixel-crew` layout. Your `main` layout, your other mods and your terminals are never modified.
- **Nothing leaves your machine.** No HTTP clients, no sockets, no analytics, and a stdlib-only Python reader that opens files read-only.

## Try without risk

> [!TIP]
> **1-command trial, 1-command revert.** Pixel Crew installs as a separate layout, so trying it can't break anything you already use.

```bash
git clone https://github.com/SheliVas/herdr-pixel-crew.git && cd herdr-pixel-crew && ./install.sh && herdr-app do layout.switch --name pixel-crew
```

Go back anytime:

```bash
herdr-app do layout.switch --name main
```

Or press `⌘⇧P` and pick **Pixel Crew: Revert to main layout**. To remove everything, run `./uninstall.sh`: it switches you back to `main` if needed, then deletes the mod and the layout. Backups of anything it replaced stay in `~/.cache/pixel-crew-backups/`.

Requirements: Herdr Desktop (`herdr-app`) on macOS, plus `python3` (standard library only) for live telemetry.

## Ask your coding agent

Paste this into Claude Code, Gemini, OpenCode or any agent with shell access:

```text
Install the Herdr Pixel Crew layout from https://github.com/SheliVas/herdr-pixel-crew as its own "pixel-crew" layout
without changing my main layout or other mods, switch to it, and tell me the one command to revert.
```

## Meet the crew

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/media/crew-opus.gif" alt="Opus mascot animation" width="120" height="120"><br>
      <b>Opus</b><br><sub>Claude · cyan cyber-tech</sub><br><sub><i>sparks fly off a soldering pen</i></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/media/crew-sonnet.gif" alt="Sonnet mascot animation" width="120" height="120"><br>
      <b>Sonnet</b><br><sub>Claude · amber leather aviator</sub><br><sub><i>scribbles on a flight clipboard</i></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/media/crew-haiku.gif" alt="Haiku mascot animation" width="120" height="120"><br>
      <b>Haiku</b><br><sub>Claude · lime wind-scout</sub><br><sub><i>the fastest loop in the crew</i></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/media/crew-fable.gif" alt="Fable mascot animation" width="120" height="120"><br>
      <b>Fable</b><br><sub>Claude · violet elder sage</sub><br><sub><i>a lantern staff flickers over an open book</i></sub>
    </td>
    <td align="center">
      <img src="docs/media/crew-neon.gif" alt="Gemini Neon mascot animation" width="120" height="120"><br>
      <b>Gemini Neon</b><br><sub>Gemini · neon star wisp</sub><br><sub><i>twinkling stars orbit the hood</i></sub>
    </td>
    <td align="center">
      <img src="docs/media/crew-carbon.gif" alt="Gemini Carbon mascot animation" width="120" height="120"><br>
      <b>Gemini Carbon</b><br><sub>Gemini · charcoal star wisp</sub><br><sub><i>violet sparks pulse overhead</i></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/media/crew-hydrogen.gif" alt="Gemini Hydrogen mascot animation" width="120" height="120"><br>
      <b>Gemini Hydrogen</b><br><sub>Gemini · ice-white star wisp</sub><br><sub><i>a gentle frosty hover</i></sub>
    </td>
    <td align="center">
      <img src="docs/media/crew-grok.gif" alt="Grok mascot animation" width="120" height="120"><br>
      <b>Grok</b><br><sub>Grok · black-hole cosmic imp</sub><br><sub><i>an accretion ring spins in rainbow</i></sub>
    </td>
    <td align="center">
      <img src="docs/media/crew-opencode.gif" alt="OpenCode mascot animation" width="120" height="120"><br>
      <b>OpenCode</b><br><sub>OpenCode / BYOK · mint terminal-cat</sub><br><sub><i>types on a glowing keyboard base</i></sub>
    </td>
  </tr>
</table>

Each mascot has 21 hand-sliced frames covering all 7 moods plus a blink. The mod picks the mascot from the agent's real model (from its launch arguments or session log), so a Sonnet tab shows Sonnet, not a generic icon.

## 7 live moods and glowing RPG frames

<p align="center">
  <img src="docs/media/moods-strip.png" alt="The seven moods: Working, Permission, Question, Stuck, Done, Stopped and Idle, each with its frame color and badge" width="100%">
</p>

Permission prompts and open questions are always told apart: when Herdr reports an agent as blocked, Pixel Crew reads its last 14 screen lines in memory and classifies them. **Stuck** is the mood most tools get wrong, so it only fires on hard evidence:

| Rule | What it checks | Why it avoids false alarms |
|---|---|---|
| 1. Background-task immunity | A running sub-agent, an in-flight tool, or a session log written in the last 15 min | Long builds and test runs never count as stuck |
| 2. Frozen screen | The agent is *working* but its screen hasn't changed for 15 min | Any change to the screen resets the clock |
| 3. Stall or retry error | `429`, `503`, timeout or retry text in the last 15 lines **and** no change for 2 min | One transient error that recovers stays *working* |

Detection is plain code, with no LLM involved, and runs only for agents that are currently *working*.

## Cockpit tour

<p align="center">
  <img src="docs/media/cockpit-architecture.png" alt="Schematic of the five Pixel Crew surfaces around your terminals" width="100%">
</p>

| # | Surface | What you get |
|---|---|---|
| 1 | **Top Tab Bar** *(new in 1.1)* | Each tab shows its agent's mascot and mood badge, with an underline in the mood color. Auto-named tabs get a readable session title. Hover for model, context %, session title, current task and folder. Double-click to rename, drag to reorder, right-click for the tab menu, scroll to switch. The Files and Changes buttons remember their state per workspace. |
| 2 | **Mission Control Rail** | Machine › Workspace › Agent, drawn as pixel rooms: a studio desk for your Mac, blinking racks for servers, a forge for dev boxes and a portal for cloud VMs. Rooms fold. |
| 3 | **Agent Inspector** | A mission card (model, effort, skills, current tool, progress chain), the agent's **Running Tasks**, per-session **Usage**, and a **System Map** that lights up the parts of your stack the agent is touching. |
| 4 | **Kanban Strip + Total Usage Pill** | Live crew counters by mood, a Kanban Board button, and a pill with today's tokens, cache % and weekly quota. |
| 5 | **Overlay screens** | An expandable **Kanban Board** (compact cards, or *Expand all*) and the **Total Usage Hub** with its **Insights** podium. |

**How smart titles work.** A tab keeps its name unless the name says nothing: digits only, `tab N`, a terminal id such as `t41 · my-folder`, or just the workspace folder. In those cases Pixel Crew uses the session's own title: Claude Code's custom or AI title if it exists, otherwise the first real prompt, with tags and slash commands removed and trimmed to 32 characters. Names you set yourself are never replaced.

## Use only the parts you want

Every surface works on its own. Install just the mod, then paste the blocks you want into any layout in `~/.config/herdr-app/layouts/`. Herdr hot-reloads on save.

```bash
./install.sh --mod-only     # copies mods/pixel-crew only; no layout is added
```

<details>
<summary><b>Top Tab Bar</b>: replace your <code>tabs</code> block</summary>

```json
{
  "id": "tabs", "type": "block", "size": { "px": 42 }, "window_drag": true,
  "content": { "mod": "pixel-crew", "props": { "surface": "topbar", "clean": true } }
}
```

Keep `"window_drag": true` so the empty part of the bar still drags the window. The topbar reads blocked and stuck moods from the rail, inspector or strip when one of them is in the layout. On its own it falls back to Herdr's working, done and blocked states.
</details>

<details>
<summary><b>Mission Control Rail</b>: Machine › Workspace › Agent rooms</summary>

```json
{
  "id": "pixel-rail", "type": "block", "size": { "px": 296 }, "min": 140,
  "content": { "mod": "pixel-crew", "props": { "surface": "sidebar", "variant": "rail-hier", "clean": true } }
}
```
</details>

<details>
<summary><b>Agent Inspector</b>: mission card, Running Tasks, Usage, System Map</summary>

```json
{
  "id": "pixel-inspector", "type": "block", "size": { "px": 360 }, "min": 300, "max": 640,
  "content": { "mod": "pixel-crew", "props": { "surface": "drawer", "variant": "inspector-v2", "clean": true } }
}
```
</details>

<details>
<summary><b>Kanban Strip + Total Usage Pill</b>: crew counters, Board button, usage pill</summary>

```json
{
  "id": "pixel-strip", "type": "block", "size": { "px": 32 },
  "content": { "mod": "pixel-crew", "props": { "surface": "status", "variant": "kanban-v2", "usage": true, "clean": true } }
}
```
</details>

<details>
<summary><b>Usage Hub, Insights and Kanban Board on demand</b>: commands only</summary>

```bash
herdr-app do pixel-crew.usage             # Total Usage Hub, Overview tab
herdr-app do pixel-crew.insights          # Total Usage Hub, Insights tab
herdr-app do mod.open --name pixel-crew   # Kanban Board overlay
```

The two usage commands are handled by the strip, so keep the strip block somewhere in your layout. The Kanban Board needs no block. Bind any of them in `keys.json`, for example `"alt-u": "pixel-crew:usage"`.
</details>

<details>
<summary><b>Sprite asset pack only</b>: no install at all</summary>

[`assets/`](assets/) holds the original sprite sheets, transparent cutouts and a `manifest.json` with cell geometry, frame counts and FPS for every animation. Drop it into any app, site or game. `./install.sh --assets-only` just prints where it lives. See [`assets/README.md`](assets/README.md).
</details>

## Total Usage Hub and Insights podium

Open it from the strip's usage pill, the palette (**Pixel Crew: Total Usage** or **Pixel Crew: Usage Insights**) or `herdr-app do pixel-crew.usage`.

- **Honest by design.** Subscriptions show **tokens · cache hit % · weekly quota %**, never estimated API dollars. Real `$` appears only for BYOK or pay-as-you-go pipes that report it, and Grok is counted in runs. Anything unknown shows as `—`.
- **Overview tab.** One card per provider (Claude, Fable, Gemini, BYOK) with circular cache-hit meters drawn from 22 pre-baked pixel rings, plus the 7-day weekly quota.
- **Insights tab.** A competition podium for your busiest models and workspaces, cache-health findings, and Hourly, Daily and Weekly charts that follow the range you pick (Today, 7 days, 30 days).

**Weekly quota %** comes from Claude Code's `statusLine` input. Add a tee to your own statusLine script:

```bash
input="$(cat)"
mkdir -p ~/.cache/pixel-crew
printf '%s' "$input" | jq '.rate_limits // empty' > ~/.cache/pixel-crew/rate_limits.json 2>/dev/null || true
# ...then print your normal status line
```

Pixel Crew reads the first file it finds from `~/.claude/statusline/rate_limits.json`, `~/.claude/rate_limits.json` and `~/.cache/pixel-crew/rate_limits.json`. If none exists, the quota shows `—`.

## Customize your System Map

The Inspector's System Map is read from **`mods/pixel-crew/sysmap.json`** and ships as a generic full-stack map:

```
COCKPITS       Frontend · Docs
CORE           API · Auth · Database · Queue
RUNTIME & QA   Worker · Tests · Infra
```

Each group is one row, and nodes are spaced evenly along it:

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
| `match` | Case-insensitive regex. A **tool call or shell command** that matches marks the node **Touched**. A line that only **mentions** a matching path marks it **Planned**. Ordinary prose never lights a node. |
| `home` | Optional regex matched against the agent's workspace and machine name. That node shows as the agent's home. |

Herdr hot-reloads the mod when you save. To keep your edits across reinstalls, edit `mod/pixel-crew/sysmap.json` in your clone.

The shipped `layout/pixel-crew.json` wires all four blocks: `tabs` (`topbar`), `pixel-rail` (`sidebar` / `rail-hier`), `pixel-drawer` (`drawer` / `inspector-v2`) and `pixel-strip` (`status` / `kanban-v2` + `usage`). All of them set `"clean": true`, which means live data only. Remove `clean` from a block to get the **LIVE | DEMO** toggle back and explore the full demo crew.

## Privacy and architecture

- **100% local.** No HTTP clients, sockets or analytics anywhere in the mod or in `telemetry.py`.
- **Stdlib-only, read-only telemetry.** `telemetry.py` uses only the Python standard library, opens files only for reading, and runs as `python3 -I -B`, so it writes no bytecode and ignores user site-packages. Its only subprocesses are `ps` and `lsof`, used to match a terminal to its session log. It reads Claude Code session logs (`~/.claude/sessions`, `~/.claude/projects`) and Antigravity transcripts.
- **Zero runtime disk writes.** The mod never writes files. UI preferences (folded rooms, open sections, chart range, panel per workspace) live in Herdr's per-mod `localStorage`. Live data stays in memory or Herdr's `setShared()`.
- **Session titles stay on screen.** Readable tab titles are derived locally from your own session logs and only displayed. They are never stored or sent anywhere.
- **Check-mode safe.** Every process call and timer is skipped while `herdr-app check` loads the mod.

```
mod/pixel-crew/
├── mod.json        palette entries + overlay size
├── main.js         the View: topbar, rail, inspector, strip, Kanban, overlays, live polling
├── data.js         crew model: demo crew, live mapping, smart titles, mood + stuck detection
├── ui.js           pixel primitives: animated sprites, mood badges, meters, pills, buttons
├── usage.js        Total Usage Hub: Overview, Insights podium, range-reactive charts
├── sysmap.js       loads sysmap.json, infers Touched / Planned nodes (pure regex, no LLM)
├── sysmap.json     your System Map
├── telemetry.py    read-only usage + session-title reader (stdlib only)
└── sprites/        9 × 21 animation frames + 9 cutouts, 7 mood badges, 22 cache rings
```

One poller runs `telemetry.py` and shares its result with every surface, so adding more surfaces doesn't add more polling.

Every image in this README is generated from the sprite pack. To rebuild them (needs Pillow), run `python3 tools/make_media.py` for `docs/media/` and `python3 tools/make_hero.py` for the hero banner.

## License

[MIT](LICENSE) © 2026 SheliVas
