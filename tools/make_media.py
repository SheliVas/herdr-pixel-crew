#!/usr/bin/env python3
"""Regenerate docs/media/ (crest, crew GIFs, moods strip, cockpit schematic) from the sprite pack.

Needs Pillow. Every sprite comes from assets/sheets/ at native resolution and is scaled by whole
numbers with nearest-neighbour, so the pixel art stays sharp. All text in the images is generic
demo copy: no terminal output, paths or machine names are ever read.

    python3 tools/make_media.py
"""
import json
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from pixelfont import pixel_text

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
SPR = os.path.join(ROOT, "mod", "pixel-crew", "sprites")
OUT = os.path.join(ROOT, "docs", "media")
MANIFEST = json.load(open(os.path.join(ASSETS, "manifest.json")))
CHARS = {c["id"]: c for c in MANIFEST["characters"]}

MOODS = [  # key, label, color, meaning, mascot shown
    ("working", "WORKING", "#00d8ff", "Tools running, output flowing", "opus_cyber"),
    ("permission", "PERMISSION", "#ff9e3b", "Waiting for you to approve a tool", "sonnet_4"),
    ("question", "QUESTION", "#ff4fd8", "Asked you something, needs a reply", "fable_2"),
    ("stuck", "STUCK", "#f43f5e", "No progress in 15 min, or stalled", "gemini_carbon"),
    ("done", "DONE", "#34d399", "Finished, ready for your review", "haiku_3"),
    ("stopped", "STOPPED", "#a78bfa", "Process exited or terminal closed", "gemini_hydrogen"),
    ("idle", "IDLE", "#64748b", "Session open, nothing to do", "grok_a"),
]
MOOD_COLOR = {k: c for k, _, c, _, _ in MOODS}
CREW_FILES = {  # output name -> sprite id
    "opus": "opus_cyber", "sonnet": "sonnet_4", "haiku": "haiku_3", "fable": "fable_2",
    "neon": "gemini_neon", "carbon": "gemini_carbon", "hydrogen": "gemini_hydrogen",
    "grok": "grok_a", "opencode": "opencode",
}
ACCENT_OF = {  # model accent for the avatar tile borders
    "opus_cyber": "#22d3ee", "sonnet_4": "#f59e0b", "haiku_3": "#a3e635", "fable_2": "#a78bfa",
    "gemini_neon": "#818cf8", "gemini_carbon": "#94a3b8", "gemini_hydrogen": "#7dd3fc",
    "grok_a": "#f472b6", "opencode": "#34d399",
}
TILE_BG, TILE_LINE = "#0f1320", "#2d2850"
BG, STAGE, PANEL, PANEL2, LINE = "#0b0d14", "#0d1018", "#121726", "#171d2c", "#262d40"
INK, MUTED, DIM, GOLD, ACCENT = "#e2e8f0", "#94a3b8", "#5b6478", "#f5c451", "#8b7cf6"


# ---------------------------------------------------------------- helpers
def rgb(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def _font(paths, size):
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    return ImageFont.load_default(size)


def sans(size, bold=False):
    paths = ["/System/Library/Fonts/HelveticaNeue.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    if bold:
        paths = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] + paths
    return _font(paths, size)


def mono(size):
    return _font(["/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"], size)


def paste_pixel(img, text, scale, color, xy, anchor="lt"):
    t = pixel_text(text, scale, color)
    x, y = xy
    if anchor[0] == "m":
        x -= t.width // 2
    elif anchor[0] == "r":
        x -= t.width
    if anchor[1] == "m":
        y -= t.height // 2
    img.alpha_composite(t, (int(x), int(y)))
    return t.width


def frame(cid, anim, i):
    """Native-resolution frame `i` of animation `anim` from the character's sheet."""
    c = CHARS[cid]
    sheet = Image.open(os.path.join(ASSETS, c["sheet"])).convert("RGBA")
    row = c["animations"][anim]["row"]
    cw, ch = c["cell_w"], c["cell_h"]
    return sheet.crop((i * cw, row * ch, (i + 1) * cw, (row + 1) * ch))


HEADROOM = 15  # native px above the head where each mood's speech-bubble mark is baked in


def body(cid, anim, i=0):
    """Frame without the baked mood mark (same crop as the mod's ui.js), trimmed to its ink."""
    f = frame(cid, anim, i)
    f = f.crop((0, HEADROOM, f.width, f.height))
    return f.crop(f.getbbox())


def frames(cid, anim):
    return [frame(cid, anim, i) for i in range(CHARS[cid]["animations"][anim]["frames"])]


def union_bbox(ims):
    bs = [im.getbbox() for im in ims if im.getbbox()]
    return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))


