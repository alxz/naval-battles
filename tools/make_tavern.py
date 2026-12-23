# TAV-1: the room of a tavern, about 1680, by day and by night: client/public/assets/tavern/ (216 x 360, pixel art).
# Every thing is drawn by this code. A figure is drawn on its own layer, shaded from the lamp side and given a dark outline. The
# picture is kept in layers (room, tables with their guests, counter) so the keeper and the waitress can move between them; the light
# of the candles and lanterns is a map of its own that the game lays over the finished frame (view/tavernStage.ts).
#   uv run --with numpy --with pillow tools/make_tavern.py
from pathlib import Path
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 216, 360
OUT = Path(__file__).resolve().parents[1] / 'client' / 'public' / 'assets' / 'tavern'
INK = (26, 16, 12, 255)
rnd = random.Random(7)


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c[:3]) + (255,)


def layer():
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def finish(base, im, lit=1, outline=True):
    """Volume: the edge toward the lamp is lighter, the other darker; then an outline, then onto the room."""
    a = np.array(im).astype(float)
    m = a[..., 3] > 0
    def moved(dx, dy):
        return np.roll(np.roll(m, dy, 0), dx, 1)
    light = m & ~moved(lit * 2, 1)   # no neighbour toward the lamp
    dark = m & ~moved(-lit * 2, -1)
    a[..., :3][light] *= 1.18
    a[..., :3][dark] *= 0.72
    out = np.clip(a, 0, 255).astype(np.uint8)
    if outline:
        near = moved(1, 0) | moved(-1, 0) | moved(0, 1) | moved(0, -1)
        out[near & ~m] = INK
    base.alpha_composite(Image.fromarray(out, 'RGBA'))


# ---------------------------------------------------------------- the room

