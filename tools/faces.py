"""More natural faces for the title scrolls: a snarling pirate captain and a
haughty naval officer. Drawn smooth at 4x, softened, then reduced to the
pixel grid and quantised to a small palette (pixel look, natural shapes)."""
from PIL import Image, ImageDraw, ImageFilter

N = 128          # final size
BASE = 112       # drawing coordinates
SC = N / BASE
Q = 4            # supersample
BG = (0x86, 0x66, 0x46)   # plain sepia backdrop


class Pen:
    def __init__(self, bg):
        self.im = Image.new("RGB", (N * Q, N * Q), bg)
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, col):
        self.d.polygon([(x * Q * SC, y * Q * SC) for x, y in pts], fill=col)

    def ell(self, x0, y0, x1, y1, col):
        self.d.ellipse([x0 * Q * SC, y0 * Q * SC, x1 * Q * SC, y1 * Q * SC], fill=col)

    def line(self, pts, col, w=1.0):
        self.d.line([(x * Q * SC, y * Q * SC) for x, y in pts], fill=col, width=max(1, int(w * Q * SC)), joint="curve")

    def warp(self, theta, cx=56, R=34):
        """Turn the bust by `theta` radians about a vertical axis (cylinder warp):
        features slide toward the facing side and the far side is foreshortened."""
        import numpy as np
        a = np.asarray(self.im)
        Wd = a.shape[1]
        xs = (np.arange(Wd) / (Q * SC) - cx) / R
        th = abs(theta)
        sgn = 1.0 if theta > 0 else -1.0
        x = xs * sgn                      # work as if the bust turns to the right
        al = np.arcsin(np.clip(x, -1, 1)) - th
        out = np.sin(np.clip(al, -np.pi / 2, np.pi / 2))
        out = np.where(al < -np.pi / 2, -1.0 + (x + np.cos(th)), out)       # far side: no smear
        out = np.where(x > 1, np.cos(th) + (x - 1), out)                    # near side: shift on
        out = out * sgn
        src = np.clip(np.round((cx + R * out) * Q * SC).astype(int), 0, Wd - 1)
        self.im = Image.fromarray(a[:, src])
        self.d = ImageDraw.Draw(self.im)

    def soft(self, r):
        self.im = self.im.filter(ImageFilter.GaussianBlur(r * Q))
        self.d = ImageDraw.Draw(self.im)

    def finish(self, colors=26):
        small = self.im.resize((N, N), Image.BOX)
        q = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        return q.convert("RGB")


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def sky(p, side):
    p.d.rectangle([0, 0, N * Q, N * Q], fill=BG)
    return
    for i in range(0, N, 2):
        t = i / N
        p.d.rectangle([0, i * Q, N * Q, (i + 2) * Q], fill=lerp((0x30, 0x24, 0x52), (0xC4, 0x5E, 0x48), t ** 1.3))
    gx = BASE if side == "right" else 0
    for r in range(60, 0, -8):
        p.ell(gx - r, 70 - r, gx + r, 70 + r, lerp((0xC4, 0x5E, 0x48), (0xFF, 0xB8, 0x58), 1 - r / 60))


