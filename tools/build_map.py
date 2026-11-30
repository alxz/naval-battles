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
OWNER = {"spain": ((200, 30, 30), (240, 200, 40)), "england": ((255, 255, 255), (200, 20, 30)), "france": ((245, 245, 245), (40, 70, 170))}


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


def noise(rng: np.random.Generator, shape: tuple[int, int], cell: float) -> np.ndarray:
    """Smooth value noise in -1..1, one random value every `cell` grid cells."""
    gh = int(shape[0] / cell) + 3
    gw = int(shape[1] / cell) + 3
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
    "large": (125, 46),
    "medium": (90, 28),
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
    n = math.hypot(dx, dy) or 1.0
    dx, dy = dx / n, dy / n  # inland
    cx, cy = sx + dx * radius * 0.7, sy + dy * radius * 0.7

    def land_at(x, y, need=1):
        r, c = int((y - wy0) / cell), int((x - wx0) / cell)
        return 0 <= r < land.shape[0] and 0 <= c < land.shape[1] and bool(land[r, c]) and dist_sea[r, c] >= need

    houses = []
    spots = []
    step = 13
    # M3b 3e (your test 29 Nov: the port buildings are a blob of cubes inland): the houses hug the shore, in rows along
    # the harbour: the best spots are near the town's shore point and near the water.
    reach = int(radius * 1.5)
    for gy in range(-reach, reach + 1, step):
        for gx in range(-reach, reach + 1, step):
            x = sx + gx + rng.uniform(-3, 3)
            y = sy + gy + rng.uniform(-3, 3)
            dd = math.hypot(x - sx, y - sy)
            if dd > reach or not land_at(x, y):
                continue
            inland = dist_sea[int((y - wy0) / cell), int((x - wx0) / cell)] * cell
            spots.append((0.6 * dd + 1.1 * inland + rng.uniform(0, 20), x, y))
    spots.sort()
    church = size != "small"
    gunspots = [(g["x"], g["y"]) for g in q.get("guns", [])]
    # M3b 3h (your test 29 Nov): buildings are drawn from above with a little side, so the ground "behind" them (north) is
    # only a few metres: a house 5, a noble house 8, the hall 10, the church 12.
    UP = {"house": 5, "noble": 8, "hall": 10, "church": 12}

    def fits(x, y, w, h, kind):
        corners = [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x - w / 2, y + h / 2), (x + w / 2, y + h / 2)]
        if not land_at(x, y) or not all(land_at(cx_, cy_, 1) for cx_, cy_ in corners):
            return False
        if any(math.hypot(x - gx, y - gy) < 17 + max(w, h) / 2 for gx, gy in gunspots):
            return False  # M3b 3g: no house on or under a gun emplacement (earth bank 12 m)
        if tower and math.hypot(x - tower["x"], y - tower["y"]) < 10 + max(w, h) / 2:
            return False
        if fort and abs(x - fort["x"]) < fort["half"] + 12 + w / 2 and abs(y - fort["y"]) < fort["half"] + 12 + h / 2:
            return False  # M3b 3f: the fort and its glacis are clear of houses
        up = UP[kind]
        return not any(abs(x - hx) * 2 < w + hw + 3 and (y - h / 2 - up < hy + hh / 2 + 1 and hy - hh / 2 - UP[hk] < y + h / 2 + 1)
                       for hx, hy, hw, hh, hk, _ in houses)

    if size == "large":
        # M3b 3h (your wish 29 Nov): a town hall in a large port, with the houses of the nobility round it, on the square
        # that stands a little inland of the shore point.
        near = sorted(spots, key=lambda t: math.hypot(t[1] - cx, t[2] - cy))
        for _, x, y in near:
            if fits(x, y, 18, 13, "hall"):
                houses.append((x, y, 18, 13, "hall", int(rng.integers(0, 4))))
                break
        if houses:
            hx, hy = houses[0][0], houses[0][1]
            ring = sorted(spots, key=lambda t: abs(math.hypot(t[1] - hx, t[2] - hy) - 30))
            for _, x, y in ring:
                if len(houses) >= 5:
                    break
                if fits(x, y, 12, 14, "noble"):
                    houses.append((x, y, 12, 14, "noble", int(rng.integers(0, 4))))
    for _, x, y in spots:
        if len(houses) >= most:
            break
        is_church = church and len(houses) >= 3  # the church stands a little back from the shore
        w, h = (12, 18) if is_church else (int(rng.integers(6, 12)), int(rng.integers(6, 11)))
        kind = "church" if is_church else "house"
        if not fits(x, y, w, h, kind):
            continue
        houses.append((x, y, w, h, kind, int(rng.integers(0, 4))))
        if is_church:
            church = False
    if size == "large" and houses and houses[0][4] == "hall":
        cx, cy = houses[0][0], houses[0][1] + houses[0][3] / 2 + 6  # the square lies in front of the hall
    elif houses:  # the town square: the middle of the houses
        cx = sum(h[0] for h in houses) / len(houses)
        cy = sum(h[1] for h in houses) / len(houses)
    # the pier: from the shore 24 m out towards the anchorage, while there is water under it
    pier_len = 24
    px0, py0 = sx - dx * 3, sy - dy * 3
    px1, py1 = sx - dx * pier_len, sy - dy * pier_len
    flag_x, flag_y = sx + dx * 9, sy + dy * 9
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
        "road": [round(sx), round(sy), round(cx), round(cy)],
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
    n = math.hypot(dx, dy) or 1.0
    tx, ty = g["x"] + dx / n * 16, g["y"] + dy / n * 16
    r, c = int((ty - wy0) / cell), int((tx - wx0) / cell)
    if not (0 <= r < land.shape[0] and 0 <= c < land.shape[1] and land[r, c]):
        return None
    if fort and abs(tx - fort["x"]) < fort["half"] + 12 and abs(ty - fort["y"]) < fort["half"] + 12:
        return None
    return {"x": round(tx), "y": round(ty)}


