#!/usr/bin/env python3
"""Схемы для путеводителя Cane, Salt & Gunpowder.

Запуск из папки tools:  uv run --with pillow tools/guide_diagrams.py [ru|en|fr]
Все подписи лежат в словаре TEXT внизу файла: для EN и FR добавьте
свои ветки, рисунки пересоберутся сами. Слова из самой игры (RUSH, HOLD,
READY...) остаются английскими: игра пока на английском.
"""
import sys, os, math
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
LANG = sys.argv[1] if len(sys.argv) > 1 else "ru"
FONTS = os.path.join(HERE, "fonts")
OUT = os.path.join(HERE, "art" if LANG == "ru" else "art-" + LANG)
os.makedirs(OUT, exist_ok=True)

def px(size):  # пиксельный шрифт для слов из игры
    return ImageFont.truetype(os.path.join(FONTS, "press-start-2p.ttf"), size)
def sk(size):
    return ImageFont.truetype(os.path.join(FONTS, "silkscreen.ttf"), size)
def tx(size, bold=True):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p, size)

# палитра игры (тёмно-синий интерфейс, золото, красный, синий)
NAVY = (12, 22, 40); NAVY2 = (22, 40, 70); SEA = (28, 84, 140); SEA2 = (40, 110, 170)
GOLD = (255, 214, 64); GREEN = (60, 160, 80); RED = (214, 64, 60); BLUE = (70, 110, 220)
PAPER = (232, 214, 168); INK = (40, 28, 20); WHITE = (250, 250, 250); GREY = (140, 150, 170)
ORANGE = (240, 140, 40); NEON = (60, 255, 150)

def canvas(w, h, bg=NAVY):
    im = Image.new("RGB", (w, h), bg)
    return im, ImageDraw.Draw(im)

def save(im, name):
    os.makedirs(OUT, exist_ok=True)
    im.save(os.path.join(OUT, name + ".png"))
    print("ok", name, im.size)

def box(d, xy, fill, edge=None, w=3):
    d.rectangle(xy, fill=fill, outline=edge, width=w if edge else 0)

def center(d, xy, text, font, fill=WHITE):
    x0, y0, x1, y1 = xy
    b = d.textbbox((0, 0), text, font=font)
    d.text(((x0 + x1 - (b[2] - b[0])) / 2 - b[0], (y0 + y1 - (b[3] - b[1])) / 2 - b[1]), text, font=font, fill=fill)

def wrap(d, text, font, width):
    out, line = [], ""
    for word in text.split():
        t = (line + " " + word).strip()
        if d.textlength(t, font=font) <= width:
            line = t
        else:
            out.append(line); line = word
    if line: out.append(line)
    return out

def para(d, x, y, text, font, fill, width, gap=4):
    for ln in wrap(d, text, font, width):
        d.text((x, y), ln, font=font, fill=fill)
        y += font.size + gap
    return y

def arrow(d, a, b, fill, w=6, head=18):
    d.line([a, b], fill=fill, width=w)
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    for s in (-0.5, 0.5):
        d.line([b, (b[0] - head * math.cos(ang + s), b[1] - head * math.sin(ang + s))], fill=fill, width=w)

def title(d, W, t, sub=None):
    box(d, (0, 0, W, 64), NAVY2)
    d.text((24, 18), t, font=tx(30), fill=GOLD)
    if sub: d.text((24 + 0, 70), sub, font=tx(18, False), fill=GREY)

def ship(d, cx, cy, length, width, ang, hull, deck, bow_col=GOLD):
    """Вид сверху: корабль носом по углу ang (рад, 0 = вправо)."""
    c, s = math.cos(ang), math.sin(ang)
    def P(u, v): return (cx + u * c - v * s, cy + u * s + v * c)
    L, Wd = length / 2, width / 2
    pts = [P(L, 0), P(L * .55, Wd), P(-L * .85, Wd * .95), P(-L, Wd * .6), P(-L, -Wd * .6), P(-L * .85, -Wd * .95), P(L * .55, -Wd)]
    d.polygon(pts, fill=hull)
    pts2 = [P(L * .9, 0), P(L * .5, Wd * .72), P(-L * .85, Wd * .68), P(-L * .92, Wd * .4), P(-L * .92, -Wd * .4), P(-L * .85, -Wd * .68), P(L * .5, -Wd * .72)]
    d.polygon(pts2, fill=deck)
    for u in (-L * .3, L * .15):
        d.ellipse([P(u, 0)[0] - 4, P(u, 0)[1] - 4, P(u, 0)[0] + 4, P(u, 0)[1] + 4], fill=INK)
    d.ellipse([P(L, 0)[0] - 5, P(L, 0)[1] - 5, P(L, 0)[0] + 5, P(L, 0)[1] + 5], fill=bow_col)

