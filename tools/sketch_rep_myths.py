"""Concept sketches for the milestone "Reputation and myths" (REP-1, FUN-1, FUN-2, HYD-1).

Run from the repo root: uv run --with pillow tools/sketch_rep_myths.py
Writes docs/art/rep-myths/*.png. Sketches only: the game does not load them.
Everything is drawn here or taken from the game's own sheets.
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/art/rep-myths'
SHIPS = ROOT / 'client/public/assets/ships'
PIXEL = str(ROOT / 'tools/fonts/silkscreen.ttf')
RUS = 'DejaVuSans-Bold.ttf', 'arialbd.ttf'  # the game's pixel fonts have no Cyrillic: the first one found on this computer
PW, PH, Z = 300, 210, 2  # one panel in small pixels, and its scale
INK, WOOD, WOOD2, PAPER, PAPER2 = (43, 29, 18), (92, 56, 30), (128, 82, 46), (240, 224, 180), (250, 238, 204)
RED, GREEN, GOLD, GREY = (140, 34, 30), (48, 112, 48), (214, 170, 62), (128, 104, 72)


def font(size, rus=False):
    if not rus:
        return ImageFont.truetype(PIXEL, size)
    for name in RUS:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise SystemExit('no font with Cyrillic found')


def write(d, xy, s, size, color, rus=False, anchor='la'):
    d.fontmode = 'L' if rus else '1'
    d.text(xy, s, font=font(size, rus), fill=color, anchor=anchor)


def wrap(s, size, width):
    f, lines, cur = font(size, True), [], ''
    for w in s.split():
        t = (cur + ' ' + w).strip()
        if f.getlength(t) > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    return lines + [cur]


# ---------- sea scenes ----------
def sea(seed, base, dash):
    im = Image.new('RGB', (PW, PH), base)
    d = ImageDraw.Draw(im)
    r = random.Random(seed)
    for _ in range(95):
        x, y = r.randrange(PW), r.randrange(PH)
        d.line([x, y, x + r.randrange(5, 10), y], fill=dash)
    return im


def ship(im, cls, x, y, deg, scale=1, tint=None):
    size = {'brigantine': 96, 'sloop': 64}[cls]
    n = round(deg / 11.25) % 32
    box = ((n % 8) * size, (n // 8) * size, (n % 8 + 1) * size, (n // 8 + 1) * size)
    for part in ('player', 'sails'):
        s = Image.open(SHIPS / f'{cls}_{part}_32_1x.png').convert('RGBA').crop(box)
        if tint:
            a = s.getchannel('A')
            s = Image.blend(s.convert('RGB'), Image.new('RGB', s.size, tint), 0.4).convert('RGBA')
            s.putalpha(a)
        s = s.resize((size * scale, size * scale), Image.NEAREST)
        im.paste(s, (int(x - size * scale / 2), int(y - size * scale / 2)), s)


def blob(cx, cy, r, seed, n=16):
    q = random.Random(seed)
    return [(cx + math.cos(i / n * math.tau) * r * q.uniform(.86, 1.12), cy + math.sin(i / n * math.tau) * r * q.uniform(.86, 1.12)) for i in range(n)]


def island(d, cx, cy, r, night=True):
    c = [(36, 84, 128), (52, 108, 146), (126, 118, 92), (42, 86, 52)] if night else [(74, 150, 200), (104, 180, 220), (232, 208, 150), (92, 160, 74)]
    for k, col in zip((1.5, 1.27, 1.08, .8), c):
        d.polygon(blob(cx, cy, r * k, 7), fill=col)
    q = random.Random(3)
    for _ in range(16):
        a, s = q.uniform(0, math.tau), r * .62 * q.random()
        x, y = cx + math.cos(a) * s, cy + math.sin(a) * s
        d.ellipse([x - 3, y - 3, x + 3, y + 2], fill=(28, 62, 38) if night else (52, 116, 48))


def note(d, x, y, col):
    d.ellipse([x, y + 6, x + 4, y + 9], fill=col)
    d.line([x + 4, y, x + 4, y + 7], fill=col)
    d.line([x + 4, y, x + 7, y + 2], fill=col)


def dots(d, pts, col, step=7):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
        for i in range(n):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            d.rectangle([x, y, x + 2, y + 1], fill=col)


def siren(d, x, y):
    d.ellipse([x - 9, y + 4, x + 10, y + 13], fill=(62, 66, 74))      # rock
    d.ellipse([x - 7, y + 4, x + 7, y + 9], fill=(92, 98, 106))
    d.line([(x + 1, y + 5), (x + 8, y + 7), (x + 12, y + 3)], fill=(54, 160, 138), width=3)  # tail
    d.polygon([(x + 11, y + 3), (x + 16, y - 1), (x + 15, y + 5)], fill=(94, 206, 178))
    d.rectangle([x - 2, y - 2, x + 2, y + 5], fill=(226, 182, 148))
    d.rectangle([x - 4, y - 8, x + 3, y + 1], fill=(152, 72, 40))     # long hair
    d.rectangle([x - 1, y - 6, x + 3, y - 2], fill=(236, 194, 160))
    d.rectangle([x - 2, y + 1, x + 2, y + 2], fill=(94, 206, 178))
    d.line([(x + 2, y), (x + 7, y - 5)], fill=(226, 182, 148))


def sirens():
    base, dash = (18, 44, 84), (36, 70, 112)
    out = []
    for k in range(3):
        im = sea(10 + k, base, dash)
        d = ImageDraw.Draw(im)
        island(d, 232, 72, 44)
        siren(d, 183, 98)
        siren(d, 205, 128)
        if k < 2:
            for i in range(5):
                r = 26 + i * 22
                d.arc([190 - r, 112 - r, 190 + r, 112 + r], 120, 215, fill=(120, 150, 196) if i % 2 else (84, 118, 170))
            for x, y in ((150, 96), (128, 124), (102, 104), (160, 140)):
                note(d, x, y, (240, 216, 130))
        if k == 0:
            dots(d, [(66, 150), (66, 20)], (230, 230, 230))
            ship(im, 'brigantine', 66, 158, 270, tint=(30, 50, 90))
        if k == 1:
            dots(d, [(66, 178), (74, 140), (112, 112), (168, 86), (190, 76)], (232, 90, 74))
            dots(d, [(66, 178), (66, 20)], (110, 130, 160))
            ship(im, 'brigantine', 104, 122, 326, tint=(30, 50, 90))
            write(d, (160, 40), '!', 32, (232, 90, 74))
        if k == 2:
            dots(d, [(84, 116), (66, 80), (60, 20)], (120, 220, 120))
            ship(im, 'brigantine', 82, 120, 260, tint=(30, 50, 90))
            for x, y, r in ((108, 116, 9), (120, 113, 11), (134, 110, 8)):
                d.ellipse([x - r, y - r, x + r, y + r], fill=(150, 156, 166))
            d.polygon([(92, 118), (106, 111), (106, 123)], fill=(255, 220, 110))
            for r in (16, 26):
                d.arc([190 - r, 112 - r, 190 + r, 112 + r], 120, 215, fill=(60, 84, 124))
        out.append(im)
    sheet('sirens', 'СИРЕНЫ: песня ночью у маленького острова', out, [
        ('1. ПЕСНЯ', 'Белые точки: ваш курс. Ход падает, команда заслушалась.'),
        ('2. РУЛЕВОЙ ПОВЕРНУЛ', 'Красные точки: он сам правит к берегу. Впереди мель!'),
        ('3. СПАСЕНИЕ', 'Возьмите руль сами или выстрелите: гром перебьёт песню. Награда: находка у берега.')])


def side_ship(d, x, y, sails):
    """A two-master from the side, black against the storm."""
    dark, mid = (22, 20, 28), (46, 38, 40)
    d.polygon([(x - 78, y - 14), (x - 70, y + 14), (x + 58, y + 14), (x + 84, y - 8), (x + 50, y - 4), (x - 46, y - 4), (x - 50, y - 16)], fill=dark)
    d.line([x - 66, y + 3, x + 66, y + 3], fill=(120, 88, 50))
    for i in range(6):
        d.rectangle([x - 50 + i * 18, y + 5, x - 45 + i * 18, y + 9], fill=(70, 52, 34))
    d.line([x + 80, y - 8, x + 112, y - 28], fill=dark, width=3)
    tops = []
    for mx, h in ((x - 28, 116), (x + 30, 124)):
        d.line([mx, y - 4, mx, y - h], fill=mid, width=4)
        for f, w in ((.42, 30), (.66, 23), (.86, 15)):
            yy = y - int(h * f)
            d.line([mx - w, yy, mx + w, yy], fill=mid, width=3)
            if sails:
                d.polygon([(mx - w + 2, yy + 2), (mx + w - 2, yy + 2), (mx + w + 3, yy + 19), (mx - w + 5, yy + 21)], fill=(112, 112, 122))
            else:
                d.line([mx - w + 3, yy + 3, mx + w - 3, yy + 3], fill=(134, 134, 142), width=3)
        for s in (-1, 1):
            d.line([mx, y - h + 8, mx + s * 34, y - 6], fill=(36, 32, 40))
        tops.append((mx, y - h))
    return tops


def fire_light(im, x, y):
    g = Image.new('L', im.size, 0)
    q = ImageDraw.Draw(g)
    for r, a in ((26, 40), (18, 75), (11, 120)):
        q.ellipse([x - r, y - r, x + r, y + r], fill=a)
    im.paste((120, 130, 255), (0, 0), g)
    d = ImageDraw.Draw(im)
    d.polygon([(x - 5, y + 2), (x - 4, y - 7), (x, y - 17), (x + 3, y - 8), (x + 5, y + 2)], fill=(140, 150, 255))
    d.polygon([(x - 2, y + 1), (x, y - 9), (x + 2, y + 1)], fill=(244, 246, 255))


def storm(seed, dark):
    im = Image.new('RGB', (PW, PH), dark)
    d = ImageDraw.Draw(im)
    q = random.Random(seed)
    for _ in range(26):
        x, y, r = q.randrange(PW), q.randrange(38), q.randrange(16, 34)
        c = q.randrange(26, 44)
        d.ellipse([x - r, y - r // 2, x + r, y + r // 2], fill=(c, c + 4, c + 18))
    for _ in range(110):
        x, y = q.randrange(PW), q.randrange(PH - 40)
        d.line([x, y, x - 3, y + 8], fill=(70, 82, 112))
    d.rectangle([0, 172, PW, PH], fill=(20, 44, 72))
    for i in range(26):
        x, y = q.randrange(PW), q.randrange(174, PH - 4)
        d.arc([x, y, x + 22, y + 9], 190, 350, fill=(70, 108, 140))
    return im


def elmo():
    a = storm(1, (30, 34, 56))
    for x, y in side_ship(ImageDraw.Draw(a), 138, 172, True):
        fire_light(a, x, y)
    ImageDraw.Draw(a).polygon([(230, 0), (PW, 0), (PW, 60), (262, 40)], fill=(126, 146, 176))
    b = storm(2, (22, 24, 42))
    t = side_ship(ImageDraw.Draw(b), 138, 172, True)
    fire_light(b, *t[1])
    write(ImageDraw.Draw(b), (270, 12), '30', 24, (255, 210, 90), anchor='ma')
    c = storm(3, (34, 34, 58))
    dc = ImageDraw.Draw(c)
    t = side_ship(dc, 138, 172, False)
    dc.line([(214, 0), (202, 34), (222, 48), (204, 92), (220, 104), (208, 172)], fill=(255, 250, 200), width=3)
    dc.arc([186, 164, 232, 180], 180, 360, fill=(255, 250, 200), width=2)
    sheet('st-elmo', 'ОГНИ СВЯТОГО ЭЛЬМА: предсказание в грозу', [a, b, c], [
        ('ДВА ОГНЯ: ДОБРЫЙ ЗНАК', 'Буря скоро уйдёт. Команда бодра, пушки заряжают быстрее.'),
        ('ОДИН ОГОНЬ: БЕДА', 'Через 30 секунд ударит молния. Уберите паруса!'),
        ('ПАРУСА УБРАНЫ', 'Молния бьёт в воду рядом. Не успели: мачта или пожар.')])


def neck(im, x, y, lean, h, scale=1.0, fire=False, cut=False, young=False):
    """One hydra head: a neck of rounded pieces out of a foam ring, then the head."""
    d = ImageDraw.Draw(im)
    dark, mid, lit, belly = ((22, 70, 58), (38, 112, 84), (92, 172, 112), (208, 196, 120)) if not young else ((60, 110, 70), (104, 168, 96), (168, 218, 130), (236, 226, 160))
    d.ellipse([x - 20 * scale, y - 6 * scale, x + 20 * scale, y + 9 * scale], fill=(24, 62, 98))
    d.arc([x - 21 * scale, y - 8 * scale, x + 21 * scale, y + 10 * scale], 0, 360, fill=(196, 226, 240), width=2)
    n = 13
    px = py = 0
    for i in range(n):
        t = i / (n - 1)
        px = x + lean * (math.sin(t * math.pi * .55) * 24 - math.sin(t * math.pi) * 20) * scale
        py = y - h * t * scale
        r = (9 - 3.4 * t) * scale
        d.ellipse([px - r, py - r, px + r, py + r], fill=dark)
        d.ellipse([px - r + 1, py - r, px + r - 2, py + r - 2], fill=mid)
        d.ellipse([px - lean * r * .1 - 2, py - r * .5, px - lean * r * .1 + 1, py + r * .3], fill=lit)
        b = px + lean * r * .62
        d.rectangle([b - 1, py - 1, b + 1, py + 2], fill=belly)
    if cut:
        d.ellipse([px - 6 * scale, py - 4 * scale, px + 6 * scale, py + 3 * scale], fill=(170, 40, 44))
        d.ellipse([px - 2, py - 2, px + 2, py + 1], fill=(236, 214, 190))
        return
    s, L = scale, lean

    def pts(*p):
        return [(px + L * a * s, py + b * s) for a, b in p]
    if fire:
        q = random.Random(int(x))
        for i in range(26):
            f = i / 26
            r = (2 + 5 * f) * s
            fx, fy = px + L * (24 + 30 * f) * s, py + (4 + 16 * f * f) * s + q.uniform(-4, 4) * f
            d.ellipse([fx - r, fy - r, fx + r, fy + r], fill=[(255, 240, 160), (255, 190, 70), (240, 120, 40), (190, 62, 34)][min(3, int(f * 4))])
    d.polygon(pts((-9, 2), (-14, -9), (-5, -5), (-8, -15), (1, -8), (4, -16), (7, -7)), fill=dark)   # crest
    d.polygon(pts((-8, -4), (0, -9), (10, -7), (24, -2), (25, 2), (8, 3), (-6, 6)), fill=mid)        # upper jaw
    d.polygon(pts((-4, 5), (8, 4), (22, 10 if fire else 5), (18, 13 if fire else 8), (2, 10)), fill=dark)  # lower jaw
    d.line(pts((0, -8), (10, -6), (22, -2)), fill=lit, width=1)
    for a in (13, 18, 22):
        d.polygon(pts((a, 2), (a + 2, 2), (a + 1, 6)), fill=(250, 246, 220))
    ex, ey = pts((5, -3))[0]
    d.rectangle([ex - 2, ey - 2, ex + 2, ey + 1], fill=(255, 214, 60))
    d.rectangle([ex, ey - 2, ex + 1, ey + 1], fill=(40, 10, 10))


def hydra():
    base, dash = (30, 92, 146), (74, 136, 182)
    a, b, c, e = (sea(20 + k, base, dash) for k in range(4))
    for x, y in ((76, 74), (232, 84), (96, 176), (224, 172), (150, 40)):
        d = ImageDraw.Draw(a)
        d.ellipse([x - 24, y - 10, x + 24, y + 12], fill=(20, 58, 98))
        for i in range(9):
            q = random.Random(i + x)
            u, v = x + q.randrange(-18, 18), y + q.randrange(-7, 8)
            d.ellipse([u, v, u + 3, v + 3], outline=(206, 232, 244))
    ship(a, 'brigantine', 152, 116, 292)
    heads = ((62, 88, 1, 48), (240, 92, -1, 50), (84, 188, 1, 44), (228, 186, -1, 46), (170, 54, -1, 38))
    ship(b, 'brigantine', 152, 118, 292)
    for i, (x, y, L, h) in enumerate(heads):
        neck(b, x, y, L, h, .95, fire=i in (0, 3))
    d = ImageDraw.Draw(b)
    for x, y in ((142, 108), (150, 128), (160, 116)):
        d.polygon([(x - 4, y + 4), (x, y - 9), (x + 4, y + 4)], fill=(255, 150, 50))
        d.polygon([(x - 2, y + 4), (x, y - 3), (x + 2, y + 4)], fill=(255, 232, 130))
    d = ImageDraw.Draw(c)
    for r in range(3):
        d.line([52, 122 + r, 90, 118 + r], fill=(255, 226, 140))
    neck(c, 84, 170, 1, 58, 1.25, cut=True)
    neck(c, 214, 170, -1, 62, 1.35, young=True)
    d = ImageDraw.Draw(c)
    d.polygon([(136, 128), (156, 128), (156, 121), (172, 134), (156, 147), (156, 140), (136, 140)], fill=(250, 238, 204))
    write(d, (146, 96), '20 S', 16, (255, 226, 140), anchor='ma')
    ship(e, 'brigantine', 96, 128, 330)
    d = ImageDraw.Draw(e)
    d.ellipse([170, 88, 262, 140], fill=(20, 58, 98))
    d.arc([164, 82, 268, 146], 0, 360, fill=(196, 226, 240), width=2)
    for i, (x, y) in enumerate(((196, 104), (222, 116), (238, 100), (206, 122), (218, 98))):
        d.ellipse([x - 5, y - 4, x + 5, y + 4], fill=(150, 112, 34))
        d.ellipse([x - 4, y - 4, x + 3, y + 2], fill=GOLD)
        d.rectangle([x - 2, y - 2, x - 1, y - 1], fill=(255, 244, 190))
    sheet('hydra', 'ГИДРА: головы всплывают вокруг корабля', [a, b, c, e], [
        ('1. МОРЕ КИПИТ', '20 секунд предупреждения: тёмные пятна вокруг вас.'),
        ('2. ПЯТЬ ГОЛОВ', 'Плюются огнём: на корабле пожар. Не держат, можно уйти.'),
        ('3. ГОЛОВА ОТРАСТАЕТ', 'Срубленная вырастает снова (число для пробы: 20 секунд).'),
        ('4. ПОБЕДА', 'Все головы срублены за короткое время: гидра тонет, клад на воде.')])


def sheet(name, title, panels, captions):
    cols = 2 if len(panels) == 4 else len(panels)
    rows = math.ceil(len(panels) / cols)
    w, h, gap, cap, top = PW * Z, PH * Z, 16, 100, 62
    im = Image.new('RGB', (cols * (w + gap) + gap, top + rows * (h + cap + gap)), (24, 20, 18))
    d = ImageDraw.Draw(im)
    write(d, (gap, 16), title, 26, GOLD, True)
    for i, (p, (head, text)) in enumerate(zip(panels, captions)):
        x, y = gap + (i % cols) * (w + gap), top + (i // cols) * (h + cap + gap)
        im.paste(p.resize((w, h), Image.NEAREST), (x, y))
        d.rectangle([x - 2, y - 2, x + w + 1, y + h + 1], outline=WOOD2, width=2)
        write(d, (x, y + h + 12), head, 19, PAPER2, True)
        for k, line in enumerate(wrap(text, 17, w)):
            write(d, (x, y + h + 40 + k * 23), line, 17, (206, 190, 156), True)
    save(name, im)


def save(name, im):
    OUT.mkdir(parents=True, exist_ok=True)
    im.quantize(96, dither=Image.Dither.NONE).save(OUT / f'{name}.png')
    print(name, im.size)


# ---------- windows (1280 x 720, the look of the governor's window) ----------
def window():
    im = Image.new('RGB', (1280, 720), WOOD)
    d = ImageDraw.Draw(im)
    for y in range(0, 720, 18):
        d.line([0, y, 1280, y], fill=(78, 46, 24), width=2)
    d.rectangle([0, 0, 1279, 719], outline=(40, 24, 12), width=5)
    return im, d


def paper(d, box, color=PAPER):
    d.rectangle(box, fill=color, outline=INK, width=3)
    d.rectangle([box[0] + 4, box[1] + 4, box[2] - 4, box[3] - 4], outline=GOLD, width=2)


def button(d, box, s, on=True, size=16):
    d.rectangle(box, fill=GOLD if on else (206, 184, 138), outline=INK, width=3)
    write(d, ((box[0] + box[2]) // 2, (box[1] + box[3]) // 2), s, size, INK if on else GREY, anchor='mm')


FLAGS = {
    'ENGLAND': lambda d, x, y: (d.rectangle([x, y, x + 54, y + 34], fill=(244, 240, 230)), d.rectangle([x + 23, y, x + 31, y + 34], fill=(190, 30, 34)), d.rectangle([x, y + 13, x + 54, y + 21], fill=(190, 30, 34))),
    'SPAIN': lambda d, x, y: (d.rectangle([x, y, x + 54, y + 34], fill=(244, 240, 230)), d.line([x + 3, y + 3, x + 51, y + 31], fill=(190, 30, 34), width=5), d.line([x + 51, y + 3, x + 3, y + 31], fill=(190, 30, 34), width=5)),
    'FRANCE': lambda d, x, y: (d.rectangle([x, y, x + 54, y + 34], fill=(34, 52, 120)), [d.ellipse([x + a, y + b, x + a + 6, y + b + 8], fill=GOLD) for a, b in ((8, 5), (24, 5), (40, 5), (16, 19), (32, 19))]),
    'DUTCH GUILD': lambda d, x, y: (d.rectangle([x, y, x + 54, y + 11], fill=(214, 110, 40)), d.rectangle([x, y + 12, x + 54, y + 22], fill=(244, 240, 230)), d.rectangle([x, y + 23, x + 54, y + 34], fill=(40, 70, 140))),
    'BROTHERHOOD': lambda d, x, y: (d.rectangle([x, y, x + 54, y + 34], fill=(20, 20, 22)), d.ellipse([x + 20, y + 5, x + 34, y + 19], fill=(236, 232, 220)), d.line([x + 12, y + 20, x + 42, y + 30], fill=(236, 232, 220), width=3), d.line([x + 42, y + 20, x + 12, y + 30], fill=(236, 232, 220), width=3)),
}


def reputation():
    im, d = window()
    paper(d, [20, 20, 1259, 699])
    write(d, (48, 40), 'YOUR NAME IN THE CARIBBEAN', 32, RED)
    write(d, (48, 82), 'WHAT EACH SIDE THINKS OF YOU, AND WHAT IT GIVES', 16, GREY)
    button(d, [1120, 38, 1176, 78], 'a:A')
    button(d, [1190, 38, 1236, 78], 'X')
    x0, x1 = 330, 850

    def px(v):
        return x0 + (v + 10) / 20 * (x1 - x0)
    for a, b, c, s in ((-10, -6, (196, 96, 80), 'CHEAT'), (-6, -3, (222, 160, 110), 'BAD'), (-3, 3, (226, 212, 172), 'STRANGER'), (3, 7, (174, 200, 128), 'FRIEND'), (7, 10, (112, 168, 92), 'HERO')):
        write(d, ((px(a) + px(b)) / 2, 116), s, 16, INK, anchor='ma')
    rows = (('ENGLAND', 8, 'PRICES -20%, JOBS PAY +25%', GREEN), ('SPAIN', -7, 'PRICES X2, NO WORK AT ALL', RED), ('FRANCE', 1, 'AS USUAL', GREY),
            ('DUTCH GUILD', 7, 'GUARD +25%, PEACE CHEAPER', GREEN), ('BROTHERHOOD', -4, 'PRICES +25%, THE CHIEF GRUMBLES', RED))
    for i, (n, v, s, c) in enumerate(rows):
        y = 146 + i * 82
        d.rectangle([44, y, 1236, y + 70], fill=PAPER2, outline=GREY, width=2)
        FLAGS[n](d, 60, y + 18)
        write(d, (130, y + 25), n, 16, INK)
        for a, b, col in ((-10, -6, (196, 96, 80)), (-6, -3, (222, 160, 110)), (-3, 3, (226, 212, 172)), (3, 7, (174, 200, 128)), (7, 10, (112, 168, 92))):
            d.rectangle([px(a), y + 26, px(b), y + 44], fill=col, outline=INK)
        p = px(v)
        d.polygon([(p - 9, y + 12), (p + 9, y + 12), (p, y + 28)], fill=INK)
        write(d, (p, y + 48), f'{v:+d}', 16, INK, anchor='ma')
        write(d, (876, y + 26), s, 16, c)
    write(d, (48, 566), 'LAST WORD:', 16, INK)
    write(d, (190, 566), 'JOB DROPPED AT HAVANA: SPAIN -2, NO WORK THERE FOR ONE DAY', 16, RED)
    write(d, (190, 594), 'VILLAGE HELPED: ENGLAND +2', 16, GREEN)
    write(d, (190, 622), 'HUNTED A PIRATE: ENGLAND +2, BROTHERHOOD -1', 16, INK)
    button(d, [48, 652, 330, 688], 'HOW TO MEND IT')
    save('reputation-page', im)


def pip(d, x, y, n, s=58):
    d.rectangle([x, y, x + s, y + s], fill=(236, 226, 196), outline=INK, width=3)
    d.line([x + 4, y + s - 4, x + s - 4, y + s - 4], fill=(190, 172, 130), width=4)
    q = {1: [(1, 1)], 2: [(0, 0), (2, 2)], 3: [(0, 0), (1, 1), (2, 2)], 4: [(0, 0), (2, 0), (0, 2), (2, 2)], 5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)], 6: [(0, 0), (2, 0), (0, 1), (2, 1), (0, 2), (2, 2)]}[n]
    for a, b in q:
        cx, cy = x + 14 + a * 15, y + 14 + b * 14
        d.rectangle([cx - 4, cy - 4, cx + 4, cy + 4], fill=RED if n == 1 else INK)


def cup(d, x, y):
    d.polygon([(x + 12, y), (x + 74, y), (x + 86, y + 78), (x, y + 78)], fill=(112, 66, 34), outline=INK)
    d.polygon([(x + 16, y + 4), (x + 30, y + 4), (x + 24, y + 74), (x + 6, y + 74)], fill=(156, 100, 54))
    d.rectangle([x + 2, y + 62, x + 84, y + 68], fill=(70, 40, 20))


def sailor(im, box, skin, hair, cloth, scarf, beard=False, patch=False, young=False):
    """A plain bust in 40 x 40 small pixels."""
    s = Image.new('RGB', (40, 40), (58, 44, 36))
    d = ImageDraw.Draw(s)
    for y in range(0, 40, 8):
        d.line([0, y, 40, y], fill=(46, 34, 28))
    shade = tuple(int(c * .76) for c in skin)
    d.polygon([(4, 40), (8, 31), (16, 27), (25, 27), (32, 31), (36, 40)], fill=cloth)
    d.rectangle([16, 23, 24, 30], fill=shade)
    d.ellipse([11, 8, 29, 28], fill=shade)
    d.ellipse([11, 8, 27, 27], fill=skin)
    d.pieslice([9, 3, 31, 21], 180, 360, fill=scarf)
    d.rectangle([10, 11, 30, 13], fill=tuple(int(c * .7) for c in scarf))
    if young:
        d.rectangle([10, 13, 12, 19], fill=hair)
    d.rectangle([15, 16, 17, 17], fill=(250, 246, 236))
    d.rectangle([22, 16, 24, 17], fill=(250, 246, 236))
    d.point([(16, 17), (23, 17)], fill=(20, 16, 14))
    d.line([14, 14, 18, 14], fill=hair)
    d.line([21, 14, 25, 14], fill=hair)
    d.line([20, 17, 21, 20], fill=shade)
    if patch:
        d.rectangle([21, 15, 25, 18], fill=(16, 14, 14))
        d.line([12, 12, 21, 16], fill=(16, 14, 14))
    if beard:
        d.pieslice([12, 17, 28, 33], 0, 180, fill=hair)
        d.line([14, 22, 26, 22], fill=hair, width=2)
    d.line([17, 24, 23, 24], fill=(130, 54, 46))
    im.paste(s.resize((box[2] - box[0], box[3] - box[1]), Image.NEAREST), box[:2])
    ImageDraw.Draw(im).rectangle(box, outline=GOLD, width=3)


def dice():
    im, d = window()
    write(d, (36, 24), 'LIAR: DICE WITH THE CREW', 32, GOLD)
    write(d, (36, 66), 'THE SHIP SAILS ON. A SAIL IN SIGHT ENDS THE GAME', 16, PAPER)
    button(d, [1200, 24, 1246, 64], 'X')
    people = (('OLD TOM', 'CAREFUL', 4, (222, 170, 130), (200, 196, 188), (70, 78, 96), (140, 40, 36), dict(beard=True)),
              ('ONE-EYED PIERRE', 'LIKES TO LIE', 5, (206, 150, 108), (44, 32, 26), (96, 72, 44), (40, 60, 110), dict(patch=True, beard=True)),
              ('JACK THE BOY', 'BELIEVES ALL', 3, (238, 192, 156), (190, 120, 50), (92, 112, 78), (206, 168, 70), dict(young=True)))
    for i, (n, w, left, skin, hair, cloth, scarf, kw) in enumerate(people):
        x = 36 + i * 410
        paper(d, [x, 100, x + 390, 330])
        sailor(im, [x + 16, 116, x + 176, 276], skin, hair, cloth, scarf, **kw)
        write(d, (x + 192, 120), n, 16, INK)
        write(d, (x + 192, 144), w, 16, GREY)
        cup(d, x + 236, 176)
        write(d, (x + 192, 282), f'{left} DICE LEFT', 16, INK)
    d.rectangle([260, 292, 262, 294], fill=INK)
    paper(d, [446, 342, 836, 416], PAPER2)
    write(d, (641, 366), '"FIVE FOURS, CAPTAIN!"', 24, RED, anchor='mm')
    write(d, (641, 396), 'HE SAYS: FIVE OR MORE UNDER ALL CUPS', 8, GREY, anchor='mm')
    d.rectangle([0, 432, 1279, 719], fill=(104, 64, 34))
    for y in range(432, 720, 36):
        d.line([0, y, 1280, y], fill=(82, 48, 24), width=3)
    write(d, (36, 448), 'YOUR DICE: ONLY YOU SEE THEM', 16, PAPER)
    for i, n in enumerate((4, 4, 1, 6, 3)):
        pip(d, 36 + i * 72, 478, n)
    write(d, (36, 554), 'A ONE COUNTS AS ANY NUMBER', 16, GOLD)
    write(d, (36, 584), 'STAKE 10 GOLD', 16, PAPER)
    write(d, (500, 448), 'YOUR WORD', 16, PAPER)
    button(d, [500, 478, 550, 536], '-')
    paper(d, [560, 478, 640, 536], PAPER2)
    write(d, (600, 507), '6', 32, INK, anchor='mm')
    button(d, [650, 478, 700, 536], '+')
    write(d, (720, 494), 'TIMES', 16, PAPER)
    pip(d, 800, 478, 4)
    button(d, [872, 478, 922, 536], '+')
    button(d, [500, 560, 922, 620], 'RAISE: SIX FOURS', size=24)
    button(d, [960, 478, 1240, 620], 'LIAR!', size=32)
    write(d, (640, 668), 'RIGHT: HE LOSES A DIE.   WRONG: YOU LOSE ONE.   LAST ONE WITH DICE TAKES THE POT', 16, PAPER, anchor='mm')
    save('dice-liar', im)


def incident():
    s = sea(5, (30, 92, 146), (74, 136, 182)).resize((1280, 896), Image.NEAREST).crop((0, 0, 1280, 720))
    ship(s, 'brigantine', 300, 380, 300, 2)
    d = ImageDraw.Draw(s)
    d.rectangle([560, 70, 1240, 640], fill=WOOD, outline=(40, 24, 12), width=5)
    paper(d, [576, 86, 1224, 624])
    write(d, (604, 108), 'A STOWAWAY!', 32, RED)
    sailor(s, [604, 164, 804, 364], (238, 192, 156), (120, 70, 30), (112, 92, 64), (120, 96, 70), young=True)
    for i, t in enumerate(('THE COOK FOUND A BOY', 'BEHIND THE BISCUITS.', '', '"DO NOT THROW ME OUT,', 'SIR! I CAN CLIMB,', 'AND I EAT VERY LITTLE."')):
        write(d, (828, 170 + i * 28), t, 16, INK)
    for i, (t, n, c) in enumerate((('LET HIM STAY', '+1 MAN. HE KNOWS A RUMOUR', GREEN), ('PUT HIM ASHORE AT THE NEXT PORT', 'THE PORT THANKS YOU: +1 NAME', GREEN), ('MAKE HIM HELP THE COOK', 'BETTER FOOD: THE CREW IS CHEERFUL', GREEN))):
        y = 386 + i * 76
        d.rectangle([604, y, 1196, y + 64], fill=GOLD, outline=INK, width=3)
        write(d, (622, y + 10), t, 16, INK)
        write(d, (622, y + 34), n, 16, (60, 70, 20))
    save('incident-card', s)


if __name__ == '__main__':
    reputation()
    dice()
    incident()
    sirens()
    elmo()
    hydra()