def up(im, s):
    return im.resize((im.width * s, im.height * s), Image.NEAREST)


def hard_alpha(im):
    """GIF transparency is 1-bit: snap alpha so edges stay crisp on light and dark backgrounds."""
    a = im.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
    im = im.copy()
    im.putalpha(a)
    return im


def glow(img, box, color, radius=12, alpha=110, blur=12):
    g = Image.new("RGBA", img.size, (0, 0, 0, 0))
    x0, y0, x1, y1 = box
    ImageDraw.Draw(g).rounded_rectangle((x0 - 4, y0 - 4, x1 + 4, y1 + 4), radius, fill=rgb(color, alpha))
    img.alpha_composite(g.filter(ImageFilter.GaussianBlur(blur)))


def stage(w, h, radius=18, fill=STAGE):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius, fill=rgb(fill), outline=rgb(LINE), width=1)
    # faint pixel grid, like the in-app canvas
    grid = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, w, 24):
        gd.line((x, 0, x, h), fill=rgb("#ffffff", 6))
    for y in range(0, h, 24):
        gd.line((0, y, w, y), fill=rgb("#ffffff", 6))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((1, 1, w - 2, h - 2), radius, fill=255)
    img.paste(Image.alpha_composite(img, grid), (0, 0), mask)
    return img


def save_gif(path, ims, ms=200):
    """One shared palette for every frame (no dithering, so pixels stay flat), index 0 = transparent,
    disposal 2, infinite loop."""
    ims = [hard_alpha(im) for im in ims]
    w, h = ims[0].size
    opaque = [(r, g, b) for im in ims for r, g, b, a in im.getdata() if a]
    sheet = Image.new("RGB", (len(opaque), 1))
    sheet.putdata(opaque)
    n = min(255, len(set(opaque)))
    palimg = sheet.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = palimg.getpalette()[: n * 3]
    full = Image.new("P", (1, 1))
    full.putpalette([255, 0, 255] + pal + [0] * (768 - 3 - len(pal)))
    out = []
    for im in ims:
        q = im.convert("RGB").quantize(palette=palimg, dither=Image.Dither.NONE)
        alpha = im.getchannel("A").getdata()
        p = Image.new("P", (w, h), 0)
        p.putpalette(full.getpalette())
        p.putdata([i + 1 if a else 0 for i, a in zip(q.getdata(), alpha)])
        out.append(p)
    out[0].save(path, save_all=True, append_images=out[1:], duration=ms, loop=0, disposal=2,
                transparency=0, optimize=False)


def sprite_strip(cid, anim, scale):
    fr = frames(cid, anim)
    b = union_bbox(fr)
    return [up(f.crop(b), scale) for f in fr]


# ---------------------------------------------------------------- crew GIFs
def mix(a, b, t):
    """Blend two hex colours (GIF has no partial alpha, so borders are pre-mixed)."""
    ca, cb = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(round(ca[k] * (1 - t) + cb[k] * t) for k in range(3))


