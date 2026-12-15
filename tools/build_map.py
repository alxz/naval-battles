"""The Caribbean map from the developer's mock-up (M3b "Caribbean Sea", D48, D83).

Input (tools/maps/):
    caribbean-mask.png   the mock-up: sand-coloured land on blue sea, 2000 x 1300 pixels
    caribbean.json       scale, the open (active) area, the storm band, extra islands, ports

What it does, in order:
  1. Land = the sand-coloured pixels; extra islands (Tortuga) are added as ellipses.
  2. Closed water (a "lake" that no ship can reach from the open sea) becomes land.
  3. A finer grid (fineCellM, 10 m) is sampled from the mock-up. The mock-up has straight
     polygon edges, so each sample point is first pushed a little by smooth noise (capes and
     bays of 100-600 m), then the land / water line gets a small ragged noise. Same seed,
     same coast.
  4. Ports: the anchorage is the nearest water to the mock-up's red dot that has
     anchorClearM of open water round it. Checks for every port:
       - pocket: share of the safe water (safeWaterM) cut off from the anchorage by land;
       - sea: the anchorage reaches the open sea through water with openClearM clearance;
       - round: an island port's island can be sailed round (island inside the open area).
  5. Pictures: docs/art/map-preview.png (the open area, 1 pixel = 10 m, storm band, closed
     area greyed, ports with their safe water) and docs/art/map-overview.png (the whole mock-up).

Only numpy and Pillow (the tools have no pyproject):
    uv run --with numpy --with pillow tools/build_map.py
"""

import json
import math
import os
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MAPS = ROOT / "tools" / "maps"
ART = ROOT / "docs" / "art"

DEEP = np.array((26, 78, 120), float)
SEA = np.array((40, 104, 156), float)
SHALLOW = np.array((79, 159, 207), float)
SAND = np.array((232, 210, 154), float)
GRASS = np.array((95, 158, 75), float)
HILL = np.array((66, 112, 58), float)
OWNER = {"spain": ((200, 30, 30), (240, 200, 40)), "england": ((255, 255, 255), (200, 20, 30)), "france": ((245, 245, 245), (40, 70, 170)), "pirates": ((20, 20, 20), (235, 235, 235))}


# ---------- small helpers (numpy only) ----------

def bilinear(img: np.ndarray, xs: np.ndarray, ys: np.ndarray) -> np.ndarray:
    """Sample img (rows = y) at float pixel coordinates, edges clamped."""
    h, w = img.shape
    xs = np.clip(xs, 0, w - 1.001)
    ys = np.clip(ys, 0, h - 1.001)
    x0 = np.floor(xs).astype(int)
    y0 = np.floor(ys).astype(int)
    fx = xs - x0
    fy = ys - y0
    a = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    b = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def box_blur(a: np.ndarray, r: int) -> np.ndarray:
    """Mean over a (2r+1) square, by running sums; edges repeat."""
    p = np.pad(a, r, mode="edge")
    c = np.cumsum(np.cumsum(p, 0), 1)
    c = np.pad(c, ((1, 0), (1, 0)))
    n = 2 * r + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def noise(rng: np.random.Generator, shape: tuple[int, int], cell: float, ref_cols: int = 0, extra: np.random.Generator | None = None) -> np.ndarray:
    """Smooth value noise in -1..1, one random value every `cell` grid cells.

    `ref_cols` (E1-4): the number of grid columns the map had before it grew to the east. The first columns are drawn exactly as
    before (so no coast of the old map changes when the open area grows); the new columns come from the separate stream `extra`.
    """
    gh = int(shape[0] / cell) + 3
    gw = int(shape[1] / cell) + 3
    if ref_cols and ref_cols < shape[1] and extra is not None:
        gw_ref = int(ref_cols / cell) + 3
        grid = np.concatenate([rng.uniform(-1, 1, (gh, gw_ref)), extra.uniform(-1, 1, (gh, gw - gw_ref))], axis=1)
    else:
        grid = rng.uniform(-1, 1, (gh, gw))
    ys, xs = np.mgrid[0 : shape[0], 0 : shape[1]].astype(float)
    return bilinear(grid, xs / cell + 1, ys / cell + 1)


def grow(mask: np.ndarray, diagonal: bool = True) -> np.ndarray:
    """One step of growth to the 8 neighbours (or the 4 side neighbours only)."""
    g = mask.copy()
    g[1:, :] |= mask[:-1, :]
    g[:-1, :] |= mask[1:, :]
    g[:, 1:] |= mask[:, :-1]
    g[:, :-1] |= mask[:, 1:]
    if not diagonal:
        return g
    g[1:, 1:] |= mask[:-1, :-1]
    g[:-1, :-1] |= mask[1:, 1:]
    g[1:, :-1] |= mask[:-1, 1:]
    g[:-1, 1:] |= mask[1:, :-1]
    return g


def distance_from(mask: np.ndarray, most: int) -> np.ndarray:
    """Cells from the nearest True cell (0 on it), up to `most`. Steps alternate 8 and 4 neighbours,
    so the distance grows in octagons (close to a circle), not in squares."""
    d = np.full(mask.shape, most, np.int32)
    front = mask.copy()
    for k in range(most):
        d[front & (d == most)] = k
        front = grow(front, diagonal=k % 2 == 0)
    return d


def flood(mask: np.ndarray, seed: tuple[int, int]) -> np.ndarray:
    """Cells of mask joined to seed (row, col), 4-neighbour, done by Pillow's flood fill (C speed)."""
    img = Image.fromarray(mask.astype(np.uint8) * 100).copy()  # a copy: fromarray shares (read-only) memory
    if not mask[seed]:
        return np.zeros_like(mask)
    ImageDraw.floodfill(img, (seed[1], seed[0]), 200)
    return np.array(img) == 200


def nearest(mask: np.ndarray, r: int, c: int) -> tuple[int, int] | None:
    rr, cc = np.nonzero(mask)
    if rr.size == 0:
        return None
    k = int(np.argmin((rr - r) ** 2 + (cc - c) ** 2))
    return int(rr[k]), int(cc[k])


def shape_mask(size: tuple[int, int], item: dict, to_cell) -> np.ndarray:
    """A polygon or ellipse of the config (in mock-up pixels) as a mask of a grid; to_cell maps (px, py) to (col, row)."""
    img = Image.new("L", (size[1], size[0]), 0)
    pen = ImageDraw.Draw(img)
    if "polyPx" in item:
        pen.polygon([to_cell(x, y) for x, y in item["polyPx"]], fill=255)
    else:
        cx, cy, rx, ry = item["ellipsePx"]
        a = to_cell(cx - rx, cy - ry)
        b = to_cell(cx + rx, cy + ry)
        pen.ellipse([a, b], fill=255)
    return np.array(img) > 0


# ---------- the map ----------

# ---------- export for the game ----------

def trace_loops(land: np.ndarray) -> list[list[tuple[int, int]]]:
    """Outer outlines of the land cells as closed vertex loops (grid corners), land on the right hand.
    Cells that touch only at a corner count as separate."""
    pad = np.pad(land, 1)
    rows, cols = land.shape
    edges: dict[tuple[int, int], list[tuple[int, int]]] = {}
    def add(a, b):
        edges.setdefault(a, []).append(b)
    rs, cs = np.nonzero(land)
    for r, c in zip(rs.tolist(), cs.tolist()):
        if not pad[r, c + 1]:  # above is water (pad shifts by one)
            add((c, r), (c + 1, r))
        if not pad[r + 1, c + 2]:  # right
            add((c + 1, r), (c + 1, r + 1))
        if not pad[r + 2, c + 1]:  # below
            add((c + 1, r + 1), (c, r + 1))
        if not pad[r + 1, c]:  # left
            add((c, r + 1), (c, r))
    loops = []
    while edges:
        start = next(iter(edges))
        loop = [start]
        cur = start
        prev_dir = None
        while True:
            outs = edges[cur]
            if len(outs) == 1:
                nxt = outs.pop()
            else:  # two ways out: turn right (hug the land on the right hand)
                def turn(n):
                    d = (n[0] - cur[0], n[1] - cur[1])
                    cross = prev_dir[0] * d[1] - prev_dir[1] * d[0]
                    return -cross  # y down: positive cross = turning clockwise = right
                nxt = max(outs, key=turn)
                outs.remove(nxt)
            if not outs:
                del edges[cur]
            prev_dir = (nxt[0] - cur[0], nxt[1] - cur[1])
            cur = nxt
            if cur == start:
                break
            loop.append(cur)
        loops.append(loop)
    return loops


def dp(points: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    """Douglas-Peucker on an open polyline (iterative)."""
    n = len(points)
    keep = [False] * n
    keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        ln = math.hypot(dx, dy) or 1e-9
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs((px - ax) * dy - (py - ay) * dx) / ln
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(points, keep) if k]


