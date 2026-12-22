"""Title screen art for the game (step TS-1).

Run:  uv run --with numpy --with pillow tools/make_title.py
Writes client/public/assets/title/*.png and client/src/data/titleArt.json (sizes the scene reads).
Everything is drawn by code (title_art.py, faces.py, loading_art.py); no downloaded art.
Text on the scrolls and the title is NOT baked: the game draws it live with the pixel font.
"""
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import loading_art as la
import title_art as ta


def hexc(c):
    return "#%02x%02x%02x" % tuple(c[:3])


def sheet_of(frames):
    w, h = frames[0].size
    s = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.paste(f, (i * w, 0))
    return s, w, h


def variant(key, bw, bh, wide, ship_h, ghost_w, scroll_scale, out):
    bg, hz = la.scene(bw, bh, 1650, wide, hero_on=False, sun_x=0.68 if wide else 0.70, ghost_x=0.5)
    bg.save(out / f"bg-{key}.png")
    ship = ta.ship_3q(ship_h)
    ghost = ta.dutchman(ghost_w)
    # ship: bow toward the middle when it stands on the left
    sframes, _ = ta.wave_frames(ship.transpose(Image.FLIP_LEFT_RIGHT), True)
    sheet, sw, sh = sheet_of(sframes)
    sheet.save(out / f"ship-{key}.png")
    meta = {"bgW": bw, "bgH": bh, "horizon": hz, "top": hexc(bg.getpixel((2, 0))), "bottom": hexc(bg.getpixel((2, bh - 1)))}
    meta["ship"] = {"frameW": sw, "frameH": sh, "frames": len(sframes), "dy": bh and int(bh * 0.17) - int(ship.height * 0.93) - 14 + int(bh * 0.045)}
    # ghost: sheets for both directions (bow left, bow right)
    gl, _ = ta.wave_frames(ghost.transpose(Image.FLIP_LEFT_RIGHT), False, foam_col=(0x70, 0xE8, 0xB0), amp=2, period=7)
    gr, _ = ta.wave_frames(ghost, True, foam_col=(0x70, 0xE8, 0xB0), amp=2, period=7)
    ls, gw, gh = sheet_of(gl)
    rs, _, _ = sheet_of(gr)
    ls.save(out / f"ghost-left-{key}.png")
    rs.save(out / f"ghost-right-{key}.png")
    meta["ghost"] = {"frameW": gw, "frameH": gh, "frames": len(gl), "dy": 5 - int(ghost.height * 0.92) - 14}
    # scrolls (no text; the game writes it)
    for kind in ("pirate", "officer"):
        sc = ta.shadowed(ta.scroll(kind))
        if scroll_scale != 1.0:
            sc = sc.resize((round(sc.width * scroll_scale), round(sc.height * scroll_scale)), Image.NEAREST)
        sc.save(out / f"scroll-{kind}-{key}.png")
    meta["scroll"] = {"w": sc.width, "h": sc.height, "scale": scroll_scale}
    return meta


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "client/public/assets/title")
    data = Path(sys.argv[2] if len(sys.argv) > 2 else "client/src/data/titleArt.json")
    root.mkdir(parents=True, exist_ok=True)
    art = {
        "pc": variant("pc", 1024, 400, True, 192, 120, 1.0, root),
        "phone": variant("phone", 720, 240, False, 130, 90, 0.6, root),
        # motion: frames per second of the waves, the Dutchman's speed (px/s) and the time of one turn (s)
        "motion": {"fps": 6, "ghostSpeed": 7, "ghostTurnS": 2.4},
    }
    data.write_text(json.dumps(art, indent=2) + "\n")
    print("written", root, data)


if __name__ == "__main__":
    main()
