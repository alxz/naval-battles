# VB-1c: the village battlefield of the accepted sketch (24 Dec 2026), seen from a little above: houses, church, palisade, gate,
# carts, mill, woods, beach. Every thing is drawn by this code. The ground (with the soft shadows) is one picture for each size of a
# village; the things that stand on it are cut from one sheet, so the men can walk in front of them and behind them.
#   uv run --with pillow tools/make_village_field.py
# Out: client/public/assets/village/{ground-hamlet,ground-stockade,ground-garrison,things}.png and client/src/data/villageField.json
import json
import math
import random
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'client' / 'public' / 'assets' / 'village'
W, H = 640, 330            # the field of the sketch: all places are in its pixels
OX, OY, OB = 170, 70, 60   # more woods at the sides, above and more sea below, for wide and tall screens
GW, GH = W + 2 * OX, H + OY + OB
KINDS = ('hamlet', 'stockade', 'garrison')

def rgb(h): return tuple(int(h[i:i+2],16) for i in(1,3,5))
def lay(w,h): im=Image.new('RGBA',(w,h)); return im,ImageDraw.Draw(im)
def outline(im,c=(20,13,10,255)):
    a=im.split()[3].point(lambda v:255 if v>200 else 0); m=a.copy()
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)): m=ImageChops.lighter(m,ImageChops.offset(a,dx,dy))
    o=Image.new('RGBA',im.size,c); o.putalpha(ImageChops.subtract(m,a)); o.alpha_composite(im); return o
def grain(d,box,cols,n,rr,L=(1,3)):
    for _ in range(n):
        x=rr.randrange(box[0],max(box[0]+1,box[2]));y=rr.randrange(box[1],max(box[1]+1,box[3])); d.line([x,y,x+rr.randrange(*L),y],fill=rr.choice(cols))
