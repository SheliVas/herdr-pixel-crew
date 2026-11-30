# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [1.1.1] - 2026-12-01

### Changed
- **Top Tab Bar redesign ("Linear x Pixel")**: a minimalist, flat tab bar with a 16px head-only mascot icon, a single 6px status dot (working, permission, question or stuck; done and idle stay silent), and zero underlines. Blocked tabs tint their label instead of drawing badges.
- **Boilerplate-stripped titles**: auto tab titles lose `Read AGENTS.md, .agents/...` openers, slash commands and filler such as `Can you`, `Please`, `I want to`, `Help me`, `Act as` and a leading `my`, then cap at about 22 characters on a word boundary. Names you set are only word-trimmed. `telemetry.py` and `data.js` share the same rules.
- **Crisp hover tooltips**: 2-3 short lines (title, `model · ctx% · mood`, and the active step such as `4/6 · Edit orders.ts`), each capped at 44 characters. The raw prompt is available as `title_raw` from `telemetry.py`.

### Added
- `sprites/heads/`: 9 cropped 16px head icons, one per mascot, used by the Top Tab Bar.

## [1.1.0] - 2026-12-01

### Added
- **Pixel Crew Top Tab Bar** (`surface: "topbar"`): replaces Herdr's `tabs` block with mascot and mood-badge tabs, mood-colored underlines, rich hover tooltips (model, context %, session title, current task, folder), double-click rename, drag to reorder, right-click menu, scroll-wheel switching, and Files and Changes buttons that remember their state per workspace. The shipped `pixel-crew` layout now uses it.
- **Smart auto-readable titles**: tabs with names that say nothing (`2`, `tab 5`, `t41 · folder`, or just the workspace folder) show the session's own title. The title is Claude Code's custom or AI title, or the first real prompt, cleaned up and trimmed to 32 characters. Names you set are never replaced.
- `telemetry.py` now reports a cleaned `title` for each Claude Code and Antigravity session (still stdlib-only and read-only).
- Polling surfaces share their permission, question and stuck classification, so the topbar shows the same moods without reading screens itself.
- `docs/media/`: an animated crest, 9 animated mascot GIFs, a 7-moods guide and a cockpit schematic, all generated from the sprite pack by `tools/make_media.py`.

### Changed
- README rebuilt around the new visuals: quick-jump navigation, an animated 3x3 crew table, the 3-rule `STUCK` detector, a cockpit tour, collapsible mix-and-match snippets (now including the topbar), and the usage-truth rules.

### Fixed
- Removing `"clean": true` from a block in the shipped `pixel-crew` layout now really brings back the **LIVE | DEMO** toggle. Clean mode used to be forced by the layout name.
- Docs images: mood badges no longer double up with the mood mark baked into each sprite, pixel labels have even kerning, and the mood portraits share one whole-number scale with nothing clipped.

### Removed
- `docs/screenshots/mascot-roster.png`, which duplicated `assets/preview.png`.

## [1.0.0] - 2026-11-30

### Added
- `pixel-crew` Herdr mod with 9 animated 16-bit mascots (Claude Opus, Sonnet, Haiku and Fable; Gemini Carbon, Neon and Hydrogen; Grok; OpenCode). Includes 198 mascot frames, 7 mood badges and 22 cache ring gauges.
- 7 moods (`working`, `permission`, `question`, `stuck`, `stopped`, `done`, `idle`), each with a glowing RPG portrait frame and a pixel corner badge.
- Mission Control rail: a Machine › Workspace › Agent hierarchy drawn as themed pixel rooms.
- Agent Inspector with a mission card, Running Tasks, per-session Usage, and a customizable System Map read from `sysmap.json`.
- Kanban Board overlay with compact cards and an *Expand all* mode.
- Total Usage Hub with an Overview tab (provider cards, cache ring meters, weekly quota) and an Insights tab (competition podium, cache-health findings, range-reactive Hourly, Daily and Weekly charts).
- `telemetry.py`: a read-only, stdlib-only reader for Claude Code session logs and Antigravity transcripts, plus an optional `statusLine` `rate_limits` tee.
- `pixel-crew` layout (`"clean": true`), `install.sh` / `uninstall.sh` with automatic backups.
- Zero-risk trial: the mod installs as its own `pixel-crew` layout, with a **Pixel Crew: Revert to main layout** palette entry for a one-command revert.
- `install.sh --mod-only` (mod without the layout) and `--assets-only` (prints where the sprite pack lives), plus README mix-and-match snippets for each surface.
- Reusable 16-bit sprite asset pack (`assets/`) with sheets, cutouts and a `manifest.json` describing every animation.