def simplify_loop(loop, tol):
    n = len(loop)
    far = max(range(n), key=lambda i: (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2)
    a = dp(loop[: far + 1], tol)
    b = dp(loop[far:] + [loop[0]], tol)
    return a[:-1] + b[:-1]


def chaikin(pts, passes, step=5.0):
    """Review 28 Nov: rounds the 10 m stair steps of a traced loop. The loop is walked every `step` metres and
    each point is moved to the mean of its neighbours within about 15 m (`passes` times). Features wider than
    about 30 m keep their shape; a very small rock keeps at least its outline (the window shrinks with it).
    Same input, same output."""
    if passes <= 0 or len(pts) < 4:
        return pts
    walk = []
    n = len(pts)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        k = max(1, int(math.ceil(math.hypot(x1 - x0, y1 - y0) / step)))
        for t in range(k):
            walk.append((x0 + (x1 - x0) * t / k, y0 + (y1 - y0) * t / k))
    m = len(walk)
    half = max(1, min(3, m // 12))
    for _ in range(passes):
        walk = [(sum(walk[(i + d) % m][0] for d in range(-half, half + 1)) / (2 * half + 1),
                 sum(walk[(i + d) % m][1] for d in range(-half, half + 1)) / (2 * half + 1)) for i in range(m)]
    return walk


def area_of(pts):
    return 0.5 * sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts)))


def inside_poly(x, y, pts):
    ins = False
    j = len(pts) - 1
    for i in range(len(pts)):
        if (pts[i][1] > y) != (pts[j][1] > y) and x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]:
            ins = not ins
        j = i
    return ins


TOWN = {  # review 28 Nov (M3b checklist: "a large port is a large town"): radius in metres, most houses
    "large": (175, 95),
    "medium": (135, 56),
    "small": (60, 14),
}


def town_shore(cfg, p, land, wx0, wy0, cell):
    """The land cell (row, column) the town stands at: nearest the anchorage, or nearest the port's townPx."""
    if "townPx" in p:
        mpp, (ox, oy) = cfg["metresPerPixel"], cfg["originPx"]
        tx, ty = (p["townPx"][0] - ox) * mpp, (p["townPx"][1] - oy) * mpp
        return nearest(land, int((ty - wy0) / cell), int((tx - wx0) / cell))
    return nearest(land, *p["rc"])


