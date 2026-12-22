"""Loading-screen art for Cane, Salt & Gunpowder (pixel art made by code).

uv run --with numpy --with pillow tools/loading_art.py [outdir]

Writes, at LOGICAL resolution (1 image pixel = 1 game pixel) and x3 preview:
  loading-pc-<w>x<h>.png      background only (no text), 712x400
  loading-phone-<w>x<h>.png   background only, 520x240
  loading-*-mock.png          same with logo + bar + tip, to judge the layout
The game draws the logo / bar / tip as live text (Press Start 2P); the mock
uses a tiny built-in 5x7 font only so the layout can be judged.
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))

# ---- palette (warm sunset + the game's navy UI) ---------------------------
SKY = [  # top -> horizon, banded
    (0x1B, 0x1F, 0x4A), (0x2E, 0x2A, 0x5E), (0x4A, 0x32, 0x6B), (0x6E, 0x3A, 0x6E),
    (0x96, 0x44, 0x62), (0xC2, 0x52, 0x50), (0xE5, 0x6E, 0x44), (0xF4, 0x93, 0x45),
    (0xFB, 0xB8, 0x55), (0xFF, 0xD9, 0x7A),
]
SEA = [  # horizon -> bottom
    (0xE0, 0x8A, 0x4E), (0xB8, 0x66, 0x5A), (0x7E, 0x4A, 0x66), (0x4B, 0x3A, 0x6A),
    (0x2D, 0x34, 0x66), (0x1E, 0x2C, 0x5A), (0x14, 0x22, 0x48), (0x0E, 0x1A, 0x38),
]
SUN = (0xFF, 0xF0, 0xB0)
SUN2 = (0xFF, 0xD0, 0x60)
SILH = (0x10, 0x14, 0x2C)
SILH2 = (0x1A, 0x1C, 0x3A)
CLOUD_A = (0x8A, 0x42, 0x66)
CLOUD_B = (0xD8, 0x66, 0x52)
CLOUD_C = (0xFF, 0xA8, 0x58)
GOLD = (0xFF, 0xD8, 0x4A)
NAVY = (0x0B, 0x1B, 0x2B)
PANEL = (0x1B, 0x3A, 0x5C)
PALE = (0xBE, 0xE0, 0xF4)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def banded(colors, t, x, y):
    """Pick a band colour with 4x4 ordered dithering between neighbours."""
    n = len(colors) - 1
    f = min(max(t, 0), 0.9999) * n
    i = int(f)
    frac = f - i
    thr = (BAYER[y & 3][x & 3] + 0.5) / 16
    return colors[i + 1] if frac > thr else colors[i]


def scene(w, h, seed, wide, hero_on=True, ship_x=None, ship_size=0.30, sun_x=None, ghost_x=None):
    rnd = random.Random(seed)
    img = Image.new("RGB", (w, h))
    px = img.load()
    horizon = int(h * (0.60 if wide else 0.58))
    ref = min(w, 712 if wide else 520)
    cx0 = w // 2
    sunx = cx0 + int(((sun_x or (0.64 if wide else 0.66)) - 0.5) * ref)
    # sky
    for y in range(horizon):
        t = y / horizon
        for x in range(w):
            px[x, y] = banded(SKY, t ** 0.9, x, y)
    # stars in the dark top
    for _ in range(w // 5):
        x, y = rnd.randrange(w), rnd.randrange(int(horizon * 0.35))
        px[x, y] = (0xF0, 0xE8, 0xD0) if rnd.random() < 0.7 else (0xA0, 0xA8, 0xE0)
    d = ImageDraw.Draw(img)
    # sun (half set) with halo rings
    r = int(h * 0.11)
    for rr, col in ((r + 14, (0xF8, 0xA2, 0x4C)), (r + 8, (0xFB, 0xB8, 0x55)), (r + 3, SUN2)):
        pass
    for yy in range(horizon - r - 16, horizon):
        for xx in range(sunx - r - 16, sunx + r + 17):
            dd = math.hypot(xx - sunx, yy - horizon)
            if dd <= r:
                px[xx, yy] = SUN if dd < r * 0.62 else SUN2
            elif dd <= r + 14:
                thr = (BAYER[yy & 3][xx & 3] + 0.5) / 16
                k = 1 - (dd - r) / 14
                if k > thr + 0.15:
                    px[xx, yy] = lerp(px[xx, yy], (0xFF, 0xC8, 0x70), 0.55)
    # clouds: flat strips, lit from below
    def cloud(cx, cy, cw, col, lit):
        for j in range(3):
            ww = cw - j * 6 - rnd.randrange(4)
            x0 = cx - ww // 2 + rnd.randrange(-3, 4)
            d.rectangle([x0, cy + j * 2, x0 + ww, cy + j * 2 + 1], fill=col)
        d.rectangle([cx - cw // 3, cy + 6, cx + cw // 3, cy + 6], fill=lit)

    for i in range(7 if wide else 5):
        cy = int(horizon * rnd.uniform(0.28, 0.82))
        cw = rnd.randrange(40, 110) if wide else rnd.randrange(30, 80)
        col = CLOUD_A if cy < horizon * 0.5 else CLOUD_B
        cloud(rnd.randrange(20, w - 20), cy, cw, col, CLOUD_C)
    # sea
    for y in range(horizon, h):
        t = (y - horizon) / (h - horizon)
        for x in range(w):
            px[x, y] = banded(SEA, t ** 0.8, x, y)
    # sun glitter on the water: broken strips narrowing to the horizon
    for y in range(horizon + 1, h - 4, 2):
        t = (y - horizon) / (h - horizon)
        spread = 6 + t * 70
        for _ in range(int(3 + t * 9)):
            cx = sunx + rnd.gauss(0, spread * 0.45)
            ln = int(2 + t * 14 + rnd.random() * 4)
            x0 = int(cx - ln / 2)
            col = SUN2 if rnd.random() < 0.55 else (0xFF, 0xB8, 0x60)
            d.line([x0, y, x0 + ln, y], fill=col)
    # far islands (silhouettes) on the horizon
    def island(cx, wd, ht, col, palms=0):
        for x in range(cx - wd // 2, cx + wd // 2):
            u = (x - cx) / (wd / 2)
            top = horizon - int(ht * max(0, 1 - u * u) ** 0.8) - rnd.randrange(2)
            d.line([x, top, x, horizon], fill=col)
        for _ in range(palms):
            x = cx + rnd.randrange(-wd // 3, wd // 3)
            u = (x - cx) / (wd / 2)
            base = horizon - int(ht * max(0, 1 - u * u) ** 0.8)
            palm(x, base, rnd.randrange(8, 14), col)

    def palm(x, y, ph, col):
        d.line([x, y, x + 1, y - ph], fill=col)
        for dx, dy in ((-5, 2), (-3, -1), (3, -1), (5, 2), (0, -3)):
            d.line([x + 1, y - ph, x + 1 + dx, y - ph + dy], fill=col)

    island(cx0 + int(-0.38 * ref), int(ref * 0.20), int(h * 0.07), SILH2, 4)
    island(cx0 + int(-0.20 * ref), int(ref * 0.07), int(h * 0.03), SILH2)
    island(cx0 + int(0.42 * ref), int(ref * 0.14), int(h * 0.05), SILH2, 2)
    # a ghost ship far away in the haze (light legend): pale, tiny, see-through
    gx, gy = int(w * (ghost_x or (0.50 if wide else 0.47))), horizon - 1
    pass
    # hero ship: a brigantine from the side, silhouetted against the sun
    if hero_on:
        hero(d, int(w * (ship_x or (0.30 if wide else 0.26))), horizon + int(h * 0.07), int(h * ship_size), SILH)
    # rolling wave rows near the camera
    for y in range(horizon + int((h - horizon) * 0.35), h, 3):
        t = (y - horizon) / (h - horizon)
        for _ in range(int(2 + t * 8)):
            x0 = rnd.randrange(-10, w)
            ln = rnd.randrange(8, int(14 + t * 26))
            d.line([x0, y, x0 + ln, y], fill=lerp(SEA[3], SEA[2], 0.5 * (1 - t) + 0.2))
    # foreground rocks / reef bottom-left
    fg_rocks(d, w, h)
    return img, horizon


def ghost(d, px, gx, gy):
    col = (0xC8, 0xD4, 0xE8)
    d.rectangle([gx - 6, gy - 2, gx + 6, gy - 1], fill=col)  # hull
    d.line([gx - 5, gy - 2, gx - 3, gy], fill=col)
    for mx, mh in ((-3, 11), (1, 13), (5, 9)):
        d.line([gx + mx, gy - 2, gx + mx, gy - 2 - mh], fill=col)
        d.rectangle([gx + mx - 2, gy - 1 - mh + 2, gx + mx + 1, gy - 5], outline=None)
        # torn sails: alternate pixels
        for yy in range(gy - mh, gy - 4):
            for xx in range(gx + mx - 2, gx + mx + 2):
                if (xx + yy) % 2 == 0:
                    px[xx, yy] = (0xB0, 0xBE, 0xDA)
    d.point((gx + 1, gy - 3), fill=(0x80, 0xFF, 0xD0))  # a faint lantern


def hero(d, cx, cy, size, col):
    """Side-view brigantine silhouette, crude but readable, centred on cx."""
    L = int(size * 1.7)
    x0, x1 = cx - L // 2, cx + L // 2
    hull_h = max(5, size // 7)
    # hull with raised stern, pointed bow
    pts = [(x0, cy - hull_h - 4), (x0 + 6, cy), (x1 - 8, cy), (x1 + 6, cy - hull_h + 1),
           (x1 - 4, cy - hull_h), (x0 + 2, cy - hull_h - 4)]
    d.polygon(pts, fill=col)
    d.rectangle([x0 - 1, cy - hull_h - 7, x0 + 12, cy - hull_h - 4], fill=col)  # stern castle
    d.line([x1 + 6, cy - hull_h + 1, x1 + 16, cy - hull_h - 5], fill=col)  # bowsprit
    masts = [(0.30, 1.0), (0.58, 0.88)]
    for fx, k in masts:
        mx = x0 + int(L * fx)
        mh = int(size * k)
        d.line([mx, cy - hull_h, mx, cy - hull_h - mh], fill=col)
        d.line([mx + 1, cy - hull_h, mx + 1, cy - hull_h - mh], fill=col)
        # square sails: three tiers, belly to leeward
        for tier in range(3):
            ty = cy - hull_h - int(mh * (0.18 + tier * 0.27))
            sw = int((size * 0.34) * (1 - tier * 0.2))
            th = int(mh * 0.22)
            d.polygon([(mx - sw, ty), (mx + sw, ty), (mx + sw - 2, ty - th),
                       (mx - sw + 2, ty - th)], fill=col)
            d.line([mx - sw - 2, ty - th, mx + sw + 2, ty - th], fill=col)
    # fore-and-aft sail between the masts and a jib
    mx1, mx2 = x0 + int(L * 0.30), x0 + int(L * 0.58)
    d.polygon([(mx2 + 3, cy - hull_h - 2), (x0 + int(L * 0.84), cy - hull_h - 2),
               (mx2 + 3, cy - hull_h - int(size * 0.7))], fill=col)
    d.polygon([(x1 + 4, cy - hull_h - 1), (x1 + 14, cy - hull_h - 4),
               (mx2 + int(L * 0.18), cy - hull_h - int(size * 0.8))], fill=col)
    # pennant
    d.line([mx1, cy - hull_h - int(size), mx1 - 9, cy - hull_h - int(size) - 2], fill=col)
    # reflection streaks under the hull
    for i in range(1, 6):
        d.line([x0 + 4 + i * 2, cy + i * 2, x1 - 6 - i * 2, cy + i * 2],
               fill=lerp(col, SEA[2], 0.35 + i * 0.1))


def fg_rocks(d, w, h):
    for x in range(0, int(w * 0.16)):
        u = x / (w * 0.16)
        top = h - int((h * 0.10) * (1 - u) ** 1.4) - (x % 5 == 0)
        d.line([x, top, x, h], fill=SILH)
    for x in range(int(w * 0.86), w):
        u = max(0.0, (x - w * 0.86) / (w * 0.14))
        top = h - int((h * 0.07) * u ** 1.2)
        d.line([x, top, x, h], fill=SILH)


# ---- tiny 5x7 font (mock only) --------------------------------------------
F = {
    "A": "01110 10001 10001 11111 10001 10001 10001", "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01110 10001 10000 10000 10000 10001 01110", "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111", "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01110 10001 10000 10111 10001 10001 01111", "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "01110 00100 00100 00100 00100 00100 01110", "K": "10001 10010 10100 11000 10100 10010 10001",
    "L": "10000 10000 10000 10000 10000 10000 11111", "M": "10001 11011 10101 10101 10001 10001 10001",
    "N": "10001 11001 10101 10011 10001 10001 10001", "O": "01110 10001 10001 10001 10001 10001 01110",
    "P": "11110 10001 10001 11110 10000 10000 10000", "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110", "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110", "V": "10001 10001 10001 10001 10001 01010 00100",
    "W": "10001 10001 10001 10101 10101 11011 10001", "Z": "11111 00001 00010 00100 01000 10000 11111", "Y": "10001 10001 01010 00100 00100 00100 00100",
    "&": "01100 10010 10100 01000 10101 10010 01101", ",": "00000 00000 00000 00000 00110 00100 01000",
    ".": "00000 00000 00000 00000 00000 01100 01100", " ": "00000 00000 00000 00000 00000 00000 00000",
    "-": "00000 00000 00000 11111 00000 00000 00000",
}


def text(img, s, x, y, col, k=1, shadow=None):
    d = ImageDraw.Draw(img)
    cx = x
    for ch in s:
        g = F.get(ch, F[" "]).split()
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "1":
                    if shadow:
                        d.rectangle([cx + c * k + k, y + r * k + k, cx + c * k + 2 * k - 1, y + r * k + 2 * k - 1], fill=shadow)
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "1":
                    d.rectangle([cx + c * k, y + r * k, cx + c * k + k - 1, y + r * k + k - 1], fill=col)
        cx += 6 * k
    return cx - x


def tw(s, k):
    return len(s) * 6 * k - k


def dutchman(img, cx, base, size):
    """The Flying Dutchman: a black hull hanging in the haze ABOVE the horizon,
    tattered pale-green sails, green rim light, faint reflection."""
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    o = ov.load()
    d = ImageDraw.Draw(ov)
    GL = (0x70, 0xFF, 0xB8)
    hull = (0x0C, 0x10, 0x18, 235)
    L = int(size * 1.5)
    x0, x1 = cx - L // 2, cx + L // 2
    hh = max(4, size // 8)
    # green mist under and around her (dithered)
    for yy in range(base - size - 6, base + 10):
        for xx in range(x0 - 24, x1 + 25):
            dd = math.hypot((xx - cx) / (L * 0.8), (yy - (base - size * 0.35)) / (size * 0.85))
            if dd < 1:
                thr = (BAYER[yy & 3][xx & 3] + 0.5) / 16
                if (1 - dd) * 0.5 > thr * 0.5:
                    o[xx, yy] = (0x50, 0xE0, 0xA0, 70)
    # hull: stern castle high, bow low, a slight heel
    d.polygon([(x0, base - hh - 5), (x0 + 5, base), (x1 - 6, base), (x1 + 4, base - hh + 1),
               (x1 - 3, base - hh), (x0 + 2, base - hh - 5)], fill=hull)
    d.line([x0, base - hh - 5, x1 + 4, base - hh + 1], fill=GL + (200,))
    d.line([x1 + 4, base - hh + 1, x1 + 13, base - hh - 5], fill=hull[:3] + (235,))
    for mx_f, k in ((0.28, 1.0), (0.52, 0.9), (0.76, 0.7)):
        mx = x0 + int(L * mx_f)
        mh = int(size * k)
        d.line([mx, base - hh, mx, base - hh - mh], fill=hull)
        for tier in range(2):
            ty = base - hh - int(mh * (0.14 + tier * 0.38))
            sw = int(size * 0.27 * (1 - tier * 0.25))
            th = int(mh * 0.30)
            for yy in range(ty - th, ty):
                for xx in range(mx - sw, mx + sw + 1):
                    ragged = (xx * 7 + yy * 13) % 11 == 0 or (xx - mx) in (-sw, sw)
                    if ragged:
                        continue
                    if (xx + yy) % 2 == 0:
                        o[xx, yy] = (0xB8, 0xF0, 0xD8, 120)
            d.line([mx - sw, ty - th, mx + sw, ty - th], fill=GL + (160,))
    for lx in (0.10, 0.50, 0.86):                                       # lanterns
        d.point((x0 + int(L * lx), base - hh - 2), fill=(0xA0, 0xFF, 0xD0, 255))
    # reflection, inverted and weaker, hangs below the horizon
    for i in range(1, 7):
        d.line([x0 + 4 + i * 2, base + 2 + i * 2, x1 - 6 - i * 2, base + 2 + i * 2], fill=GL + (60 - i * 7,))
    return Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")


def mock(bg, wide, title_k, portraits="edges", horizon=None):
    from posters import wanted, commission, shadowed
    img = bg.copy().convert("RGBA")
    w, h = img.size
    d = ImageDraw.Draw(img)
    hz = horizon or int(h * (0.60 if wide else 0.58))
    sc = 1 if wide else 0.75
    pir, off = shadowed(wanted()), shadowed(commission())
    if not wide:
        pir = pir.resize((int(pir.width * sc), int(pir.height * sc)), Image.NEAREST)
        off = off.resize((int(off.width * sc), int(off.height * sc)), Image.NEAREST)
    k = title_k
    t1, t2 = "CANE, SALT", "& GUNPOWDER"
    y = int(h * 0.05)
    lh = 9 * k
    text(img, t1, (w - tw(t1, k)) // 2, y, GOLD, k, shadow=NAVY)
    text(img, t2, (w - tw(t2, k)) // 2, y + lh, GOLD, k, shadow=NAVY)
    text(img, "BY AZAP", (w - tw("BY AZAP", 1)) // 2, y + 2 * lh + 6, PALE, 1, shadow=NAVY)
    pw, ph = pir.size
    cy = (y + 2 * lh + 18) if portraits == "edges" else h - ph - (36 if wide else 30)
    cy = min(cy, h - ph - (36 if wide else 30))
    img.paste(pir, (6, cy), pir)
    img.paste(off, (w - pw - 6, cy), off)
    bw = int(w * 0.40)
    bx, by = (w - bw) // 2, h - (30 if wide else 24)
    d.rectangle([bx - 3, by - 3, bx + bw + 3, by + 9], fill=NAVY, outline=PANEL)
    d.rectangle([bx, by, bx + int(bw * 0.62), by + 6], fill=GOLD)
    for i in range(0, int(bw * 0.62), 8):
        d.line([bx + i, by, bx + i, by + 6], fill=(0x8A, 0x6A, 0x20))
    text(img, "LOADING", bx, by - 12, PALE, 1, shadow=NAVY)
    d.rectangle([0, by + 11, w, h], fill=NAVY)
    tip = "TIP - A SLOOP TURNS FASTER THAN A FRIGATE"
    text(img, tip, (w - tw(tip, 1)) // 2, by + 14, PALE, 1)
    return img.convert("RGB")


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "loading-art")
    out.mkdir(parents=True, exist_ok=True)
    jobs = [
        ("pc-A", (712, 400), True, 6, "edges", dict(ship_x=0.38, ship_size=0.22, sun_x=0.68, ghost_x=0.55)),
        ("pc-B", (712, 400), True, 9, "corners", dict(ship_x=0.45, ship_size=0.22, sun_x=0.68, ghost_x=0.60)),
        ("phone-A", (520, 240), False, 4, "edges", dict(ship_x=0.40, ship_size=0.24, sun_x=0.66, ghost_x=0.55)),
    ]
    for name, (w, h), wide, tk, por, kw in jobs:
        bg, hz = scene(w, h, 1650, wide, **kw)
        gx = int(w * kw['ghost_x'])
        bg = dutchman(bg, gx, hz - int(h * 0.04), int(h * 0.17))
        bg.save(out / f"loading-{name}-bg-{w}x{h}.png")
        m = mock(bg, wide, tk, por, hz)
        m.save(out / f"loading-{name}-mock.png")
        m.resize((w * 2, h * 2), Image.NEAREST).save(out / f"loading-{name}-mock-x2.png")
    from posters import wanted, commission
    wanted().save(out / "sheet-wanted.png")
    commission().save(out / "sheet-commission.png")
    print("written to", out)


if __name__ == "__main__":
    main()
