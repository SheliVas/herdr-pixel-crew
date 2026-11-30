#!/usr/bin/env python3
"""Regenerate docs/screenshots/hero-banner.png from the mod's own sprites (needs Pillow)."""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, "mod", "pixel-crew", "sprites")
OUT = os.path.join(ROOT, "docs", "screenshots", "hero-banner.png")

CREW = [  # key, label, mood, frame, ring %
    ("opus_cyber", "OPUS", "working", "working_1", 94),
    ("sonnet_4", "SONNET", "permission", "permission_0", 88),
    ("haiku_3", "HAIKU", "done", "done_0", 97),
    ("fable_2", "FABLE", "question", "question_0", 71),
    ("gemini_neon", "NEON", "working", "working_2", 83),
    ("gemini_carbon", "CARBON", "stuck", "stuck_0", 52),
    ("gemini_hydrogen", "HYDROGEN", "stopped", "stopped_0", 66),
    ("grok_a", "GROK", "idle", "idle_0", 79),
    ("opencode", "OPENCODE", "working", "working_3", 58),
]
MOOD = {"working": "#00d8ff", "permission": "#ff9e3b", "question": "#ff4fd8", "done": "#34d399",
        "stuck": "#f43f5e", "stopped": "#a78bfa", "idle": "#64748b"}
BG, PANEL, INK, DIM, GOLD = "#0d1018", "#121726", "#e2e8f0", "#64748b", "#f5c451"
W, H = 1800, 720
CW, CH, GAP = 176, 300, 16


def rgb(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def pixel_text(text, scale, color):
    """Render with the tiny bitmap default font, then upscale nearest-neighbour for a 16-bit look."""
    f = ImageFont.load_default_imagefont() if hasattr(ImageFont, "load_default_imagefont") else ImageFont.load_default()
    l, t, r, b = f.getbbox(text)
    im = Image.new("RGBA", (r - l + 2, b - t + 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((1 - l, 1 - t), text, font=f, fill=rgb(color))
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def font(size):
    for p in ("/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


img = Image.new("RGBA", (W, H), rgb(BG))
d = ImageDraw.Draw(img)
# starfield + pixel floor grid
for i in range(140):
    x, y = (i * 733) % W, (i * 389) % 300
    d.rectangle((x, y, x + 2, y + 2), fill=rgb("#334155", 150 if i % 3 else 255))
for x in range(0, W, 24):
    d.line((x, 600, x, H), fill=rgb("#1b2233"))
for y in range(600, H, 24):
    d.line((0, y, W, y), fill=rgb("#1b2233"))

# title
title = pixel_text("HERDR PIXEL CREW", 9, "#c7d2fe")
shadow = pixel_text("HERDR PIXEL CREW", 9, "#4338ca")
tx = (W - title.width) // 2
img.alpha_composite(shadow, (tx + 9, 48 + 9))
img.alpha_composite(title, (tx, 48))
sub = "9 pixel mascots · 7 moods · Mission Control · Agent Inspector · Total Usage Hub"
sf = font(26)
sw = d.textlength(sub, font=sf)
d.text(((W - sw) / 2, 160), sub, font=sf, fill=rgb(DIM))

# crew cards with glowing RPG portrait frames
x0 = (W - (len(CREW) * CW + (len(CREW) - 1) * GAP)) // 2
y0 = 236
for i, (key, label, mood, frame, ring) in enumerate(CREW):
    x = x0 + i * (CW + GAP)
    col = MOOD[mood]
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).rounded_rectangle((x - 6, y0 - 6, x + CW + 6, y0 + CH + 6), 14, fill=rgb(col, 120))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((x, y0, x + CW, y0 + CH), 10, fill=rgb(PANEL), outline=rgb(col), width=3)
    d.rounded_rectangle((x + 6, y0 + 6, x + CW - 6, y0 + CH - 6), 7, outline=rgb(col, 90), width=1)
    spr = Image.open(os.path.join(SPR, key, f"{frame}.png")).convert("RGBA").resize((160, 160), Image.NEAREST)
    img.alpha_composite(spr, (x + (CW - 160) // 2, y0 + 8))
    badge = Image.open(os.path.join(SPR, "badges", f"{mood}.png")).convert("RGBA")
    img.alpha_composite(badge, (x + CW - badge.width + 10, y0 - 12))
    name = pixel_text(label, 2, INK)
    img.alpha_composite(name, (x + (CW - name.width) // 2, y0 + 172))
    mw = pixel_text(mood.upper(), 2, col)
    img.alpha_composite(mw, (x + (CW - mw.width) // 2, y0 + 196))
    b = 5 * round(ring / 5)
    rimg = Image.open(os.path.join(SPR, "rings", f"ring_{b:02d}.png")).convert("RGBA").resize((52, 52), Image.LANCZOS)
    img.alpha_composite(rimg, (x + 24, y0 + CH - 70))
    pct = pixel_text(f"{ring}%", 2, INK)
    img.alpha_composite(pct, (x + 24 + 26 - pct.width // 2, y0 + CH - 44 - pct.height // 2))
    cw = pixel_text("CACHE", 2, DIM)
    img.alpha_composite(cw, (x + 86, y0 + CH - 52))

# footer pills
d = ImageDraw.Draw(img)
pf = font(22)
pills = [("100% local", "#34d399"), ("stdlib-only telemetry", "#7dd3fc"), ("zero network calls", GOLD), ("MIT", "#c4b5fd")]
widths = [d.textlength(t, font=pf) + 36 for t, _ in pills]
px = (W - sum(widths) - 18 * (len(pills) - 1)) / 2
for (t, c), w in zip(pills, widths):
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(ov).rounded_rectangle((px, 640, px + w, 684), 8, fill=rgb(c, 40), outline=rgb(c, 200), width=2)
    img.alpha_composite(ov)
    d = ImageDraw.Draw(img)
    d.text((px + 18, 650), t, font=pf, fill=rgb(c))
    px += w + 18

img.convert("RGB").save(OUT, optimize=True)
print(OUT, img.size)