def make_villages(cfg, out, land, dist_sea, wx0, wy0, cell):
    """M3b 3f (your wish 29 Nov): small fishing villages on the islands of the sea: a few huts, a pier, a boat or two.
    Each entry of cfg["villages"] names an island and a side (n / s); the village stands at the middle of that coast."""
    mpp, (ox, oy) = cfg["metresPerPixel"], cfg["originPx"]
    made = []
    for v in cfg.get("villages", []):
        isl = next((o for o in out if o["name"] == v["island"]), None)
        if not isl:
            continue
        pts = isl["points"]
        xs = sorted(q["x"] for q in pts)
        mid = xs[len(xs) // 2]
        band = [q for q in pts if abs(q["x"] - mid) <= max(150, (xs[-1] - xs[0]) * 0.12)] or pts
        e = max(band, key=lambda q: q["y"]) if v["side"] == "s" else min(band, key=lambda q: q["y"])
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
        if cfg_ring:  # M3b 3f (your wish 29 Nov): guns round the safe-water circle, not hugging the anchorage
            cand = land & (dist_sea >= 2) & (d >= 120) & (d <= cfg_ring + 90) & (np.hypot(rr - sr, cc - sc) * cell >= 40)
            order = np.argsort(np.abs(d[cand] - cfg_ring))
        else:
            cand = land & (dist_sea >= 2) & (d >= 50) & (d <= 300) & (np.hypot(rr - sr, cc - sc) * cell >= 40)
            order = np.argsort(d[cand])
        crs, ccs = rr[cand][order], cc[cand][order]
        guns = []
        for spread in (0.7, 0.45, 0.25):
            for r, c in zip(crs.tolist(), ccs.tolist()):
                if len(guns) == 3:
                    break
                ang = math.atan2(r - ar, c - ac)
                if all(abs(math.atan2(math.sin(ang - g[2]), math.cos(ang - g[2]))) > spread for g in guns):
                    guns.append((wx0 + (c + 0.5) * cell, wy0 + (r + 0.5) * cell, ang))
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
    layers = []
    for name, cells, tol_m in cfg.get("export", {}).get("layers", [["grass", 3, 8], ["trees", 8, 10], ["hills", 25, 14]]):
        loops2 = trace_loops(land & (dist_sea >= cells))
        flat = []
        for lp in loops2:
            pts = simplify_loop(chaikin([(wx0 + x * cell, wy0 + y * cell) for x, y in lp], passes), tol_m) if len(lp) >= 4 else []
            if len(pts) >= 3 and area_of(pts) > 400:
                flat.append([round(v) for q in pts for v in q])
        layers.append({"name": name, "depthM": round((cells - 0.5) * cell), "loops": flat})
    towns = []
    for p, q in zip(ports, out_ports):
        fort = make_fort(q, land, wx0, wy0, cell) if p.get("town") == "large" else None
        tower = make_tower(q, land, wx0, wy0, cell, p.get("town"), fort)
        town = make_town(cfg, p, q, land, dist_sea, wx0, wy0, cell, fort, tower)
        if fort:
            town["fort"] = fort
        if tower:
            town["tower"] = tower
        towns.append(town)
    towns += make_villages(cfg, out, land, dist_sea, wx0, wy0, cell)
    pic = {"source": "tools/build_map.py (D83); do not edit by hand", "layers": layers, "towns": towns}
    ppath = ROOT / "client" / "src" / "data" / "mapPicture.json"
    ppath.write_text(json.dumps(pic, separators=(",", ":")))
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
    dx = noise(rng, shape, 500 / cell) * cape + noise(rng, shape, 180 / cell) * bay
    dy = noise(rng, shape, 500 / cell) * cape + noise(rng, shape, 180 / cell) * bay
    rr, cc = np.mgrid[0:rows, 0:cols].astype(float)
    px = ox + (wx0 + (cc + 0.5) * cell) / mpp - 0.5
    py = oy + (wy0 + (rr + 0.5) * cell) / mpp - 0.5
    value = bilinear(field, px + dx, py + dy)
    rag = coast["raggedShare"]
    ragged = noise(rng, shape, 40 / cell) * rag + noise(rng, shape, 15 / cell) * rag * 0.5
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