def pirate(turn=0.0):
    p = Pen((0, 0, 0))
    sky(p, "right")
    SK, SH, HI, DK = (0xBE, 0x82, 0x56), (0x86, 0x52, 0x38), (0xE0, 0xA4, 0x72), (0x2A, 0x16, 0x14)
    # coat and shirt
    p.poly([(2, 112), (6, 90), (26, 80), (86, 80), (106, 90), (110, 112)], (0x22, 0x1A, 0x28))
    p.poly([(38, 80), (74, 80), (68, 112), (44, 112)], (0xE4, 0xD6, 0xB4))
    p.poly([(38, 80), (50, 96), (44, 112), (30, 112)], (0x22, 0x1A, 0x28))
    p.poly([(74, 80), (62, 96), (68, 112), (82, 112)], (0x22, 0x1A, 0x28))
    p.poly([(10, 96), (20, 90), (96, 112), (80, 112)], (0x5A, 0x34, 0x20))
    # neck
    p.poly([(44, 66), (68, 66), (70, 84), (42, 84)], SH)
    # head: broad skull, heavy jaw
    head = [(33, 36), (38, 26), (56, 22), (74, 26), (79, 38), (80, 54), (77, 68), (68, 82), (56, 88), (44, 82), (35, 68), (32, 54)]
    p.poly(head, SK)
    p.poly([(32, 40), (40, 40), (42, 66), (46, 84), (36, 70), (32, 54)], SH)           # shadow side
    p.poly([(70, 36), (79, 40), (80, 56), (76, 68), (72, 62)], HI)                       # sun side
    p.ell(31, 50, 37, 62, SK); p.ell(75, 50, 81, 62, HI)                                 # ears
    p.ell(30, 58, 34, 62, (0xFF, 0xD8, 0x4A))                                            # earring
    # forehead under bandana: furrows
    p.poly([(34, 30), (78, 30), (78, 38), (34, 38)], (0xA8, 0x28, 0x30))
    for y in (42, 45):
        p.line([(46, y), (66, y - 1)], SH, 0.8)
    # brows: low and angry, inner ends dragged down
    p.poly([(38, 41), (53, 49), (53, 52), (37, 46)], DK)
    p.poly([(74, 40), (60, 49), (60, 52), (75, 45)], DK)
    # patch over the left eye + strap
    p.ell(39, 49, 52, 61, (0x12, 0x0E, 0x14))
    p.line([(33, 36), (46, 53), (78, 34)], (0x12, 0x0E, 0x14), 1.1)
    # right eye: narrowed slit, bright and mad
    p.poly([(60, 53), (66, 51), (73, 53), (66, 57)], (0xF0, 0xE6, 0xD0))
    p.ell(64, 52, 69, 57, (0x7A, 0x4A, 0x20)); p.ell(65.5, 53.5, 67.5, 55.5, (0x10, 0x08, 0x08))
    p.line([(59, 52), (67, 50), (74, 52)], DK, 0.9)                                      # upper lid
    p.line([(60, 58), (67, 59), (73, 56)], SH, 0.8)                                      # bag
    # nose: broad, flared nostrils
    p.poly([(53, 52), (59, 52), (61, 64), (63, 68), (50, 68), (52, 64)], SK)
    p.poly([(53, 52), (55, 52), (54, 66), (50, 68), (52, 64)], SH)
    p.poly([(58, 56), (60, 60), (61, 66)], HI)
    p.ell(51, 66, 56, 70, DK); p.ell(59, 66, 64, 70, DK)
    # snarl lines
    p.line([(48, 66), (42, 74), (41, 80)], SH, 1.0); p.line([(66, 66), (72, 74), (73, 80)], SH, 1.0)
    # moustache and beard (black, grey streaks)
    p.poly([(33, 64), (38, 74), (40, 90), (50, 96), (56, 98), (62, 96), (72, 90), (74, 74), (79, 64), (84, 80), (76, 104),
            (66, 112), (46, 112), (36, 104), (28, 80)], (0x1C, 0x14, 0x20))
    p.poly([(43, 86), (56, 92), (69, 86), (66, 90), (56, 96), (46, 90)], (0x1C, 0x14, 0x20))
    p.poly([(44, 88), (56, 94), (68, 88), (56, 90)], (0x1C, 0x14, 0x20))
    for x0 in (40, 50, 62, 72):
        p.line([(x0, 90), (x0 + 1, 104)], (0x70, 0x6C, 0x7C), 0.9)
    p.line([(53, 98), (53, 112)], (0x70, 0x6C, 0x7C), 1.2); p.ell(51, 108, 55, 112, (0xC0, 0x30, 0x30))
    # mouth: open, teeth bared
    p.poly([(40, 73), (50, 71), (56, 72), (62, 71), (73, 73), (71, 87), (56, 92), (42, 87)], (0x3A, 0x0E, 0x14))
    p.poly([(44, 74), (56, 75), (68, 74), (67, 79), (56, 80), (45, 79)], (0xE4, 0xD4, 0x9C))   # upper teeth
    for x in range(46, 68, 4):
        p.line([(x, 75), (x, 79)], (0x9A, 0x80, 0x50), 0.6)
    p.poly([(52, 79), (54, 79), (53, 83)], (0xE4, 0xD4, 0x9C)); p.poly([(60, 79), (62, 79), (61, 83)], (0xE4, 0xD4, 0x9C))
    p.poly([(46, 85), (56, 86), (66, 85), (64, 83), (56, 84), (48, 83)], (0xC8, 0xB8, 0x88))   # lower teeth
    p.ell(51, 80, 61, 86, (0xA0, 0x38, 0x40))                                            # tongue
    p.ell(57, 75, 59, 78, (0xFF, 0xD8, 0x4A))                                            # gold tooth
    p.poly([(38, 68), (50, 64), (56, 68), (62, 64), (74, 68), (72, 72), (62, 70), (56, 71), (50, 70), (40, 72)], DK)
    # scar on the sun-side cheek
    p.line([(70, 56), (73, 62), (72, 70)], (0xE8, 0xB4, 0x9C), 0.8)
    # hat: tricorn with a gold edge, red feather
    p.poly([(20, 32), (92, 32), (98, 26), (64, 6), (48, 6), (14, 26)], (0x16, 0x12, 0x1C))
    p.poly([(14, 26), (20, 32), (92, 32), (98, 26), (92, 28), (20, 28)], (0xB4, 0x8A, 0x34))
    p.poly([(48, 6), (64, 6), (70, 0), (42, 0)], (0x16, 0x12, 0x1C))
    for i in range(6):
        p.line([(80 - i, 14), (104 - i * 2, 22 - i * 4)], (0xC8, 0x34, 0x34), 1.2)
    # shadow of the hat on the brow, then soften and light
    p.poly([(34, 34), (78, 34), (78, 40), (34, 40)], (0x70, 0x46, 0x36))
    if turn:
        p.warp(turn)
    p.soft(0.45)
    return p.finish()