def sea(im, d, xy):
    x0, y0, x1, y1 = xy
    box(d, xy, SEA)
    for yy in range(y0 + 14, y1, 34):
        for xx in range(x0 + (yy // 34 % 2) * 30 + 10, x1 - 30, 90):
            d.line([(xx, yy), (xx + 22, yy)], fill=SEA2, width=3)

# ---------------------------------------------------------------- рисунки

def d_wheel(T):
    W, H = 1100, 860
    im, d = canvas(W, H)
    title(d, W, T["wheel_title"])
    pts = {"RUSH": (550, 190), "VOLLEY": (860, 600), "HOLD": (240, 600)}
    cols = {"RUSH": RED, "VOLLEY": ORANGE, "HOLD": BLUE}
    # стрелки "бьёт": RUSH>VOLLEY>HOLD>RUSH
    order = ["RUSH", "VOLLEY", "HOLD"]
    for i, k in enumerate(order):
        a, b = pts[k], pts[order[(i + 1) % 3]]
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        a2 = (a[0] + 125 * math.cos(ang), a[1] + 125 * math.sin(ang))
        b2 = (b[0] - 125 * math.cos(ang), b[1] - 125 * math.sin(ang))
        arrow(d, a2, b2, GOLD, 9, 26)
        mx, my = (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2
        nx, ny = -math.sin(ang), math.cos(ang)
        off = 30 if i != 1 else -30
        label = T["beats"]
        wlen = d.textlength(label, font=tx(20))
        d.text((mx - wlen / 2 + (nx * off), my - 12 + ny * off), label, font=tx(20), fill=GOLD)
    for k, (x, y) in pts.items():
        d.ellipse([x - 110, y - 110, x + 110, y + 110], fill=cols[k], outline=WHITE, width=5)
        center(d, (x - 110, y - 60, x + 110, y + 10), k, px(24), WHITE)
        center(d, (x - 110, y + 5, x + 110, y + 75), T["style_" + k], tx(18), WHITE)
    para(d, 90, 750, T["wheel_center"], tx(20), WHITE, 920, 6)
    save(im, "d-wheel")

def d_rake(T):
    W, H = 1300, 700
    im, d = canvas(W, H)
    title(d, W, T["rake_title"])
    sea(im, d, (0, 64, 760, H))
    cx, cy = 380, 380
    ship(d, cx, cy, 300, 80, 0, (120, 76, 40), (190, 150, 96))
    # конусы вдоль палубы (30 град в каждую сторону)
    for sgn, name in ((1, "bow"), (-1, "stern")):
        base = (cx + sgn * 150, cy)
        for a_sgn in (-1, 1):
            ang = math.radians(30) * a_sgn
            e = (base[0] + sgn * 230 * math.cos(ang), base[1] + sgn * 230 * math.sin(ang))
            d.line([base, e], fill=GOLD, width=3)
        pts = [base] + [(base[0] + sgn * 230 * math.cos(math.radians(a)), base[1] + sgn * 230 * math.sin(math.radians(a))) for a in range(-30, 31, 5)]
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        od.polygon(pts, fill=(255, 214, 64, 85))
        im.paste(Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB"))
        d = ImageDraw.Draw(im)
    # борт
    for sgn in (-1, 1):
        arrow(d, (cx, cy + sgn * 190), (cx, cy + sgn * 52), WHITE, 5, 14)
    d.text((cx + 12, cy + 170 - 26), T["rake_side"], font=tx(17), fill=WHITE)
    d.text((cx - 90, cy - 260), T["rake_bow"], font=tx(18), fill=GOLD)
    d.text((cx - 355, cy - 38), T["rake_stern"], font=tx(18), fill=GOLD)
    # таблица
    x0 = 780
    box(d, (x0, 90, W - 20, 640), NAVY2, GOLD, 3)
    d.text((x0 + 18, 104), T["rake_table"], font=tx(20), fill=GOLD)
    rows = [("", T["men"], T["hull"], T["gun"]),
            (T["side"], "x1", "x1", "-"),
            (T["bow"], "x1.5", "x1.15", "30%"),
            (T["stern"], "x2", "x1.3", "50%")]
    y = 150
    colx = [x0 + 18, x0 + 150, x0 + 250, x0 + 360]
    for r, row in enumerate(rows):
        for c, t in enumerate(row):
            d.text((colx[c], y), t, font=tx(16), fill=GOLD if r == 0 or c == 0 else WHITE)
        y += 44
    y += 14
    y = para(d, x0 + 18, y, T["rake_note1"], tx(16, False), WHITE, 470)
    y += 8
    y = para(d, x0 + 18, y, T["rake_note2"], tx(16, False), GOLD, 470)
    y += 8
    para(d, x0 + 18, y, T["rake_note3"], tx(16, False), WHITE, 470)
    save(im, "d-rake")

def d_wounds(T):
    W, H = 1280, 640
    im, d = canvas(W, H)
    title(d, W, T["wounds_title"])
    cards = [("FIRE", RED, "!", "fire"), ("LEAK", BLUE, "~", "leak"), ("RUDDER", (150, 110, 60), "#", "rudder"), ("MAST", (120, 120, 140), "|", "mast")]
    cw = 292
    for i, (nm, col, ch, key) in enumerate(cards):
        x = 24 + i * (cw + 24)
        box(d, (x, 96, x + cw, 540), NAVY2, col, 4)
        box(d, (x, 96, x + cw, 150), col)
        center(d, (x, 96, x + cw, 150), nm, px(20), WHITE)
        y = 166
        for line in ("cause", "what", "fix"):
            d.text((x + 14, y), T["w_" + line], font=tx(15), fill=GOLD); y += 22
            y = para(d, x + 14, y, T[f"w_{key}_{line}"], tx(16, False), WHITE, cw - 28, 3) + 12
        # полоска «сколько осталось»
        box(d, (x + 14, 500, x + cw - 14, 520), NAVY, WHITE, 2)
        box(d, (x + 14, 500, x + 14 + int((cw - 28) * (0.75 - i * .15)), 520), col)
    arrow(d, (60, 590), (W - 60, 590), GOLD, 5, 16)
    d.text((70, 560), T["wounds_order"], font=tx(17), fill=GOLD)
    save(im, "d-wounds")

def d_captain(T):
    W, H = 1280, 800
    im, d = canvas(W, H)
    title(d, W, T["cap_title"])
    skills = [("COMBAT", RED, "cap_combat"), ("NAVIGATION", BLUE, "cap_nav"), ("TRADE", GOLD, "cap_trade"), ("SURGEON", GREEN, "cap_surg")]
    cw = 292
    for i, (nm, col, key) in enumerate(skills):
        x = 24 + i * (cw + 24)
        box(d, (x, 96, x + cw, 520), NAVY2, col, 4)
        box(d, (x, 96, x + cw, 146), col)
        center(d, (x, 96, x + cw, 146), nm, px(18), WHITE if col != GOLD else INK)
        for p in range(5):
            cx = x + 40 + p * 52
            d.ellipse([cx - 16, 168, cx + 16, 200], fill=col if p < 3 else NAVY, outline=WHITE, width=3)
        y = 222
        for line in T[key]:
            y = para(d, x + 14, y, line, tx(17, False), WHITE, cw - 28, 3) + 10
    # ступени уровней
    para(d, 24, 540, T["cap_levels"], tx(18), GOLD, 1220, 4)
    fames = [0, 50, 120, 210, 320, 450, 600, 780, 990, 1250]
    for i, f in enumerate(fames):
        x = 24 + i * 124
        h = 20 + i * 8
        box(d, (x, 728 - h, x + 104, 728), GREEN if i else GREY, WHITE, 2)
        center(d, (x, 728 - h, x + 104, 728), f"{i+1}", px(14), WHITE)
        d.text((x + 6, 736), str(f), font=tx(15), fill=WHITE)
    save(im, "d-captain")

def d_witness(T):
    W, H = 1240, 620
    im, d = canvas(W, H)
    title(d, W, T["wit_title"])
    steps = [("1", T["wit_1"], RED), ("2", T["wit_2"], ORANGE), ("3", T["wit_3"], GOLD), ("4", T["wit_4"], GREEN)]
    cw = 270
    for i, (n, t, col) in enumerate(steps):
        x = 24 + i * (cw + 40)
        box(d, (x, 96, x + cw, 330), NAVY2, col, 4)
        d.ellipse([x + 10, 106, x + 58, 154], fill=col)
        center(d, (x + 10, 106, x + 58, 154), n, px(18), INK if col == GOLD else WHITE)
        para(d, x + 14, 168, t, tx(17, False), WHITE, cw - 28, 3)
        if i < 3: arrow(d, (x + cw + 4, 213), (x + cw + 36, 213), GOLD, 6, 14)
    d.text((24, 356), T["wit_silence"], font=tx(20), fill=GOLD)
    items = T["wit_ways"]
    for i, t in enumerate(items):
        x = 24 + (i % 2) * 610; y = 396 + (i // 2) * 100
        box(d, (x, y, x + 590, y + 84), NAVY2, GREEN, 3)
        para(d, x + 14, y + 10, t, tx(16, False), WHITE, 560, 3)
    save(im, "d-witness")

def d_orders(T):
    W, H = 1300, 600
    im, d = canvas(W, H)
    title(d, W, T["ord_title"])
    cols = T["ord_cols"]
    rows = T["ord_rows"]
    x0, y0 = 24, 100
    cwid = [250, 200, 200, 200, 210, 220]
    xs = [x0]
    for w in cwid[:-1]: xs.append(xs[-1] + w)
    for c, h in enumerate(cols):
        box(d, (xs[c], y0, xs[c] + cwid[c] - 4, y0 + 48), NAVY2, GOLD, 2)
        center(d, (xs[c], y0, xs[c] + cwid[c] - 4, y0 + 48), h, tx(16), GOLD)
    for r, row in enumerate(rows):
        y = y0 + 58 + r * 66
        for c, cell in enumerate(row["cells"]):
            on = cell.startswith("*")
            t = cell.lstrip("*")
            fill = (30, 90, 50) if on else NAVY2
            box(d, (xs[c], y, xs[c] + cwid[c] - 4, y + 58), fill, GOLD if on else GREY, 2)
            center(d, (xs[c], y, xs[c] + cwid[c] - 4, y + 58), t, tx(15), WHITE)
    d.text((24, 500), T["ord_note1"], font=tx(17, False), fill=WHITE)
    d.text((24, 530), T["ord_note2"], font=tx(17, False), fill=GOLD)
    save(im, "d-orders")

def d_shipyard(T):
    W, H = 1240, 640
    im, d = canvas(W, H)
    title(d, W, T["yard_title"])
    slots = [("PLANKING", (150, 110, 70), "yard_hull"), ("HEAVY GUNS", RED, "yard_guns"), ("MORE SAIL", (200, 200, 220), "yard_sails")]
    cw = 390
    for i, (nm, col, key) in enumerate(slots):
        x = 24 + i * (cw + 21)
        box(d, (x, 96, x + cw, 520), NAVY2, col, 4)
        box(d, (x, 96, x + cw, 146), col)
        center(d, (x, 96, x + cw, 146), nm, px(18), WHITE if i != 2 else INK)
        y = 160
        for lvl, (plus, minus) in enumerate(T[key]):
            d.text((x + 14, y), ["I", "II"][lvl], font=px(16), fill=GOLD)
            y = para(d, x + 70, y - 2, "+ " + plus, tx(16), (120, 255, 140), cw - 90, 2) + 4
            y = para(d, x + 70, y, "- " + minus, tx(16), (255, 130, 120), cw - 90, 2) + 26
        price = T["yard_price"][i]
        d.text((x + 14, 440), price, font=tx(17), fill=GOLD)
    y = 548
    for t in T["yard_notes"]:
        d.text((24, y), t, font=tx(17, False), fill=WHITE); y += 28
    save(im, "d-shipyard")

def d_missions(T):
    W, H = 1240, 470
    im, d = canvas(W, H)
    title(d, W, T["mis_title"])
    cards = [("RUN THE BLOCKADE", RED, "mis_block"), ("TAKE HIM ALIVE", GREEN, "mis_alive"), ("RELIEVE A VILLAGE", ORANGE, "mis_relief")]
    cw = 390
    for i, (nm, col, key) in enumerate(cards):
        x = 24 + i * (cw + 21)
        box(d, (x, 96, x + cw, 450), PAPER, col, 5)
        box(d, (x, 96, x + cw, 150), col)
        center(d, (x, 96, x + cw, 150), nm, px(14), WHITE)
        y = 166
        for t in T[key]:
            y = para(d, x + 16, y, t, tx(17, False), INK, cw - 32, 3) + 10
    save(im, "d-missions")

def d_roads(T):
    W, H = 1240, 700
    im, d = canvas(W, H)
    title(d, W, T["road_title"])
    box(d, (24, 90, 760, 670), (46, 110, 56))
    # деревня
    box(d, (300, 100, 480, 190), (150, 80, 60), WHITE, 3)  # крепкий дом
    center(d, (300, 100, 480, 190), T["road_house"], tx(15), WHITE)
    d.ellipse([230, 230, 550, 400], fill=(190, 160, 110), outline=INK, width=3)
    center(d, (230, 230, 550, 400), T["road_square"], tx(18), INK)
    # три дороги
    roads = [(130, 640, 270, 330), (390, 640, 390, 400), (650, 640, 510, 330)]
    for (a, b, c, e) in roads:
        d.line([(a, b), (c, e)], fill=(200, 170, 110), width=46)
    box(d, (340, 480, 440, 520), (120, 70, 40), WHITE, 3)  # ворота
    center(d, (340, 480, 440, 520), T["road_gate"], tx(15), WHITE)
    names = [T["road_left"], T["road_centre"], T["road_right"]]
    nums = [9, 12, 8]
    for i, (a, b, c, e) in enumerate(roads):
        d.rectangle((a - 60, 628 - 0, a + 60, 668), fill=NAVY2, outline=GOLD, width=3)
        center(d, (a - 60, 628, a + 60, 668), f"{names[i]} {nums[i]}", tx(17), GOLD)
        for k in range(nums[i] // 2):
            d.ellipse([a - 30 + k * 14, 600, a - 18 + k * 14, 612], fill=RED)
    x0 = 790
    box(d, (x0, 90, W - 24, 670), NAVY2, GOLD, 3)
    d.text((x0 + 16, 104), T["road_rules"], font=tx(19), fill=GOLD)
    y = 144
    for t in T["road_lines"]:
        y = para(d, x0 + 16, y, t, tx(16, False), WHITE, 400, 3) + 12
    save(im, "d-roads")

def d_modes(T):
    W, H = 1280, 560
    im, d = canvas(W, H)
    title(d, W, T["modes_title"])
    cards = [("SOLO", GREEN, "m_solo"), ("CAREER", GOLD, "m_career"), ("LAN", BLUE, "m_lan"), ("ARENA", GREY, "m_arena")]
    cw = 292
    for i, (nm, col, key) in enumerate(cards):
        x = 24 + i * (cw + 24)
        box(d, (x, 96, x + cw, 530), NAVY2, col, 4)
        box(d, (x, 96, x + cw, 150), col)
        center(d, (x, 96, x + cw, 150), nm, px(20), INK if col in (GOLD, GREEN) else WHITE)
        y = 166
        for t in T[key]:
            y = para(d, x + 14, y, t, tx(17, False), WHITE, cw - 28, 3) + 12
    save(im, "d-modes")

def d_phone(T):
    W, H = 1240, 580
    im, d = canvas(W, H)
    title(d, W, T["ph_title"])
    # телефон
    box(d, (240, 100, 1000, 490), (24, 80, 130), (200, 200, 210), 6)
    # левый круг
    cx, cy = 340, 380
    d.ellipse([cx - 80, cy - 80, cx + 80, cy + 80], fill=(60, 110, 170), outline=WHITE, width=4)
    for dx, dy, t in ((0, -48, "^"), (0, 48, "v"), (-48, 0, "<"), (48, 0, ">")):
        center(d, (cx + dx - 20, cy + dy - 20, cx + dx + 20, cy + dy + 20), t, tx(30), GOLD)
    # правый крест
    cx2, cy2 = 900, 380
    for dx, dy, t in ((0, -64, "B"), (0, 64, "S"), (-64, 0, "L"), (64, 0, "R"), (0, 0, "o")):
        d.ellipse([cx2 + dx - 30, cy2 + dy - 30, cx2 + dx + 30, cy2 + dy + 30], fill=(40, 80, 130), outline=WHITE, width=3)
        center(d, (cx2 + dx - 30, cy2 + dy - 30, cx2 + dx + 30, cy2 + dy + 30), t, tx(24), WHITE)
    # ползунок
    box(d, (960, 130, 976, 330), (150, 170, 190))
    box(d, (950, 220, 986, 232), GOLD)
    # подписи
    def tag(x, y, text, ax, ay, right=False):
        wlen = d.textlength(text, font=tx(17))
        if right: x = x - wlen - 20
        box(d, (x, y, x + wlen + 20, y + 32), NAVY2, GOLD, 2)
        d.text((x + 10, y + 5), text, font=tx(17), fill=WHITE)
        sx = x + wlen / 2 + 10
        d.line([(sx, y + 32 if ay > y else y), (ax, ay)], fill=GOLD, width=3)
        d.ellipse([ax - 6, ay - 6, ax + 6, ay + 6], fill=GOLD)
    tag(24, 510, T["ph_move"], 345, 400)
    tag(24, 140, T["ph_sea"], 560, 250)
    tag(W - 24, 120, T["ph_elev"], 968, 225, True)
    tag(W - 24, 510, T["ph_cross"], 905, 440, True)
    tag(430, 110, T["ph_hold"], 620, 330)
    save(im, "d-phone")

def d_sides(T):
    W, H = 1240, 360
    im, d = canvas(W, H)
    title(d, W, T["sides_title"])
    flags = [("SPAIN", (170, 20, 40), "x"), ("FRANCE", (30, 60, 160), "l"), ("ENGLAND", WHITE, "+"), ("PIRATES", (14, 14, 14), "s"), ("RENEGADE", (170, 20, 20), "s")]
    for i, (nm, col, sym) in enumerate(flags):
        x = 24 + i * 244
        box(d, (x, 100, x + 220, 210), col, WHITE, 3)
        if sym == "x":
            d.line([(x, 100), (x + 220, 210)], fill=GOLD, width=10); d.line([(x + 220, 100), (x, 210)], fill=GOLD, width=10)
        elif sym == "l":
            for k in range(4):
                d.ellipse([x + 22 + k * 48, 134, x + 46 + k * 48, 170], fill=GOLD)
        elif sym == "+":
            d.rectangle((x + 95, 100, x + 125, 210), fill=RED); d.rectangle((x, 140, x + 220, 170), fill=RED)
        else:
            d.ellipse([x + 80, 120, x + 140, 175], fill=WHITE)
            d.line([(x + 60, 185), (x + 160, 150)], fill=WHITE, width=6); d.line([(x + 160, 185), (x + 60, 150)], fill=WHITE, width=6)
        d.text((x, 222), nm, font=px(13), fill=GOLD)
        para(d, x, 250, T["side_" + nm.lower()], tx(15, False), WHITE, 220, 2)
    save(im, "d-sides")

# ---------------------------------------------------------------- тексты

TEXT = {
"en": {
    "wheel_title": "Three styles: rock, paper, scissors",
    "beats": "beats",
    "style_RUSH": "assault",
    "style_VOLLEY": "volley",
    "style_HOLD": "defence",
    "wheel_center": "Guess the enemy style and you get the edge. Their captain's shout is a hint, but it may be a lie.",
    "rake_title": "Raking fire: come in from the bow or the stern",
    "rake_side": "broadside: normal damage",
    "rake_bow": "BOW: shot runs along the deck",
    "rake_stern": "STERN",
    "rake_table": "How much more it hurts",
    "men": "men", "hull": "hull", "gun": "gun knocked out",
    "side": "side", "bow": "bow", "stern": "stern",
    "rake_note1": "\"Along\" means the shot flies within 30 degrees of the keel.",
    "rake_note2": "RAKE HER STERN! or BOW! lights above the target, and two yellow cones show when aiming.",
    "rake_note3": "A knocked-out gun is simply reloaded. One rule for you, the bots and the forts.",
    "wounds_title": "Four ship wounds",
    "w_cause": "Cause", "w_what": "Effect", "w_fix": "Repair",
    "w_fire_cause": "Shot into the hull, 2% chance.",
    "w_fire_what": "Burns hull and sails and grows until put out.",
    "w_fire_fix": "About 10 s at first; the longer it burns, the harder.",
    "w_leak_cause": "Shot into the hull, 4.5% chance.",
    "w_leak_what": "The hull slowly drains.",
    "w_leak_fix": "30 s with a full crew.",
    "w_rudder_cause": "Shot along the deck into the stern, 15% chance.",
    "w_rudder_what": "The ship turns half as well.",
    "w_rudder_fix": "30 s.",
    "w_mast_cause": "Chain shot on the rigging 10%, round shot 4%.",
    "w_mast_what": "Speed is down by a third.",
    "w_mast_fix": "45 s.",
    "wounds_order": "One wound is mended at a time, left to right. Click a wound to mend it first (J).",
    "cap_title": "Captain skills (CAREER mode)",
    "cap_combat": ["Each point: reload 2% faster, spread 4% smaller, boarding 3% stronger.", "Five points: 10%, 21%, 14%."],
    "cap_nav": ["Each point: speed +3%, turning +2%, better upwind.", "Five points: +15% and +7%."],
    "cap_trade": ["Each point: shipyard and repairs 5% cheaper, prizes and jobs pay 5% more.", "Five points: 25%."],
    "cap_surg": ["Each point: 10% of the men lost return after a sea fight.", "Five points: 50%."],
    "cap_levels": "Fame for deeds: job 30, ship sunk 20, ship taken 30, village taken 40, treasure 20. Levels by fame:",
    "wit_title": "Reputation: nations learn only if there are witnesses",
    "wit_1": "You attack a ship, board it or storm a village.",
    "wit_2": "Seen by: the victim, other ships of that nation, a port or village within 900 m, a boat of survivors.",
    "wit_3": "A witness sails home with the news, 2-7 minutes. A port or village knows at once.",
    "wit_4": "News arrived: the whole nation is your enemy until you leave them behind (new ship, death).",
    "wit_silence": "How to keep them quiet",
    "wit_ways": ["Sink or take the witness before it reaches port.", "Pick up the boat of survivors yourself: the men join your crew.", "Attack at night, in fog, behind an island: fewer eyes.", "Change ships when none of them is near: the name is clean."],
    "ord_title": "Orders to the helmsman: ORDERS window on the chart (M)",
    "ord_cols": ["Encounter", "go on", "evade", "attack", "stand off with bell", "silence / land"],
    "ord_rows": [
        {"cells": ["Merchant", "*go on", "-", "attack", "-", "-"]},
        {"cells": ["Foreign warship", "go on", "*evade", "attack", "-", "-"]},
        {"cells": ["Pirate or renegade", "go on", "*evade", "attack", "-", "-"]},
        {"cells": ["Legend", "go on", "*evade", "attack", "stand off with bell", "-"]},
        {"cells": ["Village fires", "go on (risk)", "*go round 220 m", "-", "-", "silence / and land"]},
    ],
    "ord_note1": "Green: the default. Sets: CAREFUL, KEEP THE ROUTE, HUNTER (attacks everyone).",
    "ord_note2": "Orders work while the helmsman follows a chart route. Your own helm cancels both route and order.",
    "yard_title": "Shipyard: three places, two levels each",
    "yard_hull": [("round shot weaker by 12%", "speed -3%, turning -5%"), ("round shot weaker by 24%", "speed -6%, turning -10%")],
    "yard_guns": [("hull damage +12%", "reload +4%, 5 men per gun"), ("hull damage +25%", "reload +8%, 6 men per gun")],
    "yard_sails": [("speed +5%", "sails tear 20% easier"), ("speed +10%", "sails tear 40% easier")],
    "yard_price": ["15% and 30% of the ship price", "20% and 35% of the ship price", "15% and 30% of the ship price"],
    "yard_notes": ["The port sets the price: own flag x0.5, neutral x1.5, enemy does not work. The job is done at once.", "Ship lost: the upgrades are lost. Moved to a prize: upgrades stay on the old ship (worth more at auction)."],
    "mis_title": "Three special jobs on the port board (BOARD tab)",
    "mis_block": ["Enter the calm water of the port.", "Two warships patrol outside and hunt you.", "Helped by night without lamps, fog, wind.", "Pay from 480 gold."],
    "mis_alive": ["Board the captain's ship yourself.", "Sunk, or taken by others: no pay.", "Bring chain shot and grape: no sinking.", "Pay 330-1500 gold."],
    "mis_relief": ["Reach the village before the raid hour (time in GOALS).", "Beat the raider at sea or stand at the pier and press TO THE WALLS.", "+5 MEN FROM SHIP puts part of your crew on the walls.", "Pay from 460. Too late: the village falls, JOB LOST."],
    "road_title": "Village battle: three roads, three styles",
    "road_house": "stone house", "road_square": "square", "road_gate": "gate",
    "road_left": "LEFT", "road_centre": "CENTRE", "road_right": "RIGHT",
    "road_rules": "How it goes",
    "road_lines": ["Split your men over three roads. A road is won where your style (RUSH, VOLLEY, HOLD) beats the enemy style.", "The gate covers defenders by 30%, a barricade by 15%, the stone house by 40%. Fire and grenades strip cover.", "A road is broken when the guard falls to 30%: your men go on to the square.", "After the square comes the stone house: terms (once) or a last storm.", "QUICK STORM: the bosun leads the whole fight for you (15-25 seconds); STOP gives the command back."],
    "modes_title": "Game modes",
    "m_solo": ["One captain against bots.", "Choose a side: PIRATE, NAVY, RENEGADE or RANDOM.", "Has a voyage goal, jobs, pause and time speed-up."],
    "m_career": ["Free captain: you serve nobody, neutral (Dutch) flag.", "Nations learn of your deeds only from witnesses.", "Skills, shipyard, auto-save and save to file."],
    "m_lan": ["2 to 4 captains in one sea over a local network.", "Each has their own flag; different flags = enemies.", "The sea does not wait: no pause, no speed-up."],
    "m_arena": ["Bots only, you watch.", "SPACE: next ship, B: bot view.", "Needs the code of the day."],
    "ph_title": "Phone: two control circles",
    "ph_move": "Left/right: rudder. Up/down: sails",
    "ph_sea": "Tap the sea: aim. Hold 0.6 s: course",
    "ph_elev": "Gun elevation",
    "ph_cross": "Cross: sides L, R, bow B, stern S, middle: shot",
    "ph_hold": "Tap a target: aim, second tap: fire",
    "sides_title": "Five flags (you choose; in LAN each one for himself)",
    "side_spain": "Burgundy cross", "side_france": "Golden lilies", "side_england": "St George's cross",
    "side_pirates": "Black, skull and bones", "side_renegade": "Red: one against all",
},
"fr": {
    "wheel_title": "Trois styles : pierre, feuille, ciseaux",
    "beats": "bat",
    "style_RUSH": "assaut",
    "style_VOLLEY": "salve",
    "style_HOLD": "défense",
    "wheel_center": "Devinez le style de l'ennemi et vous avez l'avantage. Le cri de leur capitaine est un indice, mais il peut mentir.",
    "rake_title": "Tir d'enfilade : prenez l'ennemi par la proue ou la poupe",
    "rake_side": "bordée : dégâts normaux",
    "rake_bow": "PROUE : le boulet suit le pont",
    "rake_stern": "POUPE",
    "rake_table": "Combien ça fait plus mal",
    "men": "hommes", "hull": "coque", "gun": "canon détruit",
    "side": "flanc", "bow": "proue", "stern": "poupe",
    "rake_note1": "« Dans l'axe » : le boulet vole à moins de 30 degrés de la quille.",
    "rake_note2": "RAKE HER STERN! ou BOW! s'allume au-dessus de la cible, et deux cônes jaunes apparaissent en visant.",
    "rake_note3": "Un canon détruit se recharge simplement. Une seule règle pour vous, les bots et les forts.",
    "wounds_title": "Quatre blessures du navire",
    "w_cause": "Cause", "w_what": "Effet", "w_fix": "Réparation",
    "w_fire_cause": "Boulet dans la coque, 2 % de chances.",
    "w_fire_what": "Brûle coque et voiles et grandit tant qu'il n'est pas éteint.",
    "w_fire_fix": "Environ 10 s au début ; plus il brûle, plus c'est dur.",
    "w_leak_cause": "Boulet dans la coque, 4,5 % de chances.",
    "w_leak_what": "La coque se vide peu à peu.",
    "w_leak_fix": "30 s avec l'équipage complet.",
    "w_rudder_cause": "Boulet dans l'axe vers la poupe, 15 % de chances.",
    "w_rudder_what": "Le navire vire deux fois moins bien.",
    "w_rudder_fix": "30 s.",
    "w_mast_cause": "Boulets ramés sur le gréement 10 %, boulet 4 %.",
    "w_mast_what": "Vitesse réduite d'un tiers.",
    "w_mast_fix": "45 s.",
    "wounds_order": "Une blessure réparée à la fois, de gauche à droite. Clic : elle passe en premier (J).",
    "cap_title": "Compétences du capitaine (mode CAREER)",
    "cap_combat": ["Chaque point : rechargement 2 % plus rapide, dispersion 4 % moindre, abordage 3 % plus fort.", "Cinq points : 10 %, 21 %, 14 %."],
    "cap_nav": ["Chaque point : vitesse +3 %, virage +2 %, meilleur contre le vent.", "Cinq points : +15 % et +7 %."],
    "cap_trade": ["Chaque point : chantier et réparations 5 % moins chers, prises et missions payées 5 % de plus.", "Cinq points : 25 %."],
    "cap_surg": ["Chaque point : 10 % des hommes perdus reviennent après un combat en mer.", "Cinq points : 50 %."],
    "cap_levels": "Renommée : mission 30, navire coulé 20, navire pris 30, village pris 40, trésor 20. Niveaux selon la renommée :",
    "wit_title": "Réputation : les nations ne savent que s'il y a des témoins",
    "wit_1": "Vous attaquez un navire, l'abordez ou prenez un village d'assaut.",
    "wit_2": "Voient : la victime, d'autres navires de cette nation, un port ou village à moins de 900 m, une chaloupe de survivants.",
    "wit_3": "Un témoin rentre avec la nouvelle, 2 à 7 minutes. Un port ou village le sait aussitôt.",
    "wit_4": "La nouvelle est arrivée : toute la nation est votre ennemie jusqu'à ce que vous les quittiez (nouveau navire, mort).",
    "wit_silence": "Comment les faire taire",
    "wit_ways": ["Coulez ou prenez le témoin avant qu'il n'atteigne le port.", "Recueillez vous-même la chaloupe de survivants : les hommes rejoignent votre équipage.", "Attaquez de nuit, dans la brume, derrière une île : moins d'yeux.", "Changez de navire quand aucun d'eux n'est proche : le nom est lavé."],
    "ord_title": "Ordres au timonier : fenêtre ORDERS de la carte (M)",
    "ord_cols": ["Rencontre", "continuer", "éviter", "attaquer", "tenir avec cloche", "réduire au silence / débarquer"],
    "ord_rows": [
        {"cells": ["Marchand", "*continuer", "-", "attaquer", "-", "-"]},
        {"cells": ["Navire de guerre étranger", "continuer", "*éviter", "attaquer", "-", "-"]},
        {"cells": ["Pirate ou renégat", "continuer", "*éviter", "attaquer", "-", "-"]},
        {"cells": ["Légende", "continuer", "*éviter", "attaquer", "tenir avec cloche", "-"]},
        {"cells": ["Village tire", "continuer (risque)", "*contourner 220 m", "-", "-", "réduire / et débarquer"]},
    ],
    "ord_note1": "Vert : le choix par défaut. Jeux : CAREFUL, KEEP THE ROUTE, HUNTER (attaque tout le monde).",
    "ord_note2": "Les ordres valent tant que le timonier suit une route de la carte. Votre barre annule route et ordre.",
    "yard_title": "Chantier : trois emplacements, deux niveaux chacun",
    "yard_hull": [("boulets plus faibles de 12 %", "vitesse -3 %, virage -5 %"), ("boulets plus faibles de 24 %", "vitesse -6 %, virage -10 %")],
    "yard_guns": [("dégâts à la coque +12 %", "rechargement +4 %, 5 hommes par canon"), ("dégâts à la coque +25 %", "rechargement +8 %, 6 hommes par canon")],
    "yard_sails": [("vitesse +5 %", "les voiles se déchirent 20 % plus vite"), ("vitesse +10 %", "les voiles se déchirent 40 % plus vite")],
    "yard_price": ["15 % et 30 % du prix du navire", "20 % et 35 % du prix du navire", "15 % et 30 % du prix du navire"],
    "yard_notes": ["Le port fixe le prix : son pavillon x0,5, neutre x1,5, ennemi : ne travaille pas. Le travail est fait aussitôt.", "Navire perdu : les améliorations aussi. Passage sur une prise : elles restent sur l'ancien navire (plus cher aux enchères)."],
    "mis_title": "Trois missions spéciales au tableau du port (onglet BOARD)",
    "mis_block": ["Entrez dans les eaux calmes du port.", "Deux navires de guerre rôdent dehors et vous chassent.", "Aident : nuit sans lanternes, brume, vent.", "Paie à partir de 480 d'or."],
    "mis_alive": ["Abordez vous-même le navire du capitaine.", "Coulé ou pris par d'autres : pas de paie.", "Il faut des boulets ramés et de la mitraille : ne coulez pas.", "Paie 330-1500 d'or."],
    "mis_relief": ["Arrivez au village avant l'heure du raid (heure dans GOALS).", "Battez le pillard en mer, ou restez au ponton et appuyez sur TO THE WALLS.", "+5 MEN FROM SHIP met une partie de votre équipage sur les murs.", "Paie à partir de 460. Trop tard : le village tombe, JOB LOST."],
    "road_title": "Bataille du village : trois routes, trois styles",
    "road_house": "maison forte", "road_square": "place", "road_gate": "porte",
    "road_left": "GAUCHE", "road_centre": "CENTRE", "road_right": "DROITE",
    "road_rules": "Comment ça se passe",
    "road_lines": ["Répartissez vos hommes sur trois routes. Une route est gagnée là où votre style (RUSH, VOLLEY, HOLD) bat celui de l'ennemi.", "La porte couvre les défenseurs de 30 %, la barricade de 15 %, la maison forte de 40 %. Feu et grenades retirent l'abri.", "Une route est percée quand la garde tombe à 30 % : vos hommes vont à la place.", "Après la place reste la maison forte : conditions (une fois) ou dernier assaut.", "QUICK STORM : le maître d'équipage mène tout le combat pour vous (15-25 secondes) ; STOP rend le commandement."],
    "modes_title": "Modes de jeu",
    "m_solo": ["Un capitaine contre des bots.", "Choisissez un camp : PIRATE, NAVY, RENEGADE ou RANDOM.", "But de voyage, missions, pause et accélération du temps."],
    "m_career": ["Capitaine libre : vous ne servez personne, pavillon neutre (hollandais).", "Les nations ne savent vos actes que par des témoins.", "Compétences, chantier, sauvegarde auto et en fichier."],
    "m_lan": ["De 2 à 4 capitaines dans une même mer, en réseau local.", "Chacun son pavillon ; pavillons différents = ennemis.", "La mer n'attend pas : ni pause ni accélération."],
    "m_arena": ["Seulement des bots, vous regardez.", "ESPACE : navire suivant, B : vue du bot.", "Il faut le code du jour."],
    "ph_title": "Téléphone : deux cercles de commande",
    "ph_move": "Gauche/droite : barre. Haut/bas : voiles",
    "ph_sea": "Toucher la mer : viser. Tenir 0,6 s : cap",
    "ph_elev": "Hausse des canons",
    "ph_cross": "Croix : flancs L, R, proue B, poupe S, centre : munition",
    "ph_hold": "Toucher une cible : viser, second toucher : feu",
    "sides_title": "Cinq pavillons (vous choisissez ; en LAN chacun le sien)",
    "side_spain": "Croix de Bourgogne", "side_france": "Lys d'or", "side_england": "Croix de saint Georges",
    "side_pirates": "Noir, tête de mort", "side_renegade": "Rouge : seul contre tous",
},
"ru": {
    "wheel_title": "Три приёма: камень, ножницы, бумага",
    "beats": "бьёт",
    "style_RUSH": "натиск",
    "style_VOLLEY": "залп",
    "style_HOLD": "оборона",
    "wheel_center": "Угадай приём врага и получишь перевес. Крик их капитана подсказка, но он может соврать.",
    "rake_title": "Продольный огонь: заходи с носа или кормы",
    "rake_side": "борт: обычный урон",
    "rake_bow": "НОС: ядра идут вдоль палубы",
    "rake_stern": "КОРМА",
    "rake_table": "Во сколько раз больнее",
    "men": "люди", "hull": "корпус", "gun": "пушка сбита",
    "side": "борт", "bow": "нос", "stern": "корма",
    "rake_note1": "«Вдоль» значит: ядро летит не больше чем на 30 градусов от киля.",
    "rake_note2": "Над целью горит RAKE HER STERN! или BOW!, а при прицеле видны два жёлтых конуса.",
    "rake_note3": "Сбитую пушку просто заряжают заново. Правило одно для тебя, ботов и фортов.",
    "wounds_title": "Четыре раны корабля",
    "w_cause": "Откуда", "w_what": "Что делает", "w_fix": "Чинят",
    "w_fire_cause": "Ядро в корпус, шанс 2%.",
    "w_fire_what": "Жжёт корпус и паруса и растёт, пока не потушен.",
    "w_fire_fix": "Около 10 с в начале; чем дольше горит, тем труднее.",
    "w_leak_cause": "Ядро в корпус, шанс 4,5%.",
    "w_leak_what": "Корпус понемногу убывает.",
    "w_leak_fix": "30 с полной командой.",
    "w_rudder_cause": "Ядро вдоль палубы в корму, шанс 15%.",
    "w_rudder_what": "Корабль поворачивает вдвое хуже.",
    "w_rudder_fix": "30 с.",
    "w_mast_cause": "Цепное ядро по снастям 10%, ядро 4%.",
    "w_mast_what": "Скорость меньше на треть.",
    "w_mast_fix": "45 с.",
    "wounds_order": "Команда чинит по одной ране. Обычный порядок слева направо. Нажми на рану: она станет первой (клавиша J).",
    "cap_title": "Навыки капитана (режим CAREER)",
    "cap_combat": ["Каждое очко: перезарядка быстрее на 2%, разброс меньше на 4%, абордаж сильнее на 3%.", "Пять очков: 10%, 21%, 14%."],
    "cap_nav": ["Каждое очко: скорость +3%, поворот +2%, быстрее против ветра.", "Пять очков: +15% и +7%."],
    "cap_trade": ["Каждое очко: верфь и ремонт дешевле на 5%, призы и задания дороже на 5%.", "Пять очков: 25%."],
    "cap_surg": ["Каждое очко: после боя в море возвращается 10% потерянных людей.", "Пять очков: 50%."],
    "cap_levels": "Слава за дела: задание 30, потоплен корабль 20, взят корабль 30, взята деревня 40, клад 20. Уровни по славе:",
    "wit_title": "Репутация: нации узнают, только если есть свидетели",
    "wit_1": "Ты атакуешь корабль, берёшь на абордаж или штурмуешь деревню.",
    "wit_2": "Видят: корабль-жертва, другие корабли этой нации, порт или деревня ближе 900 м, шлюпка с выжившими.",
    "wit_3": "Свидетель плывёт домой с новостью, у него 2-7 минут. Порт и деревня узнают сразу.",
    "wit_4": "Новость дошла: вся нация твой враг, пока ты не уйдёшь от них (смена корабля, смерть).",
    "wit_silence": "Как заставить молчать",
    "wit_ways": ["Потопи или захвати свидетеля раньше, чем он дойдёт до порта.", "Подбери шлюпку с выжившими сам: люди идут в твою команду.", "Нападай ночью, в тумане, за островом: глаз меньше.", "Пересядь на другой корабль, когда рядом никого из них: имя чистое."],
    "ord_title": "Приказы рулевому: окно ORDERS на карте (M)",
    "ord_cols": ["Встреча", "идти", "уклоняться", "атаковать", "встать с колоколом", "подавить / высадка"],
    "ord_rows": [
        {"cells": ["Торговец", "*идти", "-", "атаковать", "-", "-"]},
        {"cells": ["Военный чужой нации", "идти", "*уклоняться", "атаковать", "-", "-"]},
        {"cells": ["Пират или ренегат", "идти", "*уклоняться", "атаковать", "-", "-"]},
        {"cells": ["Легенда", "идти", "*уклоняться", "атаковать", "встать с колоколом", "-"]},
        {"cells": ["Деревня стреляет", "идти (риск)", "*обойти 220 м", "-", "-", "подавить / и высадка"]},
    ],
    "ord_note1": "Зелёное: выбор по умолчанию. Наборы: CAREFUL (осторожно), KEEP THE ROUTE (по маршруту), HUNTER (атакует всех).",
    "ord_note2": "Приказы действуют, пока рулевой ведёт по маршруту с карты. Твой руль отменяет и маршрут, и приказ.",
    "yard_title": "Верфь: три места по два уровня",
    "yard_hull": [("ядра слабее на 12%", "скорость -3%, поворот -5%"), ("ядра слабее на 24%", "скорость -6%, поворот -10%")],
    "yard_guns": [("урон корпусам +12%", "перезарядка +4%, 5 человек на пушку"), ("урон корпусам +25%", "перезарядка +8%, 6 человек на пушку")],
    "yard_sails": [("скорость +5%", "паруса рвутся на 20% легче"), ("скорость +10%", "паруса рвутся на 40% легче")],
    "yard_price": ["15% и 30% цены корабля", "20% и 35% цены корабля", "15% и 30% цены корабля"],
    "yard_notes": ["Цену меняет порт: свой x0,5, нейтральный x1,5, вражеский не работает. Работа готова сразу.", "Корабль погиб: улучшения пропали. Пересел на приз: улучшения остались на старом корабле (он дороже на аукционе)."],
    "mis_title": "Три особых задания на доске порта (вкладка BOARD)",
    "mis_block": ["Войди в тихую воду порта.", "Снаружи ходят два военных корабля и охотятся на тебя.", "Помогают ночь без фонарей, туман, ветер.", "Плата от 480 золота."],
    "mis_alive": ["Возьми корабль капитана на абордаж сам.", "Утонул или взяли другие: платы нет.", "Нужны цепные ядра и картечь: топить нельзя.", "Плата 330-1500 золота."],
    "mis_relief": ["Успей к деревне до часа налёта (время в GOALS).", "Бей налётчика в море или встань у пирса и жми TO THE WALLS.", "+5 MEN FROM SHIP отдаёт на стены часть своей команды.", "Плата от 460. Не успел: деревня пала, JOB LOST."],
    "road_title": "Бой за деревню: три дороги, три приёма",
    "road_house": "крепкий дом", "road_square": "площадь", "road_gate": "ворота",
    "road_left": "ЛЕВАЯ", "road_centre": "ЦЕНТР", "road_right": "ПРАВАЯ",
    "road_rules": "Как это идёт",
    "road_lines": ["Людей делишь по трём дорогам. Побеждает дорога, где выбранный приём (RUSH, VOLLEY, HOLD) бьёт приём врага.", "Ворота укрывают защитников на 30%, баррикада на 15%, крепкий дом на 40%. Огонь и гранаты снимают укрытие.", "Дорога прорвана, когда караул упал до 30%: твои идут на площадь.", "После площади остаётся крепкий дом: условия (один раз) или последний штурм.", "QUICK STORM: боцман ведёт весь бой за тебя (15-25 секунд), STOP возвращает команду."],
    "modes_title": "Режимы игры",
    "m_solo": ["Один капитан против ботов.", "Выбираешь сторону: PIRATE, NAVY, RENEGADE или RANDOM.", "Есть цель плавания, задания, пауза и ускорение времени."],
    "m_career": ["Вольный капитан: ты никому не служишь, флаг нейтральный (голландский).", "Нации узнают о твоих делах только от свидетелей.", "Навыки, верфь, сохранение само и в файл."],
    "m_lan": ["От 2 до 4 капитанов в одном море по локальной сети.", "У каждого свой флаг, разные флаги = враги.", "Море не ждёт: нет паузы и ускорения."],
    "m_arena": ["Только боты, ты наблюдаешь.", "ПРОБЕЛ: следующий корабль, B: вид бота.", "Нужен код дня."],
    "ph_title": "Телефон: два круга управления",
    "ph_move": "Влево/вправо: руль. Вверх/вниз: паруса",
    "ph_sea": "Тап по морю: прицел. Держать 0,6 с: курс",
    "ph_elev": "Угол орудий",
    "ph_cross": "Крест: борта L, R, нос B, корма S, середина: заряд",
    "ph_hold": "Тап по цели: прицел, второй тап: огонь",
    "sides_title": "Пять флагов (выбираешь сам, в LAN каждый себе)",
    "side_spain": "Бургундский крест", "side_france": "Золотые лилии", "side_england": "Крест святого Георгия",
    "side_pirates": "Чёрный, череп и кости", "side_renegade": "Красный: один против всех",
}}

def main():
    T = TEXT.get(LANG) or TEXT["ru"]
    for f in (d_wheel, d_rake, d_wounds, d_captain, d_witness, d_orders, d_shipyard, d_missions, d_roads, d_modes, d_phone, d_sides):
        f(T)

if __name__ == "__main__":
    main()
