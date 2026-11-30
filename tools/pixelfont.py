"""Tight 16-bit label text for the docs generators (needs Pillow).

Pillow's built-in bitmap font has fixed-width cells, so narrow glyphs such as I leave wide gaps
("PI XEL"). Here every glyph is drawn on a shared baseline, cropped to its own ink, and placed
with fixed 1-px tracking. The result is then scaled with nearest-neighbour so it stays sharp.
"""
from PIL import Image, ImageDraw, ImageFont

_FONT = ImageFont.load_default_imagefont() if hasattr(ImageFont, "load_default_imagefont") else ImageFont.load_default()
_CACHE = {}


def _rgba(color):
    if isinstance(color, tuple):
        return color if len(color) == 4 else color + (255,)
    h = color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def _glyph(ch):
    """Glyph mask on a fixed-height canvas, cropped horizontally to its ink."""
    if ch not in _CACHE:
        _, top, _, bottom = _FONT.getbbox("ÄgjpqyW|")
        h = bottom - top + 2
        im = Image.new("L", (24, h), 0)
        ImageDraw.Draw(im).text((4, 1 - top), ch, font=_FONT, fill=255)
        box = im.getbbox()
        _CACHE[ch] = im.crop((box[0], 0, box[2], h)) if box else None
    return _CACHE[ch]


def pixel_text(text, scale, color, tracking=1, space=3):
    glyphs = [None if c == " " else _glyph(c) for c in text]
    h = next((g.height for g in glyphs if g is not None), 12)
    w = sum(space if g is None else g.width + tracking for g in glyphs) - tracking + 2
    mask = Image.new("L", (max(w, 1), h), 0)
    x = 1
    for g in glyphs:
        if g is None:
            x += space
            continue
        mask.paste(g, (x, 0))
        x += g.width + tracking
    box = mask.getbbox() or (0, 0, 1, 1)
    mask = mask.crop((0, box[1], mask.width, box[3]))
    mask = mask.point(lambda v: 255 if v >= 128 else 0)  # pure pixels, no grey fringe
    out = Image.new("RGBA", mask.size, _rgba(color))
    out.putalpha(mask)
    return out.resize((out.width * scale, out.height * scale), Image.NEAREST)
