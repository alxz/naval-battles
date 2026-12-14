"""
Cannon pictures (MP 18): two guns built as small 3D models and drawn the same way as the ships (tools/render_ship.py):
  naval  a ship's gun: a long black barrel on a stepped wooden carriage with four small trucks
  field  a fort and village gun: a longer barrel between two big spoked wheels, with a trail
  wreck  the field gun after round shot: a wheel off, the barrel in the dirt

Each gets 16 directions (0 = east, clockwise, like the game) at 1 and 2 pixels per unit. One unit is SIZE pixels at detail 1,
so the guns are drawn larger than life: about 18 m from muzzle to trail.

Run:  uv run --with numpy --with pillow tools/render_cannon.py
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image

from render_ship import ART_DIR, ROOT, Model, preview, render_frame

OUT_DIR = ROOT / "client" / "public" / "assets" / "cannons"
DIRECTIONS = 16
COLUMNS = 8
DETAILS = (1, 2)
FRAME = 36  # frame size in pixels at detail 1
SIZE = 1.3  # pixels per unit at detail 1: a little larger still, so a gun reads on a phone
ANCHOR = (0.5, 0.6)  # the point on the ground under the axle, as a share of the frame (the same as the ships)

IRON = (66, 68, 78)
IRON_LIGHT = (104, 108, 120)
IRON_DARK = (34, 34, 40)
BRONZE = (170, 128, 66)
OAK = (146, 86, 42)
OAK_DARK = (92, 54, 30)
OAK_LIGHT = (178, 116, 60)
# the big wheels are a warm, light wood, so the dark barrel stands out against them
RIM = (184, 112, 46)
SPOKE = (222, 162, 84)


def tube(m: Model, x0: float, x1: float, z0: float, z1: float, r0: float, r1: float, colour, sides: int = 10) -> None:
    """A round piece of a barrel from x0 to x1 (axis height z0 to z1, radius r0 to r1), with both ends closed."""
    def ring(x: float, z: float, r: float):
        return [(x, r * math.cos(2 * math.pi * k / sides), z + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]

    a, b = ring(x0, z0, r0), ring(x1, z1, r1)
    for k in range(sides):
        j = (k + 1) % sides
        m.quad(a[k], b[k], b[j], a[j], colour)
        m.tri((x0, 0, z0), a[j], a[k], colour)
        m.tri((x1, 0, z1), b[k], b[j], colour)


def barrel(m: Model, breech: float, muzzle: float, z_breech: float, z_muzzle: float, r: float, rings=IRON_LIGHT) -> None:
    """The gun itself: knob, thick breech, tapering chase, raised rings and the swelling muzzle."""
    length = muzzle - breech

    def z(x: float) -> float:
        return z_breech + (z_muzzle - z_breech) * (x - breech) / length

    def part(f0: float, f1: float, r0: float, r1: float, colour) -> None:
        x0, x1 = breech + f0 * length, breech + f1 * length
        tube(m, x0, x1, z(x0), z(x1), r0 * r, r1 * r, colour)

    part(-0.09, -0.04, 0.55, 0.55, IRON)  # the cascabel knob
    part(-0.04, 0.0, 0.3, 0.3, IRON)
    part(0.0, 0.36, 1.12, 1.0, IRON)  # the breech
    part(0.36, 0.64, 0.92, 0.82, IRON)
    part(0.64, 0.90, 0.76, 0.64, IRON)  # the chase
    part(0.90, 1.0, 0.72, 1.0, IRON)  # the muzzle swell
    for f, k in ((0.0, 1.3), (0.36, 1.18), (0.64, 1.02), (0.88, 0.86)):
        part(f, f + 0.035, k, k, rings)
    x = muzzle + 0.02
    tube(m, x - 0.02, x, z_muzzle, z_muzzle, r * 0.5, r * 0.5, IRON_DARK)  # the bore


def disc(m: Model, cx: float, y: float, cz: float, r: float, thick: float, colour, sides: int = 12) -> None:
    """A solid wheel standing in the x-z plane (a truck of a ship's carriage)."""
    y0, y1 = y - thick / 2, y + thick / 2
    pts = [(cx + r * math.cos(2 * math.pi * k / sides), cz + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    for k in range(sides):
        (ax, az), (bx, bz) = pts[k], pts[(k + 1) % sides]
        m.quad((ax, y0, az), (bx, y0, bz), (bx, y1, bz), (ax, y1, az), colour)
        m.tri((cx, y0, cz), (bx, y0, bz), (ax, y0, az), colour)
        m.tri((cx, y1, cz), (ax, y1, az), (bx, y1, bz), colour)


def spoked_wheel(m: Model, cx: float, y: float, cz: float, r: float, turn: float = 0.0) -> None:
    """A big wheel: an oak rim of short beams, eight spokes and an iron hub."""
    n = 14
    rim = [(cx + r * math.cos(turn + 2 * math.pi * k / n), y, cz + r * math.sin(turn + 2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        m.spar(rim[k], rim[(k + 1) % n], 0.75, RIM)
    for k in range(6):
        a = turn + 2 * math.pi * k / 6 + 0.25
        m.spar((cx, y, cz), (cx + (r - 0.25) * math.cos(a), y, cz + (r - 0.25) * math.sin(a)), 0.5, SPOKE)
    disc(m, cx, y, cz, 0.85, 1.0, IRON)


def cheek(m: Model, y: float, profile: list[tuple[float, float]], thick: float) -> None:
    """One side of a carriage: a plank cut to a stepped outline (points x, z going round), edged with iron."""
    y0, y1 = y - thick / 2, y + thick / 2
    ax, az = profile[0]
    for (bx, bz), (cx, cz) in zip(profile[1:], profile[2:]):
        m.tri((ax, y0, az), (bx, y0, bz), (cx, y0, cz), OAK)
        m.tri((ax, y1, az), (cx, y1, cz), (bx, y1, bz), OAK)
    for i, (px, pz) in enumerate(profile):
        qx, qz = profile[(i + 1) % len(profile)]
        m.quad((px, y0, pz), (qx, y0, qz), (qx, y1, qz), (px, y1, pz), IRON_DARK if pz > 1.2 else OAK_DARK)


def naval() -> Model:
    m = Model()
    outline = [(-5.0, 1.3), (-5.0, 2.3), (-3.4, 2.3), (-3.4, 3.1), (-1.6, 3.1), (-1.6, 4.0), (2.6, 4.0), (3.2, 1.3)]
    for side in (-1, 1):
        cheek(m, side * 2.0, outline, 0.8)
        for x in (-3.8, 1.9):
            disc(m, x, side * 2.9, 1.4, 1.45, 0.9, IRON)
            disc(m, x, side * 3.4, 1.4, 0.55, 0.2, IRON_LIGHT)
    m.box((-4.4, -1.6, 1.0), (2.6, 1.6, 1.7), OAK_DARK)  # the bed
    for x in (-3.8, 1.9):
        m.spar((x, -2.9, 1.35), (x, 2.9, 1.35), 0.7, OAK_DARK)  # the axle trees
    barrel(m, -4.6, 7.6, 4.3, 5.0, 1.12)
    return m


def field(wrecked: bool = False) -> Model:
    m = Model()
    r = 3.5
    spoked_wheel(m, 0.4, -3.2, r, r)
    for side in (-1, 1):  # the trail: two beams from the axle down to the ground behind
        m.spar((1.6, side * 1.5, 4.0), (-6.6, side * 0.8, 0.5), 1.3, OAK)
    m.box((-7.6, -1.2, 0.0), (-6.2, 1.2, 0.9), IRON_DARK)
    m.spar((0.4, -3.9, r), (0.4, 3.9, r), 0.8, OAK_DARK)  # the axle
    if wrecked:
        # the right wheel lies flat beside the gun, the barrel has rolled off with its muzzle in the dirt
        n = 14
        rim = [(1.5 + r * math.cos(2 * math.pi * k / n), 5.0 + r * 0.9 * math.sin(2 * math.pi * k / n), 0.35) for k in range(n)]
        for k in range(n):
            m.spar(rim[k], rim[(k + 1) % n], 0.85, RIM)
        for k in range(0, 8, 2):
            a = 2 * math.pi * k / 8
            m.spar((1.5, 5.0, 0.35), (1.5 + 3.0 * math.cos(a), 5.0 + 2.7 * math.sin(a), 0.35), 0.55, OAK)
        barrel(m, -2.6, 7.4, 3.0, 0.7, 1.25, IRON)
    else:
        spoked_wheel(m, 0.4, 3.2, r, r)
        barrel(m, -3.6, 8.4, 4.6, 5.3, 1.25, BRONZE)
    return m


def sheet(model: Model, name: str, detail: int) -> Path:
    size = FRAME * detail
    out = Image.new("RGBA", (size * COLUMNS, size * math.ceil(DIRECTIONS / COLUMNS)))
    for i in range(DIRECTIONS):
        picture, _ = render_frame(model, 2 * math.pi * i / DIRECTIONS, size, (size * ANCHOR[0], size * ANCHOR[1]), detail * SIZE)
        out.paste(picture, ((i % COLUMNS) * size, (i // COLUMNS) * size))
    path = OUT_DIR / f"{name}_{detail}x.png"
    out.save(path)
    return path


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    models = {"naval": naval(), "field": field(), "wreck": field(True)}
    for name, model in models.items():
        for detail in DETAILS:
            print("written", sheet(model, name, detail).name)
    # The little side view of the storm picture: the field gun, muzzle to the west, small.
    side, _ = render_frame(models["field"], math.pi, 20, (10, 15), 1.0)
    side.save(OUT_DIR / "field_side.png")
    target = ART_DIR / "cannon-preview.png"
    preview([(OUT_DIR / f"{name}_2x.png", FRAME * 2, 4) for name in models], target)
    print("written", target.name)


if __name__ == "__main__":
    main()
