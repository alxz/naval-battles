"""LS-7: the pictures of the Flying Dutchman, made from the frigate sheets (same hull, same 32 directions, same frame size).

  uv run --with numpy --with pillow tools/make_dutchman.py

Reads  client/public/assets/ships/frigate_enemy_32_{1x,2x}.png  and  frigate_sails_32_{1x,2x}.png
Writes client/public/assets/ships/dutchman_32_{1x,2x}.png

What changes: the hull is black with a cold green rim light, the sails are the frigate's cloth torn to rags and black like the hull (holes, a
thin ghostly light along the tears), no shadow on the water (a ghost casts none), and a faint
green halo round the whole silhouette. Deterministic: the same input gives the same bytes (seeded by the frame number).
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "client" / "public" / "assets" / "ships"
FRAME = {1: 136, 2: 272}
COLS = 8
DIRS = 32

HULL_DARK = np.array([10, 14, 18], dtype=np.float32)
HULL_LIGHT = np.array([58, 72, 78], dtype=np.float32)
RIM = np.array([96, 235, 190], dtype=np.float32)
SAIL_DARK = np.array([8, 11, 14], dtype=np.float32)
SAIL_LIGHT = np.array([44, 56, 60], dtype=np.float32)
HALO = np.array([80, 230, 180], dtype=np.float32)


def blobs(rng: np.random.RandomState, h: int, w: int, cell: int, keep: float) -> np.ndarray:
    """A mask of ragged blocks: random cells (the share `keep` stays), blown up to the frame."""
    gh, gw = h // cell + 2, w // cell + 2
    a = rng.rand(gh, gw) < keep
    return np.kron(a, np.ones((cell, cell), dtype=bool))[:h, :w]


def dilate(mask: np.ndarray, r: int) -> np.ndarray:
    out = mask.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out |= np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
    return out


def ghost_frame(hull: np.ndarray, sails: np.ndarray, seed: int, k: int) -> np.ndarray:
    """hull: RGBA of the frigate with its sails; sails: RGBA of the cloth alone. Returns the Dutchman's RGBA frame."""
    h, w, _ = hull.shape
    rng = np.random.RandomState(seed)
    solid = hull[..., 3] >= 250  # the water shadow is half see-through: a ghost has none
    cloth = (sails[..., 3] >= 128) & solid
    body = solid & ~cloth
    lum = (hull[..., :3].astype(np.float32).sum(axis=2) / (3 * 255.0))
    lum = np.clip((lum - 0.25) / 0.6, 0, 1)[..., None]
    out = np.zeros((h, w, 4), dtype=np.float32)
    # the hull: black, a little lighter where the picture is light
    hull_rgb = HULL_DARK + (HULL_LIGHT - HULL_DARK) * lum
    out[body, :3] = hull_rgb[body]
    out[body, 3] = 255
    # the cloth, torn: holes everywhere, and the ragged lower tatters (more holes the farther from the mast line)
    keep = blobs(rng, h, w, 3 * k, 0.66)
    keep &= blobs(rng, h, w, 2 * k, 0.88)
    rags = cloth & keep
    sail_rgb = SAIL_DARK + (SAIL_LIGHT - SAIL_DARK) * lum
    out[rags, :3] = sail_rgb[rags]
    out[rags, 3] = 235
    # a thin ghostly light along the torn edges of the black cloth
    cloth_px = out[..., 3] > 0
    rag_edge = np.zeros_like(rags)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        rag_edge |= rags & ~np.roll(np.roll(rags, dy * k, axis=0), dx * k, axis=1)
    out[rag_edge, :3] = RIM * 0.55 + out[rag_edge, :3] * 0.45
    del cloth_px
    alpha_solid = out[..., 3] > 0
    # the rim light on the hull's edge (a pixel of hull with water beside it)
    edge = np.zeros_like(alpha_solid)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        edge |= alpha_solid & ~np.roll(np.roll(alpha_solid, dy * k, axis=0), dx * k, axis=1)
    rim = edge & body
    out[rim, :3] = RIM * 0.85 + out[rim, :3] * 0.15
    out[rim, 3] = 255
    # the halo: three soft rings round the silhouette
    for ring, a in ((3 * k, 26), (2 * k, 48), (1 * k, 90)):
        ring_mask = dilate(alpha_solid, ring) & ~alpha_solid & (out[..., 3] < a)
        out[ring_mask, :3] = HALO
        out[ring_mask, 3] = a
    return np.clip(out, 0, 255).astype(np.uint8)


def build(detail: int) -> Image.Image:
    fs = FRAME[detail]
    hull_sheet = np.array(Image.open(ROOT / f"frigate_enemy_{DIRS}_{detail}x.png").convert("RGBA"))
    sail_sheet = np.array(Image.open(ROOT / f"frigate_sails_{DIRS}_{detail}x.png").convert("RGBA"))
    out = np.zeros_like(hull_sheet)
    for i in range(DIRS):
        r, c = divmod(i, COLS)
        sl = (slice(r * fs, (r + 1) * fs), slice(c * fs, (c + 1) * fs))
        out[sl] = ghost_frame(hull_sheet[sl], sail_sheet[sl], 1000 + i, detail)
    return Image.fromarray(out, "RGBA")


if __name__ == "__main__":
    for d in (1, 2):
        img = build(d)
        path = ROOT / f"dutchman_{DIRS}_{d}x.png"
        img.save(path)
        print("wrote", path, img.size)