def officer(turn=0.0):
    p = Pen((0, 0, 0))
    sky(p, "left")
    SK, SH, HI, DK = (0xE6, 0xBC, 0x98), (0xB0, 0x80, 0x66), (0xF8, 0xD8, 0xB8), (0x3A, 0x26, 0x26)
    NAVY, RED, GOLD = (0x1C, 0x2A, 0x66), (0xA8, 0x2A, 0x32), (0xDC, 0xB0, 0x40)
    p.poly([(0, 112), (4, 88), (26, 80), (86, 80), (108, 88), (112, 112)], NAVY)
    p.poly([(36, 80), (56, 94), (48, 112), (24, 112)], RED)
    p.poly([(76, 80), (56, 94), (64, 112), (88, 112)], RED)
    for i in range(4):
        p.ell(54, 98 + i * 4, 58, 102 + i * 4, GOLD)
    p.ell(2, 82, 24, 94, GOLD)
    p.poly([(42, 72), (70, 72), (68, 88), (56, 94), (44, 88)], (0xEE, 0xEA, 0xE0))
    p.poly([(42, 72), (47, 72), (49, 88), (44, 88)], (0xB8, 0xB4, 0xBC))
    # thick neck, broad squared jaw
    p.poly([(44, 62), (68, 62), (70, 76), (42, 76)], SH)
    head = [(34, 34), (40, 22), (56, 17), (72, 22), (78, 34), (78, 52), (75, 68), (67, 82), (56, 90), (45, 82), (37, 68), (34, 52)]
    p.poly(head, SK)
    p.poly([(34, 38), (42, 40), (45, 58), (49, 80), (38, 70), (34, 54)], SH)
    p.poly([(70, 36), (78, 38), (78, 54), (75, 68), (72, 56)], HI)
    p.ell(30, 42, 36, 56, SH); p.ell(76, 42, 82, 56, SK)
    # brows: heavy, low, angled hard toward the nose
    p.poly([(37, 41), (53, 43), (53, 46), (37, 44)], (0x4A, 0x38, 0x34))
    p.poly([(75, 37), (59, 42), (59, 45), (75, 40)], (0x4A, 0x38, 0x34))
        # eyes: narrow, cold, shadowed sockets
    for ex, ey in ((46, 49), (66, 48)):
        p.ell(ex - 8, ey - 4, ex + 8, ey + 5, (0xC8, 0x9C, 0x82))
        p.poly([(ex - 6, ey + 0.5), (ex, ey - 1.8), (ex + 6, ey + 0.5), (ex, ey + 2.2)], (0xEE, 0xEA, 0xE4))
        p.ell(ex - 2.2, ey - 1.6, ex + 2.2, ey + 2.2, (0x6C, 0x84, 0x9C))
        p.ell(ex - 0.9, ey - 0.6, ex + 0.9, ey + 1.2, (0x0C, 0x10, 0x18))
        p.line([(ex - 7, ey + 0.5), (ex, ey - 2.4), (ex + 7, ey + 0.2)], DK, 0.9)       # upper lid, low
        p.line([(ex - 5, ey + 3), (ex, ey + 3.8), (ex + 5, ey + 3)], SH, 0.7)
    # strong straight nose
    p.poly([(55, 44), (60, 44), (62, 60), (65, 65), (51, 65), (54, 60)], SK)
    p.poly([(55, 44), (57, 44), (56, 60), (51, 65), (54, 60)], SH)
    p.ell(52.5, 63.5, 55.5, 65.5, (0x9A, 0x6C, 0x58)); p.ell(60.5, 63.5, 63.5, 65.5, (0x9A, 0x6C, 0x58))
    # deep contempt lines
    p.line([(47, 62), (43, 68), (43, 74)], SH, 1.1); p.line([(65, 62), (69, 68), (69, 74)], SH, 1.1)
    # mouth: a smirk - right corner pulled up, a flash of tooth, left corner down
    p.line([(46, 71.6), (52, 70.6), (58, 70.2), (64, 69.2), (69, 66.6)], (0x70, 0x38, 0x3A), 1.4)
    p.poly([(63.5, 69.4), (67, 67.6), (68.4, 68.2), (65, 70.2)], (0xE8, 0xDE, 0xC8))
    p.line([(70, 65), (72, 67.5)], SH, 0.8)
    p.line([(48, 73), (57, 73.4), (66, 72)], SH, 0.9)
    p.ell(51, 74, 61, 77, SH)
    # a thin scar on the cheek
    pass
    # powdered wig, rolls
    WIG, WIG2 = (0xEA, 0xE6, 0xF0), (0xB0, 0xAC, 0xC4)
    p.poly([(29, 44), (31, 22), (46, 8), (66, 8), (81, 22), (83, 44), (77, 32), (70, 25), (44, 25), (37, 32)], WIG)
    for cx in (27, 85):
        for k in range(3):
            p.ell(cx - 7, 34 + k * 7, cx + 7, 44 + k * 7, WIG)
            p.line([(cx - 6, 39 + k * 7), (cx + 6, 39 + k * 7)], WIG2, 0.7)
    p.poly([(31, 29), (44, 18), (68, 18), (81, 29), (72, 22), (44, 22)], WIG2)
    p.poly([(14, 20), (98, 20), (92, 6), (56, -2), (20, 6)], (0x12, 0x1A, 0x3A))
    p.poly([(14, 20), (98, 20), (98, 17), (14, 17)], GOLD)
    p.poly([(30, 21), (82, 21), (80, 28), (32, 28)], (0x30, 0x24, 0x28))              # brow shadow under the hat
    p.ell(16, 4, 32, 18, RED); p.ell(20, 7, 28, 15, (0xF4, 0xF0, 0xE6))
    if turn:
        p.warp(turn)
    p.soft(0.45)
    return p.finish()
