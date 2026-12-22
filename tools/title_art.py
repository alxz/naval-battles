"""Title / loading screens for Cane, Salt & Gunpowder (pixel art by code).

uv run --with numpy --with pillow tools/title_art.py [outdir]

Makes, for PC (712x400) and phone (520x240):
  *-bg.png        sunset sea only (no ship, no UI)
  ship-3q.png     the player's brigantine, 3/4 view, bow to the viewer (RGBA)
  dutchman.png    the ghost ship, black-neon (RGBA, moves along the horizon)
  scroll-*.png    WANTED scroll (pirate) and COMMISSION scroll (officer)
  *-1-loading / *-2-menu / *-3-solo   mock screens (text = temporary 5x7 font)
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import loading_art as la
import faces

F = dict(la.F)
F.update({
    "0": "01110 10001 10011 10101 11001 10001 01110", "1": "00100 01100 00100 00100 00100 00100 01110",
    "5": "11111 10000 11110 00001 00001 10001 01110", "?": "01110 10001 00001 00110 00100 00000 00100",
    "J": "00111 00010 00010 00010 00010 10010 01100", "Q": "01110 10001 10001 10001 10101 10010 01101",
    "X": "10001 10001 01010 00100 01010 10001 10001", "2": "01110 10001 00001 00110 01000 10000 11111",
    "3": "11110 00001 00001 01110 00001 00001 11110", "4": "00010 00110 01010 10010 11111 00010 00010",
    "6": "00110 01000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000",
    "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
    ":": "00000 01100 01100 00000 01100 01100 00000", "/": "00001 00010 00010 00100 01000 01000 10000",
})
NAVY, PANEL, PALE, GOLD = la.NAVY, la.PANEL, la.PALE, la.GOLD
INK = (0x3A, 0x24, 0x18)
RED = (0xB0, 0x2E, 0x34)
NEON = (0x39, 0xFF, 0x8A)


def txt(img, s, x, y, col, k=1, shadow=None):
    d = ImageDraw.Draw(img)
    for ch in s:
        g = F.get(ch, F[" "]).split()
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "1":
                    if shadow:
                        d.rectangle([x + c * k + k, y + r * k + k, x + c * k + 2 * k - 1, y + r * k + 2 * k - 1], fill=shadow)
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "1":
                    d.rectangle([x + c * k, y + r * k, x + c * k + k - 1, y + r * k + k - 1], fill=col)
        x += 6 * k


def tw(s, k):
    return len(s) * 6 * k - k


def ctxt(img, s, y, col, k=1, shadow=None, cx=None):
    cx = img.width // 2 if cx is None else cx
    txt(img, s, cx - tw(s, k) // 2, y, col, k, shadow)


# ---------------------------------------------------------------- scrolls ---
def cylinder(d, x0, y0, x1, y1, base, dark, light):
    h = y1 - y0
    d.rectangle([x0, y0, x1, y1], fill=base)
    d.rectangle([x0, y0, x1, y0 + h // 4], fill=light)
    d.rectangle([x0, y1 - h // 3, x1, y1], fill=dark)


def scroll(kind, W=136, H=224, view="front", labels=True):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pirate = kind == "pirate"
    paper = (0xCC, 0xA6, 0x72) if pirate else (0xF0, 0xE2, 0xBC)
    paper_d = (0x9A, 0x74, 0x48) if pirate else (0xCC, 0xB8, 0x88)
    wood, wood_d, wood_l = ((0x4A, 0x2E, 0x1C), (0x2A, 0x18, 0x10), (0x7A, 0x52, 0x32)) if pirate else \
        ((0xB8, 0x8A, 0x30), (0x7A, 0x56, 0x1C), (0xE8, 0xC0, 0x58))
    top, bot = 12, H - 22
    # sheet with wavy edges
    for y in range(top, bot):
        wob = int(2.2 * math.sin(y * 0.11) + 1.2 * math.sin(y * 0.37 + 1))
        x0, x1 = 12 + wob, W - 13 - wob
        d.line([x0, y, x1, y], fill=paper)
        d.point((x0, y), fill=paper_d); d.point((x1, y), fill=paper_d)
        d.point((x0 + 1, y), fill=paper_d); d.point((x1 - 1, y), fill=paper_d)
    rnd = random.Random(5 if pirate else 9)
    for _ in range(70):                                                   # stains / fibres
        x, y = rnd.randrange(16, W - 16), rnd.randrange(top + 12, bot - 6)
        d.point((x, y), fill=paper_d)
    if pirate:                                                            # burnt / dark lower edge
        for y in range(bot - 14, bot):
            d.line([12, y, W - 13, y], fill=la.lerp(paper, (0x4A, 0x30, 0x20), (y - (bot - 14)) / 14 * 0.6))
    # rolled paper at top and bottom (cylinders), then the wooden dowels
    cylinder(d, 14, top - 6, W - 15, top + 6, paper, paper_d, tuple(min(255, c + 14) for c in paper))
    cylinder(d, 14, bot - 6, W - 15, bot + 6, paper, paper_d, tuple(min(255, c + 14) for c in paper))
    for yy in (top, bot):
        cylinder(d, 2, yy - 3, W - 3, yy + 3, wood, wood_d, wood_l)
        for x0 in (0, W - 7):
            d.rectangle([x0, yy - 5, x0 + 6, yy + 5], fill=wood)
            d.rectangle([x0, yy - 5, x0 + 6, yy - 3], fill=wood_l)
            d.rectangle([x0, yy + 3, x0 + 6, yy + 5], fill=wood_d)
    # drawing
    t = math.radians(38) if view == "34" else 0.0
    fi = faces.pirate(t) if pirate else faces.officer(-t)
    fi = fi.resize((112, 112), Image.BOX).quantize(colors=28, dither=Image.Dither.NONE).convert("RGB")
    fx, fy = (W - fi.width) // 2, 50
    inner = Image.new("RGBA", fi.size, (0, 0, 0, 0))
    inner.paste(fi.convert("RGBA"))
    img.paste(inner, (fx, fy))
    d.rectangle([fx - 2, fy - 2, fx + fi.width + 1, fy + fi.height + 1], outline=INK if pirate else (0x1E, 0x2E, 0x6A), width=1)
    d.rectangle([fx - 4, fy - 4, fx + fi.width + 3, fy + fi.height + 3], outline=paper_d)
    if pirate:
        d.line([W - 34, bot + 6, W - 26, bot + 26], fill=(0xC8, 0xA8, 0x68), width=2)    # loose cord
        d.line([W - 33, bot + 6, W - 24, bot + 22], fill=(0x98, 0x78, 0x48), width=1)
    else:
        sx = W // 2
        d.polygon([(sx - 10, bot + 6), (sx - 4, bot + 6), (sx - 8, bot + 20), (sx - 14, bot + 20)], fill=RED)
        d.polygon([(sx + 4, bot + 6), (sx + 10, bot + 6), (sx + 14, bot + 20), (sx + 8, bot + 20)], fill=RED)
        d.ellipse([sx - 12, fy + fi.height + 18, sx + 12, fy + fi.height + 42], fill=(0x8A, 0x1E, 0x28))
        d.ellipse([sx - 10, fy + fi.height + 20, sx + 10, fy + fi.height + 40], fill=RED)
        d.ellipse([sx - 6, fy + fi.height + 24, sx + 6, fy + fi.height + 36], outline=(0xE8, 0x7A, 0x78))
    return img


def shadowed(im, off=4):
    out = Image.new("RGBA", (im.width + off, im.height + off), (0, 0, 0, 0))
    sh = Image.new("RGBA", im.size, la.SILH2 + (150,))
    sh.putalpha(im.getchannel("A").point(lambda v: 150 if v else 0))
    out.paste(sh, (off, off), sh)
    out.paste(im, (0, 0), im)
    return out


# ------------------------------------------------------- 3/4 brigantine ---
def ship_3q(px_h, yaw_deg=22):
    """Silhouette seen from the bow, turned `yaw_deg`; px_h = mast height in px."""
    f = math.radians(yaw_deg)
    k = px_h / 100.0
    S = int(px_h * 2.6)
    img = Image.new("RGBA", (S, int(px_h * 1.25)), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = int(S * 0.52), int(px_h * 1.05)
    col = la.SILH + (255,)

    def P(u, v, z):
        depth = u * math.cos(f) + v * math.sin(f)
        sc = 1 + depth * 0.0035
        sx = (-u * math.sin(f) + v * math.cos(f)) * sc
        sy = -z * sc - depth * 0.15
        return (cx + sx * k * 1.25, cy + sy * k)

    def poly(pts):
        d.polygon([P(*p) for p in pts], fill=col)

    def beam(u):
        pts = [(-64, 16), (-40, 25), (-10, 29), (20, 26), (42, 18), (56, 8), (64, 0)]
        for (u0, b0), (u1, b1) in zip(pts, pts[1:]):
            if u0 <= u <= u1:
                return b0 + (b1 - b0) * (u - u0) / (u1 - u0)
        return 0
    us = [-64 + i * 4 for i in range(33)]
    for a, b in zip(us, us[1:]):
        for sgn in (-1, 1):
            za, zb = 13 - (a + 64) * 0.0, 13
            sheer_a = 17 + (5 if a < -40 else 0) + (a > 40) * (a - 40) * 0.2
            sheer_b = 17 + (5 if b < -40 else 0) + (b > 40) * (b - 40) * 0.2
            ba, bb = beam(a), beam(b)
            poly([(a, sgn * ba, sheer_a), (b, sgn * bb, sheer_b), (b, sgn * bb * 0.55, 0), (a, sgn * ba * 0.55, 0)])
        poly([(a, -beam(a), 17), (b, -beam(b), 17), (b, beam(b), 17), (a, beam(a), 17)])
    poly([(-64, -16, 20), (-36, -25, 20), (-36, 25, 20), (-64, 16, 20), (-64, 16, 32), (-64, -16, 32)])   # stern castle
    poly([(-64, -16, 32), (-36, -25, 29), (-36, 25, 29), (-64, 16, 32)])
    poly([(46, -14, 18), (58, 0, 20), (46, 14, 18), (46, 14, 25), (46, -14, 25)])                      # forecastle
    # bowsprit and jibs
    d.line([P(60, 0, 14), P(84, 0, 22)], fill=col, width=max(1, int(2 * k)))
    # masts, yards, square sails with a belly
    masts = [(-34, 78, 0.85), (-2, 100, 1.0), (30, 86, 0.9)]
    for u0, H, sc_ in masts:
        d.line([P(u0, 0, 12), P(u0, 0, H)], fill=col, width=max(2, int(2.2 * k)))
        tiers = [(14, 0.42, 25), (0.47, 0.72, 20), (0.76, 0.96, 14)]
        for t, (z0, z1, w) in enumerate(tiers):
            zb = z0 if z0 > 1 else z0
            zb = (z0 if z0 > 1 else H * z0)
            zt = H * z1
            w *= sc_
            bu = 6                                                    # belly toward the bow
            poly([(u0, -w, zb), (u0 + bu, -w * 0.5, (zb + zt) / 2), (u0, -w * 0.82, zt),
                  (u0, w * 0.82, zt), (u0 + bu, w * 0.5, (zb + zt) / 2), (u0, w, zb)])
            poly([(u0, -w * 0.5, zb), (u0 + bu, 0, (zb + zt) / 2 + 1), (u0, w * 0.5, zb), (u0, w * 0.4, zt), (u0, -w * 0.4, zt)])
            d.line([P(u0, -w - 3, zt), P(u0, w + 3, zt)], fill=col, width=max(1, int(1.4 * k)))
    # spanker and jibs
    poly([(-34, 0, 14), (-36, 0, 70), (-62, 0, 24)])
    poly([(84, 0, 22), (34, 0, 80), (58, 0, 14)])
    # rigging
    for a, b in (((-34, 0, 78), (-64, 0, 26)), ((-2, 0, 100), (84, 0, 22)), ((30, 0, 86), (62, 0, 15)), ((-2, 0, 100), (-34, 0, 78))):
        d.line([P(*a), P(*b)], fill=col, width=1)
    for u0, H, _ in masts:
        d.line([P(u0, 0, H), P(u0 - 9, 0, H + 3)], fill=col, width=1)
    return img.crop(img.getbbox())


# ------------------------------------------------------------- Dutchman ---
def dutchman(w=170):
    """Black hull and sails with a neon-green edge, bow to the right, tattered."""
    H = int(w * 0.78)
    m = Image.new("L", (w, H), 0)
    d = ImageDraw.Draw(m)
    by = int(H * 0.86)
    x0, x1 = 12, w - 20
    hh = int(H * 0.11)
    d.polygon([(x0, by - hh - 8), (x0 + 8, by), (x1 - 14, by), (x1 + 8, by - hh + 3), (x1 - 4, by - hh - 1), (x0 + 3, by - hh - 8)], fill=255)
    d.rectangle([x0 - 2, by - hh - 15, x0 + 26, by - hh - 8], fill=255)                 # tall stern
    d.line([x1 + 8, by - hh + 3, x1 + 20, by - hh - 6], fill=255, width=2)
    rnd = random.Random(7)
    for i, (fx, k) in enumerate(((0.26, 1.0), (0.5, 0.94), (0.74, 0.74))):
        mx = x0 + int((x1 - x0) * fx)
        mh = int(H * 0.78 * k)
        d.line([mx, by - hh, mx, by - hh - mh], fill=255, width=2)
        for t in range(3):
            tb = by - hh - int(mh * (0.10 + t * 0.30))
            sw = int(w * 0.14 * (1 - t * 0.2) * k)
            th = int(mh * 0.27)
            d.line([mx - sw - 3, tb - th, mx + sw + 3, tb - th], fill=255, width=1)
            for xx in range(mx - sw, mx + sw + 1):
                tear_ = rnd.randrange(0, max(2, int(th * 0.22))) if rnd.random() < 0.25 else 0
                d.line([xx, tb - th, xx, tb - tear_], fill=255)
    for hx in (x0 + 30, x0 + 50, x1 - 30):                                               # holes in the hull
        d.rectangle([hx, by - 5, hx + 2, by - 3], fill=0)
    out = Image.new("RGBA", (w, H), (0, 0, 0, 0))
    glow = m.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(4))
    out.paste(Image.new("RGBA", (w, H), NEON + (0,)), (0, 0))
    ga = glow.point(lambda v: int(v * 0.35))
    out.putalpha(ga)
    edge = m.filter(ImageFilter.MaxFilter(3))
    edge_only = Image.fromarray_ = None
    ep, mp = edge.load(), m.load()
    px = out.load()
    for y in range(H):
        for x in range(w):
            if mp[x, y]:
                px[x, y] = (0x06, 0x08, 0x0C, 255)
    for y in range(H):
        for x in range(w):
            if ep[x, y] and not mp[x, y]:
                px[x, y] = NEON + (255,)
    # inner neon rim on top edges of the hull and the yards
    for y in range(1, H):
        for x in range(w):
            if mp[x, y] and not mp[x, y - 1]:
                px[x, y] = tuple(int(c * 0.8) for c in NEON) + (255,)
    for lx in (x0 + 10, x0 + 70, x1 - 24):                                              # lanterns
        px[lx, by - hh - 12 if lx < x0 + 30 else by - hh - 2] = (0xC0, 0xFF, 0xD8, 255)
    return out



def clip_waves(img, cut_frac, amp=3, period=9, seed=1):
    """Hide the lower part of a sprite under a wavy waterline. Returns (img, cut_y list)."""
    img = img.copy()
    a = img.getchannel("A")
    px = a.load()
    w, h = img.size
    cut0 = int(h * cut_frac)
    rnd = random.Random(seed)
    ys = []
    for x in range(w):
        y = cut0 + int(round(amp * math.sin(x / period) + 0.6 * amp * math.sin(x / (period * 0.43) + 1.7)))
        ys.append(y)
        for yy in range(max(0, y), h):
            px[x, yy] = 0
    img.putalpha(a)
    return img, ys


def foam(canvas, x0, ys, y_off, bow_right=True, seed=2, col=(0xE8, 0xF0, 0xFA), width=None):
    """Foam dashes along the waterline; heavier at the bow; a wake behind."""
    d = ImageDraw.Draw(canvas)
    rnd = random.Random(seed)
    n = len(ys)
    for x in range(0, n, 2):
        t = x / n if bow_right else 1 - x / n
        if rnd.random() < 0.25 + 0.6 * t:
            ln = rnd.randrange(2, 5 + int(6 * t))
            d.line([x0 + x, y_off + ys[x] - rnd.randrange(0, 2), x0 + x + ln, y_off + ys[x] - rnd.randrange(0, 2)], fill=col)
    # bow wave: white wedge climbing the hull and spray points
    bx = x0 + (n - 1 if bow_right else 0)
    by = y_off + ys[n - 1 if bow_right else 0]
    sg = 1 if bow_right else -1
    d.polygon([(bx - sg * 14, by - 1), (bx + sg * 8, by - 7), (bx + sg * 22, by + 1), (bx + sg * 4, by + 3)], fill=col)
    for i in range(7):
        d.point((bx + sg * (6 + i * 3), by - 8 - rnd.randrange(0, 6)), fill=col)
    # wake streaks behind the stern
    sx = x0 + (0 if bow_right else n - 1)
    sy = y_off + ys[0 if bow_right else n - 1]
    for i in range(5):
        d.line([sx - sg * (4 + i * 9), sy + 1 + i, sx - sg * (14 + i * 11), sy + 1 + i], fill=col)


def ghost_sheet(g):
    """7 frames: bow right, turning (squash), bow left. Same canvas for all."""
    W, H = g.size
    fr = []
    for k in (1.0, 0.72, 0.4, 0.14, 0.4, 0.72, 1.0):
        base = g if len(fr) < 3 else g.transpose(Image.FLIP_LEFT_RIGHT)
        if len(fr) == 3:
            base = g
        ww = max(2, int(W * k))
        im = base.resize((ww, H), Image.NEAREST)
        c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        c.paste(im, ((W - ww) // 2, 0))
        fr.append(c)
    sheet = Image.new("RGBA", (W * 7, H), (0, 0, 0, 0))
    for i, f in enumerate(fr):
        sheet.paste(f, (i * W, 0))
    return sheet


# ----------------------------------------------------------- UI widgets ---
def button(img, cx, y, wd, label, k=1, active=False):
    d = ImageDraw.Draw(img)
    hgt = 7 * k + 12
    x0 = cx - wd // 2
    d.rectangle([x0 + 2, y + 2, x0 + wd + 2, y + hgt + 2], fill=la.SILH)
    d.rectangle([x0, y, x0 + wd, y + hgt], fill=NAVY, outline=PANEL)
    d.rectangle([x0 + 2, y + 2, x0 + wd - 2, y + hgt - 2], outline=(0x2A, 0x5A, 0x8A))
    txt(img, label, cx - tw(label, k) // 2, y + 6, GOLD if not active else (0xFF, 0xFF, 0xFF), k)
    return hgt


def flag(img, x, y, kind):
    d = ImageDraw.Draw(img)
    if kind == "navy":
        d.rectangle([x, y, x + 13, y + 9], fill=(0xF4, 0xF0, 0xE6)); d.rectangle([x, y + 4, x + 13, y + 5], fill=(0x1E, 0x2E, 0x6A))
        d.rectangle([x + 6, y, x + 7, y + 9], fill=(0x1E, 0x2E, 0x6A))
    elif kind == "pirate":
        d.rectangle([x, y, x + 13, y + 9], fill=(0x10, 0x10, 0x14)); d.rectangle([x + 5, y + 3, x + 8, y + 5], fill=(0xF4, 0xF0, 0xE6))
    elif kind == "renegade":
        d.rectangle([x, y, x + 13, y + 9], fill=(0xF4, 0xF0, 0xE6)); d.rectangle([x + 5, y + 3, x + 8, y + 5], fill=(0x10, 0x10, 0x14))
    else:
        d.rectangle([x, y, x + 13, y + 9], fill=GOLD)
        for dx, dy in ((3, 2), (6, 4), (9, 6)):
            d.rectangle([x + dx, y + dy, x + dx + 1, y + dy + 1], fill=la.SILH)
    d.rectangle([x, y, x + 13, y + 9], outline=la.SILH)



def how_window(img, wide):
    """Mock of the HOW window: the game's own pages (data/howto.json) go here."""
    w, h = img.size
    d = ImageDraw.Draw(img)
    img.alpha_composite(Image.new("RGBA", img.size, (0x05, 0x08, 0x18, 150)))
    pw, ph = (360, 200) if wide else (330, 168)
    x0, y0 = (w - pw) // 2, (h - ph) // 2 - 14
    d.rectangle([x0 + 3, y0 + 3, x0 + pw + 3, y0 + ph + 3], fill=la.SILH)
    d.rectangle([x0, y0, x0 + pw, y0 + ph], fill=NAVY, outline=PANEL)
    d.rectangle([x0 + 3, y0 + 3, x0 + pw - 3, y0 + ph - 3], outline=(0x2A, 0x5A, 0x8A))
    ctxt(img, "HOW TO PLAY", y0 + 10, GOLD, 2)
    lines = [
        ("ABOUT THE GAME", GOLD),
        ("SAIL THE CARIBBEAN, 1650-1720.", PALE),
        ("FIGHT SHIPS, BOARD THEM, TRADE.", PALE),
        ("EARN GOLD, SINK AND TAKE PRIZES.", PALE),
        ("", PALE),
        ("YOUR FIRST VOYAGE", GOLD),
        ("PICK A SIDE, SET SAILS, STEER.", PALE),
        ("FIRE BROADSIDES AT CLOSE RANGE.", PALE),
        ("GRAPPLE A WEAK SHIP TO BOARD.", PALE),
    ]
    y = y0 + 36
    for t, c in lines:
        txt(img, t, x0 + 16, y, c, 1)
        y += 13 if wide else 11
    ctxt(img, "PAGE 1 OF 6 (MOCK TEXT)", y0 + ph - 38, la.lerp(PALE, NAVY, 0.4), 1)
    bw = 70
    for i, lab in enumerate(("BACK", "NEXT", "CLOSE")):
        button(img, x0 + pw // 2 + (i - 1) * (bw + 12), y0 + ph - 26, bw, lab, 1)


def solo_popup(img, k):
    w, h = img.size
    d = ImageDraw.Draw(img)
    # dim the screen
    dim = Image.new("RGBA", img.size, (0x05, 0x08, 0x18, 140))
    img.alpha_composite(dim)
    pw, ph = (300, 118) if k == 1 else (250, 110)
    x0, y0 = (w - pw) // 2, (h - ph) // 2 - 6
    d.rectangle([x0 + 3, y0 + 3, x0 + pw + 3, y0 + ph + 3], fill=la.SILH)
    d.rectangle([x0, y0, x0 + pw, y0 + ph], fill=NAVY, outline=PANEL)
    d.rectangle([x0 + 3, y0 + 3, x0 + pw - 3, y0 + ph - 3], outline=(0x2A, 0x5A, 0x8A))
    ctxt(img, "CHOOSE YOUR SIDE", y0 + 10, GOLD, 1 if k == 1 else 1)
    names = ["NAVY", "PIRATE", "RENEGADE", "RANDOM"]
    kinds = ["navy", "pirate", "renegade", "random"]
    bw, bh = (136, 26) if k == 1 else (112, 24)
    for i, (nm, kd) in enumerate(zip(names, kinds)):
        cx = x0 + pw // 2 + (-1 if i % 2 == 0 else 1) * (bw // 2 + 6)
        by = y0 + 28 + (i // 2) * (bh + 8)
        d.rectangle([cx - bw // 2 + 2, by + 2, cx + bw // 2 + 2, by + bh + 2], fill=la.SILH)
        d.rectangle([cx - bw // 2, by, cx + bw // 2, by + bh], fill=(0x14, 0x2C, 0x4A), outline=PANEL)
        flag(img, cx - bw // 2 + 8, by + bh // 2 - 5, kd)
        txt(img, nm, cx - bw // 2 + 28, by + bh // 2 - 3, GOLD if nm != "RANDOM" else PALE, 1)
    txt(img, "X", x0 + pw - 11, y0 + 6, PALE, 1)


def wave_frames(sprite, bow_right, n=8, cut_frac=0.92, amp=3, period=8, foam_col=(0xE8, 0xF0, 0xFA), seed=3, bob=1.5):
    """n looping frames: the waterline wave runs along the hull, the ship bobs;
    the part of the hull under water changes frame by frame."""
    W, H = sprite.size
    pad = 14
    out = []
    for i in range(n):
        ph = 2 * math.pi * i / n
        img = sprite.copy()
        a = img.getchannel("A")
        px = a.load()
        cut0 = int(H * cut_frac)
        ys = []
        for x in range(W):
            y = cut0 + int(round(amp * math.sin(x / period - ph) + 0.6 * amp * math.sin(x / (period * 0.43) + 1.7 - 2 * ph)))
            ys.append(y)
            for yy in range(max(0, y), H):
                px[x, yy] = 0
        img.putalpha(a)
        fr = Image.new("RGBA", (W + 60, H + pad * 2), (0, 0, 0, 0))
        b = int(round(bob * math.sin(ph)))
        fr.alpha_composite(img, (30, pad + b))
        foam(fr, 30, ys, pad + b, bow_right=bow_right, seed=seed + i, col=foam_col)
        out.append(fr)
    sheet = Image.new("RGBA", (out[0].width * n, out[0].height), (0, 0, 0, 0))
    for i, f in enumerate(out):
        sheet.paste(f, (i * f.width, 0))
    return out, sheet


# -------------------------------------------------------------- screens ---
def build(name, w, h, wide, tk, out, view="front"):
    horizon = int(h * (0.60 if wide else 0.58))
    sun = 0.68 if wide else 0.70
    bg, hz = la.scene(w, h, 1650, wide, hero_on=False, sun_x=sun, ghost_x=0.5)
    bg.save(out / f"{name}-bg-{w}x{h}.png")
    ship = ship_3q(int(h * (0.48 if wide else 0.54)))
    ship.save(out / f"{name}-ship-3q.png")
    ghost = dutchman(int(h * (0.30 if wide else 0.38)))
    ghost.save(out / f"{name}-dutchman.png")
    ghost_sheet(ghost).save(out / f"{name}-dutchman-turn-sheet.png")
    gframes, gsheet = wave_frames(ghost.transpose(Image.FLIP_LEFT_RIGHT), False, foam_col=(0x70, 0xE8, 0xB0), amp=2, period=7)
    sframes, ssheet = wave_frames(ship.transpose(Image.FLIP_LEFT_RIGHT), True)
    gsheet.save(out / f"{name}-dutchman-waves-left.png")
    wave_frames(ghost, True, foam_col=(0x70, 0xE8, 0xB0), amp=2, period=7)[1].save(out / f"{name}-dutchman-waves-right.png")
    ssheet.save(out / f"{name}-ship-waves.png")
    sc = 1.0 if wide else 0.60
    sp, so = scroll("pirate", view=view), scroll("officer", view=view)
    sfx = "" if view == "front" else "-34"
    sp.save(out / f"scroll-pirate{sfx}.png"); so.save(out / f"scroll-officer{sfx}.png")

    def compose(state):
        img = bg.copy().convert("RGBA")
        d = ImageDraw.Draw(img)
        # the Dutchman wades along the horizon, hull hidden by the waves, bow to the left
        gx = int(w * (0.58 if wide else 0.60)) - gframes[2].width // 2
        gy = hz + 5 - int(ghost.height * 0.92) - 14
        mist = Image.new("RGBA", img.size, (0, 0, 0, 0))
        md = ImageDraw.Draw(mist)
        md.rectangle([0, hz - 7, w, hz + 4], fill=(0x0C, 0x20, 0x1E, 90))
        img.alpha_composite(mist)
        img.alpha_composite(gframes[2], (gx, gy))
        # hero ship: bow toward the middle, a quarter turn to the viewer, waves over the keel
        sh2 = sframes[3]
        sx = int(w * 0.37) - sh2.width // 2
        sy = hz + int(h * 0.17) - int(ship.height * 0.93) - 14 + int(h * 0.045)
        cut = sy + int(ship.height * 0.93) + 14
        body = sh2.crop((0, 0, sh2.width, int(ship.height * 0.93) + 20))
        refl = body.transpose(Image.FLIP_TOP_BOTTOM)
        refl.putalpha(refl.getchannel("A").point(lambda v: 70 if v else 0))
        rr = Image.new("RGBA", refl.size, (0, 0, 0, 0))
        for r in range(refl.height):
            if r % 3 != 2:
                rr.paste(refl.crop((0, r, refl.width, r + 1)), (0, r))
        rr = rr.resize((rr.width, max(4, int(rr.height * 0.45))), Image.NEAREST)
        img.alpha_composite(rr, (sx, cut - 2))
        img.alpha_composite(sh2, (sx, sy))
        # title (live text in the game; 5x7 stand-in here)
        k = tk
        y = int(h * 0.05)
        ctxt(img, "CANE, SALT", y, GOLD, k, NAVY)
        ctxt(img, "& GUNPOWDER", y + 9 * k, GOLD, k, NAVY)
        # scrolls
        pl, ol = shadowed(sp), shadowed(so)
        if sc != 1.0:
            pl = pl.resize((int(pl.width * sc), int(pl.height * sc)), Image.NEAREST)
            ol = ol.resize((int(ol.width * sc), int(ol.height * sc)), Image.NEAREST)
        cy = 40 if wide else 22
        cy = min(cy, h - ol.height - (44 if wide else 30))
        img.alpha_composite(pl, (-3, cy))
        img.alpha_composite(ol, (w - ol.width + 3, cy))
        # bottom: loading bar, or the mode buttons
        d = ImageDraw.Draw(img)
        by = h - (30 if wide else 24)
        if state == 1:
            bw = int(w * 0.40)
            bx = (w - bw) // 2
            d.rectangle([bx - 3, by - 3, bx + bw + 3, by + 9], fill=NAVY, outline=PANEL)
            d.rectangle([bx, by, bx + int(bw * 0.62), by + 6], fill=GOLD)
            for i in range(0, int(bw * 0.62), 8):
                d.line([bx + i, by, bx + i, by + 6], fill=(0x8A, 0x6A, 0x20))
            txt(img, "LOADING", bx, by - 12, PALE, 1, NAVY)
            d.rectangle([0, by + 11, w, h], fill=NAVY)
            tip = "TIP - A SLOOP TURNS FASTER THAN A FRIGATE"
            txt(img, tip, (w - tw(tip, 1)) // 2, by + 14, PALE, 1)
        else:
            bwid = 92 if wide else 80
            gap = 14
            y0 = h - (40 if wide else 30)
            d.rectangle([0, y0 - 6, w, h], fill=NAVY)
            d.line([0, y0 - 6, w, y0 - 6], fill=PANEL)
            labs = ("SOLO", "LAN", "ARENA", "HOW")
            for i, lab in enumerate(labs):
                button(img, int(w / 2 + (i - 1.5) * (bwid + gap)), y0, bwid, lab, 1,
                       active=(state == 3 and lab == "SOLO") or (state == 4 and lab == "HOW"))
            if state == 3:
                solo_popup(img, 1 if wide else 2)
            if state == 4:
                how_window(img, wide)
        return img.convert("RGB")

    for st, label in ((1, "loading"), (2, "menu"), (3, "solo"), (4, "how")):
        m = compose(st)
        m.save(out / f"{name}{sfx}-{st}-{label}.png")
        m.resize((w * 2, h * 2), Image.NEAREST).save(out / f"{name}{sfx}-{st}-{label}-x2.png")


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "title-art")
    out.mkdir(parents=True, exist_ok=True)
    build("pc", 712, 400, True, 6, out)
    build("phone", 520, 240, False, 4, out)
    build("pc", 712, 400, True, 6, out, "34")
    print("written to", out)


if __name__ == "__main__":
    main()

