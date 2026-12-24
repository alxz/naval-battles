"""BS-1c: the sounds of the boarding screen: the horn and the words of a captain, the cries of the hurt, hooks, axes,
snapped ropes, grenades and fire. Made by code, like tools/make_sounds.py (whose small helpers are used here).

Run from the repository root:
    uv run --with numpy tools/make_battle_sounds.py
The effects need only numpy. The words need the free program Flite (Carnegie Mellon University, a BSD-like licence,
see client/public/assets/sounds/VOICES.txt); on Linux: `sudo apt install flite`. Without it the old voice files stay
as they are, so on Windows there is nothing to install: the WAV files are in the repository.
"""

import json
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

import make_sounds as base
from make_sounds import RATE, ROOT, band, envelope, fade_out, normalise, seconds, thump, write

rng = np.random.default_rng(1718)
base.rng = rng  # its helper noise() uses this module's numbers: these files never change the older ones

CRIES = json.loads((ROOT / "client" / "src" / "data" / "boarding.json").read_text(encoding="utf-8"))["cries"]
# The horn of each style (chosen by ear, 23 Dec): RUSH climbs, VOLLEY is twice the same and down, HOLD is two long notes.
HORNS = {
    "rush": [(392, 0.12), (523, 0.12), (659, 0.12), (784, 0.45)],
    "volley": [(523, 0.18), (523, 0.18), (392, 0.5)],
    "hold": [(392, 0.45), (392, 0.55)],
}
CAPTAIN = "awb"  # one captain's voice for every cry
HURT = [("rms", "Aah!", 0.92), ("awb", "Argh!", 1.0), ("kal16", "Ugh!", 0.9), ("rms", "Ow!", 1.12)]


def noise(length: float) -> np.ndarray:
    return rng.uniform(-1.0, 1.0, int(RATE * length))


def horn(notes: list[tuple[float, float]]) -> np.ndarray:
    """A brass horn: a note and seven overtones; the high ones come a moment later, which makes it sound blown."""
    out = []
    for hz, length in notes:
        t = seconds(length)
        wobble = 0.2 * np.sin(2 * np.pi * 5.5 * t)
        x = sum(np.sin(2 * np.pi * hz * k * t + wobble) / k**1.15 * np.clip(t / (0.015 + 0.012 * k), 0, 1) for k in range(1, 9))
        out.append(x * np.minimum(1, (length - t) / 0.04))
    return fade_out(normalise(np.concatenate(out), 0.45), 0.05)


def speak(voice: str, text: str, speed: float = 1.0) -> np.ndarray:
    """Flite says the text; `speed` above 1 plays it faster and higher. Silence at both ends is cut off."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "s.wav"
        subprocess.run(["flite", "-voice", voice, "-t", text, "-o", str(path)], check=True)
        with wave.open(str(path), "rb") as f:
            rate = f.getframerate()
            x = np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(float) / 32768
    at = np.arange(0, len(x), speed * rate / RATE)
    x = np.interp(at, np.arange(len(x)), x)
    loud = np.where(np.abs(x) > 0.02 * np.abs(x).max())[0]
    return x[loud[0] : loud[-1] + int(0.03 * RATE)]


def shout(x: np.ndarray, drive: float, echo: float) -> np.ndarray:
    """A shout across the water: pushed loud (soft clipping), no deep bass, two faint echoes off the hulls."""
    x = band(np.tanh(normalise(x, 1) * drive), 220, 5200)
    y = np.concatenate([x, np.zeros(int(RATE * 0.35))])
    out = y.copy()
    far = band(y, 300, 2200)
    for delay, gain in [(0.13, echo), (0.27, echo / 2)]:
        k = int(RATE * delay)
        out[k:] += far[:-k] * gain
    return fade_out(normalise(out, 0.8), 0.15)


def cry(style: str, text: str) -> np.ndarray:
    """The horn and, at once, the words."""
    words = shout(speak(CAPTAIN, text), 2.4, 0.16)
    return np.concatenate([horn(HORNS[style]), np.zeros(int(RATE * 0.06)), words])


def hook() -> np.ndarray:
    """A grapple: a whistle through the air, then iron on the rail."""
    t = seconds(0.3)
    air = band(noise(0.3), 500, 2600) * np.sin(np.pi * t / 0.3) ** 2 * 0.5
    u = seconds(0.45)
    iron = sum(np.sin(2 * np.pi * hz * u) * np.exp(-u / d) for hz, d in [(740, 0.09), (1910, 0.05), (3120, 0.03)])
    return fade_out(normalise(np.concatenate([air, iron + band(noise(0.45), 700, 5000) * envelope(u, 0.001, 0.02)]), 0.6))


def chop() -> np.ndarray:
    t = seconds(0.28)
    return fade_out(normalise(band(noise(0.28), 500, 4500) * envelope(t, 0.0005, 0.018) + 0.9 * np.sin(2 * np.pi * 210 * t) * envelope(t, 0.001, 0.05), 0.7))


def snap() -> np.ndarray:
    """A rope under strain gives way: a crack and a falling twang."""
    t = seconds(0.6)
    twang = np.sin(2 * np.pi * np.cumsum(520 * np.exp(-t / 0.12) + 90) / RATE) * envelope(t, 0.002, 0.12)
    return fade_out(normalise(band(noise(0.6), 1500, 7000) * envelope(t, 0.0005, 0.012) + 0.8 * twang, 0.75))


def grenade() -> np.ndarray:
    t = seconds(1.6)
    crack = 0.5 * band(noise(1.6), 900, 6000) * envelope(t, 0.001, 0.03)
    boom = thump(t, 150, 42, 0.07) * envelope(t, 0.003, 0.22)
    body = band(noise(1.6), 50, 600) * envelope(t, 0.005, 0.4)
    return fade_out(normalise(crack + boom + body, 0.9), 0.2)


def fire() -> np.ndarray:
    """Planks burning: sharp little cracks over a low breathing flame."""
    length = 2.6
    t = seconds(length)
    cracks = band(noise(length), 1200, 6000) * (rng.uniform(0, 1, len(t)) > 0.9985) * 14
    cracks = np.convolve(cracks, np.exp(-np.arange(200) / 40), "same")
    flame = 0.5 * band(noise(length), 80, 500) * (0.7 + 0.3 * np.sin(2 * np.pi * 1.3 * t))
    return fade_out(normalise(cracks + flame, 0.45) * np.clip(t / 0.4, 0, 1), 0.9)


def main() -> None:
    for name, make in [("hook", hook), ("chop", chop), ("snap", snap), ("grenade", grenade), ("fire", fire)]:
        write(f"bs-{name}", make())
    if not shutil.which("flite"):
        print("flite is not installed: the voice files are left as they are")
        return
    for style, lines in CRIES.items():
        for i, text in enumerate(lines):
            write(f"bs-cry-{style}-{i}", cry(style, text.capitalize()))
    for i, (voice, word, speed) in enumerate(HURT):
        write(f"bs-agh-{i + 1}", shout(speak(voice, word, speed), 1.8, 0.08))


if __name__ == "__main__":
    main()
