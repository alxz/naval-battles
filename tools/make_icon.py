"""MOB-4: the icon of the game for the Home Screen of a phone: the ship of the title before the moon, big square pixels.

    uv run --with pillow tools/make_icon.py

Reads client/public/assets/title/ship-pc.png (tools/make_title.py), writes client/public/assets/icon/icon-{180,192,512}.png.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets"
SKY = [(16, 20, 46), (24, 32, 70), (34, 48, 96), (52, 70, 124)]
MOON, MOON_EDGE = (255, 224, 102), (240, 184, 72)
SEA, SEA_DARK, GLINT = (22, 62, 98), (14, 40, 70), (255, 214, 110)
SHIP = (12, 14, 32)


def ship(height: int) -> Image.Image:
    sheet = Image.open(ROOT / "title" / "ship-pc.png").convert("RGBA")
    one = sheet.crop((0, 0, sheet.width // 8, 198))  # the first of 8 frames, without the foam
    alpha = one.getchannel("A").point(lambda a: 255 if a > 128 else 0)
    box = alpha.crop((25, 0, 215, 198)).getbbox()
    cut = alpha.crop((25 + box[0], box[1], 25 + box[2], box[3]))
    return cut.resize((round(cut.width * height / cut.height), height), Image.Resampling.BOX).point(lambda a: 255 if a > 110 else 0)


def paint(n: int) -> Image.Image:
    im = Image.new("RGB", (n, n))
    px = im.load()
    water = round(n * 0.78)
    cx, cy, r = n * 0.52, n * 0.42, n * 0.36
    for y in range(n):
        for x in range(n):
            d = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) ** 0.5
            if y >= water:
                near = abs(x + 0.5 - cx) < r * (0.35 + 0.5 * (n - y) / (n - water))
                px[x, y] = GLINT if near and (y - water) % 3 == 1 and (x * 7 + y * 5) % 11 < 6 else SEA_DARK if (y - water) % 4 == 3 else SEA
            elif d < r:
                px[x, y] = MOON_EDGE if d > r - 1.6 else MOON
            else:
                px[x, y] = SKY[min(3, int(4 * y / water))]
    mask = ship(round(n * 0.7))
    im.paste(SHIP, (round(n * 0.5 - mask.width / 2), water + 3 - mask.height), mask)
    return im


def main() -> None:
    out = ROOT / "icon"
    out.mkdir(exist_ok=True)
    for size, n in ((180, 60), (192, 64), (512, 64)):
        paint(n).resize((size, size), Image.Resampling.NEAREST).save(out / f"icon-{size}.png")


main()