def make_town(cfg, p, q, land, dist_sea, wx0, wy0, cell, fort=None, tower=None):
    """The picture of a port town (houses, a church, a road, a pier, the flag pole); data only, the game draws it
    (scenes/PortTowns.ts). The town stands on the land nearest the anchorage, or at the port's townPx."""

    rng = np.random.default_rng([cfg["seed"], zlib.crc32(p["name"].encode())])
    size = p.get("town", "medium")
    radius, most = TOWN[size]
    ax, ay = q["x"], q["y"]
    sr, sc = town_shore(cfg, p, land, wx0, wy0, cell)
    sx, sy = wx0 + (sc + 0.5) * cell, wy0 + (sr + 0.5) * cell  # the shore under the town
    dx, dy = sx - ax, sy - ay
    # M3b 3i (your wish 30 Nov: streets and squares, not rays): the town is a grid. Its "inland" direction is snapped to the
    # nearest axis, so the streets run east-west and north-south and the houses (axis-aligned boxes) stand along them.
    if abs(dx) >= abs(dy):
        dx, dy = (1.0 if dx >= 0 else -1.0), 0.0
    else:
        dx, dy = 0.0, (1.0 if dy >= 0 else -1.0)
    tx_, ty_ = -dy, dx  # along the shore

    def land0(x, y):
        r, c = int((y - wy0) / cell), int((x - wx0) / cell)
        return 0 <= r < land.shape[0] and 0 <= c < land.shape[1] and bool(land[r, c])

    def corridor_free(px, py, mg=34):
        """No fort, tower or gun within 34 m of the main street that starts at this shore point."""
        for v in range(0, main_len_ + 1, 8):
            x, y = px + dx * v, py + dy * v
            if fort and abs(x - fort["x"]) < fort["half"] + mg and abs(y - fort["y"]) < fort["half"] + mg:
                return False
            if tower and math.hypot(x - tower["x"], y - tower["y"]) < mg:
                return False
            if any(math.hypot(x - g["x"], y - g["y"]) < mg for g in q.get("guns", [])):
                return False
        return True

    main_len_ = {"large": 170, "medium": 130, "small": 40}[size]  # 3ab (your note: the towns hug the shore): towns reach farther inland
    # the main street must not run into the fort, the tower or a gun: slide the town along the shore until it is free
    best_shore, best_score = None, -1
    for mg in (34, 20, 10):
      if best_shore:
        break
      for shift in (0, 40, -40, 80, -80, 120, -120, 160, -160, 200, -200, 260, -260, 320, -320, 400, -400):
        px, py = sx + tx_ * shift, sy + ty_ * shift
        shore = None
        for v in range(-60, 61, 3):
            if land0(px + dx * v, py + dy * v) and not land0(px + dx * (v - 6), py + dy * (v - 6)):
                shore = (px + dx * v, py + dy * v)
                break
        if not shore or not corridor_free(*shore, mg) or math.hypot(shore[0] - ax, shore[1] - ay) > 235:
            continue  # (the pier's sea end must stay within the safe water of the anchorage)
        # room: the land along the waterfront street (both ways) and up the main street
        width = sum(1 for u in range(-150, 151, 6) if land0(shore[0] + tx_ * u + dx * 14, shore[1] + ty_ * u + dy * 14))
        depth = sum(1 for v in range(0, main_len_ + 1, 6) if land0(shore[0] + dx * v, shore[1] + dy * v))
        score = width * 2 + depth * 3 - abs(shift) * 0.05
        if score > best_score:
            best_shore, best_score = shore, score
    if best_shore:
        sx, sy = best_shore

    def W(u, v):
        """Town coordinates (u along the shore, v inland from the shore point) to world metres."""
        return sx + tx_ * u + dx * v, sy + ty_ * u + dy * v

    def land_at(x, y, need=1):
        r, c = int((y - wy0) / cell), int((x - wx0) / cell)
        return 0 <= r < land.shape[0] and 0 <= c < land.shape[1] and bool(land[r, c]) and dist_sea[r, c] >= need

    # --- the streets: the waterfront street, the main street from the shore to the churchyard, cross streets ---
    reach = int(radius * 1.3)

    def run(v, step_=6):
        """How far along the shore (both ways) the street at depth v keeps on land."""
        ext = []
        for sign in (-1, 1):
            u = 0
            while u < reach and land_at(*W(sign * (u + step_), v), 1):
                u += step_
            ext.append(sign * u)
        return ext  # [negative end, positive end]

    streets = []  # [x0, y0, x1, y1, width]
    plazas = []  # [x, y, w, h, kind]: "square" (paved) or "yard" (a churchyard, grass inside a low wall)
    VW = 14  # the waterfront street
    cross_v = {"large": [VW, 44, 84, 124, 160], "medium": [VW, 46, 90, 124], "small": [VW]}[size]
    main_len = {"large": 170, "medium": 130, "small": 40}[size]
    ml = 0
    while ml < main_len and land_at(*W(0, ml + 6), 1):
        ml += 6
    if os.environ.get('TOWN_DEBUG'):
        print('   town', p['name'], 'inland', (dx, dy), 'main street', ml, 'run', [run(v) for v in cross_v])
    for v in cross_v:
        lo, hi = run(v)
        if hi - lo >= 24:
            (x0, y0), (x1, y1) = W(lo, v), W(hi, v)
            streets.append([x0, y0, x1, y1, 5 if v == VW else 4])
    main_idx = None
    if ml >= 20:
        (x0, y0), (x1, y1) = W(0, 0), W(0, ml)
        streets.append([x0, y0, x1, y1, 5])
        main_idx = len(streets) - 1

    def street_gap(x, y):
        """The distance from a point to the nearest street's centre line, less half its width."""
        best = 1e9
        for x0, y0, x1, y1, wd in streets:
            l2 = (x1 - x0) ** 2 + (y1 - y0) ** 2 or 1.0
            t = max(0.0, min(1.0, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / l2))
            best = min(best, math.hypot(x - (x0 + t * (x1 - x0)), y - (y0 + t * (y1 - y0))) - wd / 2)
        return best

    def in_plaza(x, y, w, h, grow=2):
        return any(abs(x - px) * 2 < w + pw + grow * 2 and abs(y - py) * 2 < h + ph + grow * 2 for px, py, pw, ph, _ in plazas)

    gunspots = [(g["x"], g["y"]) for g in q.get("guns", [])]
    # a building draws its roof "up" (north) by this many metres: a house 5, a noble house 8, the hall 10, the church 12
    UP = {"house": 5, "noble": 8, "hall": 10, "church": 12, "warehouse": 5, "barracks": 5}
    houses = []
    need = [1]  # how many cells of land a house needs under it (0 on a thin strip of shore)

    def fits(x, y, w, h, kind):
        corners = [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x - w / 2, y + h / 2), (x + w / 2, y + h / 2)]
        if not land_at(x, y, need[0]) or not all(land_at(cx_, cy_, need[0]) for cx_, cy_ in corners):
            return False
        if any(math.hypot(x - gx, y - gy) < 17 + max(w, h) / 2 for gx, gy in gunspots):
            return False
        if tower and math.hypot(x - tower["x"], y - tower["y"]) < 10 + max(w, h) / 2:
            return False
        if fort and abs(x - fort["x"]) < fort["half"] + 12 + w / 2 and abs(y - fort["y"]) < fort["half"] + 12 + h / 2:
            return False
        if kind not in ("hall", "church") and any(street_gap(cx_, cy_) < 0.5 for cx_, cy_ in corners + [(x, y)]):
            return False  # no house in a street
        if kind not in ("hall", "church") and in_plaza(x, y, w, h, 0):
            return False
        up = UP[kind]
        return not any(abs(x - hx) * 2 < w + hw + 3 and (y - h / 2 - up < hy + hh / 2 + 1 and hy - hh / 2 - UP[hk] < y + h / 2 + 1)
                       for hx, hy, hw, hh, hk, _ in houses)

    def add(kind, x, y, w, h):
        if fits(x, y, w, h, kind):
            houses.append((x, y, w, h, kind, int(rng.integers(0, 4))))
            return True
        return False

    def sized(au, av):
        """A footprint of au along the shore and av inland, as (w, h) in world axes."""
        return (au, av) if abs(tx_) > 0 else (av, au)

    # the square, 38 m up the main street; a large town has its hall on the inland side with the nobles' houses beside it
    if size != "small" and ml >= 56:
        sqx, sqy = W(0, 40)
        sw, sh = sized(34, 20)
        plazas.append([sqx, sqy, sw, sh, "square"])
        if size == "medium" and p.get("hall"):  # 3ac (your note 2 Dec: Leogane): a hall and nobles' houses beside the square, on one side
            hs_ = 1 if p["hall"] > 0 else -1
            hx, hy = W(hs_ * 30, 40)
            hw, hh = sized(18, 13)
            ok_hall = add("hall", hx, hy, hw, hh)
            for u, v in [(hs_ * 54, 46), (hs_ * 30, 60), (hs_ * 54, 64), (hs_ * 76, 50)]:
                nx, ny = W(u, v)
                nw, nh = sized(12, 14)
                add("noble", nx, ny, nw, nh)
            if os.environ.get('TOWN_DEBUG'):
                print('   hall(medium)', p['name'], ok_hall)
        if size == "large":
            hx, hy = W(0, 40 + 10 + 9)
            hw, hh = sized(18, 13)
            ok_hall = add("hall", hx, hy, hw, hh)
            if os.environ.get('TOWN_DEBUG'):
                print('   hall', p['name'], ok_hall, round(hx), round(hy), 'sq', round(sqx), round(sqy), 'fort', fort, 'tower', tower)
            for k, (u, v) in enumerate([(-26, 56), (26, 56), (-40, 58), (40, 58)]):
                nx, ny = W(u, v)
                nw, nh = sized(12, 14)
                add("noble", nx, ny, nw, nh)
    # 3ac (your note 2 Dec: Havana, Leogane): a market (a paved square with stalls) on a side road off the main street
    protect = set()
    if p.get("market") and size != "small" and ml >= 56:
        ms_ = 1 if p["market"] > 0 else -1
        vm = 104 if size == "large" else 74
        if vm > ml:
            vm = ml - 12
        placed_ = False
        for sd_ in (ms_, -ms_):
            for um in (50, 58, 42):
                mx_, my_ = W(sd_ * um, vm)
                mw_, mh_ = sized(30, 22)
                pts_ = [(mx_ + a * mw_ / 2, my_ + b * mh_ / 2) for a in (-1, 0, 1) for b in (-1, 0, 1)]
                if all(land_at(x_, y_, 1) for x_, y_ in pts_) and not any(abs(mx_ - gx) < 30 and abs(my_ - gy) < 30 for gx, gy in gunspots) \
                        and not any(abs(mx_ - hx_) * 2 < mw_ + hw_ + 4 and abs(my_ - hy_) * 2 < mh_ + hh_ + 4 for hx_, hy_, hw_, hh_, _k, _r in houses) \
                        and not any(abs(mx_ - px_) * 2 < mw_ + pw_ + 8 and abs(my_ - py_) * 2 < mh_ + ph_ + 8 for px_, py_, pw_, ph_, _ in plazas):
                    plazas.append([mx_, my_, mw_, mh_, "market"])
                    (rx0, ry0), (rx1, ry1) = W(0, vm), W(sd_ * (um - 15), vm)
                    streets.append([rx0, ry0, rx1, ry1, 5])
                    protect.add(len(streets) - 1)
                    placed_ = True
                    break
            if placed_:
                break
        if os.environ.get('TOWN_DEBUG') or not placed_:
            print('   market', p['name'], placed_)
    # the church stands at the inland end of the main street in its own churchyard, well away from the shore
    if size != "small" and ml >= 70:
        cvv = ml - 8
        chx, chy = W(0, cvv)
        if land_at(chx, chy, 1):
            yw, yh = sized(34, 36)
            plazas.append([chx, chy, yw, yh, "yard"])
            if add("church", chx, chy, 12, 18):
                if main_idx is not None:  # the main street ends at the churchyard
                    x0_, y0_ = streets[main_idx][0], streets[main_idx][1]
                    streets[main_idx][2], streets[main_idx][3] = W(0, max(20, cvv - 18))
            else:
                plazas.pop()
    # warehouses on the waterfront next to the pier, on the sea side of the waterfront street
    nwh = {"large": 4, "medium": 2, "small": 0}[size]
    for u in [-30, 30, -52, 52][:nwh]:
        wx_, wy_ = W(u, 3.5)
        ww, wh = sized(18, 9)
        add("warehouse", wx_, wy_, ww, wh)
    # the houses along the streets, both sides
    most_ = most
    slots = []
    for x0, y0, x1, y1, wd in streets:
        length = math.hypot(x1 - x0, y1 - y0)
        ux_, uy_ = (x1 - x0) / (length or 1), (y1 - y0) / (length or 1)
        nxs, nys = -uy_, ux_
        for side in (-1, 1):
            d_ = 4.0
            while d_ < length - 4:
                slots.append((x0 + ux_ * d_ + nxs * side * (wd / 2 + 5.5), y0 + uy_ * d_ + nys * side * (wd / 2 + 5.5), abs(ux_) > 0.5, d_))
                d_ += 10
    slots.sort(key=lambda t: (t[3] // 20) + rng.uniform(0, 1.5))
    for x, y, horizontal, _ in slots:
        if len(houses) >= most_:
            break
        au, av = int(rng.integers(7, 12)), int(rng.integers(6, 10))
        w, h = (au, av) if horizontal else (av, au)
        add("house", x + rng.uniform(-1, 1), y + rng.uniform(-1, 1), w, h)
    # a coast that runs aslant leaves little room along the grid: fill the gaps near the streets
    if len(houses) < most_ // 2:
        need[0] = 0  # a thin strip of shore: houses may stand on the very edge of it
    if len(houses) < most_:
        fill = []
        for gy in range(-reach, reach + 1, 11):
            for gx in range(-reach, reach + 1, 11):
                x, y = sx + gx + rng.uniform(-2, 2), sy + gy + rng.uniform(-2, 2)
                if land_at(x, y, need[0]) and 6 < street_gap(x, y) < 45:
                    fill.append((math.hypot(x - sx, y - sy) + rng.uniform(0, 12), x, y))
        for _, x, y in sorted(fill):
            if len(houses) >= most_:
                break
            add("house", x, y, int(rng.integers(7, 12)), int(rng.integers(6, 10)))
    # 3ac (your note 2 Dec: Port Royal): an outpost beside a lone gun: two barracks and a small pier of its own
    extra_piers = []
    op = p.get("outpost")
    if op and len(q.get("guns", [])) > op["gun"]:
        og = q["guns"][op["gun"]]
        gx0, gy0 = og["x"], og["y"]
        best_dir, best_d = None, 1e9
        for k in range(16):
            ang_ = k * math.pi / 8
            for dist_ in range(8, 80, 4):
                if not land0(gx0 + math.cos(ang_) * dist_, gy0 + math.sin(ang_) * dist_):
                    if dist_ < best_d:
                        best_dir, best_d = ang_, dist_
                    break
        if best_dir is not None:
            ux_, uy_ = math.cos(best_dir), math.sin(best_dir)
            rx0, ry0 = gx0 + ux_ * (best_d - 4), gy0 + uy_ * (best_d - 4)  # the shore under the pier
            while land0(rx0 + ux_ * 2, ry0 + uy_ * 2) and math.hypot(rx0 - gx0, ry0 - gy0) < 90:
                rx0, ry0 = rx0 + ux_ * 2, ry0 + uy_ * 2
            ex_, ey_ = rx0 + ux_ * 22, ry0 + uy_ * 22
            if not any(land0(rx0 + ux_ * v, ry0 + uy_ * v) for v in range(8, 23, 4)):
                extra_piers.append([round(rx0), round(ry0), round(ex_), round(ey_)])
            along_x = abs(uy_) >= abs(ux_)  # a shore that runs east-west: long sides along x
            bw, bh = (18, 9) if along_x else (9, 18)
            cands = []
            for rad in range(26, 52, 4):
                for k in range(24):
                    a_ = k * math.tau / 24
                    cx_, cy_ = gx0 + math.cos(a_) * rad, gy0 + math.sin(a_) * rad
                    cands.append((math.hypot(cx_ - rx0, cy_ - ry0), cx_, cy_))
            placed_ = 0
            for _, cx_, cy_ in sorted(cands):
                if placed_ >= op.get("barracks", 2):
                    break
                if add("barracks", cx_, cy_, bw, bh):
                    placed_ += 1
            print('   outpost', p['name'], 'barracks', placed_, 'pier', bool(extra_piers))
    # a street ends where the houses end (no road to nowhere): trim every cross street to its houses, 12 m beyond
    for i, st in enumerate(list(streets)):
        if i == main_idx or i in protect:
            continue
        x0, y0, x1, y1, wd = st
        length = math.hypot(x1 - x0, y1 - y0) or 1.0
        ux_, uy_ = (x1 - x0) / length, (y1 - y0) / length
        along = []
        for hx, hy, hw, hh, hk, _ in houses:
            rx, ry = hx - x0, hy - y0
            perp = abs(rx * -uy_ + ry * ux_)
            if perp < wd / 2 + 16:
                along.append(rx * ux_ + ry * uy_)
        if main_idx is not None:
            mx0, my0, mx1, my1, _ = streets[main_idx]
            tcross = ((mx0 - x0) * ux_ + (my0 - y0) * uy_)  # where the main street crosses it
            along.append(tcross)
        if len(along) < 2:
            st[4] = 0
            continue
        lo, hi = max(0.0, min(along) - 12), min(length, max(along) + 12)
        st[0], st[1], st[2], st[3] = x0 + ux_ * lo, y0 + uy_ * lo, x0 + ux_ * hi, y0 + uy_ * hi
    streets[:] = [st for st in streets if st[4] > 0]
    # the town's middle (where the old "road" ended): the square, else the middle of the houses
    if plazas:
        cx, cy = plazas[0][0], plazas[0][1]
    elif houses:
        cx = sum(h[0] for h in houses) / len(houses)
        cy = sum(h[1] for h in houses) / len(houses)
    else:
        cx, cy = sx, sy
    # the pier: from the shore 24 m out towards the anchorage, while there is water under it
    pier_len = 24
    px0, py0 = sx - dx * 3, sy - dy * 3
    px1, py1 = sx - dx * pier_len, sy - dy * pier_len
    flag_x, flag_y = sx + dx * 9 + tx_ * 8, sy + dy * 9 + ty_ * 8
    if not land_at(flag_x, flag_y, 0):
        flag_x, flag_y = sx, sy
    def aim_of(g):
        """M3b 3h (your wish 29 Nov: the guns look at the way in, toward the guests): the bearing with the longest run of open
        water from the gun, or, among nearly as long runs, the one nearest to the anchorage."""
        runs = []
        for k in range(36):
            a = k * math.pi / 18
            r = 20
            while r < 2000 and not land_at(g["x"] + math.cos(a) * r, g["y"] + math.sin(a) * r, 0):
                r += 20
            runs.append(r)
        best = max(runs)
        toward = math.atan2(ay - g["y"], ax - g["x"])
        ok = [k for k in range(36) if runs[k] >= best * 0.8]
        k = min(ok, key=lambda k: abs(math.remainder(k * math.pi / 18 - toward, math.tau)))
        return round(k * math.pi / 18, 3)

    return {
        "port": p["name"],
        "owner": p["owner"],
        "size": size,
        "gunAim": [aim_of(g) for g in q.get("guns", [])],
        "flag": {"x": round(flag_x), "y": round(flag_y)},
        "pier": [round(px0), round(py0), round(px1), round(py1)],
        "extraPiers": extra_piers,
        "gunWorks": [int((p.get("gunWorks") or [])[i]) if i < len(p.get("gunWorks") or []) else 0 for i in range(len(q.get("guns", [])))],
        "streets": [[round(a_), round(b_), round(c_), round(d_), e_] for a_, b_, c_, d_, e_ in streets],
        "plazas": [[round(a_), round(b_), c_, d_, k_] for a_, b_, c_, d_, k_ in plazas],
        "houses": [[round(x), round(y), w, h, k, roof] for x, y, w, h, k, roof in houses],
    }


def make_fort(q, land, wx0, wy0, cell):
    """M3b 3f (your test 29 Nov: a star under a gun is no fort): a real fort, a walled square of 60 m with a bastion on
    every corner, standing where one of the port's shore guns is, with that gun on its sea wall. None when no gun has
    room (all land round it, no house in the way)."""
    half = 26
    ax, ay = q["x"], q["y"]

    def land_at(x, y):
        r, c = int((y - wy0) / cell), int((x - wx0) / cell)
        return 0 <= r < land.shape[0] and 0 <= c < land.shape[1] and bool(land[r, c])

    for gun in q["guns"]:
        dx, dy = ax - gun["x"], ay - gun["y"]
        if abs(dx) >= abs(dy):
            ux, uy, face = (1 if dx > 0 else -1), 0, ("e" if dx > 0 else "w")
        else:
            ux, uy, face = 0, (1 if dy > 0 else -1), ("s" if dy > 0 else "n")
        cx, cy = gun["x"] - ux * (half - 5), gun["y"] - uy * (half - 5)
        reach = half + 8
        wet = sum(not land_at(cx + i * reach / 3, cy + j * reach / 3) for i in range(-3, 4) for j in range(-3, 4))
        if wet > 2:
            continue
        return {"x": round(cx), "y": round(cy), "half": half, "face": face}
    return None


def make_tower(q, land, wx0, wy0, cell, size, fort):
    """M3b 3g: the watch tower of a large or medium town stands 16 m inland of a shore gun (not on it): the large town's
    second gun, the medium town's first (the same guns as before). None when that spot is not land or lies in the fort."""
    idx = {"large": 1, "medium": 0}.get(size)
    if idx is None or idx >= len(q["guns"]):
        return None
    g = q["guns"][idx]
    dx, dy = g["x"] - q["x"], g["y"] - q["y"]
    base = math.atan2(dy, dx)
    # M3c: guns set by hand sit on the points of a harbour mouth, where "away from the anchorage" is the sea: try the other
    # directions round the gun, the first spot that is land (and not in the fort) takes the tower.
    for off in (0, 45, -45, 90, -90, 135, -135, 180):
        a = base + math.radians(off)
        tx, ty = g["x"] + math.cos(a) * 16, g["y"] + math.sin(a) * 16
        r, c = int((ty - wy0) / cell), int((tx - wx0) / cell)
        if not (0 <= r < land.shape[0] and 0 <= c < land.shape[1] and land[r, c]):
            continue
        if fort and abs(tx - fort["x"]) < fort["half"] + 12 and abs(ty - fort["y"]) < fort["half"] + 12:
            continue
        break
    else:
        return None
    return {"x": round(tx), "y": round(ty)}


def make_fields(town, centre, radius, want, guns, land, dist_sea, wx0, wy0, cell):
    """3z: up to `want` fields of sugar cane (axis-aligned rectangles [x, y, w, h], metres) on the land round a town, clear of
    its houses, streets, squares, fort, tower and guns, 30 m or more from the sea, never touching each other."""
    def ok_land(x, y):
        r, c = int((y - wy0) / cell), int((x - wx0) / cell)
        return 0 <= r < land.shape[0] and 0 <= c < land.shape[1] and bool(land[r, c]) and dist_sea[r, c] >= 3

    blocks = []
    for h in town.get("houses", []):
        blocks.append((h[0] - h[2] / 2 - 14, h[1] - h[3] / 2 - 20, h[0] + h[2] / 2 + 14, h[1] + h[3] / 2 + 14))
    for x0, y0, x1, y1, *w in town.get("streets", []):
        m = (w[0] if w else 4) / 2 + 12
        blocks.append((min(x0, x1) - m, min(y0, y1) - m, max(x0, x1) + m, max(y0, y1) + m))
    for pl in town.get("plazas", []):
        blocks.append((pl[0] - pl[2] / 2 - 12, pl[1] - pl[3] / 2 - 12, pl[0] + pl[2] / 2 + 12, pl[1] + pl[3] / 2 + 12))
    fort = town.get("fort")
    if fort:
        blocks.append((fort["x"] - fort["half"] - 24, fort["y"] - fort["half"] - 34, fort["x"] + fort["half"] + 24, fort["y"] + fort["half"] + 24))
    if town.get("tower"):
        blocks.append((town["tower"]["x"] - 30, town["tower"]["y"] - 30, town["tower"]["x"] + 30, town["tower"]["y"] + 30))
    for gx, gy in guns:
        blocks.append((gx - 45, gy - 45, gx + 45, gy + 45))
    px = town["pier"]
    blocks.append((min(px[0], px[2]) - 20, min(px[1], px[3]) - 20, max(px[0], px[2]) + 20, max(px[1], px[3]) + 20))

    def free(r):
        return not any(r[0] < b[2] and r[2] > b[0] and r[1] < b[3] and r[3] > b[1] for b in blocks)

    spots = []
    for ring in range(110, int(radius) - 30, 16):
        n = max(8, int(2 * math.pi * ring / 40))
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * (ring // 16 % 2)) / n
            spots.append((ring + 70 * ((k * 7 + ring * 3) % 11) / 11, centre[0] + math.cos(a) * ring, centre[1] + math.sin(a) * ring, (k * 31 + ring) % 3))
    spots.sort()
    fields = []
    for _, x, y, flip in spots:
        w, h = ((100, 60), (60, 100), (120, 66))[flip]
        rect = (x - w / 2, y - h / 2, x + w / 2, y + h / 2)
        pts = [(rect[0], rect[1]), (rect[2], rect[1]), (rect[0], rect[3]), (rect[2], rect[3]), (x, y), (x, rect[1]), (x, rect[3]), (rect[0], y), (rect[2], y)]
        if not all(ok_land(*p) for p in pts) or not free(rect):
            continue
        if any(rect[0] < f[0] + f[2] + 10 and rect[2] > f[0] - 10 and rect[1] < f[1] + f[3] + 10 and rect[3] > f[1] - 10 for f in fields):
            continue
        fields.append([round(rect[0]), round(rect[1]), w, h])
        if len(fields) >= want:
            break
    return fields


def make_villages(cfg, out, land, dist_sea, wx0, wy0, cell):
    """M3b 3f (your wish 29 Nov): small fishing villages on the islands of the sea: a few huts, a pier, a boat or two.
    Each entry of cfg["villages"] names an island and a side (n / s); the village stands at the middle of that coast."""
    mpp, (ox, oy) = cfg["metresPerPixel"], cfg["originPx"]
    made = []
    # 13c (your test 12 Dec): a village stands at least `villageMinPortM` from every port and `villageMinVillageM` from another village
    # (their rings must not overlap); when its first place is too near, the nearest coast point of the same island that fits is taken.
    ports_m = [((pp["px"][0] - ox) * mpp, (pp["px"][1] - oy) * mpp) for pp in cfg.get("ports", {}).values()] if isinstance(cfg.get("ports"), dict) else [((pp["px"][0] - ox) * mpp, (pp["px"][1] - oy) * mpp) for pp in cfg.get("ports", []) if "px" in pp]
    min_port, min_vil = cfg.get("villageMinPortM", 0), cfg.get("villageMinVillageM", 0)
    placed = []
    for v in cfg.get("villages", []):
        isl = next((o for o in out if o["name"] == v["island"]), None)
        if not isl:
            continue
        pts = isl["points"]
        xs = sorted(q["x"] for q in pts)
        mid = xs[len(xs) // 2]
        band = [q for q in pts if abs(q["x"] - mid) <= max(150, (xs[-1] - xs[0]) * 0.12)] or pts
        e = max(band, key=lambda q: q["y"]) if v.get("side") == "s" else min(band, key=lambda q: q["y"])
        if "atPx" in v:  # 3v: a village at a chosen place (the coast point of the island nearest to it)
            ax, ay = (v["atPx"][0] - ox) * mpp, (v["atPx"][1] - oy) * mpp
            e = min(pts, key=lambda q: (q["x"] - ax) ** 2 + (q["y"] - ay) ** 2)
        def clearance(q):
            return min([math.hypot(q["x"] - a, q["y"] - b) / min_port for a, b in ports_m] + [math.hypot(q["x"] - a, q["y"] - b) / min_vil for a, b in placed] + [1.0]) if (min_port and min_vil) else 1.0
        if min_port and clearance(e) < 1.0:
            fits = [q for q in pts if clearance(q) >= 1.0]
            pool = fits or [max(pts, key=clearance)]
            e0 = e
            e = min(pool, key=lambda q: (q["x"] - e0["x"]) ** 2 + (q["y"] - e0["y"]) ** 2)
            print(f"  village {v['name']}: moved {math.hypot(e['x'] - e0['x'], e['y'] - e0['y']):.0f} m ({'fits' if fits else 'best possible'})")
        placed.append((e["x"], e["y"]))
        tpx = [e["x"] / mpp + ox, e["y"] / mpp + oy]
        water = ~land
        wr, wc = nearest(water, int((e["y"] - wy0) / cell), int((e["x"] - wx0) / cell)) or (0, 0)
        p = {"name": f"{v['name']} village", "owner": "", "town": "small", "townPx": tpx}
        q = {"x": wx0 + (wc + 0.5) * cell, "y": wy0 + (wr + 0.5) * cell}
        town = make_town(cfg, p, q, land, dist_sea, wx0, wy0, cell)
        if len(town["houses"]) < 3:
            continue
        town["village"] = True
        town["houses"] = town["houses"][:8]
        made.append(town)
    return made


def export_map(cfg, land, ports, dist_land, dist_sea, wx0, wy0, cell, act, band, reef):
    mpp, (ox, oy) = cfg["metresPerPixel"], cfg["originPx"]
    tol = cfg.get("export", {}).get("simplifyM", 6)
    passes = cfg.get("export", {}).get("smoothPasses", 0)
    loops = trace_loops(land)
    polys = []
    for lp in loops:
        pts = [(wx0 + x * cell, wy0 + y * cell) for x, y in lp]
        if len(pts) < 4:
            continue
        pts = simplify_loop(chaikin(pts, passes), tol)
        a = area_of(pts)
        if a < 0:  # a hole (water inside land): the lakes were filled, so this should not happen
            print(f"  warning: hole of {-a / 1e6:.3f} km2 skipped")
            continue
        if a < 150:
            continue
        polys.append({"points": [(round(x), round(y)) for x, y in pts], "area": a})
    names = [(n["name"], (n["px"][0] - ox) * mpp, (n["px"][1] - oy) * mpp) for n in cfg.get("names", [])]
    rocks = [((b["ellipsePx"][0] - ox) * mpp, (b["ellipsePx"][1] - oy) * mpp, b["ellipsePx"][2] * mpp, b["ellipsePx"][3] * mpp, b["name"]) for b in cfg.get("reefs", [])]
    out = []
    used = set()
    for p in sorted(polys, key=lambda q: -q["area"]):
        pts = p["points"]
        km2 = p["area"] / 1e6
        cx = sum(q[0] for q in pts) / len(pts)
        cy = sum(q[1] for q in pts) / len(pts)
        name = None
        for nm, nx, ny in names:
            if nm not in used and inside_poly(nx, ny, pts):
                name = nm
                break
        if name is None:  # a name point just off the coast: take the piece whose outline is within 250 m
            for nm, nx, ny in names:
                if nm not in used and min(math.hypot(q[0] - nx, q[1] - ny) for q in pts) < 250:
                    name = nm
                    break
        kind = "big" if km2 > 2 else "medium" if km2 > 0.25 else "small"
        if name is None:
            for rx, ry, rrx, rry, rn in rocks:
                if ((cx - rx) / rrx) ** 2 + ((cy - ry) / rry) ** 2 <= 1.3 and km2 < 0.08:
                    name, kind = f"{rn} rock", "rock"
                    break
        if name is None:
            name = f"Islet {len(out) + 1}"
        used.add(name)
        out.append({"name": f"{name} {len([o for o in out if o['name'].startswith(name)]) + 1}" if name.endswith(" rock") else name, "kind": kind,
                    "areaKm2": round(km2, 3), "points": [{"x": x, "y": y} for x, y in pts]})
    out_ports = []
    rr, cc = np.mgrid[0:land.shape[0], 0:land.shape[1]]
    for p in ports:
        ar, ac = p["rc"]
        d = np.hypot((rr - ar), (cc - ac)) * cell
        # Review 28 Nov: every port has 3 shore guns (D40: 2-3; before, a straight coast left Santo Domingo with 1):
        # land 20 m from the water, 50-300 m from the anchorage, spread round it.
        sr, sc = town_shore(cfg, p, land, wx0, wy0, cell)  # keep the guns off the town's pier and flag
        cfg_ring = next((q for q in cfg["ports"] if q["name"] == p["name"]), {}).get("gunRingM")
        guns = []
        townd = np.hypot(rr - sr, cc - sc) * cell
        for max_town in (260, 1e9):  # 3aa (your note 2 Dec: guns too far from the port): within 260 m of the town if the shore allows it
            guns = []
            if cfg_ring:  # M3b 3f (your wish 29 Nov): guns round the safe-water circle, not hugging the anchorage
                cand = land & (dist_sea >= 2) & (d >= 120) & (d <= cfg_ring + 90) & (townd >= 40) & (townd <= max_town)
                order = np.argsort(np.abs(d[cand] - cfg_ring))
            else:
                cand = land & (dist_sea >= 2) & (d >= 50) & (d <= 300) & (townd >= 40) & (townd <= max_town)
                order = np.argsort(d[cand])
            crs, ccs = rr[cand][order], cc[cand][order]
            for spread in (0.7, 0.45, 0.25):
                for r, c in zip(crs.tolist(), ccs.tolist()):
                    if len(guns) == 3:
                        break
                    ang = math.atan2(r - ar, c - ac)
                    if all(abs(math.atan2(math.sin(ang - g[2]), math.cos(ang - g[2]))) > spread for g in guns):
                        guns.append((wx0 + (c + 0.5) * cell, wy0 + (r + 0.5) * cell, ang))
            if len(guns) == 3:
                break
        gp = next((q for q in cfg["ports"] if q["name"] == p["name"]), {}).get("gunsPx")
        if gp:  # M3c: guns set by hand (on the points of a harbour's mouth), each aimed away from the anchorage
            guns = []
            for gxy in gp:  # [x, y] aimed away from the anchorage, [x, y, 1] aimed AT it (3ac: guns across the harbour)
                wx_, wy_ = (gxy[0] - ox) * mpp, (gxy[1] - oy) * mpp
                lr_, lc_ = nearest(land & (dist_sea >= 2), int((wy_ - wy0) / cell), int((wx_ - wx0) / cell)) or (0, 0)
                wx_, wy_ = wx0 + (lc_ + 0.5) * cell, wy0 + (lr_ + 0.5) * cell  # 3ac: always on land, 20 m from the water
                sign = -1 if len(gxy) > 2 and gxy[2] else 1
                guns.append((wx_, wy_, math.atan2(sign * (wy_ - (wy0 + (ar + 0.5) * cell)), sign * (wx_ - (wx0 + (ac + 0.5) * cell)))))
        for gx, gy in next((q for q in cfg["ports"] if q["name"] == p["name"]), {}).get("extraGunsPx", []):  # 3z: one more gun, on a shore, aimed AT the harbour
            wx_, wy_ = (gx - ox) * mpp, (gy - oy) * mpp
            lr_, lc_ = nearest(land & (dist_sea >= 2), int((wy_ - wy0) / cell), int((wx_ - wx0) / cell)) or (0, 0)
            gx_, gy_ = wx0 + (lc_ + 0.5) * cell, wy0 + (lr_ + 0.5) * cell
            guns.append((gx_, gy_, math.atan2(wy0 + (ar + 0.5) * cell - gy_, wx0 + (ac + 0.5) * cell - gx_)))
        # the island the port belongs to: the nearest polygon vertex
        best, nearest_island = 1e18, None
        for o in out:
            for q in o["points"]:
                dd = (q["x"] - p["x"]) ** 2 + (q["y"] - p["y"]) ** 2
                if dd < best:
                    best, nearest_island = dd, o["name"]
        entry = {"name": p["name"], "owner": p["owner"], "x": p["x"], "y": p["y"], "island": nearest_island,
                 "guns": [{"x": round(g[0]), "y": round(g[1])} for g in guns]}
        cfg_port = next((q for q in cfg["ports"] if q["name"] == p["name"]), {})
        if cfg_port.get("haven"):  # 3w (D86): the pirate haven: a small round harbour (3y: with shore guns that fire at intruders and offenders)
            entry["haven"] = True
            entry["harbourR"] = cfg_port.get("harbourM", 100)
        if cfg_port.get("towM"):  # M3b 3c: a port in a bay: the harbour boats tow in a wider circle
            entry["towM"] = cfg_port["towM"]
        out_ports.append(entry)
    data = {
        "source": "tools/build_map.py (D48, D83); do not edit by hand",
        "metresPerPixel": mpp,
        "bounds": {"minX": round(act[0]), "minY": round(act[1]), "maxX": round(act[2]), "maxY": round(act[3])},
        "stormBandM": band,
        "start": cfg.get("export", {}).get("start", {"x": 0, "y": 0}),
        "islands": out,
        "ports": out_ports,
    }
    path = ROOT / "client" / "src" / "data" / "map.json"
    path.write_text(json.dumps(data, separators=(",", ":")))
    # the picture: contour loops of the land at growing depth from the shore (the game paints them as grass and hills)
    q_guns = {q["name"]: [(g["x"], g["y"]) for g in q["guns"]] for q in out_ports}
    towns = []
    for p, q in zip(ports, out_ports):
        fort = make_fort(q, land, wx0, wy0, cell) if (p.get("town") == "large" or p.get("fort")) else None
        tower = make_tower(q, land, wx0, wy0, cell, p.get("town"), fort)
        town = make_town(cfg, p, q, land, dist_sea, wx0, wy0, cell, fort, tower)
        if fort:
            if p.get("moat"):  # 3ab (your note 2 Dec: the haven guns behind a moat or a bastion): a water ditch round the fort wall
                fort["moat"] = True
            town["fort"] = fort
        if tower:
            town["tower"] = tower
        towns.append(town)
    towns += make_villages(cfg, out, land, dist_sea, wx0, wy0, cell)
    # 3z (your wish 2 Dec: the forest pressed on the towns, no fields): round every town the forest and the hills are cleared, and
    # the ports named in the config get fields of sugar cane inland of the town (rectangles, drawn by the game on the grass).
    clear = np.zeros(land.shape, dtype=bool)
    rr_, cc_ = np.mgrid[0:land.shape[0], 0:land.shape[1]]
    for t in towns:
        hs = t.get("houses", [])
        if not hs:
            continue
        mx = sum(h[0] for h in hs) / len(hs)
        my = sum(h[1] for h in hs) / len(hs)
        size = "village" if t.get("village") else t.get("size", "small")
        radius = {"large": 420, "medium": 320, "small": 160, "village": 90}.get(size, 160)
        cfg_p = next((q for q in cfg["ports"] if q["name"] == t.get("port")), {})
        radius = cfg_p.get("clearM", radius)
        clear |= np.hypot(wx0 + (cc_ + 0.5) * cell - mx, wy0 + (rr_ + 0.5) * cell - my) <= radius
        want = cfg_p.get("fields", 0)
        if want:
            t["fields"] = make_fields(t, (mx, my), radius, want, q_guns.get(t.get("port"), []), land, dist_sea, wx0, wy0, cell)
    layers = []
    for name, cells, tol_m in cfg.get("export", {}).get("layers", [["grass", 3, 8], ["trees", 8, 10], ["hills", 25, 14]]):
        loops2 = trace_loops(land & (dist_sea >= cells) & ~(clear if name != "grass" else np.zeros_like(clear)))
        flat = []
        for lp in loops2:
            pts = simplify_loop(chaikin([(wx0 + x * cell, wy0 + y * cell) for x, y in lp], passes), tol_m) if len(lp) >= 4 else []
            if len(pts) >= 3 and area_of(pts) > 400:
                flat.append([round(v) for q in pts for v in q])
        layers.append({"name": name, "depthM": round((cells - 0.5) * cell), "loops": flat})
    lights = []
    for lh in cfg.get("lighthouses", []):  # 3z: a lighthouse stands on the land cell nearest to its mock-up point, a little inland
        lx, ly = (lh["px"][0] - ox) * mpp, (lh["px"][1] - oy) * mpp
        lr_, lc_ = nearest(land & (dist_sea >= 2), int((ly - wy0) / cell), int((lx - wx0) / cell)) or (0, 0)
        lights.append({"name": lh["name"], "x": round(wx0 + (lc_ + 0.5) * cell), "y": round(wy0 + (lr_ + 0.5) * cell), "heightM": lh.get("heightM", 40)})
        print(f"  lighthouse {lh['name']} at ({lights[-1]['x']}, {lights[-1]['y']}) m")
    pic = {"source": "tools/build_map.py (D83); do not edit by hand", "layers": layers, "towns": towns, "lighthouses": lights}
    ppath = ROOT / "client" / "src" / "data" / "mapPicture.json"
    ppath.write_text(json.dumps(pic, separators=(",", ":")))
    # M3b 3i (your Solo test: a ship stopped at the pier was not mended, the anchorage lies 150-230 m off it): the sea end of
    # the pier is a second docking place of the port (`quay` in map.json).
    for t in towns:
        if t.get("village"):
            continue
        for q in data["ports"]:
            if q["name"] == t["port"]:
                pier = t["pier"]
                ends = [(pier[0], pier[1]), (pier[2], pier[3])]
                ex, ey = min(ends, key=lambda e: (e[0] - q["x"]) ** 2 + (e[1] - q["y"]) ** 2)
                q["quay"] = {"x": ex, "y": ey}
    path.write_text(json.dumps(data, separators=(",", ":")))
    print(f"picture: {[(l['name'], len(l['loops'])) for l in layers]}, {ppath.stat().st_size // 1024} kB")
    total = sum(len(o["points"]) for o in out)
    print(f"export: {len(out)} land pieces, {total} points, {path.stat().st_size // 1024} kB -> {path.relative_to(ROOT)}")
    for o in out[:40]:
        print(f"  {o['name']:28} {o['kind']:7} {o['areaKm2']:8.2f} km2 {len(o['points']):5} pts")
    for q in out_ports:
        print(f"  port {q['name']:14} on {q['island']}, guns {len(q['guns'])}")


def main() -> None:
    cfg = json.loads((MAPS / "caribbean.json").read_text(encoding="utf-8"))
    mpp = cfg["metresPerPixel"]
    ox, oy = cfg["originPx"]
    cell = cfg["fineCellM"]
    rng = np.random.default_rng(cfg["seed"])

    # 1. land of the mock-up, plus extra islands
    src = np.array(Image.open(MAPS / cfg["mask"]).convert("RGB")).astype(int)
    land0 = np.abs(src - np.array(cfg["landColour"])).sum(2) < 30
    h0, w0 = land0.shape
    yy, xx = np.mgrid[0:h0, 0:w0]
    same = lambda x, y: (x, y)  # noqa: E731
    for cp in cfg.get("compress", []):  # M3c: a long island is made shorter: a band of columns is cut out and the west part slides east
        cx0, cx1 = cp["cutPx"]
        cy0, cy1 = cp["rowsPx"]
        shift_y = cp.get("shiftYPx", 0)
        west = np.zeros_like(land0)
        west[cy0:cy1, :cx0] = land0[cy0:cy1, :cx0]
        land0[cy0:cy1, :cx1] = False
        land0 |= np.roll(np.roll(west, shift_y, 0), cx1 - cx0, 1)
        print(f"  compress {cp['name']}: cut {cx1 - cx0} px ({(cx1 - cx0) * mpp / 1000:.1f} km), west part slides {cx1 - cx0} px east, {shift_y} px south")
    for mv in cfg.get("moveLand", []):  # the game bends geography: islands moved closer
        x, y = mv["atPx"]
        part = flood(land0, (y, x))
        if not part.any():
            print(f"  WARNING move {mv['name']}: no land at {mv['atPx']}")
        land0 &= ~part
        k = mv.get("scale", 1.0)
        if k != 1.0:  # grow or shrink the island about its middle (nearest-pixel resampling)
            py, px_ = np.nonzero(part)
            mx, my = px_.mean(), py.mean()
            sx = np.clip(np.round(mx + (xx - mx) / k).astype(int), 0, w0 - 1)
            sy = np.clip(np.round(my + (yy - my) / k).astype(int), 0, h0 - 1)
            part = part[sy, sx] & (abs(xx - mx) < 0.7 * w0) & (abs(yy - my) < 0.7 * h0)
        land0 |= np.roll(np.roll(part, mv["byPx"][1], 0), mv["byPx"][0], 1)
    for e in cfg.get("addLand", []):
        land0 |= shape_mask(land0.shape, e, same)
    for e in cfg.get("cutWater", []):
        land0 &= ~shape_mask(land0.shape, e, same)
    for e in cfg.get("afterCut", []):  # islands inside a cut gulf
        land0 |= shape_mask(land0.shape, e, same)

    # 2. closed water becomes land (flood from the open ocean in the top right corner)
    ocean = flood(~land0, (5, w0 - 5))
    lakes = (~land0) & (~ocean)
    land0 |= lakes
    print(f"mock-up: {land0.mean() * 100:.1f}% land, {int(lakes.sum())} lake pixels filled")

    # 3. the finer grid over the open area and a margin round it
    ax0, ay0, ax1, ay1 = cfg["active"]["px"]
    act = ((ax0 - ox) * mpp, (ay0 - oy) * mpp, (ax1 - ox) * mpp, (ay1 - oy) * mpp)  # world metres
    m = cfg["pictureMarginM"]
    wx0, wy0 = act[0] - m, act[1] - m
    cols = int((act[2] - act[0] + 2 * m) / cell)
    rows = int((act[3] - act[1] + 2 * m) / cell)
    print(f"open area {(act[2] - act[0]) / 1000:.1f} x {(act[3] - act[1]) / 1000:.1f} km; fine grid {cols} x {rows} cells of {cell} m")

    field = box_blur(land0.astype(float), 1)  # round the mock-up's sharp corners a little
    shape = (rows, cols)
    coast = cfg["coast"]
    cape = coast["capeM"] / mpp  # mock-up pixels
    bay = coast["bayM"] / mpp
    ref_cols = int(cfg.get("noiseRefCols", 0))  # E1-4: the width (cells) the noise was first made for
    extra = np.random.default_rng([cfg["seed"], 4242])
    noise_ = lambda c: noise(rng, shape, c / cell, ref_cols, extra)  # noqa: E731
    dx = noise_(500) * cape + noise_(180) * bay
    dy = noise_(500) * cape + noise_(180) * bay
    rr, cc = np.mgrid[0:rows, 0:cols].astype(float)
    px = ox + (wx0 + (cc + 0.5) * cell) / mpp - 0.5
    py = oy + (wy0 + (rr + 0.5) * cell) / mpp - 0.5
    value = bilinear(field, px + dx, py + dy)
    rag = coast["raggedShare"]
    ragged = noise_(40) * rag + noise_(15) * rag * 0.5
    land = value > 0.5 + ragged
    land = grow(~grow(~land))  # open by one cell: drops specks of land the noise made

    # fine details drawn after the noise, so thin things (a spit, a harbour) stay as drawn
    def to_cell(x: float, y: float) -> tuple[float, float]:
        return (((x - ox) * mpp - wx0) / cell, ((y - oy) * mpp - wy0) / cell)

    for d in cfg.get("detail", []):
        part = shape_mask(shape, d, to_cell)
        if d.get("cut"):
            land &= ~part
        else:
            land |= part

    # reefs: rocks awash scattered over a bank; ships cannot cross a rock, the gaps are open
    reef = np.zeros(shape, bool)
    rr_, cc_ = np.mgrid[0:rows, 0:cols]
    for b in cfg.get("reefs", []):
        cx, cy, rx, ry = b["ellipsePx"]
        gap = b.get("minGapM", 0) / cell  # review 28 Nov: room between rocks, so a frigate (84 m) is never boxed in
        placed = []
        for _ in range(b["rocks"]):
            for _try in range(200):
                while True:
                    u, v = rng.uniform(-1, 1, 2)
                    if u * u + v * v <= 1:
                        break
                c0, r0 = to_cell(cx + u * rx, cy + v * ry)
                rad = rng.uniform(*b["rockM"]) / 2 / cell
                if all(math.hypot(c0 - pc, r0 - pr) >= rad + prad + gap for pc, pr, prad in placed):
                    break
            else:
                continue  # no room left on this bank
            placed.append((c0, r0, rad))
            stretch = rng.uniform(0.5, 1.0)
            turn = rng.uniform(0, math.pi)
            du, dv = cc_ - c0, rr_ - r0
            a = (du * math.cos(turn) + dv * math.sin(turn)) / rad
            bb = (-du * math.sin(turn) + dv * math.cos(turn)) / (rad * stretch)
            reef |= a * a + bb * bb <= 1 + 0.35 * ragged
        print(f"  reef {b['name']}: {len(placed)} rocks")
    land |= reef
    centre = (int((0 - wy0) / cell), int((0 - wx0) / cell))
    seed_rc = nearest(~land, *centre)
    sea = flood(~land, seed_rc)
    land = ~sea  # every water cell not joined to the open sea is land now

    # M3b 3c (arena seeds 4242 / 31337: frigates and fluyts ground again and again in the 60 m cove under the hook of
    # Hispaniola at Tortuga, where a chase takes them): a cove narrower than closeCovesM is filled (a closing of the
    # land by closeCovesM / 2). Nothing within 120 m of a port's dot is touched.
    close_m = cfg.get("export", {}).get("closeCovesM", 0)
    if close_m > 0:
        k = max(1, int(round(close_m / 2 / cell)))
        grown = land.copy()
        for i in range(k):
            grown = grow(grown, diagonal=i % 2 == 0)
        closed = grown.copy()
        for i in range(k):
            closed = ~grow(~closed, diagonal=i % 2 == 0)
        filled = closed & ~land
        for q in cfg["ports"]:
            pr, pcl = int(((q["px"][1] - oy) * mpp - wy0) / cell), int(((q["px"][0] - ox) * mpp - wx0) / cell)
            filled &= (rr - pr) ** 2 + (cc - pcl) ** 2 > (120 / cell) ** 2
        print(f"  coves closed: {filled.sum() * cell * cell / 1e4:.1f} ha")
        land = land | filled
        sea = flood(~land, nearest(~land, *centre))
        land = ~sea

    # where the open area and its storm band are, in grid cells
    band = cfg["active"]["stormBandM"]
    xw = wx0 + (cc + 0.5) * cell
    yw = wy0 + (rr + 0.5) * cell
    inside = (xw >= act[0]) & (xw <= act[2]) & (yw >= act[1]) & (yw <= act[3])
    edge = np.minimum.reduce([xw - act[0], act[2] - xw, yw - act[1], act[3] - yw])
    storm = inside & (edge < band)
    open_area = inside & ~storm

    # M3b 3c (headless seed 777: a frigate and a fluyt lay for 14 minutes in the 50 m strip between the north coast of
    # Cuba and the storm band): a passage between a coast and the band is closed when its width (the distance to the
    # coast plus the distance to the band's inner edge) is under bandGapM: the coast runs on into the band.
    # The rocks of a bank are not coast.
    gap = cfg.get("export", {}).get("bandGapM", 0)
    if gap > 0:
        most = int(math.ceil(gap / cell)) + 1
        to_coast = distance_from(land & ~reef, most) * cell
        to_band = edge - band
        sliver = open_area & ~land & (to_coast + to_band < gap)
        print(f"  band strips closed: {sliver.sum() * cell * cell / 1e6:.2f} km2")
        land = land | sliver
        sea = flood(~land, nearest(~land, *centre))
        land = ~sea
        open_area = inside & ~storm

    dist_land = distance_from(land, 60)  # cells from land, up to 600 m
    dist_sea = distance_from(~land, 60)

    sea_open = open_area & ~land
    print(f"open sea {sea_open.sum() * cell * cell / 1e6:.1f} km2 (land in the open area {(open_area & land).sum() * cell * cell / 1e6:.1f} km2)")

    # 4. ports
    pc = cfg["port"]
    anchor_cells = int(math.ceil(pc["anchorClearM"] / cell))
    open_cells = int(math.ceil(pc["openClearM"] / cell))
    roomy = sea_open & (dist_land >= open_cells)
    main_sea = flood(roomy, nearest(roomy, *centre))
    ports = []
    for p in cfg["ports"]:
        hx = (p["px"][0] - ox) * mpp
        hy = (p["px"][1] - oy) * mpp
        hr, hc = int((hy - wy0) / cell), int((hx - wx0) / cell)
        own = int(math.ceil(p.get("anchorClearM", pc["anchorClearM"]) / cell))  # a port may ask for its own room
        ok = sea_open & (dist_land >= own)
        ar, ac = nearest(ok, hr, hc)
        axm, aym = wx0 + (ac + 0.5) * cell, wy0 + (ar + 0.5) * cell
        moved = math.hypot(axm - hx, aym - hy)
        # pocket: safe water not joined to the anchorage inside the circle
        rad = pc["safeWaterM"] / cell
        disc = (rr - ar) ** 2 + (cc - ac) ** 2 <= rad * rad
        water_in = disc & ~land
        joined = flood(water_in, (ar, ac))
        pocket = (water_in & ~joined).sum() / max(1, water_in.sum())
        reaches = bool(main_sea[ar, ac]) or bool((flood(roomy, (ar, ac)) & main_sea).any())
        # the island under the mock-up dot (nearest land)
        lr, lc = nearest(land, hr, hc)
        island = flood(land, (lr, lc))
        island_size = island.sum() * cell * cell / 1e6
        round_ok = None
        if not (island & ~open_area).any():  # the whole island lies in the open area
            d_isl = distance_from(island, 40)
            ring = roomy & (d_isl >= open_cells) & (d_isl < 40)
            start = nearest(ring, lr, lc)
            got = flood(ring, start)
            near_ring = ring & (d_isl < 25)
            round_ok = bool((got & near_ring).sum() >= 0.98 * near_ring.sum())
        ports.append({**p, "x": round(axm), "y": round(aym), "moved": round(moved), "pocket": pocket, "sea": reaches,
                      "island_km2": island_size, "round": round_ok, "rc": (ar, ac)})
        print(f"  {p['name']:14} {p['owner']:8} anchorage ({axm:7.0f}, {aym:7.0f}) m, {moved:4.0f} m from the dot; "
              f"pocket {pocket * 100:4.1f}%, open sea {'yes' if reaches else 'NO'}, island {island_size:5.1f} km2, "
              f"sail round {'-' if round_ok is None else ('yes' if round_ok else 'NO')}")

    # 4b. export: coast polygons, ports, bounds -> client/src/data/map.json
    export_map(cfg, land & inside, ports, dist_land, dist_sea, wx0, wy0, cell, act, band, reef)

    # 5a. the preview of the open area (1 pixel = one grid cell)
    t_sea = np.clip(dist_land / 40, 0, 1)[..., None]
    col = SHALLOW * (1 - np.clip(dist_land / 8, 0, 1))[..., None] + (SEA * (1 - t_sea) + DEEP * t_sea) * np.clip(dist_land / 8, 0, 1)[..., None]
    t_land = np.clip((dist_sea - 2) / 40, 0, 1)[..., None]
    land_col = np.where((dist_sea <= 2)[..., None], SAND, GRASS * (1 - t_land) + HILL * t_land)
    col = np.where(land[..., None], land_col, col)
    shoal = (~land) & (distance_from(reef, 9) < 9)
    col = np.where(shoal[..., None], col * 0.55 + np.array((120, 190, 200)) * 0.45, col)
    surf = shoal & (distance_from(reef, 2) < 2) & (noise(rng, shape, 3) > 0.1)
    col = np.where(surf[..., None], np.array((235, 245, 245), float), col)
    col = np.where(reef[..., None], np.array((150, 140, 120), float), col)
    shade = 0.92 + 0.08 * noise(rng, shape, 30 / cell)[..., None]
    col = col * np.where(land[..., None], shade, 1.0)
    # storm band: darker, grey-blue, diagonal streaks; closed area: greyed
    streak = ((cc + rr) % 14 < 3)[..., None]
    storm_col = col * 0.45 + np.array((90, 100, 115)) * 0.55
    storm_col = np.where(streak, storm_col * 1.25, storm_col)
    col = np.where(storm[..., None], storm_col, col)
    grey = col.mean(2, keepdims=True)
    col = np.where((~inside)[..., None], grey * 0.55 + 40, col)
    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8))
    pen = ImageDraw.Draw(img)
    font = ImageFont.load_default(size=13)
    small = ImageFont.load_default(size=11)
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    po = ImageDraw.Draw(ov)
    for k in range(int(math.ceil(wx0 / 1000)), int((wx0 + cols * cell) / 1000) + 1):
        x = (k * 1000 - wx0) / cell
        po.line([(x, 0), (x, rows)], fill=(255, 255, 255, 35))
    for k in range(int(math.ceil(wy0 / 1000)), int((wy0 + rows * cell) / 1000) + 1):
        y = (k * 1000 - wy0) / cell
        po.line([(0, y), (cols, y)], fill=(255, 255, 255, 35))
    for p in ports:
        ar, ac = p["rc"]
        rad = pc["safeWaterM"] / cell
        a, b = OWNER[p["owner"]]
        po.ellipse([ac - rad, ar - rad, ac + rad, ar + rad], outline=(120, 255, 140, 200), width=2)
        po.ellipse([ac - 3, ar - 3, ac + 3, ar + 3], fill=(255, 255, 255, 255), outline=(0, 0, 0, 255))
    img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
    pen = ImageDraw.Draw(img)
    for p in ports:
        ar, ac = p["rc"]
        a, b = OWNER[p["owner"]]
        fx, fy = ac + 8, ar - 26
        pen.line([(ac + 7, ar - 2), (ac + 7, ar - 26)], fill=(40, 30, 20), width=2)
        pen.rectangle([fx, fy, fx + 21, fy + 13], fill=a, outline=(20, 20, 20))
        if p["owner"] == "england":
            pen.rectangle([fx + 9, fy, fx + 12, fy + 13], fill=b)
            pen.rectangle([fx, fy + 5, fx + 21, fy + 8], fill=b)
        elif p["owner"] == "spain":
            pen.rectangle([fx, fy + 4, fx + 21, fy + 9], fill=b)
        else:
            pen.rectangle([fx, fy, fx + 7, fy + 13], fill=b)
        label = f"{p['name']}"
        pen.text((fx + 26, fy - 1), label, fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    # scale bar and title
    bx, by = 20, rows - 30
    pen.rectangle([bx, by, bx + 1000 / cell, by + 6], fill=(255, 255, 255), outline=(0, 0, 0))
    pen.text((bx, by - 16), "1 km", fill=(255, 255, 255), font=small, stroke_width=2, stroke_fill=(0, 0, 0))
    pen.text((20, 14), f"{cfg['active']['name']}: open area {(act[2] - act[0]) / 1000:.1f} x {(act[3] - act[1]) / 1000:.1f} km, "
             f"{mpp} m per mock-up pixel; storm band {band} m; green rings = safe water {pc['safeWaterM']} m",
             fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    ART.mkdir(parents=True, exist_ok=True)
    img.save(ART / "map-preview.png")

    # 5b. overview of the whole mock-up
    over = Image.fromarray(np.where(land0[..., None], (194, 168, 120), (28, 78, 102)).astype(np.uint8))
    op = ImageDraw.Draw(over)
    op.rectangle([ax0, ay0, ax1, ay1], outline=(255, 255, 255), width=4)
    bpx = band / mpp
    op.rectangle([ax0 + bpx, ay0 + bpx, ax1 - bpx, ay1 - bpx], outline=(150, 160, 180), width=2)
    for p in cfg["ports"]:
        x, y = p["px"]
        op.ellipse([x - 7, y - 7, x + 7, y + 7], fill=OWNER[p["owner"]][1], outline=(0, 0, 0))
    over = over.resize((w0 // 2, h0 // 2), Image.LANCZOS)
    ImageDraw.Draw(over).text((10, 8), "whole mock-up; white = open area (Windward Passage), the rest closed for now",
                              fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    over.save(ART / "map-overview.png")
    print("written docs/art/map-preview.png, docs/art/map-overview.png")


if __name__ == "__main__":
    main()
