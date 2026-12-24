"""
BS-1b: the ships of the boarding screen. The game's own 3D models (tools/render_ship.py), without sails, masts and rigging and with
a wider deck (room for the crews), pointing south (bow down) and turned a little away from each other.

    uv run --with numpy --with pillow tools/render_boarding.py

Writes client/public/assets/boarding/ships_big.png and ships_small.png (all classes, both owners, two turns in one picture each)
and client/src/data/boardingArt.json: where each picture lies in the sheet, where the middle of the ship is in it, and the shape
of its deck (half width and height along the hull), so the screen can put men exactly on the planks.
The masts are not in the pictures: the screen draws them itself, over the men who stand behind them.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import render_ship as rs

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "client" / "public" / "assets" / "boarding"
META = ROOT / "client" / "src" / "data" / "boardingArt.json"
SIZES = {"big": 8.0, "small": 5.0}  # pixels per metre of a SLOOP; longer ships are drawn at a smaller scale to fit the scene
TURNS = (0, 12)  # degrees away from the other ship: 0 = side by side (after the ships closed), 12 = before
GUN = 0.6  # deck guns are drawn this much smaller (the developer's wish: more room for men)
SAMPLES = 25  # points along the hull in the deck profile
NEST = 11.4  # height of the mast tops over the deck, in metres of the sloop's scale

# half: half of the widened hull; grow: how much bigger than the sloop it looks; masts: x of the masts with a top; bare: x of a mast without one.
CLASSES = {
    "sloop": dict(length=30.0, half=7.0, grow=1.0, masts=[2.0], bare=[], helm=-9.6),
    "caravel": dict(length=38.0, half=8.8, grow=1.06, masts=[0.5, 11.0], bare=[-10.5], helm=-13.0),
    "brigantine": dict(length=40.0, half=9.2, grow=1.1, masts=[-4.0, 9.0], bare=[], helm=-14.2),
    "fluyt": dict(length=52.0, half=14.0, grow=1.1, masts=[0.0, 14.0], bare=[-15.0], helm=-18.0),
    "frigate": dict(length=70.0, half=14.8, grow=1.22, masts=[2.0, -17.0], bare=[19.0], helm=-26.0),
}
CLOTH = {rs.SAIL, rs.SAIL_SEAM, rs.SAIL_JIB, rs.FLAG, rs.ROPE}


def build(name: str, owner: str) -> tuple[rs.Model, list[float], list[float]]:
    """The model for this screen, and its deck: half width and height at SAMPLES points from stern to bow."""
    spec = CLASSES[name]
    hulls: list[rs.Hull] = []
    real_gun, real_hull_init = rs.deck_gun, rs.Hull.__init__
    beam = {"sloop": 5.0, "caravel": 5.6, "brigantine": 6.0, "fluyt": 7.6, "frigate": 9.0}[name]
    wide = spec["half"] / beam

    def small_gun(m: rs.Model, gx: float, side: int, w: float, d: float) -> None:
        part = rs.Model()
        real_gun(part, gx, side, w, d)
        at = np.array([gx, side * (w - 0.1), d])
        shrink = np.array([GUN, GUN / wide, GUN])
        for a, b, c, colour, detail in part.triangles:
            m.triangles.append((at + (a - at) * shrink, at + (b - at) * shrink, at + (c - at) * shrink, colour, detail))

    def init(self: rs.Hull, *args: object) -> None:
        real_hull_init(self, *args)
        hulls.append(self)

    rs.deck_gun, rs.Hull.__init__ = small_gun, init  # type: ignore[method-assign]
    try:
        m = getattr(rs, f"build_{name}")(rs.OWNERS[owner])
    finally:
        rs.deck_gun, rs.Hull.__init__ = real_gun, real_hull_init
    kept = []
    for a, b, c, colour, detail in m.triangles:
        pts = np.array([a, b, c])
        lo, hi = pts[:, 2].min(), pts[:, 2].max()
        spar = colour in (rs.WOOD, rs.WOOD_DARK)
        if colour in CLOTH or hi > 13.5 or (spar and lo > 5.5 and np.abs(pts[:, 1]).max() > 2.0 and np.ptp(pts[:, 0]) > 2.5):
            continue  # sails, ropes, flags; masts and yards; booms
        if spar and np.abs(pts[:, 1]).max() > beam + 0.4:
            continue  # the far ends of the booms
        pts[:, 1] *= wide
        kept.append((pts[0], pts[1], pts[2], colour, detail))
    m.triangles = kept
    # The front wall of the quarterdeck, where the hull builder leaves a slit (seen only at this size).
    aft = {"sloop": 0.27, "caravel": 0.3, "brigantine": 0.25, "fluyt": 0.2, "frigate": 0.28}[name]
    n = max(16, int(spec["length"] / 2))
    t = math.ceil(aft * n) / n
    x = -spec["length"] / 2 + spec["length"] * t
    if hulls:
        w, low, rise = hulls[0].width_at(x) * hulls[0].s.tumble * wide - 0.8, hulls[0].sheer(t) - 0.9, hulls[0].s.aft_rise
    else:
        w, low, rise = spec["half"] - 0.8, 3.2 + 1.2 * (2 * t - 1) ** 2 - 0.9, 1.0
    m.quad((x, -w, low), (x, w, low), (x, w, low + rise), (x, -w, low + rise), rs.WOOD)
    xs = [-spec["length"] / 2 + spec["length"] * i / (SAMPLES - 1) for i in range(SAMPLES)]
    if hulls:
        h = hulls[0]
        half = [h.width_at(x) * h.s.tumble * wide for x in xs]
        deck = [h.deck(x) for x in xs]
    else:  # the sloop has its own builder: the same formulas
        def share(t: float) -> float:
            return 0.62 + 0.38 * math.sin(math.pi / 2 * t / 0.35) if t < 0.35 else 1.0 if t < 0.55 else max(0.0, 1 - ((t - 0.55) / 0.45) ** 2.2)
        ts = [i / (SAMPLES - 1) for i in range(SAMPLES)]
        half = [spec["half"] * share(t) for t in ts]
        deck = [2.3 + 1.2 * (2 * t - 1) ** 2 + (1.0 if t < 0.27 else 0.0) for t in ts]
    return m, half, deck


# The people. Every letter is an ink; a row of letters is a row of pixels. Three kinds of sailor a nation, one officer.
# Our own drawings: the clothes of about 1700 (red coats and a tricorne for the English, a steel morion for the Spanish...).
INK = {"H": "#6a4423", "S": "#e8b890", "E": "#1a120c", "N": "#22305e", "W": "#f3f1ea", "B": "#4b2f18", "P": "#57506a", "K": "#17141a", "J": "#1d1b22", "D": "#4a2c18", "T": "#d8402c", "R": "#c52a20", "U": "#2b52b8", "Y": "#d9a53a", "O": "#e07a22", "G": "#5d7a48", "L": "#8a6a4a", "M": "#cdd5de", "m": "#94a1b0"}
CREW = {
    "pirates": [
        [".TTTTTT..", "TTTTTTT..", "..SSSSS..", "..SSESE..", "..SSSSS..", ".NNNNNNN.", ".WWWWWSS.", ".NNNNNNN.", ".BBBBBBB.", "..PPPPP..", "..PP.PP..", "..KK.KK.."],
        ["..HHHHH..", ".HHHHHHH.", "..SSSSS..", "..SSESE..", "..SDDDS..", ".JJWNWJJ.", ".JJNWNSS.", ".JJWNWJJ.", ".BBBBBBB.", "..PPPPP..", "..PP.PP..", "..KK.KK.."],
        [".TTTTTT..", "T.TTTTT..", "..SSSSS..", "..SSESE..", "..SSSSS..", ".JJJWJJJ.", ".JJJNJSS.", ".JJJWJJJ.", ".BBBBBBB.", "..PPPPP..", "..PP.PP..", "..KK.KK.."],
    ],
    "england": [
        ["..KKKKK..", "WKKKKKKW.", "..SSSSS..", "..SSESE..", "..SSSSS..", ".RWRRRWR.", ".RRWRWSS.", ".RRRWRRR.", ".BBBBBBB.", "..WWWWW..", "..WW.WW..", "..KK.KK.."],
        ["..KKKKK..", ".KKKKKKK.", "..SSSSS..", "..SSESE..", "..SSSSS..", ".RRRWRRR.", ".RRRWRSS.", ".RRRWRRR.", ".BBBBBBB.", "..WWWWW..", "..WW.WW..", "..KK.KK.."],
    ],
    "france": [
        ["..KKKKK..", "WKKKKKKW.", "..SSSSS..", "..SSESE..", "..SSSSS..", ".UUWWWUU.", ".UUWWWSS.", ".UUUWUUU.", ".WWWWWWW.", "..WWWWW..", "..WW.WW..", "..KK.KK.."],
        ["..UUUUU..", ".WWWWWWW.", "..SSSSS..", "..SSESE..", "..SSSSS..", ".WWUWUWW.", ".UUWUWSS.", ".WWUWUWW.", ".UUUUUUU.", "..WWWWW..", "..WW.WW..", "..KK.KK.."],
    ],
    "netherlands": [
        ["..HHHHH..", "HHHHHHHHH", "..SSSSS..", "..SSESE..", "..SSSSS..", ".YYWWWYY.", ".YYYYYSS.", ".YYYYYYY.", ".BBBBBBB.", "..HHHHH..", "..HH.HH..", "..KK.KK.."],
        ["..OOOOO..", ".OOOOOOO.", "..SSSSS..", "..SSESE..", "..SSSSS..", ".GGWWWGG.", ".GGGGGSS.", ".GGGGGGG.", ".BBBBBBB.", "..PPPPP..", "..PP.PP..", "..KK.KK.."],
        ["..HHHHH..", "HHHHHHHHH", "..SSSSS..", "..SSESE..", "..SDDDS..", ".LLLLLLL.", ".LLWWLSS.", ".LLLLLLL.", ".BBBBBBB.", "..HHHHH..", "..HH.HH..", "..KK.KK.."],
    ],
    "spain": [
        ["...MMM...", ".MMMMMM..", "MMMMMMMMM", "..SSESE..", "..SDDDS..", ".YMMMMMY.", ".RMmMMSS.", ".YMMMmMY.", ".BBBBBBB.", "..RRRRR..", "..RR.RR..", "..KK.KK.."],
        ["...MMM...", ".MMMMMM..", "MMMMMMMMM", "..SSESE..", "..SSSSS..", ".RMMMMMR.", ".YMmMMSS.", ".RMMMmMR.", ".BBBBBBB.", "..YYYYY..", "..YY.YY..", "..KK.KK.."],
    ],
}
OFFICER = {
    "std": ["..ff..........", ".ffff.gggg....", ".fffHHHHHHH...", "gHHHHHaaHHHHg.", ".gggggggggggg.", "..wwSSSSSS....", "..wwSSESES....", ".wwwSSSSSS....", ".wwwwSSSS.....", ".ggCCLLCCgg...", ".ggCCLLCCgg...", "..CCCgLgCCSS..", "..CCCgLgCC....", "..CCCqqqCC....", "...VV..VV.....", "...VV..VV.....", "...KK..KK....."],
    "spain": ["....ff........", "...ffff.......", "...gMMMMg.....", "..MMMMaMMM....", "gMMMMMMMMMMg..", "..wwSSSSSS....", "..wwSSESES....", "...wSDDDDS....", "...LLLLLLL....", ".ggMMMMMMgg...", ".ggMmMMMMgg...", "..CMMMgMMCSS..", "..CMmMgMMC....", "..CqqqqqqC....", "...VV..VV.....", "...VV..VV.....", "...KK..KK....."],
    "netherlands": [".fff..........", ".ffffHHHH.....", "..ffHHHHHH....", "..HHHHaHHHH...", "HHHHHHHHHHHHH.", "..wwSSSSSS....", "..wwSSESES....", "..wwSDDDDS....", "...LLLLLLL....", "..CLLLLLLC....", "..CCCCCCCC....", "..CqqCCCCCSS..", "..CCqqCCCC....", "..CCCqqCCC....", "...VV..VV.....", "...VV..VV.....", "...KK..KK....."],
}
# What each nation changes in the inks of its officer: C = the coat, f = the feather, w = the hair, V = the breeches, q = the sash.
OFFICER_INK = {
    "england": {"C": "#c52a20", "f": "#ffffff", "w": "#f4f2ec", "H": "#17141a", "V": "#f3f1ea", "q": "#f3f1ea"},
    "france": {"C": "#2b52b8", "f": "#ffffff", "w": "#f4f2ec", "H": "#17141a", "V": "#f3f1ea", "q": "#c52a20"},
    "pirates": {"C": "#1d1b22", "f": "#e23a2c", "w": "#3a2414", "H": "#17141a", "V": "#57506a", "q": "#e8b01c", "L": "#f3f1ea"},
    "spain": {"C": "#c52a20", "f": "#e23a2c", "w": "#2a1a10", "V": "#c52a20", "q": "#c52a20"},
    "netherlands": {"C": "#4d4337", "f": "#f08a2a", "w": "#8a5a2c", "H": "#2a2320", "V": "#5b4a38", "q": "#f08a2a"},
}
POSES = ("sabre", "musket", "axe", "chop", "pike", "lie")
KINDS = 4  # three sailors and the officer
MAN_W, MAN_H, FEET = 36, 26, (13, 22)  # one picture at scale 1, and where the feet stand in it


def rgba(colour: str) -> tuple[int, int, int, int]:
    return (int(colour[1:3], 16), int(colour[3:5], 16), int(colour[5:7], 16), 255)


def grown(im: Image.Image, k: float) -> Image.Image:
    """Pixel art 1.5 times bigger without blur: first 3 x with rounded corners (the Scale3x rule), then every second pixel."""
    if k == 1:
        return im
    w, h = im.size
    src = im.load()
    big = Image.new("RGBA", (w * 3, h * 3))
    out = big.load()
    get = lambda x, y: src[min(w - 1, max(0, x)), min(h - 1, max(0, y))]
    for y in range(h):
        for x in range(w):
            b, d, e, f, g = get(x, y - 1), get(x - 1, y), get(x, y), get(x + 1, y), get(x, y + 1)
            cells = [[e] * 3 for _ in range(3)]
            if b != g and d != f:
                cells[0][0] = d if d == b else e
                cells[0][2] = f if b == f else e
                cells[2][0] = d if d == g else e
                cells[2][2] = f if g == f else e
            for j in range(3):
                for i in range(3):
                    out[x * 3 + i, y * 3 + j] = cells[j][i]
    return big.resize((int(w * k), int(h * k)), Image.Resampling.NEAREST)


def man(nation: str, kind: int, pose: str, k: float) -> Image.Image:
    """One man looking right. The body grows by `k`; the weapon is drawn after that, with sharp lines."""
    body = Image.new("RGBA", (MAN_W, MAN_H))
    officer = kind == KINDS - 1
    if officer:
        rows, inks = OFFICER.get(nation, OFFICER["std"]), {**INK, "g": "#ffd040", "a": "#fff3b0", "L": "#ffffff", **OFFICER_INK[nation]}
        ox, oy = 4, 5
    else:
        rows, inks = CREW[nation][kind % len(CREW[nation])], INK
        ox, oy = 6, 10
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != ".":
                body.putpixel((ox + x, oy + y), rgba(inks[c]))
    im = grown(body, k)
    d = ImageDraw.Draw(im)
    steel, wood = "#e6edf2", "#9a6430"
    thick = 1 if k == 1 else 2
    z = lambda *v: [round(a * k) for a in v]
    if pose == "sabre":
        s = 1 if officer else 0
        d.line(z(15 + s, 15, 17 + s, 12), fill=steel, width=thick)
        d.line(z(17 + s, 12, 17 + s, 8), fill=steel, width=thick)
        d.rectangle(z(14 + s, 15, 15 + s, 16), fill="#ffd54a")
    elif pose == "musket":
        d.line(z(8, 16, 15, 15), fill="#7a4d24", width=thick + 1)
        d.line(z(15, 15, 24, 15), fill="#8b97a4", width=thick)
    elif pose == "axe":
        d.line(z(16, 8, 16, 17), fill=wood, width=thick)
        d.rectangle(z(17, 6, 21, 10), fill=steel)
    elif pose == "chop":
        d.line(z(13, 16, 21, 17), fill=wood, width=thick)
        d.rectangle(z(20, 14, 24, 19), fill=steel)
    elif pose == "pike":
        d.line(z(6, 18, 29, 9), fill="#c48d4e", width=thick)
        d.line(z(29, 9, 33, 7), fill="#ffffff", width=thick)
    out = Image.new("RGBA", im.size)
    p, q = im.load(), out.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if p[x, y][3] == 0 and any(0 <= x + a < w and 0 <= y + b < h and p[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                q[x, y] = (18, 12, 10, 255)
    out.alpha_composite(im)
    if pose != "lie":
        return out
    # Hurt: he lies on his back, a white bandage with a red cross on him; the middle of him where the feet would be.
    lying = out.crop(out.getbbox()).rotate(-90, expand=True)
    d = ImageDraw.Draw(lying)
    cx, cy = lying.width // 2, lying.height // 2
    r = 3 if k == 1 else 4
    d.rectangle([cx - r, cy - r, cx + r, cy + r], fill="#ffffff", outline="#160e0a")
    d.line([cx, cy - r + 1, cx, cy + r - 1], fill="#e0392c", width=thick)
    d.line([cx - r + 1, cy, cx + r - 1, cy], fill="#e0392c", width=thick)
    flat = Image.new("RGBA", im.size)
    flat.paste(lying, (max(0, round(FEET[0] * k - lying.width / 2)), round(FEET[1] * k - lying.height)))
    return flat


def people(meta: dict) -> None:
    """One sheet a size: a row for every nation and pose, a column for every kind. Frame = nation * poses * kinds + pose * kinds + kind."""
    meta["people"] = {"nations": list(CREW), "poses": list(POSES), "kinds": KINDS, "sizes": {}}
    for size, k in (("big", 1.5), ("small", 1.0)):
        w, h = int(MAN_W * k), int(MAN_H * k)
        columns = KINDS * len(POSES)
        sheet = Image.new("RGBA", (w * columns, h * len(CREW)))
        for n, nation in enumerate(CREW):
            for i, pose in enumerate(POSES):
                for kind in range(KINDS):
                    sheet.paste(man(nation, kind, pose, k), ((i * KINDS + kind) * w, n * h))
        sheet.save(OUT_DIR / f"people_{size}.png")
        meta["people"]["sizes"][size] = dict(w=w, h=h, x=round(FEET[0] * k), y=round(FEET[1] * k))
        print("people", size, sheet.size, (OUT_DIR / f"people_{size}.png").stat().st_size)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    meta: dict = {"nestM": NEST, "heightScale": rs.HEIGHT_SCALE, "turn": TURNS[1], "sizes": {}, "classes": {}}
    for size, base in SIZES.items():
        pictures = []
        for name, spec in CLASSES.items():
            p = base * 30.0 / spec["length"] * spec["grow"]
            for owner in rs.OWNERS:
                m, half, deck = build(name, owner)
                meta["classes"][name] = dict(length=spec["length"], grow=spec["grow"], masts=spec["masts"], bare=spec["bare"], hull=spec["half"], helm=spec["helm"], half=[round(v, 2) for v in half], deck=[round(v, 2) for v in deck])
                for turn in TURNS:
                    # The player's ship lies on the left and turns its bow to the left (away from the other), the enemy's mirrors it.
                    deg = 90 + turn if owner == "player" else 90 - turn
                    frame = int(spec["length"] * p * 1.9)
                    im, _ = rs.render_frame(m, math.radians(deg), frame, (frame / 2, frame / 2), p)
                    x0, y0, x1, y1 = im.getbbox()
                    pictures.append((f"{name}-{owner}-{turn}", im.crop((x0, y0, x1, y1)), frame / 2 - x0, frame / 2 - y0))
        # Shelves: the tallest first, rows of at most 1024 px.
        pictures.sort(key=lambda q: -q[1].height)
        x = y = row = 0
        frames = {}
        for key, im, ax, ay in pictures:
            if x + im.width > 1024:
                x, y, row = 0, y + row + 1, 0
            frames[key] = dict(x=x, y=y, w=im.width, h=im.height, ax=round(ax, 1), ay=round(ay, 1))
            x += im.width + 1
            row = max(row, im.height)
        sheet = Image.new("RGBA", (1024, y + row))
        for key, im, _, _ in pictures:
            sheet.paste(im, (frames[key]["x"], frames[key]["y"]))
        sheet.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT_DIR / f"ships_{size}.png")
        meta["sizes"][size] = dict(scale=base, frames=frames)
        print(size, sheet.size, (OUT_DIR / f"ships_{size}.png").stat().st_size)
    people(meta)
    META.write_text(json.dumps(meta, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