def crew_gifs():
    """Each mascot on a dark rounded avatar tile with a 2-px accent border: readable on light and dark."""
    S, SCALE, PAD = 132, 2, 8
    for name, cid in CREW_FILES.items():
        fr = sprite_strip(cid, "working", SCALE)
        border = mix(TILE_LINE, ACCENT_OF[cid], 0.55)
        out = []
        for f in fr:
            canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
            ImageDraw.Draw(canvas).rounded_rectangle((0, 0, S - 1, S - 1), 18, fill=rgb(TILE_BG), outline=rgb(border), width=2)
            assert f.width <= S - 2 * PAD and f.height <= S - 2 * PAD, (name, f.size)
            canvas.alpha_composite(f, ((S - f.width) // 2, S - PAD - f.height))
            out.append(canvas)
        save_gif(os.path.join(OUT, f"crew-{name}.gif"), out, 200)


def crest():
    """Opus, Gemini Neon and OpenCode working side by side on a dark rounded pill stage."""
    crew = ["opus_cyber", "gemini_neon", "opencode"]
    strips = [sprite_strip(c, "working", 2) for c in crew]
    gap, padx, pady = 14, 22, 10
    w = sum(s[0].width for s in strips) + gap * (len(strips) - 1) + padx * 2
    h = max(s[0].height for s in strips) + pady * 2
    out = []
    for i in range(4):
        canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(canvas).rounded_rectangle((0, 0, w - 1, h - 1), h // 2 - 8, fill=rgb(TILE_BG), outline=rgb(TILE_LINE), width=2)
        x = padx
        for s in strips:
            f = s[i % len(s)]
            canvas.alpha_composite(f, (x, h - pady - f.height))
            x += f.width + gap
        out.append(canvas)
    save_gif(os.path.join(OUT, "crest.gif"), out, 200)


# ---------------------------------------------------------------- moods strip
def wrap(text, font, width, draw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + [cur]


def portrait(img, box, cid, anim, color, badge, fidx=0, scale=2):
    """Glowing RPG portrait frame: mascot (mark cropped) at a whole-number scale, 8-px margin,
    centred and bottom-aligned, with the mood badge on the corner."""
    x0, y0, x1, y1 = box
    glow(img, box, color, radius=14, alpha=120, blur=10)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, 10, fill=rgb("#0f1320"), outline=rgb(color), width=3)
    d.rounded_rectangle((x0 + 5, y0 + 5, x1 - 5, y1 - 5), 7, outline=rgb(color, 70), width=1)
    f = up(body(cid, anim, fidx), scale)
    m = 8
    assert f.width <= x1 - x0 - 2 * m and f.height <= y1 - y0 - 2 * m, (cid, anim, f.size, box)
    img.alpha_composite(f, (x0 + (x1 - x0 - f.width) // 2, y1 - m - f.height))
    if badge:
        b = Image.open(os.path.join(SPR, "badges", f"{badge}.png")).convert("RGBA")
        b = b.resize((b.width * 3 // 4, b.height * 3 // 4), Image.NEAREST)
        img.alpha_composite(b, (x1 - b.width + 10, y0 - 12))


def moods_strip():
    W, H = 1200, 314
    img = stage(W, H)
    d = ImageDraw.Draw(img)
    paste_pixel(img, "7 LIVE MOODS", 2, GOLD, (24, 18))
    d.text((190, 19), "each agent gets a glowing portrait frame and a pixel corner badge",
           font=sans(14), fill=rgb(MUTED))
    n, m, gap = len(MOODS), 22, 12
    cw = (W - 2 * m - gap * (n - 1)) // n
    top = 54
    body, hexf = sans(13), mono(12)
    for i, (key, label, col, meaning, cid) in enumerate(MOODS):
        x = m + i * (cw + gap)
        d.rounded_rectangle((x, top, x + cw, H - 18), 12, fill=rgb(PANEL), outline=rgb(LINE), width=1)
        pw, ph = 130, 118
        px = x + (cw - pw) // 2
        portrait(img, (px, top + 18, px + pw, top + 18 + ph), cid, key, col, key)
        d = ImageDraw.Draw(img)
        paste_pixel(img, label, 2, col, (x + cw // 2, top + 150), "mt")
        d.text((x + cw // 2, top + 178), col.upper(), font=hexf, fill=rgb(DIM), anchor="mt")
        for j, line in enumerate(wrap(meaning, body, cw - 18, d)):
            d.text((x + cw // 2, top + 198 + j * 17), line, font=body, fill=rgb("#cbd5e1"), anchor="mt")
    img.save(os.path.join(OUT, "moods-strip.png"), optimize=True)


# ---------------------------------------------------------------- cockpit schematic
def head(cid, size, anim="working"):
    """Upper-body crop of a native frame, scaled 1x into a size x size tile."""
    f = body(cid, anim)
    s = max(1, size // max(f.width, 1)) if f.width < size // 2 else 1
    f = up(f, s)
    w = min(f.width, size)
    return f.crop(((f.width - w) // 2, 0, (f.width - w) // 2 + w, min(f.height, size)))


def callout(img, n, xy):
    d = ImageDraw.Draw(img)
    x, y = xy
    glow(img, (x - 11, y - 11, x + 11, y + 11), GOLD, radius=11, alpha=90, blur=6)
    d.ellipse((x - 11, y - 11, x + 11, y + 11), fill=rgb(GOLD), outline=rgb("#0b0d14"), width=2)
    paste_pixel(img, str(n), 2, "#1a1405", (x + 1, y), "mm")


def bar(d, box, frac, color, bg="#222a3d"):
    x0, y0, x1, y1 = box
    d.rounded_rectangle(box, (y1 - y0) // 2, fill=rgb(bg))
    if frac > 0:
        d.rounded_rectangle((x0, y0, x0 + max(y1 - y0, int((x1 - x0) * frac)), y1), (y1 - y0) // 2, fill=rgb(color))


def ring(img, pct, size, xy):
    k = max(0, min(100, int(round(pct / 5.0) * 5)))
    r = Image.open(os.path.join(SPR, "rings", f"ring_{k:02d}.png")).convert("RGBA")
    r = r.resize((size, size), Image.NEAREST)
    img.alpha_composite(r, xy)


def room(img, box, kind, label, crew):
    x0, y0, x1, y1 = box
    d = ImageDraw.Draw(img)
    pal = {"mac": ("#17122b", ("#2a2145", "#231b3a"), "#a78bfa"),
           "server": ("#0b1d18", ("#12352b", "#0f2c24"), "#34d399"),
           "forge": ("#1e1508", ("#3a2a12", "#30230f"), "#fbbf24")}[kind]
    wall, floor, accent = pal
    d.rounded_rectangle(box, 6, fill=rgb(wall), outline=rgb(accent, 120), width=1)
    fy = y1 - 18
    for k, xx in enumerate(range(x0 + 1, x1 - 1, 8)):
        for j, yy in enumerate(range(fy, y1 - 1, 8)):
            d.rectangle((xx, yy, min(xx + 7, x1 - 2), min(yy + 7, y1 - 2)), fill=rgb(floor[(k + j) % 2]))
    # props on the right wall
    if kind == "server":
        for r in range(2):
            rx = x1 - 22 - r * 14
            d.rectangle((rx, y0 + 18, rx + 10, fy), fill=rgb("#0f2a22"), outline=rgb("#1f5a47"))
            for yy in range(y0 + 22, fy - 2, 5):
                d.rectangle((rx + 2, yy, rx + 3, yy + 1), fill=rgb("#34d399" if (yy // 5 + r) % 3 else "#fbbf24"))
    elif kind == "forge":
        d.rectangle((x1 - 34, fy - 16, x1 - 8, fy), fill=rgb("#3b2410"), outline=rgb("#7c4a14"))
        d.rectangle((x1 - 28, fy - 12, x1 - 14, fy - 5), fill=rgb("#fb923c"))
        glow(img, (x1 - 30, fy - 14, x1 - 12, fy - 3), "#fb923c", 4, 120, 5)
    else:
        d = ImageDraw.Draw(img)
        d.rectangle((x1 - 44, fy - 14, x1 - 8, fy - 11), fill=rgb("#4c3d7a"))
        d.rectangle((x1 - 36, fy - 30, x1 - 16, fy - 16), fill=rgb("#0b0d14"), outline=rgb("#a78bfa"))
        d.rectangle((x1 - 33, fy - 27, x1 - 19, fy - 19), fill=rgb("#312a5c"))
    d = ImageDraw.Draw(img)
    paste_pixel(img, label, 1, accent, (x0 + 6, y0 + 5))
    x = x0 + 8
    for cid, mood in crew:
        f = body(cid, mood)
        img.alpha_composite(f, (x, fy + 6 - f.height))
        b = Image.open(os.path.join(SPR, "badges", f"{mood}.png")).convert("RGBA").resize((13, 13), Image.NEAREST)
        img.alpha_composite(b, (x + f.width - 8, fy + 6 - f.height - 2))
        x += f.width + 4


def cockpit():
    W, H = 1200, 620
    img = stage(W, H)
    d = ImageDraw.Draw(img)
    paste_pixel(img, "COCKPIT TOUR", 2, GOLD, (24, 16))
    d.text((200, 17), "five surfaces, each usable on its own", font=sans(14), fill=rgb(MUTED))
    small, tiny, lab = sans(12), sans(11), sans(13, bold=True)

    # ---- window frame
    WX0, WY0, WX1, WY1 = 24, 50, 846, 600
    d.rounded_rectangle((WX0, WY0, WX1, WY1), 12, fill=rgb("#0e111b"), outline=rgb("#2f3750"), width=2)

    # 1. top tab bar
    TB = (WX0 + 2, WY0 + 2, WX1 - 2, WY0 + 42)
    d.rounded_rectangle(TB, 10, fill=rgb("#100e1a"))
    d.line((TB[0], TB[3], TB[2], TB[3]), fill=rgb("#2a2445"))
    for k, c in enumerate(("#ff5f57", "#febc2e", "#28c840")):
        d.ellipse((WX0 + 14 + k * 18, WY0 + 16, WX0 + 26 + k * 18, WY0 + 28), fill=rgb(c))
    tabs = [("opus_cyber", "Fix login redirect", "working", True),
            ("sonnet_4", "Add API tests", "permission", False),
            ("haiku_3", "Release notes", "done", False),
            ("gemini_neon", "Review design doc", "working", False)]
    tx = WX0 + 86
    for cid, title, mood, active in tabs:
        tw = 26 + int(d.textlength(title, font=small)) + 22
        if active:
            d.rounded_rectangle((tx, WY0 + 8, tx + tw, WY0 + 44), 6, fill=rgb("#181528"), outline=rgb("#2a2445"))
        h = head(cid, 22)
        img.alpha_composite(h, (tx + 6, WY0 + 13))
        b = Image.open(os.path.join(SPR, "badges", f"{mood}.png")).convert("RGBA").resize((13, 13), Image.NEAREST)
        img.alpha_composite(b, (tx + 20, WY0 + 26))
        d = ImageDraw.Draw(img)
        d.text((tx + 36, WY0 + 18), title, font=small, fill=rgb("#ece9ff" if active else "#9a93bd"))
        d.rectangle((tx + 8, WY0 + 40, tx + tw - 8, WY0 + 41 if not active else WY0 + 42),
                    fill=rgb(MOOD_COLOR[mood], 255 if active else 140))
        tx += tw + 4
    d.text((tx + 8, WY0 + 15), "+", font=sans(16), fill=rgb("#6f6893"))

    # 2. left rail
    RX0, RX1, RY0, RY1 = WX0 + 2, WX0 + 214, WY0 + 44, WY1 - 38
    d.rectangle((RX0, RY0, RX1, RY1), fill=rgb("#0f1220"))
    d.line((RX1, RY0, RX1, RY1), fill=rgb(LINE))
    paste_pixel(img, "MISSION CONTROL", 1, "#c4b5fd", (RX0 + 12, RY0 + 10))
    y = RY0 + 28
    for kind, mach, space, crew in [
        ("mac", "MAC", "web-app", [("opus_cyber", "working"), ("gemini_neon", "working")]),
        ("server", "BUILD-SERVER", "api-server", [("haiku_3", "done"), ("sonnet_4", "permission")]),
        ("forge", "DEV-BOX", "worker-svc", [("opencode", "working"), ("gemini_carbon", "stuck")]),
    ]:
        d = ImageDraw.Draw(img)
        d.polygon([(RX0 + 12, y + 5), (RX0 + 20, y + 5), (RX0 + 16, y + 10)], fill=rgb(DIM))
        d.text((RX0 + 24, y), mach.lower(), font=lab, fill=rgb(INK))
        d.text((RX0 + 24 + d.textlength(mach.lower(), font=lab) + 8, y + 1), f"› {space}", font=small, fill=rgb(MUTED))
        room(img, (RX0 + 10, y + 20, RX1 - 10, y + 118), kind, space.upper(), crew)
        y += 132
    d = ImageDraw.Draw(img)

    # center: your terminals (abstract, no text)
    CX0, CX1 = RX1 + 8, WX1 - 262
    for k, (py0, py1) in enumerate([(RY0 + 8, RY0 + 270), (RY0 + 278, RY1 - 8)]):
        d.rounded_rectangle((CX0, py0, CX1, py1), 8, fill=rgb("#0b0d14"), outline=rgb(ACCENT if k == 0 else LINE))
        d.rectangle((CX0 + 1, py0 + 1, CX1 - 1, py0 + 22), fill=rgb("#121624"))
        for j, ly in enumerate(range(py0 + 34, py1 - 14, 16)):
            w = [0.72, 0.5, 0.86, 0.35, 0.64, 0.42, 0.78, 0.55, 0.3, 0.68, 0.47, 0.6, 0.38, 0.8, 0.52][(j + k * 5) % 15]
            col = "#1e2535" if j % 4 else "#25304a"
            d.rounded_rectangle((CX0 + 14, ly, CX0 + 14 + int((CX1 - CX0 - 28) * w), ly + 6), 3, fill=rgb(col))
    d.text(((CX0 + CX1) // 2, RY0 + 289), "your terminals: drawn as placeholders, never modified", font=tiny, fill=rgb(DIM), anchor="mm")

    # 3. right inspector
    IX0, IX1 = WX1 - 254, WX1 - 2
    d.rectangle((IX0, RY0, IX1, RY1), fill=rgb("#0f1220"))
    d.line((IX0, RY0, IX0, RY1), fill=rgb(LINE))
    portrait(img, (IX0 + 14, RY0 + 14, IX0 + 86, RY0 + 86), "opus_cyber", "working", "#00d8ff", "working", 1, scale=1)
    d = ImageDraw.Draw(img)
    d.text((IX0 + 98, RY0 + 16), "Fix login redirect", font=lab, fill=rgb(INK))
    d.text((IX0 + 98, RY0 + 36), "Opus · high effort", font=small, fill=rgb(MUTED))
    for k in range(6):  # progress chain
        cx = IX0 + 104 + k * 22
        on = k < 4
        d.rectangle((cx, RY0 + 62, cx + 10, RY0 + 72), fill=rgb("#00d8ff" if on else "#222a3d"),
                    outline=rgb("#00d8ff" if k == 3 else "#2f3750"))
        if k < 5:
            d.rectangle((cx + 11, RY0 + 66, cx + 21, RY0 + 67), fill=rgb("#2f3750"))
    sy = RY0 + 100
    paste_pixel(img, "RUNNING TASKS", 1, "#7dd3fc", (IX0 + 14, sy))
    for k, (st, w) in enumerate([("done", 0.8), ("working", 0.62), ("idle", 0.7)]):
        yy = sy + 18 + k * 18
        col = {"done": "#34d399", "working": "#00d8ff", "idle": "#3a4358"}[st]
        d.rounded_rectangle((IX0 + 14, yy, IX0 + 25, yy + 11), 3, outline=rgb(col), width=2,
                            fill=rgb(col) if st == "done" else None)
        d.rounded_rectangle((IX0 + 34, yy + 3, IX0 + 34 + int(190 * w), yy + 8), 3, fill=rgb("#243049"))
    uy = sy + 82
    paste_pixel(img, "USAGE", 1, "#7dd3fc", (IX0 + 14, uy))
    ring(img, 94, 56, (IX0 + 14, uy + 16))
    d = ImageDraw.Draw(img)
    d.text((IX0 + 42, uy + 44), "94%", font=sans(11, bold=True), fill=rgb(INK), anchor="mm")
    for k, (lbl, frac, col) in enumerate([("context", 0.38, "#34d399"), ("cache", 0.94, "#00d8ff"), ("weekly", 0.41, "#c4b5fd")]):
        yy = uy + 20 + k * 17
        d.text((IX0 + 80, yy - 3), lbl, font=tiny, fill=rgb(MUTED))
        bar(d, (IX0 + 130, yy, IX1 - 16, yy + 6), frac, col)
    my = uy + 86
    paste_pixel(img, "SYSTEM MAP", 1, "#7dd3fc", (IX0 + 14, my))
    bands = [["Frontend", "Docs"], ["API", "Auth", "DB", "Queue"], ["Worker", "Tests", "Infra"]]
    state = {"API": "touched", "Auth": "planned", "Tests": "planned"}
    for gi, band in enumerate(bands):
        by = my + 20 + gi * 34
        if gi:
            d.line(((IX0 + IX1) // 2, by - 24, (IX0 + IX1) // 2, by + 9), fill=rgb("#2f3750"))
        n = len(band)
        span = IX1 - IX0 - 28
        d.line((IX0 + 14 + span // (2 * n), by + 9, IX1 - 14 - span // (2 * n), by + 9), fill=rgb("#2f3750"))
        for k, node in enumerate(band):
            cx = IX0 + 14 + span * (2 * k + 1) // (2 * n)
            tw = int(d.textlength(node, font=tiny)) + 14
            st = state.get(node)
            col = {"touched": "#00d8ff", "planned": "#f5c451"}.get(st, "#3a4358")
            if st == "touched":
                glow(img, (cx - tw // 2, by, cx + tw // 2, by + 18), col, 6, 140, 6)
                d = ImageDraw.Draw(img)
            d.rounded_rectangle((cx - tw // 2, by, cx + tw // 2, by + 18), 5, fill=rgb("#121726"),
                                outline=rgb(col), width=2 if st else 1)
            d.text((cx, by + 9), node, font=tiny, fill=rgb(INK if st else MUTED), anchor="mm")

    # 4. bottom strip
    SY0 = WY1 - 36
    d.rectangle((WX0 + 2, SY0, WX1 - 2, WY1 - 2), fill=rgb("#0f1220"))
    d.line((WX0 + 2, SY0, WX1 - 2, SY0), fill=rgb(LINE))
    sx = WX0 + 14
    for mood, cnt in [("working", 3), ("permission", 1), ("stuck", 1), ("done", 1)]:
        b = Image.open(os.path.join(SPR, "badges", f"{mood}.png")).convert("RGBA").resize((20, 20), Image.NEAREST)
        img.alpha_composite(b, (sx, SY0 + 8))
        d = ImageDraw.Draw(img)
        d.text((sx + 25, SY0 + 18), str(cnt), font=sans(13, bold=True), fill=rgb(MOOD_COLOR[mood]), anchor="lm")
        sx += 50
    d.rounded_rectangle((sx + 8, SY0 + 7, sx + 128, SY0 + 29), 6, fill=rgb("#171d2c"), outline=rgb("#3a4358"))
    for gx in range(2):
        for gy in range(2):
            d.rectangle((sx + 18 + gx * 6, SY0 + 12 + gy * 6, sx + 22 + gx * 6, SY0 + 16 + gy * 6), fill=rgb("#c4b5fd"))
    d.text((sx + 76, SY0 + 18), "Kanban Board", font=small, fill=rgb(INK), anchor="mm")
    pill = (WX1 - 316, SY0 + 7, WX1 - 14, SY0 + 29)
    d.rounded_rectangle(pill, 11, fill=rgb("#171d2c"), outline=rgb(GOLD, 160))
    ring(img, 91, 18, (pill[0] + 6, SY0 + 9))
    d = ImageDraw.Draw(img)
    d.text((pill[0] + 30, SY0 + 18), "Σ 1.2M tok · cache 91% · week 41%", font=small, fill=rgb(GOLD), anchor="lm")

    # 5. overlays
    OX0, OX1 = 872, 1176
    for k, (ty0, ty1, title) in enumerate([(50, 318, "KANBAN BOARD"), (332, 600, "TOTAL USAGE HUB")]):
        glow(img, (OX0, ty0, OX1, ty1), ACCENT, 12, 60, 14)
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((OX0, ty0, OX1, ty1), 12, fill=rgb("#10131f"), outline=rgb("#3b3466"), width=2)
        paste_pixel(img, title, 1, "#c4b5fd", (OX0 + 16, ty0 + 14))
        d.text((OX1 - 14, ty0 + 12), "overlay", font=tiny, fill=rgb(DIM), anchor="ra")

    # kanban columns
    cols = [("NEEDS YOU", "#ff9e3b", [("sonnet_4", "permission"), ("fable_2", "question")]),
            ("WORKING", "#00d8ff", [("opus_cyber", "working"), ("opencode", "working")]),
            ("STUCK", "#f43f5e", [("gemini_carbon", "stuck")]),
            ("DONE", "#34d399", [("haiku_3", "done")])]
    colw = (OX1 - OX0 - 32 - 18) // 4
    for k, (name, col, cards) in enumerate(cols):
        cx = OX0 + 16 + k * (colw + 6)
        d = ImageDraw.Draw(img)
        d.rounded_rectangle((cx, 82, cx + colw, 304), 8, fill=rgb("#0c0f19"), outline=rgb(LINE))
        d.rectangle((cx + 8, 90, cx + colw - 8, 91), fill=rgb(col))
        d.text((cx + colw // 2, 101), name, font=sans(10, bold=True), fill=rgb(col), anchor="mm")
        for j, (cid, mood) in enumerate(cards):
            y0 = 114 + j * 92
            d.rounded_rectangle((cx + 5, y0, cx + colw - 5, y0 + 84), 6, fill=rgb("#151a29"), outline=rgb(col, 150))
            f = body(cid, mood)
            img.alpha_composite(f, (cx + (colw - f.width) // 2, y0 + 56 - f.height))
            bd = Image.open(os.path.join(SPR, "badges", f"{mood}.png")).convert("RGBA").resize((13, 13), Image.NEAREST)
            img.alpha_composite(bd, (cx + colw - 20, y0 + 5))
            d = ImageDraw.Draw(img)
            d.rounded_rectangle((cx + 12, y0 + 62, cx + colw - 12, y0 + 66), 2, fill=rgb("#2a3350"))
            d.rounded_rectangle((cx + 12, y0 + 72, cx + 12 + (colw - 24) * 2 // 3, y0 + 76), 2, fill=rgb("#222a3d"))

    # usage hub: tabs, rings, podium, chart
    d = ImageDraw.Draw(img)
    for k, (t, on) in enumerate([("Overview", False), ("Insights", True)]):
        x = OX0 + 16 + k * 84
        d.rounded_rectangle((x, 362, x + 76, 382), 6, fill=rgb("#221d38" if on else "#121726"),
                            outline=rgb(ACCENT if on else LINE))
        d.text((x + 38, 372), t, font=small, fill=rgb(INK if on else MUTED), anchor="mm")
    rx = OX1 - 122
    for k, pct in enumerate([94, 95, 93]):
        x = rx + k * 36
        ring(img, pct, 32, (x, 356))
        paste_pixel(img, f"{pct}%", 1, INK, (x + 16, 372), "mm")
    d = ImageDraw.Draw(img)
    d.text((rx + 52, 396), "cache hit % by provider", font=tiny, fill=rgb(DIM), anchor="mm")
    # podium
    px0, base = OX0 + 22, 506
    steps = [("haiku_3", 2, 42, "#cbd5e1"), ("opus_cyber", 1, 58, GOLD), ("gemini_neon", 3, 28, "#d97706")]
    sw = 62
    for k, (cid, place, sh, col) in enumerate(steps):
        x = px0 + k * (sw + 4)
        d.rectangle((x, base - sh, x + sw, base), fill=rgb("#171d2c"), outline=rgb(col))
        paste_pixel(img, str(place), 2, col, (x + sw // 2, base - sh // 2), "mm")
        f = body(cid, "working")
        img.alpha_composite(f, (x + (sw - f.width) // 2, base - sh - f.height))
        d = ImageDraw.Draw(img)
    # range chips + chart
    gx0 = px0 + 3 * (sw + 4) + 10
    for k, (t, on) in enumerate([("H", False), ("D", True), ("W", False)]):
        x = gx0 + k * 26
        d.rounded_rectangle((x, 414, x + 22, 430), 4, fill=rgb("#221d38" if on else "#121726"), outline=rgb(ACCENT if on else LINE))
        d.text((x + 11, 422), t, font=tiny, fill=rgb(INK if on else MUTED), anchor="mm")
    vals = [0.35, 0.6, 0.45, 0.8, 0.55, 0.95, 0.7]
    bw = (OX1 - 16 - gx0) // len(vals)
    for k, v in enumerate(vals):
        h = int(64 * v)
        x = gx0 + k * bw
        d.rectangle((x + 2, base - h, x + bw - 3, base), fill=rgb("#8b7cf6" if k != 5 else "#00d8ff"))
    d.line((gx0, base + 1, OX1 - 16, base + 1), fill=rgb("#3a4358"))
    d.text(((OX0 + OX1) // 2, 528), "Tokens · cache · weekly %   ·   no invented $", font=small, fill=rgb(MUTED), anchor="mm")
    d.text(((OX0 + OX1) // 2, 552), "Competition podium · range-reactive charts", font=tiny, fill=rgb(DIM), anchor="mm")
    d.text(((OX0 + OX1) // 2, 576), "pixel-crew.usage  ·  pixel-crew.insights", font=mono(11), fill=rgb("#7dd3fc"), anchor="mm")

    # callouts
    for n, xy in [(1, (WX0 + 70, WY0 + 2)), (2, (RX0 + 196, RY0 + 14)), (3, (IX1 - 14, RY0 + 14)),
                  (4, (WX0 + 2, SY0 + 18)), (5, (OX0, 64))]:
        callout(img, n, xy)
    img.save(os.path.join(OUT, "cockpit-architecture.png"), optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    crest()
    crew_gifs()
    moods_strip()
    cockpit()
    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        im = Image.open(p)
        print(f"{f:28s} {im.size[0]}x{im.size[1]}  {getattr(im, 'n_frames', 1)} frame(s)  {os.path.getsize(p):>7d} B")


if __name__ == "__main__":
    main()
