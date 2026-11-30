# Pixel Crew sprite asset pack

These are the original 16-bit pixel mascots used by Herdr Pixel Crew. They are free to reuse under the repo's [MIT license](../LICENSE).

| Path | Contents |
|---|---|
| `sheets/<id>_sheet.png` | Full sprite sheet for each mascot: one animation per row, frames left to right, all cells the same size |
| `cutouts/<id>.png` | Tightly cropped transparent cutout (the static portrait) |
| `manifest.json` | Cell size, rows, frame counts, FPS and loop flags per animation, and sprite bounds and foot line per character |
| `preview.png` | Contact sheet showing every animation row for every mascot |

## Characters

| id | Name | id | Name |
|---|---|---|---|
| `opus_cyber` | Opus | `gemini_neon` | Gemini Neon |
| `sonnet_4` | Sonnet | `gemini_carbon` | Gemini Carbon |
| `haiku_3` | Haiku | `gemini_hydrogen` | Gemini Hydrogen |
| `fable_2` | Fable | `grok_a` | Grok |
| `opencode` | OpenCode | | |

## Animations

Every character has these animations: `working` (4 frames), `blink` (1), `permission` (2), `question` (2), `idle` (4), `stuck` (4), `done` (2) and `stopped` (2). The FPS for each is listed in `manifest.json`. The *blink* frame is a closed-eye copy of `working_0`. Show it in place of the working frame for about 140 ms roughly every 3.2 s.

## Usage tips

- All coordinates are in native pixels. Scale by **integer factors with nearest-neighbour filtering** (`image-rendering: pixelated` in CSS, `Image.NEAREST` in Pillow).
- Align characters on `foot_y` so they all stand on the same floor line.
- The Herdr mod ships pre-sliced, 4× upscaled frames in `mod/pixel-crew/sprites/<id>/<anim>_<n>.png`, which you can use directly.