def house(w,wall=20,roof=20,mat='plaster',top='thatch',seed=1,door=None,chim=False,lit=False):
    rr=random.Random(seed); D=8; im,d=lay(w+D+8,wall+roof+12); x0,y1=3,wall+roof+8; y0=y1-wall
    P=dict(plaster=('#e2cfa4','#c9b27f','#f1e4c2'),stone=('#a7a59c','#85837c','#c4c2b8'),wood=('#9a6b3c','#7a5230','#b58350'))[mat]
    R=dict(thatch=('#c49a4a','#9f7834','#dcb868'),tile=('#b5532f','#8d3c22','#d0714a'),plank=('#7a5534','#5c3e25','#95704a'))[top]
    d.rectangle([x0,y0,x0+w,y1],fill=P[0]); d.rectangle([x0,y0,x0+w,y0+3],fill=P[1])           # front wall and the shade of the eaves
    d.polygon([(x0+w,y0),(x0+w+D,y0-5),(x0+w+D,y1-5),(x0+w,y1)],fill=P[1])                        # side wall
    if mat=='stone':
        for y in range(y0+4,y1,4):
            d.line([x0,y,x0+w,y],fill=P[1]); 
            for x in range(x0+(y//4%2)*3,x0+w,7): d.line([x,y-3,x,y],fill=P[1])
        grain(d,(x0,y0+4,x0+w-4,y1),[P[2]],w//3,rr)
    elif mat=='wood':
        for x in range(x0+4,x0+w,5): d.line([x,y0+3,x,y1],fill=P[1])
    else:
        for x in(x0,x0+w//2,x0+w): d.line([x,y0,x,y1],fill='#7a5230')
        d.line([x0,y0+wall//2,x0+w,y0+wall//2],fill='#7a5230')
    d.polygon([(x0-3,y0+2),(x0+5,y0-roof),(x0+w+D-3,y0-roof),(x0+w+2,y0+2)],fill=R[0]); d.polygon([(x0+w+2,y0+2),(x0+w+D-3,y0-roof),(x0+w+D+2,y0-4)],fill=R[1])
    for i,y in enumerate(range(y0-roof+3,y0+2,3)):
        u=(y0+2-y)/(roof+2); a=x0-3+8*u; b=x0+w+2+(D-5)*u
        if top=='thatch':
            for x in range(int(a),int(b),3): d.line([x+rr.randrange(2),y,x+rr.randrange(2),y+1],fill=R[1+(rr.random()<.45)])
        else:
            d.line([a,y,b,y],fill=R[1])
            for x in range(int(a)+(i%2)*3,int(b),6): d.line([x,y-2,x,y],fill=R[1])
    d.line([x0+5,y0-roof,x0+w+D-3,y0-roof],fill=R[2],width=2); d.line([x0-3,y0+2,x0+w+2,y0+2],fill=R[1])
    dx=x0+(w//2-4 if door is None else door); d.rectangle([dx,y1-12,dx+8,y1],fill='#4a2e1b',outline='#2a190e'); d.point((dx+6,y1-6),fill='#e8c14a')
    g='#ffd766' if lit else '#33475a'
    for wx in(x0+5,x0+w-11):
        if abs(wx-dx)>9: d.rectangle([wx,y0+6,wx+6,y0+12],fill=g,outline='#5a3c22'); d.line([wx+3,y0+6,wx+3,y0+12],fill='#5a3c22')
    if chim: d.rectangle([x0+w-8,y0-roof-6,x0+w-3,y0-roof+5],fill='#85837c'); d.rectangle([x0+w-9,y0-roof-7,x0+w-2,y0-roof-5],fill='#a7a59c')
    return outline(im)
def church(lit=False):
    im,d=lay(118,104); rr=random.Random(4); A,B,C='#b3b0a5','#8b8980','#cdcabf'
    d.rectangle([34,50,106,96],fill=A); d.rectangle([34,50,106,54],fill=B); d.polygon([(106,50),(114,44),(114,90),(106,96)],fill=B)
    d.polygon([(30,52),(40,24),(110,24),(109,52)],fill='#a84a2b'); d.polygon([(109,52),(110,24),(117,46)],fill='#823620')
    for i,y in enumerate(range(27,52,4)):
        d.line([31+(52-y)*.32,y,109,y],fill='#823620')
        for x in range(42+(i%2)*3,108,6): d.line([x,y-3,x,y],fill='#823620')
    d.line([40,24,110,24],fill='#d0714a',width=2)
    d.rectangle([6,22,36,98],fill=C); d.rectangle([30,22,36,98],fill=B)
    for y in range(26,98,5):
        d.line([6,y,36,y],fill=B)
        for x in range(8+(y%2)*4,36,8): d.line([x,y-4,x,y],fill=B)
    for y in range(58,96,5):
        d.line([36,y,106,y],fill=B)
        for x in range(40+(y%2)*4,106,8): d.line([x,y-4,x,y],fill=B)
    d.polygon([(3,22),(21,1),(39,22)],fill='#6d6a72'); d.polygon([(21,1),(39,22),(29,22)],fill='#54515a')
    d.rectangle([14,27,28,41],fill='#2a2320'); d.ellipse([14,23,28,33],fill='#2a2320'); d.polygon([(17,37),(19,29),(23,29),(25,37)],fill='#e0ac38'); d.rectangle([20,37,22,38],fill='#8a6414')
    d.rectangle([13,78,29,98],fill='#5a3820'); d.ellipse([13,71,29,85],fill='#5a3820'); d.line([21,72,21,98],fill='#2a190e'); d.line([14,84,28,84],fill='#8a8a90'); d.line([14,92,28,92],fill='#8a8a90')
    g='#ffd766' if lit else '#2f4a68'
    for x in(48,66,84): d.rectangle([x,66,x+7,82],fill=g,outline='#5e5c55'); d.ellipse([x,61,x+7,71],fill=g); d.line([x+3,63,x+3,82],fill='#5e5c55')
    return outline(im)
def mill(a=.5):
    im,d=lay(76,92); d.polygon([(26,88),(31,34),(47,34),(52,88)],fill='#d9cba6'); d.polygon([(42,34),(47,34),(52,88),(43,88)],fill='#b4a47c')
    for y in range(40,88,7): d.line([31-(y-34)*.09,y,47+(y-34)*.09,y],fill='#b4a47c')
    d.polygon([(28,36),(39,20),(50,36)],fill='#7a5534'); d.polygon([(39,20),(50,36),(42,36)],fill='#5c3e25'); d.rectangle([35,74,43,88],fill='#4a2e1b'); d.rectangle([36,52,41,58],fill='#33475a')
    im=outline(im); d=ImageDraw.Draw(im); cx,cy=38,33
    for i in range(4):
        q=a+i*math.pi/2; c,s=math.cos(q),math.sin(q); p=lambda r,o:(cx+c*r-s*o,cy+s*r+c*o)
        d.polygon([p(7,1),p(31,1),p(31,8),p(7,8)],fill='#efe6cc',outline='#5c3e25'); d.line([p(0,0),p(32,0)],fill='#4a2e1b',width=2)
        for r in(13,19,25): d.line([p(r,1),p(r,8)],fill='#a58f63')
    d.ellipse([cx-2,cy-2,cx+2,cy+2],fill='#2a190e'); return im
def tree(k,seed):
    rr=random.Random(seed)
    if k=='palm':
        im,d=lay(50,58); x=25
        for i in range(34): d.line([x-1+math.sin(i*.06)*5,56-i,x+1+math.sin(i*.06)*5,56-i],fill='#8a6238' if i%4 else '#6b4826')
        cx=x+math.sin(2)*5; cy=21
        for a in(-2.9,-2.3,-1.6,-.8,-.2,.35,2.8,3.5):
            pts=[]; L=17+rr.randrange(5)
            for t in range(0,11): u=t/10; pts.append((cx+math.cos(a)*L*u,cy+math.sin(a)*L*.7*u+u*u*11))
            d.line(pts,fill='#256b33',width=4); d.line([(u,v-1) for u,v in pts],fill='#4a9a42',width=1)
        d.ellipse([cx-3,cy,cx+1,cy+4],fill='#6b4826'); d.ellipse([cx+1,cy+1,cx+5,cy+5],fill='#7d5730')
    elif k=='bush':
        im,d=lay(32,22)
        for x,y,r in((8,14,7),(17,11,8),(24,14,6)): d.ellipse([x-r,y-r+1,x+r,y+r],fill='#24602f')
        for x,y,r in((7,12,5),(16,9,6),(23,12,4)): d.ellipse([x-r,y-r+1,x+r,y+r-1],fill='#36803a')
        for _ in range(16): d.point((rr.randrange(4,28),rr.randrange(4,15)),fill='#5fae4e')
    else:
        im,d=lay(46,56); d.rectangle([20,38,25,54],fill='#6b4826'); d.line([20,38,20,54],fill='#8a6238')
        for x,y,r in((13,27,11),(31,28,12),(22,16,13),(23,31,12)): d.ellipse([x-r,y-r+2,x+r,y+r+2],fill='#1f5530')
        for x,y,r in((12,24,9),(30,24,10),(21,13,11)): d.ellipse([x-r,y-r+1,x+r,y+r-1],fill='#2f7438')
        for x,y,r in((10,21,5),(28,20,6),(18,9,6)): d.ellipse([x-r,y-r,x+r,y+r-1],fill='#4a9442')
        for _ in range(26): d.point((rr.randrange(5,40),rr.randrange(4,38)),fill=rr.choice(['#67b355','#1b4a2a']))
    b=im.copy(); o=outline(im,(16,34,22,255) if k!='palm' else (20,30,18,255)); return o
def wagon(flip=0,seed=0):
    im,d=lay(40,30); d.rectangle([5,12,33,20],fill='#9a6b3c'); d.rectangle([5,12,33,14],fill='#b98a52')
    for x in range(9,33,5): d.line([x,12,x,20],fill='#6d4322')
    if seed%2: d.pieslice([5,-1,33,25],180,360,fill='#e9dfc6'); [d.arc([x-7,0,x+7,24],180,300,fill='#c0b28e') for x in(12,19,26)]
    else: [d.ellipse([x,6,x+9,14],fill='#b9975a',outline='#7a5f33') for x in(7,15,23)]
    for x in(10,28): d.ellipse([x-6,14,x+6,26],fill='#6d4322'); d.ellipse([x-4,16,x+4,24],fill='#a88052'); d.line([x-5,20,x+5,20],fill='#6d4322'); d.line([x,15,x,25],fill='#6d4322'); d.point((x,20),fill='#2a190e')
    im=outline(im); return im.transpose(0) if flip else im
def barricade(w=52,burn=0):
    im,d=lay(w+8,30); rr=random.Random(3); c=('#8a5a30','#6b4322','#a87444')
    if burn: c=('#3a2a20','#241a14','#5a3c26')
    for i,y in enumerate((22,17,12)): d.rectangle([3+i*2,y-4,w+3-i*2,y+1],fill=c[0]); d.line([3+i*2,y-4,w+3-i*2,y-4],fill=c[2]); d.line([3+i*2,y+1,w+3-i*2,y+1],fill=c[1])
    for x in range(7,w,9): d.line([x-3,25,x+5,5],fill=c[1],width=3); d.line([x-3,24,x+5,4],fill=c[2])
    for x in(12,w-10): d.ellipse([x-5,13,x+5,26],fill=c[0]); d.line([x-5,17,x+5,17],fill='#5b6670'); d.line([x-5,22,x+5,22],fill='#5b6670')
    return outline(im)
def pal(n,burn=False):
    im,d=lay(n*5+4,32)
    for i in range(n):
        x=2+i*5; h=(i*7%3); c='#a5713d' if i%2 else '#96642f'; 
        d.rectangle([x,7+h,x+3,29],fill=c); d.polygon([(x,7+h),(x+1.5,2+h),(x+3,7+h)],fill='#d3a566'); d.line([x+3,8+h,x+3,29],fill='#6d4322'); d.line([x,8+h,x,29],fill='#bd8a50')
    d.rectangle([2,14,n*5,15],fill='#6d4322'); d.rectangle([2,23,n*5,24],fill='#6d4322'); return outline(im)
def gate(open_=0,burn=0):
    im,d=lay(96,74)
    for x in(4,72):
        d.rectangle([x,22,x+19,68],fill='#8a5a30'); [d.line([q,22,q,68],fill='#6b4322') for q in range(x+4,x+19,5)]; d.line([x,22,x,68],fill='#b07c48')
        d.rectangle([x-2,20,x+21,25],fill='#6b4322'); d.rectangle([x-2,12,x+21,20],fill='#a5713d'); [d.line([q,12,q,20],fill='#6d4322') for q in range(x+2,x+21,5)]
        d.polygon([(x-4,3),(x+9,-6),(x+23,3)],fill='#c49a4a'); d.line([x-4,3,x+23,3],fill='#9f7834',width=2)
        for q in(x-1,x+20): d.line([q,3,q,12],fill='#6b4322')
    d.rectangle([24,24,71,30],fill='#6b4322'); d.line([24,24,71,24],fill='#a5713d')
    if open_: d.rectangle([24,31,71,68],fill='#2a1a10'); c1,c2,c3='#3a2a20','#241a14','#5a3c26'; d.polygon([(24,31),(33,40),(29,68),(24,68)],fill=c1); d.polygon([(71,31),(63,44),(67,68),(71,68)],fill=c1)
    else:
        d.rectangle([24,31,71,68],fill='#96642f')
        for q in range(29,71,6): d.line([q,31,q,68],fill='#6d4322')
        for y in(37,60): d.rectangle([24,y,71,y+3],fill='#59636d'); [d.point((q,y+1),fill='#c9d2da') for q in range(27,71,6)]
        d.line([47,31,47,68],fill='#2a190e',width=2); d.ellipse([41,47,45,52],outline='#c9d2da'); d.ellipse([50,47,54,52],outline='#c9d2da')
    o=outline(im)
    if open_: # the road seen through the opening
        q=o.load()
        for y in range(31,68):
            for x in range(33,63):
                if q[x,y][:3]==(42,26,16): q[x,y]=(0,0,0,0)
    return o
def boat():
    im,d=lay(60,30); d.polygon([(2,10),(57,10),(50,24),(9,24)],fill='#8a5a30'); d.polygon([(2,10),(57,10),(53,14),(6,14)],fill='#5c3a20'); d.line([2,10,57,10],fill='#c08c54',width=2)
    for x in(16,28,40): d.line([x,11,x,16],fill='#a5713d',width=3)
    d.line([8,8,20,27],fill='#d3a566'); d.line([46,8,38,27],fill='#d3a566'); return outline(im)
def gun():
    im,d=lay(30,20); d.rectangle([6,10,20,14],fill='#6d4322'); d.ellipse([5,11,12,18],fill='#8a5a30'); d.ellipse([15,11,22,18],fill='#8a5a30'); d.rectangle([5,6,25,10],fill='#3b4149'); d.line([5,6,25,6],fill='#7c8894'); d.rectangle([23,5,26,11],fill='#3b4149'); return outline(im)

# --- VB-2b: the land round a village: cliffs, a lake, and what the village lives by ---

def cliff(w, h, seed):
    """A wall of rock columns with grass on top."""
    r = random.Random(seed); im = Image.new('RGBA', (w, h)); px = im.load()
    top = [int(6 + 5 * math.sin(x / 7 + seed) + 4 * math.sin(x / 3.1) + r.random() * 2) for x in range(w)]
    cols = [(126, 118, 108), (108, 100, 92), (146, 138, 124), (92, 84, 80)]
    x = 0
    while x < w:
        cw, c = r.randint(7, 15), cols[r.randrange(4)]
        for q in range(x, min(w, x + cw)):
            for y in range(top[q], h):
                k = (q - x) / cw
                s = (1.12 if k < .25 else .78 if k > .82 else 1) * (.8 + .2 * (1 - (y - top[q]) / h)) * (.82 if (y * 3 + x) % 23 < 2 else 1)
                px[q, y] = tuple(max(0, min(255, int(v * s))) for v in c) + (255,)
        x += cw
    for q in range(w):
        for y in range(top[q] - 3, top[q] + 2):
            if 0 <= y < h: px[q, y] = (78, 132, 62, 255) if (q + y) % 5 else (58, 104, 50, 255)
        if top[q] >= 4: px[q, top[q] - 4] = (20, 13, 10, 255)
        px[q, h - 1] = (20, 13, 10, 255)
    for y in range(h):
        for q in (0, w - 1):
            if px[q, y][3]: px[q, y] = (20, 13, 10, 255)
    return im


def boulder(seed):
    r = random.Random(seed); im, d = lay(34, 24)
    d.polygon([(3, 20), (6, 9), (14, 3), (24, 5), (31, 13), (31, 20)], fill='#8c8478'); d.polygon([(6, 9), (14, 3), (24, 5), (19, 11), (10, 13)], fill='#b0a898'); d.polygon([(19, 11), (24, 5), (31, 13), (31, 20), (22, 20)], fill='#6a635c')
    for _ in range(8): d.point((r.randrange(8, 28), r.randrange(8, 19)), fill='#5a534c')
    return outline(im)


def lake():
    im, d = lay(210, 96)
    d.ellipse([2, 2, 207, 93], fill='#c9b173'); d.ellipse([6, 5, 203, 90], fill='#4f9dc0'); d.ellipse([12, 10, 197, 85], fill='#2f7099')
    r = random.Random(5)
    for _ in range(60):
        x, y = r.randrange(24, 180), r.randrange(16, 80)
        if im.getpixel((x, y))[:3] == rgb('#2f7099'): d.line([x, y, x + r.randrange(3, 9), y], fill='#5c9fc4')
    return im


def reeds(seed):
    r = random.Random(seed); im, d = lay(26, 26)
    for i in range(11):
        x = 3 + i * 2; h = r.randrange(10, 20); q = r.randrange(-2, 3)
        d.line([x, 24, x + q, 24 - h], fill=r.choice(['#4a7d3c', '#6a9a46', '#86a850'])); 
        if i % 3 == 0: d.line([x + q, 24 - h, x + q, 27 - h], fill='#6b4322', width=2)
    return outline(im, (20, 34, 18, 255))


def cane(seed):
    """One row of maize or sugar cane: tall, yellow-green."""
    r = random.Random(seed); im, d = lay(98, 27)
    for i in range(30):
        x = 4 + i * 3 + r.randrange(2); h = r.randrange(14, 20)
        d.line([x, 25, x, 25 - h], fill=r.choice(['#9aa83c', '#7f9a38', '#b3b24a']), width=2)
        d.line([x, 25 - h + 5, x + r.choice([-3, 3]), 25 - h + 1], fill='#c6c65a'); d.line([x, 25 - h + 10, x + r.choice([-3, 3]), 25 - h + 7], fill='#8fae45')
        d.point((x, 24 - h), fill='#f0d878')
    return outline(im, (52, 52, 20, 255))


def fruit(seed):
    im = tree('oak', seed); d = ImageDraw.Draw(im); r = random.Random(seed)
    im = im.resize((36, 44), Image.NEAREST); d = ImageDraw.Draw(im)
    n = 0
    while n < 9:
        x, y = r.randrange(5, 31), r.randrange(5, 28)
        if im.getpixel((x, y))[3]: d.rectangle([x, y, x + 1, y + 1], fill='#f39a2c'); n += 1
    return im


def sheep(flip):
    im, d = lay(19, 14); d.ellipse([2, 2, 14, 10], fill='#f3efe4'); d.ellipse([4, 1, 10, 7], fill='#ffffff'); d.rectangle([13, 3, 16, 7], fill='#4a3f38')
    for x in (5, 11): d.line([x, 10, x, 12], fill='#4a3f38')
    d.line([4, 9, 12, 9], fill='#cfc8b8'); im = outline(im)
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else im


def fence():
    im, d = lay(50, 14)
    for y in (4, 8): d.line([2, y, 47, y], fill='#b98a52', width=2)
    for x in range(3, 48, 11): d.rectangle([x, 1, x + 2, 12], fill='#8a5a30')
    return outline(im)


def rack():
    """Fish drying on a line, and a net."""
    im, d = lay(46, 28)
    for x in (4, 40): d.line([x, 3, x, 25], fill='#8a5a30', width=2); d.line([x - 3, 25, x, 3], fill='#6b4322')
    d.line([4, 5, 41, 5], fill='#d3a566')
    for i, x in enumerate(range(8, 38, 5)): d.ellipse([x, 6, x + 2, 13], fill='#b9ccd6' if i % 2 else '#8fa9b8'); d.line([x, 14, x + 2, 14], fill='#6b8796')
    for x in range(9, 36, 4): d.line([x, 17, x + 5, 24], fill='#c9b173'); d.line([x + 5, 17, x, 24], fill='#c9b173')
    return outline(im)


def skiff():
    im, d = lay(40, 34); d.polygon([(2, 24), (37, 24), (32, 32), (7, 32)], fill='#8a5a30'); d.line([2, 24, 37, 24], fill='#c08c54', width=2)
    d.line([18, 3, 18, 24], fill='#6b4322', width=2); d.polygon([(20, 4), (33, 21), (20, 21)], fill='#efe6cc'); d.line([20, 12, 26, 12], fill='#cfc2a0')
    return outline(im)


def flagp(col):
    im, d = lay(30, 54)
    d.rectangle([4, 2, 5, 52], fill='#d9c49a'); d.line([6, 3, 6, 52], fill='#8a6a3c')
    white = '#f3f1ea'
    if col == 'england':
        d.rectangle([7, 4, 26, 16], fill=white); d.rectangle([15, 4, 18, 16], fill='#c52a20'); d.rectangle([7, 9, 26, 11], fill='#c52a20')
    elif col == 'france':
        d.rectangle([7, 4, 26, 16], fill=white)
        for x, y in ((11, 6), (17, 6), (23, 6), (14, 11), (20, 11)):
            d.line([x, y, x, y + 3], fill='#c89a2c'); d.line([x - 1, y + 1, x + 1, y + 1], fill='#c89a2c')
    elif col == 'spain':
        d.rectangle([7, 4, 26, 16], fill=white); d.line([8, 5, 25, 15], fill='#c52a20', width=2); d.line([25, 5, 8, 15], fill='#c52a20', width=2)
    elif col == 'netherlands':
        d.rectangle([7, 4, 26, 8], fill='#d8702a'); d.rectangle([7, 8, 26, 12], fill=white); d.rectangle([7, 12, 26, 16], fill='#2b52b8')
    elif col == 'pirates':
        d.rectangle([7, 4, 26, 16], fill='#15161b'); d.ellipse([13, 5, 20, 11], fill=white); d.line([11, 14, 22, 11], fill=white); d.line([11, 11, 22, 14], fill=white)
    else:  # no flag known: the green cloth of the locals
        d.rectangle([7, 4, 26, 16], fill='#3f8f4a'); d.rectangle([7, 9, 26, 11], fill='#f3e3a8')
    return outline(im)


class Field:
    """One size of a village: 1 hamlet, 2 stockade, 3 garrison. `q` holds the standing things: (base y, name, picture, x, y)."""

    def __init__(self, size):
        rr = random.Random(7)
        self.q = []
        g = self.im = Image.new('RGBA', (GW, GH), '#5b9448')
        d = ImageDraw.Draw(g)
        X = lambda x: x + OX
        Y = lambda y: y + OY
        for _ in range(1900):
            x, y, q = rr.randrange(GW), rr.randrange(GH), rr.randrange(4, 16)
            d.ellipse([x, y, x + q, y + q * .4], fill=rr.choice(['#5b9448', '#62a04d', '#548a43', '#5f994a']))
        for _ in range(3000):
            x, y = rr.randrange(GW), rr.randrange(Y(282))
            d.line([x, y, x, y - rr.randrange(1, 3)], fill=rr.choice(['#76b35a', '#4a7d3c', '#86bf62']))
        for _ in range(90):
            d.point((rr.randrange(GW), Y(rr.randrange(190, 280))), fill=rr.choice(['#f7e36a', '#ffffff', '#f08a6a']))

        def road(pts, w):
            for col, e in (('#a88a55', 2), ('#cbab70', 0)):
                for i in range(len(pts) - 1):
                    (a, b), (c, h) = pts[i], pts[i + 1]
                    for k in range(40):
                        u = k / 40
                        x, y, r = X(a + (c - a) * u), Y(b + (h - b) * u), w + e + rr.random() * 2
                        d.ellipse([x - r, y - r * .5, x + r, y + r * .5], fill=col)
        for pts, w in ((ROADS[0], 12), (ROADS[1], 15), (ROADS[2], 12)):
            road(pts, w)
        d.ellipse([X(206), Y(82), X(434), Y(152)], fill='#a88a55')
        d.ellipse([X(208), Y(83), X(432), Y(150)], fill='#cbab70')
        for _ in range(420):
            x, y = X(rr.randrange(100, 540)), Y(rr.randrange(82, 300))
            if g.getpixel((x, y))[:3] == rgb('#cbab70'):
                d.line([x, y, x + rr.randrange(1, 4), y], fill=rr.choice(['#dcc08a', '#b89558', '#c1a064']))
        for x in range(GW):  # the beach and the sea
            b = Y(286) + round(3 * math.sin((x - OX) * .03) + 2 * math.sin((x - OX) * .11))
            q = b + 18 + round(2 * math.sin((x - OX) * .07 + 1))
            d.line([x, b, x, GH], fill='#e3cf94'); d.line([x, b, x, b], fill='#c9b173')
            d.line([x, q, x, q + 2], fill='#eaf6fb'); d.line([x, q + 3, x, q + 7], fill='#4f9dc0'); d.line([x, q + 8, x, GH], fill='#2a6190')
        for _ in range(420):
            x, y = rr.randrange(GW), rr.randrange(Y(316), GH)
            d.line([x, y, x + rr.randrange(3, 8), y], fill='#4b86b4')
        for _ in range(190):
            d.point((rr.randrange(GW), Y(rr.randrange(290, 303))), fill=rr.choice(['#cbb67a', '#f1e3b4']))
        rr = random.Random(77)
        self.houses(size)
        self.walls(size)
        self.woods(size, rr)
        for x in (150, 298, 446):
            self.add('boat', boat(), x, 296, 324)
        if size == 3:
            self.add('gun', gun(), 246, 268, 284)
        if size > 1:
            self.add('gun', gun(), 368, 268, 284)
        self.shadows()

    def houses(self, size):
        def put(name, make, x, y, base=None):
            im = make(False)
            self.add(name, im, x, y, base if base is not None else y + im.height - 4, make(True))
        if size == 3:
            put('church', church, 262, 2, 104)
        elif size == 2:
            put('bighouse', lambda lit: house(56, 24, 24, 'wood', 'tile', 5, None, True, lit), 288, 22, 76)
        else:
            put('elder', lambda lit: house(44, 20, 20, 'wood', 'thatch', 5, None, False, lit), 296, 38, 80)
        if size > 1:
            hs = [(190, 36, 40, 'plaster', 'thatch', 11), (424, 34, 42, 'plaster', 'tile', 12), (120, 72, 38, 'wood', 'thatch', 13), (474, 78, 40, 'plaster', 'thatch', 14)]
        else:
            hs = [(212, 52, 34, 'wood', 'thatch', 11), (404, 54, 34, 'wood', 'thatch', 12)]
        if size == 3:
            hs += [(152, 16, 34, 'plaster', 'tile', 15), (380, 20, 34, 'plaster', 'tile', 16)]
        for x, y, w, m, t, q in hs:
            put(f'house{q}-{w}', lambda lit, w=w, m=m, t=t, q=q: house(w, 18, 18, m, t, q, None, q % 3 == 0, lit), x, y)
        if size > 1:
            for i in range(4):
                MILL.append(mill(.4 + i * math.pi / 8))
            self.add('mill0', MILL[0], 520, 8, 96)
            for i, a in enumerate((200, 245, 295, 340, 20, 160)):
                if size == 3 and a in (245, 295):
                    continue  # the church stands there
                flip = 90 < a < 270
                x, y = 320 + math.cos(math.radians(a)) * 84, 117 + math.sin(math.radians(a)) * 25
                self.add(f'cart{i % 2}{"f" if flip else ""}', wagon(flip, i), x - 20, y - 20, y + 5)

    def walls(self, size):
        if size == 1:
            return
        for side in (0, 1):
            for i in range(9):
                y = 66 + i * 13
                self.add('stakes3', pal(3), 92 - i * 4 if not side else 536 + i * 4, y - 26, y + 3)
        for a, b in ((62, 98), (146, 272), (368, 494), (542, 578)):
            self.add(f'stakes{(b - a) // 5}', pal((b - a) // 5), a, 158, 187)

    def woods(self, size, rr):
        def put(kind, seed, x, base, dx=0):
            t = tree(kind, seed)
            self.add(f'{kind}{seed}', t, x - t.width / 2 + dx, base - t.height + 3, base)
        for i in range(46):
            u, y = rr.random(), rr.randrange(196, 284)
            lim = (118 + (y - 226) * .5 if y > 226 else 116) - 34
            x = rr.random() * max(20, lim)
            kind = 'palm' if u < .3 else 'oak'
            put(kind, i % 9, x if i % 2 == 0 else W - x, y)
        for i, (x, y) in enumerate(((206, 216), (232, 238), (256, 206), (212, 262), (392, 208), (418, 236), (438, 214), (430, 262), (166, 208), (476, 210), (272, 262), (368, 258), (250, 278), (394, 280))):
            put('bush' if i % 7 != 5 else 'palm', 90 + i % 6, x, y)
        for i in range(16):
            x, y = rr.choice([rr.randrange(0, 50), rr.randrange(597, 640)]), rr.randrange(100, 180)
            put(rr.choice(['oak', 'palm']), i % 9, x, y, 0 if x < 320 else 10)
        for i in range(24):  # the wood behind
            x = i * 28 + rr.randrange(9)
            if abs(x - 320) > 88 or size < 3:
                t = tree('oak', i % 9)
                self.add(f'oak{i % 9}', t, x - 20, -32 + rr.randrange(8), 24)
        # beyond the edges of the sketch: more wood at the sides and above
        for i in range(120):
            left = i % 2 == 0
            x, y = rr.randrange(-OX, -14), rr.randrange(-20, 284)
            put('palm' if rr.random() < .25 else 'oak', i % 9, x if left else W - x, y)
        for i in range(60):
            put('oak', i % 9, rr.randrange(-10, W + 10), rr.randrange(-60, -6))

    def add(self, name, im, x, y, base, lit=None):
        THINGS.setdefault(name, im)
        if lit is not None:
            THINGS.setdefault(name + '-lit', lit)
        self.q.append((round(base, 1), name, im, round(x), round(y)))

    def shadows(self):
        sh = Image.new('RGBA', self.im.size)
        d = ImageDraw.Draw(sh)
        extra = [] if self.hamlet() else [(186.5, 'gate', THINGS['gate'], 272, 120)]
        # (the woods, the mill and the fences at the edges stand where the land of the village wants them: their shadows are drawn by the game)
        still = [q for q in self.q if not q[1].startswith(('oak', 'palm', 'bush', 'mill', 'stakes3'))]
        for _, name, im, x, y in still + extra + [(188, 'barricade', THINGS['barricade'], 96, 161), (188, 'barricade', THINGS['barricade'], 492, 161)]:
            bb = im.getbbox()
            w, x0, y1 = bb[2] - bb[0], x + bb[0] + OX, y + bb[3] + OY
            if im.height < 50 or w < 60:
                d.ellipse([x0 + 2, y1 - 5, x0 + w + 5, y1 + 3], fill=(18, 30, 16, 80))
            else:
                d.polygon([(x0 + 4, y1 - 3), (x0 + w, y1 - 12), (x0 + w + 9, y1 - 6), (x0 + w + 2, y1 + 2), (x0 + 6, y1 + 2)], fill=(18, 30, 16, 85))
        self.im.alpha_composite(sh)

    def hamlet(self):
        return not any(n.startswith('stakes') for _, n, *_ in self.q)


ROADS = ([(178, 300), (150, 262), (118, 226), (122, 186), (150, 150), (226, 118)], [(320, 300), (320, 240), (320, 186), (320, 112)], [(462, 300), (490, 262), (524, 226), (518, 186), (490, 150), (414, 118)])
THINGS = {}
MILL = []


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    THINGS['gate'] = gate(0)
    THINGS['gate-open'] = gate(1)
    THINGS['barricade'] = barricade(44)
    THINGS['barricade-burnt'] = barricade(44, 1)
    THINGS['barricade-mid'] = barricade(48)
    THINGS['barricade-mid-burnt'] = barricade(48, 1)
    for f in ('england', 'france', 'spain', 'netherlands', 'pirates', 'locals'):
        THINGS[f'flag-{f}'] = flagp(f)
    for i in range(4):
        THINGS[f'cliff{i}'] = cliff(150, 100 + i * 3, 11 + i)
        THINGS[f'wall{i}'] = cliff(118, 96, 31 + i)
        THINGS[f'cane{i}'] = cane(i)
    for i in range(3):
        THINGS[f'boulder{i}'] = boulder(i)
        THINGS[f'fruit{i}'] = fruit(i)
        THINGS[f'reeds{i}'] = reeds(i)
    THINGS.update({'lake': lake(), 'sheep0': sheep(False), 'sheep1': sheep(True), 'fence': fence(), 'rack': rack(), 'skiff': skiff()})
    kinds = {}
    for k, name in enumerate(KINDS):
        f = Field(k + 1)
        f.im.convert('RGB').quantize(128, dither=Image.Dither.NONE).save(OUT / f'ground-{name}.png')
        kinds[name] = [[n, x, y, b] for b, n, _, x, y in sorted(f.q, key=lambda q: q[0])]
    for i in range(1, 4):
        THINGS[f'mill{i}'] = MILL[i]
    # one sheet, packed in rows by height
    frames, x, y, row, sheet_w = {}, 0, 0, 0, 512
    for n, im in sorted(THINGS.items(), key=lambda t: (-t[1].height, t[0])):
        if x + im.width > sheet_w:
            x, y, row = 0, y + row + 1, 0
        frames[n] = [x, y, im.width, im.height]
        x += im.width + 1
        row = max(row, im.height)
    sheet = Image.new('RGBA', (sheet_w, y + row))
    for n, (fx, fy, *_) in frames.items():
        sheet.paste(THINGS[n], (fx, fy))
    sheet.save(OUT / 'things.png')
    data = {'w': W, 'h': H, 'ox': OX, 'oy': OY, 'gw': GW, 'gh': GH, 'frames': frames, 'kinds': kinds}
    (ROOT / 'client' / 'src' / 'data' / 'villageField.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    print(sheet.size, len(frames), {k: len(v) for k, v in kinds.items()})


if __name__ == '__main__':
    main()