def window(d, x, y, w, h, night):
    d.rectangle([x - 4, y - 4, x + w + 3, y + h + 4], fill=(62, 38, 22))
    sky_top, sky_low = ((14, 20, 46), (34, 48, 90)) if night else ((96, 156, 214), (190, 220, 236))
    sea = (18, 34, 66) if night else (40, 112, 150)
    hor = y + int(h * 0.62)
    for i in range(y, hor):
        t = (i - y) / max(1, hor - y)
        d.line([(x, i), (x + w - 1, i)], fill=tuple(int(a + (b - a) * t) for a, b in zip(sky_top, sky_low)))
    d.rectangle([x, hor, x + w - 1, y + h], fill=sea)
    for i in range(14):
        sx, sy = x + rnd.randrange(w - 4), hor + 2 + rnd.randrange(max(1, y + h - hor - 3))
        d.line([(sx, sy), (sx + 3, sy)], fill=(150, 170, 200) if night else (170, 214, 224))
    if night:
        for i in range(12):
            d.point((x + rnd.randrange(w), y + rnd.randrange(max(1, hor - y - 4))), fill=(240, 236, 200))
        d.ellipse([x + w - 15, y + 5, x + w - 6, y + 14], fill=(238, 232, 196))
        d.ellipse([x + w - 18, y + 3, x + w - 10, y + 11], fill=(20, 28, 58))
    else:
        for cx, cy in ((x + 8, y + 8), (x + 16, y + 7), (x + 12, y + 5)):
            d.ellipse([cx - 5, cy - 3, cx + 5, cy + 3], fill=(244, 246, 250))
    # a ship in the roads
    mx = x + int(w * 0.35)
    hull = (8, 10, 22) if night else (58, 36, 24)
    d.polygon([(mx - 8, hor + 1), (mx + 9, hor + 1), (mx + 6, hor + 5), (mx - 6, hor + 5)], fill=hull)
    d.line([(mx - 2, hor - 14), (mx - 2, hor)], fill=hull)
    d.line([(mx + 4, hor - 10), (mx + 4, hor)], fill=hull)
    sail = (96, 102, 130) if night else (240, 232, 206)
    d.polygon([(mx - 6, hor - 12), (mx + 1, hor - 12), (mx + 2, hor - 4), (mx - 7, hor - 4)], fill=sail)
    d.polygon([(mx + 2, hor - 8), (mx + 7, hor - 8), (mx + 8, hor - 3), (mx + 2, hor - 3)], fill=sail)
    frame = (84, 52, 30)
    d.rectangle([x + w // 2 - 1, y, x + w // 2, y + h], fill=frame)
    d.rectangle([x, y + h // 2 - 1, x + w - 1, y + h // 2], fill=frame)
    d.rectangle([x - 6, y + h + 3, x + w + 5, y + h + 6], fill=(122, 80, 44))


def room(night):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    d = ImageDraw.Draw(im)
    # the wall: old plaster above, planks below
    for y in range(0, 176):
        d.line([(0, y), (W, y)], fill=(166, 132, 92))
    for _ in range(1500):
        x, y = rnd.randrange(W), rnd.randrange(130)
        d.point((x, y), fill=rnd.choice([(178, 144, 102), (152, 120, 82), (160, 128, 90)]))
    for x in range(0, W, 13):
        c = rnd.choice([(108, 68, 40), (100, 62, 36), (116, 74, 42)])
        d.rectangle([x, 126, x + 12, 178], fill=c)
        d.line([(x, 126), (x, 178)], fill=(60, 36, 20))
    d.rectangle([0, 123, W, 127], fill=(72, 44, 26))
    # beams
    d.rectangle([0, 0, W, 13], fill=(64, 38, 22))
    d.line([(0, 13), (W, 13)], fill=(38, 22, 12))
    for x in (0, 112, W - 7):
        d.rectangle([x, 0, x + 6, 178], fill=(76, 46, 28))
        d.line([(x + 1, 0), (x + 1, 178)], fill=(108, 70, 42))
    # the floor, planks running away from us
    d.rectangle([0, 178, W, H], fill=(112, 76, 46))
    y = 178
    step = 6
    row = 0
    while y < H:
        d.line([(0, y), (W, y)], fill=(74, 46, 28))
        for x in range((row * 47) % 70 - 40, W, 70):
            d.line([(x, y), (x, y + step)], fill=(74, 46, 28))
            d.point((x + 3, y + step // 2), fill=(52, 32, 20))
        for _ in range(40):
            gx, gy = rnd.randrange(W), y + 1 + rnd.randrange(max(1, step - 1))
            d.line([(gx, gy), (gx + rnd.randrange(2, 7), gy)], fill=rnd.choice([(122, 84, 52), (102, 68, 42)]))
        y += step
        step = min(17, step + 1)
        row += 1
    window(d, 20, 32, 40, 52, night)
    window(d, 70, 32, 32, 52, night)
    # a shelf with jugs and a chart on the wall
    d.rectangle([18, 104, 62, 107], fill=(84, 52, 30))
    for i, c in enumerate([(120, 130, 140), (150, 90, 60), (90, 110, 80), (170, 150, 120)]):
        x = 21 + i * 11
        d.ellipse([x, 95, x + 8, 104], fill=c, outline=INK[:3])
        d.rectangle([x + 2, 91, x + 6, 96], fill=c, outline=INK[:3])
    d.rectangle([70, 96, 104, 119], fill=(214, 190, 140), outline=(84, 52, 30))
    d.polygon([(74, 108), (82, 101), (90, 106), (86, 114), (77, 113)], fill=(150, 160, 100))
    d.polygon([(92, 102), (100, 105), (97, 112), (93, 109)], fill=(150, 160, 100))
    d.line([(76, 116), (86, 108), (98, 114)], fill=(150, 50, 40))
    return im


def barrel(d, x, y, r, tap=True):
    d.ellipse([x - r, y - r, x + r, y + r], fill=(132, 84, 46), outline=INK[:3])
    d.ellipse([x - r + 3, y - r + 3, x + r - 3, y + r - 3], fill=(154, 102, 58), outline=(90, 56, 30))
    for k in range(-r + 6, r - 4, 4):
        d.line([(x + k, y - r + 5), (x + k, y + r - 5)], fill=(128, 82, 46))
    d.arc([x - r + 1, y - r + 1, x + r - 1, y + r - 1], 200, 340, fill=(70, 72, 78), width=2)
    d.arc([x - r + 1, y - r + 1, x + r - 1, y + r - 1], 20, 160, fill=(70, 72, 78), width=2)
    if tap:
        d.rectangle([x - 1, y + 2, x + 1, y + 7], fill=(214, 172, 70))
        d.rectangle([x - 3, y + 1, x + 3, y + 2], fill=(236, 200, 100))


# ---------------------------------------------------------------- people

def head(d, cx, cy, p, look=0):
    """A face about 15 px wide: skin, eyes with whites, brows, nose, mouth; hair, beard, hat by the person."""
    skin, hair = p['skin'], p.get('hair', (60, 36, 20))
    if p.get('long'):
        d.ellipse([cx - 9, cy - 8, cx + 9, cy + 9], fill=hair)
        d.rectangle([cx - 9, cy, cx + 9, cy + 12], fill=hair)
    d.ellipse([cx - 7, cy - 8, cx + 7, cy + 7], fill=skin)
    d.polygon([(cx - 6, cy + 2), (cx + 6, cy + 2), (cx + 3, cy + 9), (cx - 3, cy + 9)], fill=skin)
    d.rectangle([cx - 8, cy - 1, cx - 7, cy + 2], fill=shade(skin, 0.86))
    d.rectangle([cx + 7, cy - 1, cx + 8, cy + 2], fill=shade(skin, 0.86))
    for s in (-1, 1):
        ex = cx + s * 3 + look
        d.line([(ex - 1, cy - 3), (ex + 1, cy - 3)], fill=shade(hair, 0.7))
        d.point((ex - 1, cy - 1), fill=(236, 230, 220))
        d.point((ex + 1, cy - 1), fill=(236, 230, 220))
        d.point((ex, cy - 1), fill=(34, 24, 20))
    d.line([(cx + look, cy), (cx + look, cy + 2)], fill=shade(skin, 0.74))
    d.point((cx + look + 1, cy + 3), fill=shade(skin, 0.7))
    d.line([(cx - 2 + look, cy + 5), (cx + 2 + look, cy + 5)], fill=(146, 72, 62))
    if p.get('lips'):
        d.line([(cx - 2 + look, cy + 5), (cx + 2 + look, cy + 5)], fill=(176, 66, 70))
        d.point((cx - 5, cy + 2), fill=(214, 120, 110))
        d.point((cx + 5, cy + 2), fill=(214, 120, 110))
    b = p.get('beard')
    if b == 'full':
        d.polygon([(cx - 7, cy + 2), (cx - 3, cy + 4), (cx + 3, cy + 4), (cx + 7, cy + 2), (cx + 5, cy + 10), (cx, cy + 13), (cx - 5, cy + 10)], fill=hair)
        d.line([(cx - 2 + look, cy + 5), (cx + 2 + look, cy + 5)], fill=shade(hair, 0.55))
    elif b == 'moustache':
        d.line([(cx - 4 + look, cy + 4), (cx + 4 + look, cy + 4)], fill=hair, width=1)
        d.point((cx - 5 + look, cy + 5), fill=hair)
        d.point((cx + 5 + look, cy + 5), fill=hair)
    elif b == 'stubble':
        for i in range(-4, 5, 2):
            d.point((cx + i, cy + 6 + (i % 4 == 0)), fill=shade(skin, 0.62))
    hat = p.get('hat')
    if not p.get('bald') and hat not in ('kerchief', 'mob'):
        d.chord([cx - 8, cy - 10, cx + 8, cy + 2], 180, 360, fill=hair)
        d.line([(cx - 7, cy - 4), (cx - 7, cy + 2)], fill=hair)
        d.line([(cx + 7, cy - 4), (cx + 7, cy + 2)], fill=hair)
    hc = p.get('hatColour', (44, 30, 24))
    if hat == 'tricorn':
        d.chord([cx - 8, cy - 14, cx + 8, cy - 1], 180, 360, fill=hc)
        d.polygon([(cx - 14, cy - 9), (cx - 5, cy - 7), (cx, cy - 5), (cx + 5, cy - 7), (cx + 14, cy - 9), (cx + 7, cy - 4), (cx - 7, cy - 4)], fill=hc)
        d.line([(cx - 13, cy - 9), (cx - 5, cy - 7), (cx, cy - 5), (cx + 5, cy - 7), (cx + 13, cy - 9)], fill=(206, 166, 76))
    elif hat == 'kerchief':
        d.chord([cx - 8, cy - 11, cx + 8, cy + 1], 180, 360, fill=hc)
        d.polygon([(cx + 6, cy - 6), (cx + 12, cy - 2), (cx + 9, cy + 3), (cx + 6, cy - 2)], fill=hc)
        for i in (-4, 0, 4):
            d.point((cx + i, cy - 8), fill=(232, 220, 190))
    elif hat == 'wide':
        d.chord([cx - 8, cy - 16, cx + 8, cy - 1], 180, 360, fill=hc)
        d.ellipse([cx - 14, cy - 10, cx + 14, cy - 5], fill=hc)
        d.line([(cx - 7, cy - 10), (cx + 7, cy - 10)], fill=(150, 40, 34))
        d.line([(cx + 6, cy - 11), (cx + 14, cy - 16)], fill=(228, 224, 214), width=2)
    elif hat == 'mob':
        d.ellipse([cx - 9, cy - 12, cx + 9, cy - 2], fill=(232, 226, 210))
        d.line([(cx - 8, cy - 4), (cx + 8, cy - 4)], fill=(186, 178, 162))
        d.line([(cx - 7, cy - 3), (cx - 8, cy + 3)], fill=hair)
        d.line([(cx + 7, cy - 3), (cx + 8, cy + 3)], fill=hair)
    elif hat == 'knit':
        d.chord([cx - 8, cy - 13, cx + 8, cy + 2], 180, 360, fill=hc)
        d.rectangle([cx - 8, cy - 6, cx + 8, cy - 4], fill=shade(hc, 1.25))
    if p.get('patch'):
        d.line([(cx - 7, cy - 5), (cx + 6, cy + 1)], fill=(20, 14, 10))
        d.rectangle([cx + 2 + look, cy - 2, cx + 5 + look, cy + 1], fill=(20, 14, 10))
    if p.get('ring'):
        d.point((cx - 8, cy + 4), fill=(240, 200, 80))
        d.point((cx - 8, cy + 5), fill=(240, 200, 80))


def lady_head(base, cx, cy, p, look=0, lit=1):
    """A woman's face: a soft oval, lashes, red smiling lips, rouge; full hair with curls down to the shoulders, a ribbon, a flower or a cap."""
    skin, hair = p['skin'], p['hair']
    light = shade(hair, 1.45)
    back, d = layer()
    d.ellipse([cx - 11, cy - 11, cx + 11, cy + 7], fill=hair)
    for s in (-1, 1):  # curls falling to the shoulders
        for i, (dx, dy, r) in enumerate(((9, 3, 4), (10, 8, 4), (9, 13, 3), (11, 17, 2))):
            d.ellipse([cx + s * dx - r, cy + dy - r, cx + s * dx + r, cy + dy + r], fill=hair)
            d.point((cx + s * dx, cy + dy - 1), fill=light)
    finish(base, back, lit)
    im, d = layer()
    d.rectangle([cx - 2, cy + 6, cx + 2, cy + 12], fill=shade(skin, 0.9))
    d.ellipse([cx - 6, cy - 8, cx + 6, cy + 7], fill=skin)
    d.polygon([(cx - 5, cy + 3), (cx + 5, cy + 3), (cx + 1, cy + 8), (cx - 1, cy + 8)], fill=skin)
    d.chord([cx - 8, cy - 11, cx + 8, cy + 1], 180, 360, fill=hair)  # the fringe, parted
    d.polygon([(cx - 1, cy - 6), (cx + 1, cy - 6), (cx, cy - 10)], fill=shade(skin, 0.95))
    d.line([(cx - 7, cy - 5), (cx - 7, cy + 2)], fill=hair, width=2)
    d.line([(cx + 6, cy - 5), (cx + 6, cy + 2)], fill=hair, width=2)
    d.line([(cx - 5, cy - 8), (cx - 2, cy - 9)], fill=light)
    finish(base, im, lit)
    d = ImageDraw.Draw(base)
    for s in (-1, 1):
        ex = cx + s * 3 + look
        d.point((ex, cy - 3), fill=shade(skin, 0.66))
        d.line([(ex - 1, cy - 2), (ex + 1, cy - 2)], fill=(52, 30, 24))  # lashes
        d.point((ex + s * 2, cy - 3), fill=(52, 30, 24))
        d.point((ex - 1, cy - 1), fill=(244, 240, 232))
        d.point((ex + 1, cy - 1), fill=(244, 240, 232))
        d.point((ex, cy - 1), fill=(60, 90, 120) if p.get('blue') else (44, 26, 18))
        d.point((cx + s * 4, cy + 2), fill=(224, 118, 110))  # rouge
        d.point((cx + s * 5, cy + 2), fill=(224, 118, 110))
        d.point((cx + s * 7, cy + 4), fill=(250, 212, 90))  # earrings
        d.point((cx + s * 7, cy + 5), fill=(250, 212, 90))
    d.point((cx + look, cy + 1), fill=shade(skin, 0.8))
    red = (196, 52, 62)
    d.line([(cx - 2 + look, cy + 5), (cx + 2 + look, cy + 5)], fill=red)  # a smile: the corners up
    d.point((cx - 3 + look, cy + 4), fill=red)
    d.point((cx + 3 + look, cy + 4), fill=red)
    d.line([(cx - 1 + look, cy + 4), (cx + 1 + look, cy + 4)], fill=(250, 244, 236))
    top = p.get('top')
    if top in ('ribbon', 'flower'):
        deco, d = layer()
        if top == 'ribbon':
            c = p.get('hatColour', (176, 46, 52))
            d.polygon([(cx - 9, cy - 13), (cx - 2, cy - 10), (cx - 9, cy - 6)], fill=c)
            d.polygon([(cx + 3, cy - 13), (cx - 4, cy - 10), (cx + 3, cy - 6)], fill=c)
        else:
            for dx, dy in ((0, -2), (2, 0), (0, 2), (-2, 0)):
                d.ellipse([cx + 7 + dx - 2, cy - 7 + dy - 2, cx + 7 + dx + 1, cy - 7 + dy + 1], fill=(244, 232, 214))
            d.point((cx + 7, cy - 7), fill=(240, 180, 50))
        finish(base, deco, lit)


def lady(base, cx, cy, p, arms='table', look=0, lit=1, skip=0):
    """A woman from the waist up: narrow shoulders, puffed sleeves, a lace neckline, a laced bodice that narrows to the waist."""
    coat, skin = p['coat'], p['skin']
    top = cy + 9
    lace = (244, 238, 224)
    im, d = layer()
    d.polygon([(cx - 3, top), (cx + 3, top), (cx + 11, top + 5), (cx + 10, top + 14), (cx + 7, top + 27), (cx + 13, top + 36), (cx - 13, top + 36), (cx - 7, top + 27), (cx - 10, top + 14), (cx - 11, top + 5)], fill=coat)
    d.polygon([(cx - 8, top + 3), (cx - 2, top), (cx + 2, top), (cx + 8, top + 3), (cx + 6, top + 10), (cx - 6, top + 10)], fill=shade(skin, 0.96))
    d.line([(cx - 9, top + 4), (cx - 6, top + 11), (cx, top + 13), (cx + 6, top + 11), (cx + 9, top + 4)], fill=lace, width=2)
    for i in range(3):
        y = top + 16 + i * 4
        d.line([(cx - 3, y), (cx + 3, y + 3)], fill=(236, 204, 120))
        d.line([(cx + 3, y), (cx - 3, y + 3)], fill=(236, 204, 120))
    d.line([(cx - 8, top + 28), (cx + 8, top + 28)], fill=shade(coat, 0.55), width=2)
    finish(base, im, lit)
    ImageDraw.Draw(base).line([(cx - 3, top + 1), (cx, top + 3), (cx + 3, top + 1)], fill=(236, 200, 90))  # a necklace
    im, d = layer()

    def arm(pts, hand, side):
        d.ellipse([cx + side * 10 - 5, top + 3, cx + side * 10 + 5, top + 13], fill=shade(coat, 1.15))  # the puffed sleeve
        d.line(pts, fill=skin, width=4, joint='curve')
        d.line(pts[:2], fill=shade(coat, 1.15), width=5)
        d.ellipse([pts[1][0] - 3, pts[1][1] - 3, pts[1][0] + 3, pts[1][1] + 3], fill=lace)
        d.ellipse([hand[0] - 2, hand[1] - 2, hand[0] + 2, hand[1] + 2], fill=skin)

    for side in (() if arms == 'none' else (-1, 1)):
        if side == skip:
            continue
        sh = (cx + side * 10, top + 9)
        if arms == 'point' and side == -1:
            arm([sh, (cx - 18, top + 21), (cx - 21, top + 8)], (cx - 21, top + 6), side)
        else:
            arm([sh, (cx + side * 15, top + 24), (cx + side * 4, top + 30)], (cx + side * 3, top + 30), side)
    finish(base, im, lit)
    lady_head(base, cx, cy, p, look, lit)


def drink_arm(base, cx, cy, p, side, pose, lit=1):
    """The arm with the mug (side -1 or 1), laid over the table: 0 the mug stands on it, 1 on the way, 2 at the lips."""
    skin, top = p['skin'], cy + 9
    female = p.get('dress')
    wide = 10 if female else p.get('wide', 17) - 3
    sleeve = shade(p['coat'], 1.15) if female else (p.get('shirt', (222, 212, 188)) if p.get('sleeves') else p['coat'])
    elbow, hand, cup = (
        ((wide + 8, 25), (13, 29), (9, 23)),
        ((wide + 9, 22), (13, 17), (9, 11)),
        ((wide + 8, 18), (12, 2), (5, -7)),
    )[pose]
    at = lambda q: (cx + side * q[0], top + q[1])
    im, d = layer()
    if female:
        d.ellipse([cx + side * 10 - 5, top + 3, cx + side * 10 + 5, top + 13], fill=sleeve)
    d.line([at((wide, 9)), at(elbow), at(hand)], fill=skin if female else sleeve, width=4 if female else 7, joint='curve')
    if female:
        d.line([at((wide, 9)), at(elbow)], fill=sleeve, width=5)
    finish(base, im, lit)
    mug(base, at(cup)[0], at(cup)[1], lit)
    im, d = layer()
    h = at(hand)
    d.ellipse([h[0] - 3, h[1] - 3, h[0] + 3, h[1] + 3], fill=skin)
    finish(base, im, lit)


def person(base, cx, cy, p, arms='table', look=0, lit=1, skip=0):
    if p.get('dress') and not p.get('hat') == 'mob':
        lady(base, cx, cy, p, arms=arms, look=look, lit=lit, skip=skip)
        return
    """Head at (cx, cy), the body below it; `arms`: table (forearms forward), mug (drinks), point (talks with the hand)."""
    coat, skin = p['coat'], p['skin']
    shirt = p.get('shirt', (222, 212, 188))
    im, d = layer()
    top = cy + 9
    wide = p.get('wide', 17)
    d.polygon([(cx - 5, top), (cx + 5, top), (cx + wide, top + 7), (cx + wide - 2, top + 36), (cx - wide + 2, top + 36), (cx - wide, top + 7)], fill=coat)
    d.rectangle([cx - 3, top - 3, cx + 3, top + 2], fill=shade(skin, 0.84))
    if p.get('dress'):
        d.polygon([(cx - 6, top), (cx + 6, top), (cx + 4, top + 8), (cx - 4, top + 8)], fill=shade(skin, 0.95))
        d.polygon([(cx - 8, top), (cx - 4, top + 8), (cx + 4, top + 8), (cx + 8, top), (cx + 9, top + 3), (cx + 5, top + 11), (cx - 5, top + 11), (cx - 9, top + 3)], fill=shirt)
        for i in range(3):
            d.line([(cx - 3, top + 14 + i * 4), (cx + 3, top + 17 + i * 4)], fill=shade(coat, 0.55))
            d.line([(cx + 3, top + 14 + i * 4), (cx - 3, top + 17 + i * 4)], fill=shade(coat, 0.55))
    else:
        d.polygon([(cx - 5, top), (cx + 5, top), (cx, top + 16)], fill=shirt)
        d.line([(cx - 6, top), (cx - 1, top + 18)], fill=shade(coat, 1.35), width=2)
        d.line([(cx + 6, top), (cx + 1, top + 18)], fill=shade(coat, 1.35), width=2)
        for i in range(3):
            d.point((cx + 3, top + 21 + i * 4), fill=(224, 184, 80))
        if p.get('belt'):
            d.rectangle([cx - wide + 3, top + 28, cx + wide - 3, top + 31], fill=(46, 30, 20))
            d.rectangle([cx - 2, top + 28, cx + 2, top + 31], fill=(214, 172, 70))
    finish(base, im, lit)
    im, d = layer()
    sleeve = shirt if p.get('sleeves') else coat

    def arm(pts, hand):
        d.line(pts, fill=sleeve, width=7, joint='curve')
        d.ellipse([hand[0] - 3, hand[1] - 3, hand[0] + 3, hand[1] + 3], fill=skin)
        d.line([(hand[0] - 2, hand[1] - 1), (hand[0] + 2, hand[1] - 1)], fill=shade(skin, 0.78))

    for side in (() if arms == 'none' else (-1, 1)):
        if side == skip:
            continue
        sh = (cx + side * (wide - 3), top + 8)
        if arms == 'mug' and side == 1:
            arm([sh, (cx + wide + 3, top + 24), (cx + 10, top + 9)], (cx + 9, top + 7))
        elif arms == 'point' and side == -1:
            arm([sh, (cx - wide - 4, top + 22), (cx - wide - 6, top + 8)], (cx - wide - 6, top + 5))
        else:
            arm([sh, (cx + side * (wide + 2), top + 26), (cx + side * 6, top + 30)], (cx + side * 4, top + 30))
    finish(base, im, lit)
    if p.get('hat') == 'mob':  # the waitress: a woman's face under her cap
        lady_head(base, cx, cy, {**p, 'top': None}, look, lit)
        im, d = layer()
        d.ellipse([cx - 9, cy - 13, cx + 9, cy - 4], fill=(232, 226, 210))
        d.line([(cx - 8, cy - 6), (cx + 8, cy - 6)], fill=(186, 178, 162))
        finish(base, im, lit)
        return
    im, d = layer()
    head(d, cx, cy, p, look)
    finish(base, im, lit)
    if arms == 'mug':
        mug(base, cx + 11, top + 3, lit)


def mug(base, x, y, lit=1):
    im, d = layer()
    d.rectangle([x - 4, y, x + 3, y + 10], fill=(128, 136, 148))
    d.arc([x + 1, y + 2, x + 8, y + 8], 270, 90, fill=(128, 136, 148), width=2)
    d.line([(x - 4, y + 3), (x + 3, y + 3)], fill=(86, 92, 104))
    d.line([(x - 4, y + 8), (x + 3, y + 8)], fill=(86, 92, 104))
    d.ellipse([x - 5, y - 3, x + 4, y + 2], fill=(244, 238, 218))
    finish(base, im, lit)


def candle(base, x, y):
    im, d = layer()
    d.ellipse([x - 5, y + 6, x + 5, y + 10], fill=(150, 112, 52))
    d.rectangle([x - 2, y - 2, x + 1, y + 7], fill=(236, 226, 190))
    finish(base, im)
    ImageDraw.Draw(base).point((x - 1, y - 3), fill=(40, 26, 18))  # the wick; the game draws the flame (it flickers)


def table(base, x, y, rx, lit=1):
    """A round table seen a little from above: top at y."""
    im, d = layer()
    d.rectangle([x - 5, y + 6, x + 5, y + 36], fill=(84, 52, 30))
    d.ellipse([x - 18, y + 30, x + 18, y + 42], fill=(84, 52, 30))
    finish(base, im, lit)
    im, d = layer()
    d.ellipse([x - rx, y - 9, x + rx, y + 13], fill=(96, 60, 34))
    d.ellipse([x - rx, y - 11, x + rx, y + 9], fill=(146, 98, 56))
    for k in (-5, 0, 4):
        d.line([(x - rx + 8 + abs(k), y + k), (x + rx - 8 - abs(k), y + k)], fill=(128, 84, 48))
    finish(base, im, lit)


def stool(base, x, y):
    im, d = layer()
    d.rectangle([x - 9, y + 3, x - 7, y + 20], fill=(80, 50, 28))
    d.rectangle([x + 7, y + 3, x + 9, y + 20], fill=(80, 50, 28))
    d.ellipse([x - 12, y - 3, x + 12, y + 5], fill=(120, 80, 46))
    finish(base, im)


def chair(base, cx, cy, wide=17):
    """A plain wooden chair behind somebody whose head is at (cx, cy): the back above the shoulders, the seat, four legs."""
    seat, floor = cy + 44, cy + 80
    im, d = layer()
    wood, dark = (126, 82, 46), (92, 58, 32)
    half = wide + 4
    for s in (-1, 1):
        d.line([(cx + s * (half - 5), seat), (cx + s * (half - 6), floor - 9)], fill=dark, width=3)  # the far legs
        d.rectangle([cx + s * half - 1, cy + 13, cx + s * half + 1, seat + 4], fill=wood)  # the posts of the back
        d.line([(cx + s * half, seat + 3), (cx + s * (half + 1), floor - 3)], fill=wood, width=3)  # the near legs
    d.rectangle([cx - half, cy + 15, cx + half, cy + 19], fill=wood)
    d.rectangle([cx - half, cy + 26, cx + half, cy + 28], fill=dark)
    d.rectangle([cx - half - 1, seat, cx + half + 1, seat + 5], fill=wood)
    d.line([(cx - half, floor - 16), (cx + half, floor - 16)], fill=dark, width=2)
    finish(base, im)


def lower_body(base, cx, cy, p, look):
    """What is below the table: breeches, stockings and shoes, or a long skirt. The knees point a little to where he looks."""
    hip, knee, floor = cy + 43, cy + 57, cy + 79
    k = look * 5
    im, d = layer()
    if p.get('dress'):
        skirt = shade(p['coat'], 0.82)
        d.polygon([(cx - 12, hip), (cx + 12, hip), (cx + 15 + k, knee), (cx + 17 + k, floor - 3), (cx - 17 + k, floor - 3), (cx - 15 + k, knee)], fill=skirt)
        for x in (-9, 0, 9):
            d.line([(cx + x + k, knee), (cx + x + x // 4 + k, floor - 5)], fill=shade(skirt, 0.72))
        for x in (-7, 4):
            d.rectangle([cx + x + k, floor - 3, cx + x + 4 + k, floor], fill=(52, 34, 24))
        finish(base, im)
        return
    breeches = p.get('breeches', shade(p['coat'], 0.62))
    stocking = p.get('hose', (190, 180, 158))
    for s in (-1, 1):
        kx = cx + s * 9 + k
        d.line([(cx + s * 6, hip), (kx, knee)], fill=breeches, width=9)
        d.ellipse([kx - 4, knee - 4, kx + 4, knee + 4], fill=breeches)
        d.line([(kx, knee + 3), (kx, floor - 5)], fill=stocking, width=5)
        d.rectangle([kx - 3, floor - 5, kx + 3, floor - 1], fill=(48, 30, 20))
        d.rectangle([kx - 3 + min(0, look) * 3, floor - 2, kx + 3 + max(0, look) * 3, floor], fill=(48, 30, 20))
        d.point((kx, floor - 4), fill=(214, 172, 70))
    finish(base, im)


def sitting(base, cx, cy, p, arms='table', look=0, lit=1, skip=0):
    """A guest on his chair, legs and all; the table is laid over him afterwards."""
    chair(base, cx, cy, p.get('wide', 17))
    lower_body(base, cx, cy, p, look)
    person(base, cx, cy, p, arms=arms, look=look, lit=lit, skip=skip)


def lantern(base, x, y):
    d = ImageDraw.Draw(base)
    d.line([(x - 9, y - 12), (x, y - 12), (x, y - 7)], fill=(50, 40, 36), width=2)
    d.polygon([(x - 6, y - 4), (x, y - 9), (x + 6, y - 4)], fill=(60, 48, 40), outline=INK[:3])
    d.rectangle([x - 5, y - 4, x + 5, y + 10], fill=(255, 205, 96), outline=(60, 48, 40))
    d.line([(x, y - 4), (x, y + 10)], fill=(60, 48, 40))
    d.rectangle([x - 2, y + 1, x + 2, y + 6], fill=(255, 244, 190))
    d.rectangle([x - 6, y + 10, x + 6, y + 12], fill=(60, 48, 40))


SKIN = {'fair': (232, 190, 152), 'ruddy': (212, 150, 112), 'tan': (188, 132, 90), 'brown': (146, 96, 64), 'dark': (110, 72, 50), 'pale': (236, 204, 172)}


def bar_back(base):
    d = ImageDraw.Draw(base)
    d.rectangle([119, 20, 208, 130], fill=(58, 36, 22))
    for y in (52, 92):
        d.rectangle([119, y + 17, 208, y + 20], fill=(112, 74, 42))
    for x in (134, 164, 194):
        barrel(d, x, 51, 14)
    for x in (149, 180):
        barrel(d, x, 90, 15)
    for i, c in enumerate([(70, 110, 70), (120, 60, 40), (60, 90, 120), (130, 110, 60)]):
        x = 121 + i * 4 if i < 2 else 192 + (i - 2) * 7
        d.rectangle([x, 80, x + 3, 91], fill=c, outline=INK[:3])
        d.rectangle([x + 1, 74, x + 2, 80], fill=c)


def counter(base):
    d = ImageDraw.Draw(base)
    d.rectangle([108, 145, W, 196], fill=(104, 64, 36))
    d.rectangle([104, 141, W, 148], fill=(164, 112, 64))
    d.line([(104, 141), (W, 141)], fill=(204, 152, 92))
    d.line([(104, 149), (W, 149)], fill=INK[:3])
    for x in range(112, W - 10, 26):
        d.rectangle([x, 154, x + 20, 188], outline=(70, 42, 24))
        d.rectangle([x + 3, 157, x + 17, 185], outline=(132, 86, 50))
    d.line([(108, 149), (108, 196)], fill=INK[:3])
    d.line([(108, 196), (W, 196)], fill=INK[:3])
    # beer taps and a mug on the counter
    for x in (126, 138):
        d.rectangle([x - 2, 127, x + 1, 141], fill=(206, 164, 64), outline=INK[:3])
        d.ellipse([x - 4, 121, x + 3, 128], fill=(70, 40, 26), outline=INK[:3])
        d.line([(x + 1, 133), (x + 5, 133), (x + 5, 136)], fill=(206, 164, 64))
    mug(base, 205, 131, -1)


# ---------------------------------------------------------------- the keeper: standing, turned to his barrels, holding out a mug

KEEPER = {'skin': SKIN['ruddy'], 'hair': (116, 76, 50), 'beard': 'full', 'coat': (120, 92, 60), 'shirt': (226, 216, 190), 'sleeves': True, 'wide': 19}


def keeper_head(im, cx, cy, turn):
    """A thick head of hair, a moustache and a full beard; turn -1, 0, 1: he shakes his head."""
    hair = KEEPER['hair']
    cx += turn * 2
    back, d = layer()
    d.ellipse([cx - 11, cy - 12, cx + 11, cy + 4], fill=hair)
    for s in (-1, 1):
        d.ellipse([cx + s * 8 - 4, cy - 3, cx + s * 8 + 4, cy + 8], fill=hair)
    finish(im, back, -1)
    hd, d = layer()
    head(d, cx, cy, KEEPER, turn)
    d.chord([cx - 9, cy - 12, cx + 9, cy - 1], 180, 360, fill=hair)
    d.line([(cx - 5, cy - 9), (cx - 1, cy - 10)], fill=shade(hair, 1.4))
    m = shade(hair, 1.3)
    d.line([(cx - 5 + turn, cy + 4), (cx - 1 + turn, cy + 3), (cx + 1 + turn, cy + 3), (cx + 5 + turn, cy + 4)], fill=m, width=1)
    d.point((cx - 6 + turn, cy + 5), fill=m)
    d.point((cx + 6 + turn, cy + 5), fill=m)
    finish(im, hd, -1)


def keeper(pose):
    im, _ = layer()
    cx, cy = 165, 104
    if pose in ('idle', 'left', 'right', 'hold'):
        person(im, cx, cy, {**KEEPER, 'bald': True, 'beard': None}, arms='point' if pose == 'hold' else 'table', lit=-1)
        keeper_head(im, cx, cy, {'left': -1, 'right': 1}.get(pose, 0))
        if pose == 'hold':  # the full mug in his hand, on its way to the counter
            mug(im, cx - 24, cy + 6, -1)
        return im
    # 'tap': his back to us, an arm up to the barrel
    body, d = layer()
    top = cy + 9
    d.polygon([(cx - 6, top), (cx + 6, top), (cx + 19, top + 7), (cx + 17, top + 36), (cx - 17, top + 36), (cx - 19, top + 7)], fill=KEEPER['coat'])
    d.line([(cx - 10, top + 2), (cx + 2, top + 30)], fill=(66, 44, 28), width=2)
    d.line([(cx + 10, top + 2), (cx - 2, top + 30)], fill=(66, 44, 28), width=2)
    finish(im, body, -1)
    arms, d = layer()
    d.line([(cx + 15, top + 8), (cx + 22, top - 4), (cx + 15, top - 14)], fill=KEEPER['shirt'], width=7, joint='curve')
    d.ellipse([cx + 11, top - 19, cx + 18, top - 12], fill=KEEPER['skin'])
    d.line([(cx - 15, top + 8), (cx - 20, top + 24), (cx - 12, top + 32)], fill=KEEPER['shirt'], width=7, joint='curve')
    finish(im, arms, -1)
    hd, d = layer()
    d.ellipse([cx - 10, cy - 11, cx + 10, cy + 10], fill=KEEPER['hair'])
    for s in (-1, 1):
        d.ellipse([cx + s * 7 - 3, cy + 2, cx + s * 7 + 3, cy + 11], fill=KEEPER['hair'])
    d.line([(cx - 4, cy - 8), (cx + 1, cy - 9)], fill=shade(KEEPER['hair'], 1.4))
    finish(im, hd, -1)
    return im


# ---------------------------------------------------------------- the waitress: a small sheet, front and back, three steps of each

WW, WH, WAIT_X, WAIT_Y = 72, 132, 40, 128  # one cell, and where her feet are in it
STEPS = ('stand', 'left', 'right')


def waitress(back, step):
    """Drawn at the old place (head 118,178; feet at 118,292), then cut out."""
    im, _ = layer()
    lift = {'stand': (0, 0), 'left': (3, 0), 'right': (0, 3)}[step]
    sway = {'stand': 0, 'left': -1, 'right': 1}[step]
    skirt, d = layer()
    d.polygon([(105, 214), (131, 214), (141 + sway * 2, 288), (95 + sway * 2, 288)], fill=(96, 44, 52))
    if not back:
        d.polygon([(110, 214), (126, 214), (130 + sway, 274), (106 + sway, 274)], fill=(226, 220, 204))
    else:  # the apron strings tied behind
        d.line([(106, 216), (130, 216)], fill=(226, 220, 204), width=3)
        d.line([(118, 217), (113, 236)], fill=(226, 220, 204), width=2)
        d.line([(118, 217), (123, 234)], fill=(226, 220, 204), width=2)
    for x in (102, 134):
        d.line([(x + (3 if x < 118 else -3), 232), (x + sway * 2, 286)], fill=(70, 30, 38))
    d.rectangle([109, 287 - lift[0], 116, 292 - lift[0]], fill=(44, 28, 20))
    d.rectangle([121, 287 - lift[1], 128, 292 - lift[1]], fill=(44, 28, 20))
    finish(im, skirt, -1)
    who = {'skin': SKIN['fair'], 'hair': (150, 78, 36), 'long': True, 'lips': True, 'hat': 'mob', 'coat': (52, 70, 58), 'dress': True, 'wide': 13, 'sleeves': True}
    if not back:
        person(im, 118, 178, who, arms='point', look=1, lit=-1)
        tray_x = 98
    else:
        body, d = layer()
        d.polygon([(113, 187), (123, 187), (131, 194), (129, 223), (107, 223), (105, 194)], fill=who['coat'])
        d.line([(118, 191), (118, 221)], fill=shade(who['coat'], 0.6))
        finish(im, body, -1)
        arm, d = layer()
        d.line([(128, 195), (135, 209), (131, 217)], fill=who['coat'], width=6, joint='curve')
        d.line([(108, 195), (99, 209), (99, 196)], fill=who['coat'], width=6, joint='curve')
        d.ellipse([96, 189, 102, 195], fill=who['skin'])
        finish(im, arm, -1)
        hd, d = layer()
        d.ellipse([109, 170, 127, 187], fill=who['hair'])
        d.polygon([(110, 180), (126, 180), (124, 196), (112, 196)], fill=who['hair'])
        d.ellipse([108, 165, 128, 176], fill=(232, 226, 210))
        d.line([(110, 175), (126, 175)], fill=(186, 178, 162))
        finish(im, hd, -1)
        tray_x = 98
    tray, d = layer()
    d.ellipse([tray_x - 14, 188, tray_x + 14, 196], fill=(128, 136, 148))
    finish(im, tray, -1)
    mug(im, tray_x - 5, 180, -1)
    mug(im, tray_x + 7, 179, -1)
    return im.crop((118 - WAIT_X, 292 - WAIT_Y, 118 - WAIT_X + WW, 292 - WAIT_Y + WH))


# ---------------------------------------------------------------- the guests: six seats, and who sits where by day and by night

GUESTS = {
    'knit': {'skin': SKIN['tan'], 'hair': (40, 26, 20), 'beard': 'full', 'hat': 'knit', 'hatColour': (140, 46, 38), 'coat': (58, 82, 104), 'sleeves': True},
    'green': {'skin': SKIN['dark'], 'hair': (20, 14, 10), 'hat': 'kerchief', 'hatColour': (56, 100, 72), 'ring': True, 'coat': (146, 112, 70), 'shirt': (200, 190, 168), 'sleeves': True},
    'gentleman': {'skin': SKIN['pale'], 'hair': (96, 60, 32), 'long': True, 'beard': 'moustache', 'hat': 'wide', 'hatColour': (48, 34, 58), 'coat': (110, 40, 46), 'belt': True},
    'rover': {'skin': SKIN['brown'], 'hair': (24, 16, 12), 'beard': 'stubble', 'hat': 'tricorn', 'patch': True, 'ring': True, 'coat': (52, 50, 60), 'belt': True},
    'woman': {'skin': SKIN['pale'], 'hair': (92, 50, 30), 'coat': (58, 98, 156), 'dress': True, 'top': 'ribbon', 'blue': True},
    'merchant': {'skin': SKIN['fair'], 'hair': (170, 168, 160), 'beard': 'full', 'hat': 'tricorn', 'hatColour': (84, 56, 34), 'coat': (76, 98, 60), 'belt': True, 'wide': 19},
    'redwoman': {'skin': SKIN['tan'], 'hair': (44, 26, 20), 'coat': (164, 52, 56), 'dress': True, 'top': 'flower'},
}
# far left, far right, right table back, right table front, near left, near right
SEATING = {
    False: ('knit', 'green', 'redwoman', 'rover', 'woman', 'merchant'),
    True: ('woman', 'rover', 'merchant', 'knit', 'redwoman', 'gentleman'),
}
# one at each table drinks (sip 0, 1, 2); at the right table the front one plays dice (the game draws the cup and the dice)


def far_table(night, sip):
    im, _ = layer()
    a, b = SEATING[night][0], SEATING[night][1]
    sitting(im, 30, 140, GUESTS[a], look=1, skip=1)
    sitting(im, 82, 144, GUESTS[b], arms='point', look=-1, lit=-1)
    table(im, 56, 184, 34)
    candle(im, 56, 172)
    mug(im, 72, 171, -1)
    drink_arm(im, 30, 140, GUESTS[a], 1, sip)
    return im


def right_table(night, sip):
    im, _ = layer()
    a, b = SEATING[night][2], SEATING[night][3]
    sitting(im, 190, 212, GUESTS[a], look=-1, lit=-1, skip=-1)
    sitting(im, 150, 224, GUESTS[b], look=1, skip=1)
    table(im, 170, 268, 40, -1)
    candle(im, 172, 253)
    d = ImageDraw.Draw(im)  # coins on the table
    for x, y in ((181, 271), (185, 273), (178, 274), (186, 269)):
        d.ellipse([x, y, x + 3, y + 2], fill=(244, 204, 80))
    drink_arm(im, 190, 212, GUESTS[a], -1, sip, -1)
    player = GUESTS[b]
    arm, d = layer()  # his arm out over the table, with the dice cup in the hand
    top = 233
    d.line([(164, top + 9), (171, top + 26), (160, top + 30)], fill=player.get('shirt', (222, 212, 188)) if player.get('sleeves') else player['coat'], width=7, joint='curve')
    d.ellipse([156, top + 27, 162, top + 33], fill=player['skin'])
    finish(im, arm)
    return im


def near_table(night, sip):
    im, _ = layer()
    a, b = SEATING[night][4], SEATING[night][5]
    sitting(im, 34, 252, GUESTS[a], look=1)
    sitting(im, 86, 256, GUESTS[b], look=-1, lit=-1, skip=-1)
    table(im, 60, 300, 46)
    candle(im, 58, 285)
    mug(im, 36, 284)
    d = ImageDraw.Draw(im)
    d.ellipse([66, 298, 82, 305], fill=(150, 156, 164), outline=INK[:3])  # a plate with bread
    d.ellipse([69, 294, 79, 302], fill=(196, 140, 72), outline=INK[:3])
    drink_arm(im, 86, 256, GUESTS[b], -1, sip, -1)
    return im


# ---------------------------------------------------------------- the ginger cat of the window sill: a sheet of cells, facing right

CAT_W, CAT_H = 30, 22
CAT_POSES = ('walk0', 'walk1', 'sit0', 'sit1', 'lie0', 'lie1')


def cat(pose, night):
    im = Image.new('RGBA', (CAT_W, CAT_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fur, dark, pale = (226, 124, 40), (168, 80, 24), (248, 216, 170)
    f = int(pose[-1])
    g = CAT_H - 2  # the sill
    if pose.startswith('walk'):
        d.line([(7, g - 9), (3, g - 13), (4 + f, g - 18)], fill=fur, width=3, joint='curve')  # tail up
        for x, dx in ((9, -2), (12, 2), (18, -2), (21, 2)):
            step = dx if f else -dx
            d.line([(x, g - 6), (x + step, g)], fill=dark if x in (12, 21) else fur, width=2)
        d.ellipse([6, g - 12, 23, g - 4], fill=fur)
        hx, hy = 23, g - 12
    elif pose.startswith('sit'):
        d.line([(10, g - 1), (4, g - 1), (3, g - 4 - f * 3)], fill=fur, width=3, joint='curve')
        d.ellipse([8, g - 9, 19, g], fill=fur)
        d.polygon([(11, g - 6), (16, g - 13), (20, g - 11), (20, g)], fill=fur)
        d.line([(18, g - 7), (18, g)], fill=pale, width=3)
        hx, hy = 18, g - 14
    else:  # lying, the tail moving a little
        d.line([(9, g - 2), (4, g - 1), (2 + f, g - 3 - f)], fill=fur, width=3, joint='curve')
        d.ellipse([6, g - 8, 23, g], fill=fur)
        d.line([(18, g - 1), (25, g - 1)], fill=pale, width=2)
        hx, hy = 22, g - 6
    for x in (10, 14):
        d.line([(x, g - 9 if pose.startswith('walk') else g - 7), (x + 1, g - 5 if pose.startswith('walk') else g - 3)], fill=dark)
    d.ellipse([hx - 4, hy - 4, hx + 5, hy + 4], fill=fur)
    d.polygon([(hx - 4, hy - 2), (hx - 3, hy - 7), (hx, hy - 3)], fill=fur)
    d.polygon([(hx + 1, hy - 3), (hx + 4, hy - 7), (hx + 5, hy - 2)], fill=fur)
    d.line([(hx - 1, hy + 2), (hx + 4, hy + 2)], fill=pale, width=2)
    if pose == 'lie0':  # eyes shut
        d.line([(hx, hy - 1), (hx + 1, hy - 1)], fill=INK[:3])
        d.line([(hx + 3, hy - 1), (hx + 4, hy - 1)], fill=INK[:3])
    else:
        d.point((hx + 1, hy - 1), fill=(150, 220, 90))
        d.point((hx + 3, hy - 1), fill=(150, 220, 90))
    d.point((hx + 4, hy + 1), fill=(214, 100, 110))
    a = np.array(im)
    m = a[..., 3] > 0
    near = np.zeros_like(m)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        near |= np.roll(np.roll(m, dy, 0), dx, 1)
    a[near & ~m] = INK
    if night:  # the game lays no light map on him (the window behind him is left as bright as the sky), so he is dimmed here
        a[..., :3] = (a[..., :3] * np.array([0.62, 0.54, 0.58])).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def front(night, stroke):
    """A sailor on a stool who plays the fiddle, facing us (stroke 0 and 1: the two ends of his bow), and the dog."""
    im, _ = layer()
    cx, cy = 156, 293
    top = cy + 9
    who = {'skin': SKIN['tan'], 'hair': (92, 56, 30), 'beard': 'stubble', 'hat': 'knit', 'hatColour': (150, 46, 38) if not night else (50, 70, 96),
           'coat': (206, 198, 176), 'shirt': (206, 198, 176), 'sleeves': True, 'wide': 15}
    stool(im, cx, 337)
    legs_, d = layer()
    for s in (-1, 1):  # knees apart, feet on the floor
        d.line([(cx + s * 6, 336), (cx + s * 13, 343)], fill=(62, 70, 96), width=9)
        d.line([(cx + s * 13, 343), (cx + s * 12, 353)], fill=(190, 180, 158), width=6)
        d.rectangle([cx + s * 12 - 4, 353, cx + s * 12 + 4, 357], fill=(48, 30, 20))
    finish(im, legs_)
    person(im, cx, cy, who, arms='none')
    d = ImageDraw.Draw(im)
    for y in range(top + 9, top + 36, 6):  # the stripes of his shirt
        d.line([(cx - 13, y), (cx + 13, y)], fill=(70, 88, 130), width=2)
    head_, d = layer()
    head(d, cx, cy, who, 1)
    finish(im, head_)
    fiddle, d = layer()  # under his chin, the neck out to the side
    wood = (168, 88, 34)
    d.ellipse([cx + 1, top + 4, cx + 13, top + 15], fill=wood)
    d.ellipse([cx + 9, top + 9, cx + 19, top + 18], fill=wood)
    d.line([(cx + 17, top + 15), (cx + 30, top + 21)], fill=(70, 40, 24), width=3)
    d.ellipse([cx + 28, top + 19, cx + 33, top + 24], fill=(70, 40, 24))
    d.line([(cx + 4, top + 8), (cx + 29, top + 20)], fill=(232, 222, 190))
    finish(im, fiddle)
    arms_, d = layer()
    hand = (cx + 25, top + 20)
    d.line([(cx + 12, top + 9), (cx + 23, top + 31), hand], fill=who['shirt'], width=7, joint='curve')
    d.ellipse([hand[0] - 3, hand[1] - 3, hand[0] + 3, hand[1] + 3], fill=who['skin'])
    pull = 0 if stroke == 0 else 7
    bow = (cx - 6 - pull, top + 21 + pull // 2)
    d.line([(cx - 12, top + 9), (cx - 21, top + 27), bow], fill=who['shirt'], width=7, joint='curve')
    d.ellipse([bow[0] - 3, bow[1] - 3, bow[0] + 3, bow[1] + 3], fill=who['skin'])
    finish(im, arms_)
    ImageDraw.Draw(im).line([bow, (bow[0] + 29, bow[1] - 17)], fill=(240, 232, 204))
    dog, d = layer()
    d.ellipse([184, 328, 214, 346], fill=(150, 106, 62))
    d.ellipse([176, 334, 194, 348], fill=(164, 118, 70))
    d.polygon([(178, 335), (176, 343), (182, 338)], fill=(100, 66, 40))
    d.arc([196, 332, 216, 352], 200, 300, fill=(100, 66, 40), width=3)
    finish(im, dog)
    ImageDraw.Draw(im).line([(182, 340), (185, 340)], fill=INK[:3])
    return im


def back(night):
    rnd.seed(7)
    im = room(night)
    bar_back(im)
    lantern(im, 11, 70)
    lantern(im, 117, 62)
    lantern(im, 204, 112)
    return im


def lightmap(night):
    """How bright each place of the room is (colour x value / 128); the game lays it over the whole picture, moving things too."""
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    glow = np.zeros((H, W))
    for fx, fy, r, k in [(11, 72, 62, 1.0), (117, 64, 66, 1.0), (204, 114, 60, 0.9)]:  # the lanterns
        glow += k * np.clip(1 - np.hypot(xx - fx, (yy - fy) * 1.15) / r, 0, 1) ** 1.6
    glow = np.clip(glow, 0, 1.25)
    candles = np.zeros((H, W))  # warm and wide over the tables and the faces round them (view/tavernStage.ts CANDLES)
    for fx, fy in ((56, 166), (172, 247), (58, 279)):
        candles += np.clip(1 - np.hypot(xx - fx, (yy - fy) * 1.1) / 76, 0, 1) ** 1.3
    candles = np.clip(candles, 0, 1.1)
    day = np.zeros((H, W))
    if not night:
        for wx, wy in ((40, 60), (86, 60)):
            day += np.clip(1 - np.hypot(xx - wx, (yy - wy) * 0.8) / 150, 0, 1)
        for wx in (40, 86):  # sun lying on the floor under the windows
            day += ((np.abs(xx - (wx + (yy - 178) * 0.55)) < 15 + (yy - 178) * 0.08) & (yy > 180) & (yy < 250)) * 0.35
    amb = np.array([0.44, 0.42, 0.56]) if night else np.array([0.86, 0.84, 0.82])
    mul = amb + glow[..., None] * (np.array([0.85, 0.58, 0.28]) if night else np.array([0.28, 0.17, 0.05])) + day[..., None] * np.array([0.26, 0.24, 0.20])
    mul += candles[..., None] * (np.array([1.15, 0.74, 0.30]) if night else np.array([0.24, 0.15, 0.04]))
    for x, w in ((20, 40), (70, 32)):  # the panes are the sky itself
        mul[32:84, x:x + w] = 1.0
    mul *= (1 - 0.28 * np.clip(np.hypot((xx - W / 2) / W, (yy - H / 2) / H) * 1.7 - 0.35, 0, 1))[..., None]
    return Image.fromarray(np.clip(np.round(mul * 128), 0, 255).astype(np.uint8), 'RGB')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, night in (('day', False), ('night', True)):
        back(night).save(OUT / f'back-{name}.png')
        for part, draw in (('far', far_table), ('right', right_table), ('near', near_table)):
            for sip in range(3):
                draw(night, sip).save(OUT / f'{part}{sip}-{name}.png')
        cats = Image.new('RGBA', (CAT_W * len(CAT_POSES), CAT_H), (0, 0, 0, 0))
        for i, pose in enumerate(CAT_POSES):
            cats.paste(cat(pose, night), (i * CAT_W, 0))
        cats.save(OUT / f'cat-{name}.png')
        for stroke in (0, 1):
            front(night, stroke).save(OUT / f'front{stroke}-{name}.png')
        lightmap(night).save(OUT / f'light-{name}.png')
    bar, _ = layer()
    counter(bar)
    bar.save(OUT / 'counter.png')
    for pose in ('idle', 'left', 'right', 'tap', 'hold'):
        keeper(pose).save(OUT / f'keeper-{pose}.png')
    cup, _ = layer()
    mug(cup, 152, 131, -1)
    cup.save(OUT / 'mug.png')
    sheet = Image.new('RGBA', (WW * len(STEPS), WH * 2), (0, 0, 0, 0))
    for row, turned in enumerate((False, True)):
        for i, step in enumerate(STEPS):
            sheet.paste(waitress(turned, step), (i * WW, row * WH))
    sheet.save(OUT / 'waitress.png')
    print('written', OUT)
