"""FLAG-1: the flags of the ships, one small picture for every class, flag and direction.

A flag is drawn on the staff of the 3D model of tools/render_ship.py, and what it changes in the picture of the ship is cut out: so the sails and
the masts in front of it hide it, and it has the same dark outline. All flags of one class have the same place, so the game needs one place for each direction.

Run from the repository root, after tools/render_ship.py (needs numpy and Pillow; some minutes):
    uv run --with numpy --with pillow tools/make_flags.py
Reads   client/src/view/flags.ts                        the rows of letters of every flag, and their colours
Writes  client/public/assets/ships/<class>_flags_<detail>x.png   a row for each flag, a column for each of the 32 directions
        client/src/data/flagArt.json                    the order of the flags, the size of a tile and its place in the picture of the ship
"""

from __future__ import annotations

import json
import math
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_ship as rs  # noqa: E402

DIRECTIONS = 32
SLANT = 0.76  # a cloth that streams straight to or from the viewer is a thin line: it is turned until it shows this share of its length
KEYS = ["england", "spain", "france", "netherlands", "pirates", "renegade", "struck"]
BIG = 1.35  # the flag is bigger than a real one, or nobody could read it
FOLD = 0.88  # the middle of the cloth is a little darker: a fold

SOURCE = (rs.ROOT / "client/src/view/flags.ts").read_text(encoding="utf-8")
INK = {k: tuple(int(v[i : i + 2], 16) for i in (0, 2, 4)) for k, v in re.findall(r"^  ([A-Z]): 0x([0-9a-f]{6})", SOURCE, re.M)}
ROWS = {k: re.findall(r"'([A-Z]{12})'", re.search(rf"^  {k}: \[(.*)\]", SOURCE, re.M)[1]) for k in KEYS}


def ink(letter: str, column: int) -> tuple[int, int, int]:
    c = INK[letter]
    return tuple(round(v * FOLD) for v in c) if 5 <= column <= 7 else c  # type: ignore[return-value]


rs.FLAT |= {ink(k, c) for k in INK for c in (0, 5)}


def fly(m: rs.Model, key: str, heading: float) -> None:
    """The cloth streams astern in a soft wave: 12 x 8 patches, one for each letter."""
    x, top, size = m.flag_at  # type: ignore[misc]
    s = size * BIG
    rows = ROWS[key]
    side = -math.cos(heading)  # where the stern points on the screen: right (+) or left
    down = -math.sin(heading)
    if abs(side) < SLANT:
        side = math.copysign(SLANT, side if abs(side) > 1e-6 else 1)
        down = math.copysign(math.sqrt(1 - SLANT**2), down)
    # the same direction in the measures of the model, which is turned by the heading afterwards
    along = (side * math.cos(heading) + down * math.sin(heading), -side * math.sin(heading) + down * math.cos(heading))

    def at(u: float, v: float) -> tuple[float, float, float]:
        far = 0.2 + s * 1.25 * u
        wave = math.copysign(s * 0.1, side) * math.sin(u * 6)
        return (x + along[0] * far - along[1] * wave, along[1] * far + along[0] * wave, top + s * 0.85 * (1 - v))

    for j in range(8):
        for i in range(12):
            u0, u1, v0, v1 = i / 12, (i + 1) / 12, j / 8, (j + 1) / 8
            m.quad(at(u0, v1), at(u0, v0), at(u1, v0), at(u1, v1), ink(rows[j][i], i))


def one(job: tuple[str, int, int]) -> tuple[tuple[str, int, int], list[np.ndarray]]:
    """The layers of all flags for one class, detail and direction, as big as the picture of the ship."""
    name, detail, d = job
    build = getattr(rs, f"build_{name}")
    frame = rs.FRAMES[name] * detail
    anchor = (frame * rs.ANCHOR[0], frame * rs.ANCHOR[1])

    def shot(key: str | None) -> np.ndarray:
        m = build(rs.OWNERS["enemy"])
        if key:
            fly(m, key, 2 * math.pi * d / DIRECTIONS)
        return np.array(rs.render_frame(m, 2 * math.pi * d / DIRECTIONS, frame, anchor, detail * rs.SIZE)[0])

    bare = shot(None)
    out = []
    for key in KEYS:
        full = shot(key)
        layer = full.copy()
        layer[(full == bare).all(axis=-1) | (full[..., 3] < 255)] = 0  # (its shadow on the water is left out)
        out.append(layer)
    return job, out


def main() -> None:
    names = list(rs.FRAMES)
    meta: dict[str, object] = {"keys": KEYS, "directions": DIRECTIONS, "classes": {}}
    with ProcessPoolExecutor() as pool:
        for name in names:
            places: dict[str, object] = {}
            for detail in rs.DETAILS:
                layers = dict(pool.map(one, [(name, detail, d) for d in range(DIRECTIONS)]))
                boxes = []
                for d in range(DIRECTIONS):
                    seen = np.any([layer[..., 3] > 0 for layer in layers[(name, detail, d)]], axis=0)
                    ys, xs = np.nonzero(seen)
                    boxes.append((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
                w = max(b[2] - b[0] for b in boxes)
                h = max(b[3] - b[1] for b in boxes)
                frame = rs.FRAMES[name] * detail
                at = [(min(b[0], frame - w), min(b[1], frame - h)) for b in boxes]
                sheet = Image.new("RGBA", (w * DIRECTIONS, h * len(KEYS)))
                for d, (x, y) in enumerate(at):
                    for row, layer in enumerate(layers[(name, detail, d)]):
                        sheet.paste(Image.fromarray(layer[y : y + h, x : x + w], "RGBA"), (d * w, row * h))
                path = rs.OUT_DIR / f"{name}_flags_{detail}x.png"
                sheet.save(path, optimize=True)
                places[str(detail)] = {"w": w, "h": h, "at": at}
                print("written", path.name, w, h, flush=True)
            meta["classes"][name] = places  # type: ignore[index]
    (rs.ROOT / "client/src/data/flagArt.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
