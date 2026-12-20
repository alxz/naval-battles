"""LS-8: the picture of the legend of the Flying Dutchman: her cursed captain before the ghost ship in a storm, neon green-blue.

  uv run --with numpy --with pillow tools/make_dutchman_legend.py

Writes client/public/assets/dutchman_legend.png (128 x 128). Drawn large with shading, reduced to 128 x 128 and cut to a small
palette so it reads as pixel art. The game makes it shimmer (glow, lightning flicker); the picture itself is still. Deterministic.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets" / "dutchman_legend.png"
S = 4
N = 128 * S
rng = np.random.RandomState(11)


def lerp(a, b, k):
    return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))


def blob(img, fn, blur):
    layer = Image.new("RGB", img.size, (0, 0, 0))
    fn(ImageDraw.Draw(layer))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return Image.fromarray(np.clip(np.array(img).astype(int) + np.array(layer).astype(int), 0, 255).astype("uint8"))


def main() -> None:
    img = Image.new("RGB", (N, N))
    d = ImageDraw.Draw(img)
    # storm sky
    for y in range(N):
        k = y / (N * 0.62)
        d.line([(0, y), (N, y)], fill=lerp((4, 10, 18), (22, 66, 70), min(1, k) ** 1.4))
    # clouds
    for _ in range(46):
        cx, cy, r = rng.randint(0, N), rng.randint(0, int(N * 0.42)), rng.randint(30, 90)
        shade = rng.randint(6, 20)
        d.ellipse([cx - r, cy - r // 3, cx + r, cy + r // 3], fill=(shade // 2, shade, shade + 6))
    img = img.filter(ImageFilter.GaussianBlur(5))
    d = ImageDraw.Draw(img)
    # the moon behind the clouds
    img = blob(img, lambda g: g.ellipse([N * 0.70, N * 0.08, N * 0.86, N * 0.24], fill=(40, 110, 100)), 22)
    d = ImageDraw.Draw(img)
    # the sea
    hz = int(N * 0.60)
    for y in range(hz, N):
        k = (y - hz) / (N - hz)
        d.line([(0, y), (N, y)], fill=lerp((14, 50, 58), (2, 14, 22), k))
    for i in range(160):
        y = rng.randint(hz + 4, N)
        x = rng.randint(0, N)
        w = int(10 + (y - hz) * 0.16)
        d.line([(x, y), (x + w, y)], fill=(70, 190, 170) if rng.rand() < 0.4 else (30, 100, 100), width=3)
    # the ghost ship: hull, three masts, torn sails, green glow
    img = blob(img, lambda g: g.ellipse([N * 0.05, N * 0.22, N * 0.80, N * 0.70], fill=(10, 80, 60)), 40)
    d = ImageDraw.Draw(img)
    bx = N * 0.40
    hull = [(bx, hz - 18 * S), (bx + 96 * S, hz - 24 * S), (bx + 90 * S, hz - 4 * S), (bx + 10 * S, hz + 2 * S)]
    d.polygon(hull, fill=(7, 11, 15), outline=(90, 240, 200))
    d.line([(bx + 10 * S, hz - 8 * S), (bx + 112 * S, hz - 12 * S)], fill=(40, 120, 100), width=3)
    for i in range(7):
        px = bx + (14 + i * 14) * S
        d.ellipse([px, hz - 14 * S, px + 4 * S, hz - 10 * S], fill=(120, 255, 210))  # gun ports glowing
    for mx, top, sw in [(bx + 22 * S, 30, 22), (bx + 50 * S, 14, 28), (bx + 80 * S, 32, 20)]:
        d.line([(mx, hz - 20 * S), (mx, top * S)], fill=(10, 16, 20), width=5)
        d.line([(mx - sw * S // 2, (top + 6) * S), (mx + sw * S // 2, (top + 6) * S)], fill=(10, 16, 20), width=4)
        sail = [(mx - sw * S // 2, (top + 6) * S), (mx + sw * S // 2, (top + 6) * S)]
        y2 = (top + 6) * S
        pts = sail + [(mx + sw * S // 2 - 3 * S, y2 + 26 * S), (mx + sw * S // 4, y2 + 18 * S), (mx, y2 + 30 * S), (mx - sw * S // 4, y2 + 20 * S), (mx - sw * S // 2 + 2 * S, y2 + 28 * S)]
        d.polygon(pts, fill=(14, 28, 30), outline=(60, 170, 150))
    # lightning
    bolt = [(N * 0.74, 0), (N * 0.66, N * 0.16), (N * 0.72, N * 0.17), (N * 0.60, N * 0.38), (N * 0.66, N * 0.38), (N * 0.54, N * 0.58)]
    img = blob(img, lambda g: g.line(bolt, fill=(40, 190, 160), width=18), 10)
    d = ImageDraw.Draw(img)
    d.line(bolt, fill=(230, 255, 245), width=5)
    # the captain: big, in the left foreground, lit by green from the ship
    cx = int(N * 0.27)
    # long coat and shoulders
    coat = [(cx - 62 * S, N), (cx - 54 * S, 86 * S), (cx - 30 * S, 74 * S), (cx + 30 * S, 74 * S), (cx + 54 * S, 86 * S), (cx + 62 * S, N)]
    d.polygon(coat, fill=(8, 14, 18))
    d.polygon([(cx - 30 * S, 74 * S), (cx, 128 * S), (cx - 8 * S, N), (cx - 34 * S, N), (cx - 50 * S, 92 * S)], fill=(12, 26, 30))  # lapel
    d.polygon([(cx + 30 * S, 74 * S), (cx, 128 * S), (cx + 8 * S, N), (cx + 34 * S, N), (cx + 50 * S, 92 * S)], fill=(10, 20, 24))
    d.line([(cx - 30 * S, 74 * S), (cx, 128 * S), (cx + 30 * S, 74 * S)], fill=(70, 200, 170), width=4)
    for k in range(4):  # buttons
        d.ellipse([cx - 2 * S, (104 + k * 6) * S, cx + 2 * S, (108 + k * 6) * S], fill=(120, 230, 200))
    d.rectangle([cx - 8 * S, 66 * S, cx + 8 * S, 78 * S], fill=(30, 60, 56))  # neck
    d.polygon([(cx - 12 * S, 74 * S), (cx, 90 * S), (cx + 12 * S, 74 * S)], fill=(150, 190, 180))  # frayed shirt
    # head: long skull-like face, sunken cheeks
    face = [(cx - 19 * S, 40 * S), (cx - 21 * S, 56 * S), (cx - 14 * S, 70 * S), (cx, 76 * S), (cx + 14 * S, 70 * S), (cx + 21 * S, 56 * S), (cx + 19 * S, 40 * S)]
    d.polygon(face, fill=(78, 112, 104))
    d.polygon([(cx + 2 * S, 40 * S), (cx + 19 * S, 40 * S), (cx + 21 * S, 56 * S), (cx + 14 * S, 70 * S), (cx + 2 * S, 74 * S)], fill=(46, 76, 72))  # shadow side
    d.polygon([(cx - 19 * S, 56 * S), (cx - 12 * S, 60 * S), (cx - 15 * S, 66 * S)], fill=(40, 66, 62))  # sunken cheek
    d.polygon([(cx + 19 * S, 56 * S), (cx + 12 * S, 60 * S), (cx + 15 * S, 66 * S)], fill=(30, 52, 50))
    # brows, eye sockets with neon eyes
    for sx in (-1, 1):
        ex = cx + sx * 9 * S
        d.polygon([(ex - 7 * S, 49 * S), (ex + 7 * S, 49 * S), (ex + 6 * S, 56 * S), (ex - 6 * S, 56 * S)], fill=(4, 8, 10))
        d.line([(ex - 8 * S, (47 - sx * 0) * S), (ex + 6 * S * sx * -1 + 0, (49 + 0) * S)], fill=(10, 20, 20), width=5)
    img = blob(img, lambda g: [g.ellipse([cx + s * 9 * S - 6 * S, 49 * S, cx + s * 9 * S + 6 * S, 57 * S], fill=(40, 255, 120)) for s in (-1, 1)], 9)
    d = ImageDraw.Draw(img)
    for sx in (-1, 1):
        ex = cx + sx * 9 * S
        d.ellipse([ex - 3 * S, 51 * S, ex + 3 * S, 55 * S], fill=(120, 255, 160))
    # nose hole, long grin with teeth, beard
    d.polygon([(cx - 3 * S, 58 * S), (cx + 3 * S, 58 * S), (cx, 64 * S)], fill=(6, 10, 12))
    d.polygon([(cx - 12 * S, 66 * S), (cx + 12 * S, 66 * S), (cx + 9 * S, 71 * S), (cx - 9 * S, 71 * S)], fill=(6, 8, 10))
    for k in range(7):
        tx = cx - 10 * S + k * 3 * S
        d.rectangle([tx, 66 * S, tx + 2 * S, 69 * S], fill=(200, 225, 210))
    d.polygon([(cx - 20 * S, 60 * S), (cx - 14 * S, 74 * S), (cx - 6 * S, 98 * S), (cx - 2 * S, 78 * S), (cx - 12 * S, 70 * S)], fill=(18, 30, 30))  # beard left
    d.polygon([(cx + 20 * S, 60 * S), (cx + 14 * S, 74 * S), (cx + 8 * S, 96 * S), (cx + 2 * S, 78 * S), (cx + 12 * S, 70 * S)], fill=(14, 24, 24))
    for bxx in (-6, 8):  # braids with beads
        for k in range(5):
            d.ellipse([cx + bxx * S, (84 + k * 4) * S, cx + (bxx + 3) * S, (87 + k * 4) * S], fill=(90, 170, 150))
    # tricorne hat with a skull badge, a long torn feather
    hat = [(cx - 40 * S, 44 * S), (cx - 24 * S, 22 * S), (cx - 4 * S, 12 * S), (cx + 24 * S, 20 * S), (cx + 42 * S, 42 * S), (cx + 20 * S, 38 * S), (cx - 20 * S, 38 * S)]
    d.polygon(hat, fill=(6, 10, 12), outline=(70, 190, 165))
    d.polygon([(cx - 24 * S, 22 * S), (cx - 4 * S, 12 * S), (cx - 4 * S, 38 * S), (cx - 20 * S, 38 * S)], fill=(12, 20, 22))
    d.line([(cx - 40 * S, 44 * S), (cx - 20 * S, 38 * S), (cx + 20 * S, 38 * S), (cx + 42 * S, 42 * S)], fill=(100, 230, 195), width=4)
    d.ellipse([cx - 6 * S, 24 * S, cx + 6 * S, 34 * S], fill=(190, 230, 215))  # skull badge
    d.rectangle([cx - 3 * S, 33 * S, cx + 3 * S, 36 * S], fill=(190, 230, 215))
    d.ellipse([cx - 4 * S, 27 * S, cx - 1 * S, 31 * S], fill=(4, 8, 10))
    d.ellipse([cx + 1 * S, 27 * S, cx + 4 * S, 31 * S], fill=(4, 8, 10))
    d.line([(cx + 30 * S, 26 * S), (cx + 52 * S, 8 * S), (cx + 58 * S, 20 * S)], fill=(80, 200, 175), width=4)  # feather
    # rim light from the ghost ship on the face, hat and coat (right side)
    img = blob(img, lambda g: g.line([(cx + 21 * S, 44 * S), (cx + 22 * S, 60 * S), (cx + 15 * S, 70 * S)], fill=(40, 200, 160), width=6), 6)
    # reduce: down to 128, a limited palette, no blur
    small = img.resize((128, 128), Image.BOX)
    small = small.quantize(colors=28, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    small.save(OUT)
    print("wrote", OUT)


main()
