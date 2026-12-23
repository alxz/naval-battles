"""Placeholder sound effects, made by code (M2 step 6, "juice").

No recordings and no licences: every sound is built from noise and sine waves.
That is called synthesis. The tools are simple:
  - white noise: random numbers, sounds like "shhh";
  - a filter: keep only some frequencies of the noise (low = rumble, high = hiss);
  - an envelope: how loud the sound is over time (a fast attack, then a decay);
  - a sine wave with a falling pitch: the "thump" of a boom.

Run from the repository root (about 2 seconds):
    uv run --with numpy tools/make_sounds.py            (the sounds of the sea and the boarding)
    uv run --with numpy tools/make_sounds.py --title    (the wave and the bell of the title screen)
It writes WAV files to client/public/assets/sounds/. WAV plays in every browser,
including Safari on the iPhone. Change a number, run it again, reload the game.
The same seed gives the same files.
"""

import sys
import wave
from pathlib import Path

import numpy as np

RATE = 22050  # samples per second (enough for effects, half the size of CD quality)
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client" / "public" / "assets" / "sounds"
rng = np.random.default_rng(1650)


def seconds(length: float) -> np.ndarray:
    """Time of every sample, in seconds."""
    return np.arange(int(RATE * length)) / RATE


def noise(length: float) -> np.ndarray:
    return rng.uniform(-1.0, 1.0, int(RATE * length))


def band(signal: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    """Keep only the frequencies between low and high (a band-pass filter, done with an FFT)."""
    spectrum = np.fft.rfft(signal)
    freqs = np.fft.rfftfreq(len(signal), 1 / RATE)
    # A soft edge instead of a hard cut, so the filter does not ring.
    mask = 1 / (1 + (low_hz / np.maximum(freqs, 1)) ** 4) / (1 + (freqs / high_hz) ** 4)
    return np.fft.irfft(spectrum * mask, len(signal))


def envelope(t: np.ndarray, attack: float, decay: float) -> np.ndarray:
    """Rise in `attack` seconds, then fall away exponentially (`decay` = time to about a third)."""
    rise = np.clip(t / max(attack, 1e-4), 0, 1)
    return rise * np.exp(-np.maximum(t - attack, 0) / decay)


def thump(t: np.ndarray, start_hz: float, end_hz: float, drop: float) -> np.ndarray:
    """A sine wave whose pitch falls from start to end (like the body of an explosion)."""
    hz = end_hz + (start_hz - end_hz) * np.exp(-t / drop)
    phase = 2 * np.pi * np.cumsum(hz) / RATE
    return np.sin(phase)


def normalise(signal: np.ndarray, peak: float) -> np.ndarray:
    signal = signal - np.mean(signal)
    return signal / (np.max(np.abs(signal)) + 1e-9) * peak


def fade_out(signal: np.ndarray, length: float = 0.05) -> np.ndarray:
    n = min(len(signal), int(RATE * length))
    signal[-n:] *= np.linspace(1, 0, n)
    return signal


def cannon() -> np.ndarray:
    """A gun: a sharp crack, a deep falling boom and a rolling rumble."""
    length = 1.8
    t = seconds(length)
    crack = band(noise(length), 1500, 7000) * envelope(t, 0.001, 0.015)
    boom = thump(t, 110, 38, 0.08) * envelope(t, 0.004, 0.25)
    body = band(noise(length), 40, 400) * envelope(t, 0.006, 0.35)
    rumble = band(noise(length), 30, 160) * envelope(t, 0.05, 0.7) * 0.6
    return fade_out(normalise(0.3 * crack + 1.0 * boom + 0.9 * body + rumble, 0.9))


def splash() -> np.ndarray:
    """A ball falling into the sea: a hissing burst of water, then droplets."""
    length = 0.9
    t = seconds(length)
    burst = band(noise(length), 500, 5000) * envelope(t, 0.01, 0.12)
    plop = thump(t, 220, 90, 0.05) * envelope(t, 0.002, 0.06) * 0.6
    drops = band(noise(length), 2500, 8000) * envelope(t, 0.08, 0.25) * (rng.uniform(0, 1, len(t)) > 0.995) * 3
    return fade_out(normalise(burst + plop + drops, 0.7))


def hit_wood() -> np.ndarray:
    """A ball smashing into planks: a crack, a hollow knock and splinters."""
    length = 0.7
    t = seconds(length)
    crack = band(noise(length), 800, 6000) * envelope(t, 0.0005, 0.02)
    knock = sum(np.sin(2 * np.pi * hz * t) * envelope(t, 0.001, d) for hz, d in [(160, 0.12), (390, 0.07), (870, 0.04)])
    crackle = band(noise(length), 1500, 6000) * envelope(t, 0.02, 0.15) * (rng.uniform(0, 1, len(t)) > 0.97) * 2
    return fade_out(normalise(crack + 0.8 * knock + crackle, 0.85))


def hit_canvas() -> np.ndarray:
    """A ball through the sails: a dull flap and a short rip."""
    length = 0.5
    t = seconds(length)
    flap = band(noise(length), 80, 600) * envelope(t, 0.005, 0.06)
    rip = band(noise(length), 1200, 4500) * envelope(t, 0.02, 0.09) * (0.6 + 0.4 * np.sin(2 * np.pi * 35 * t))
    return fade_out(normalise(flap + 0.5 * rip, 0.6))


def sink() -> np.ndarray:
    """A ship going down: groaning timber, a deep rush of water and bubbles."""
    length = 3.5
    t = seconds(length)
    rush = band(noise(length), 60, 900) * envelope(t, 0.3, 1.4)
    pitch = 70 + 25 * np.sin(2 * np.pi * 0.6 * t) + 10 * np.sin(2 * np.pi * 1.7 * t)
    creak = np.sign(np.sin(2 * np.pi * np.cumsum(pitch) / RATE)) * envelope(t, 0.4, 1.0) * 0.25
    creak = band(creak, 80, 1200)
    bubbles = np.zeros_like(t)
    for start in rng.uniform(0.3, 3.0, 40):
        n = int(RATE * 0.06)
        i = int(RATE * start)
        if i + n >= len(t):
            continue
        local = np.arange(n) / RATE
        hz = rng.uniform(250, 700) * (1 + 3 * local)  # a bubble rises in pitch
        bubbles[i : i + n] += np.sin(2 * np.pi * np.cumsum(hz) / RATE) * np.exp(-local / 0.02) * 0.5
    return fade_out(normalise(rush + creak + bubbles, 0.8), 0.4)


def musket() -> np.ndarray:
    """M4e-5c (boarding): a musket shot: a sharp dry crack and a short puff, much lighter than a cannon."""
    length = 0.5
    t = seconds(length)
    crack = band(noise(length), 1800, 8000) * envelope(t, 0.0005, 0.012)
    pop = thump(t, 420, 160, 0.02) * envelope(t, 0.001, 0.04) * 0.7
    puff = band(noise(length), 300, 2000) * envelope(t, 0.004, 0.09) * 0.5
    return fade_out(normalise(crack + pop + puff, 0.75))


def steel() -> np.ndarray:
    """M4e-5c (boarding): cutlasses clashing: three ringing metal clangs with inharmonic overtones, a little apart."""
    length = 1.0
    t = seconds(length)
    out = np.zeros_like(t)
    for start, base in [(0.0, 1180.0), (0.22, 1420.0), (0.47, 1010.0)]:
        local = np.maximum(t - start, 0)
        on = (t >= start).astype(float)
        ring = sum(np.sin(2 * np.pi * base * k * local) * np.exp(-local / d) for k, d in [(1.0, 0.18), (2.76, 0.09), (5.4, 0.05)])
        hit = band(noise(length), 2000, 8000) * np.exp(-local / 0.006) * on
        out += (ring * on + 0.6 * hit) * rng.uniform(0.7, 1.0)
    return fade_out(normalise(out, 0.6))


def roar() -> np.ndarray:
    """M4e-5c (boarding): men shouting as they cross: a swelling crowd of voiced noise (many low throats), then fading."""
    length = 1.8
    t = seconds(length)
    voices = np.zeros_like(t)
    for _ in range(14):
        hz = rng.uniform(110, 260) * (1 + 0.08 * np.sin(2 * np.pi * rng.uniform(2, 5) * t + rng.uniform(0, 6)))
        saw = 2 * ((np.cumsum(hz) / RATE) % 1.0) - 1
        voices += saw * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.7, 2.0) * t + rng.uniform(0, 6)))
    vowel = band(voices, 300, 1400)  # the "aaah" of the mouths
    breath = band(noise(length), 400, 3000) * 0.3
    swell = np.clip(t / 0.35, 0, 1) * np.exp(-np.maximum(t - 0.6, 0) / 0.5)
    return fade_out(normalise((vowel + breath) * swell, 0.55), 0.2)


def dutchman_laugh() -> np.ndarray:
    """LS-8: the captain of the Flying Dutchman laughs: "ha ha ha HAAA", low and rasping, with an echo under it."""
    total = 3.0
    out = np.zeros(int(RATE * total))
    t_all = seconds(total)
    for i, (start, dur, hz) in enumerate([(0.05, 0.22, 118), (0.38, 0.22, 112), (0.71, 0.24, 104), (1.1, 1.3, 92)]):
        n = int(RATE * dur)
        t = np.arange(n) / RATE
        vib = 1 + 0.03 * np.sin(2 * np.pi * (6 + 2 * i) * t)
        phase = 2 * np.pi * np.cumsum(hz * vib * (1 - 0.18 * t / dur)) / RATE
        saw = 2 * ((phase / (2 * np.pi)) % 1) - 1
        voice = np.tanh(2.6 * saw)
        # two formants (an open "a")
        v = band(voice, 650, 950) * 1.2 + band(voice, 1100, 1500) * 0.7 + 0.25 * band(noise(dur), 2000, 5000)
        env = np.clip(t / 0.02, 0, 1) * np.exp(-t / (dur * (0.5 if i < 3 else 0.7)))
        out[int(RATE * start): int(RATE * start) + n] += v[:n] * env
    echo = np.zeros_like(out)
    for k, (delay, gain) in enumerate([(0.17, 0.45), (0.34, 0.3), (0.55, 0.2)]):
        d = int(RATE * delay)
        echo[d:] += out[:-d] * gain
    mix = out + echo
    mix *= np.exp(-np.maximum(t_all - 2.0, 0) / 0.5)
    return fade_out(normalise(mix, 0.8), 0.3)


def neon_zap() -> np.ndarray:
    """LS-7b: a ball strikes the Flying Dutchman: a crackle of green sparks and a quick falling electric chirp (not a bell)."""
    length = int(RATE * 0.5)
    t = seconds(0.5)
    chirp_hz = 2600 * np.exp(-t * 7.0) + 260
    chirp = np.sin(2 * np.pi * np.cumsum(chirp_hz) / RATE) * np.exp(-t * 7.5)
    gate = (np.sin(2 * np.pi * 47 * t) > 0.2).astype(float)  # the crackle: noise chopped fast
    crackle = band(noise(0.5), 2500, 9000) * gate * np.exp(-t * 6.0)
    thud = thump(t, 140, 60, 18) * 0.5
    return fade_out(normalise(chirp * 0.7 + crackle * 0.9 + thud, 0.6), 0.08)


def neon_boom() -> np.ndarray:
    """LS-7b: the Flying Dutchman goes down: a deep boom, a swelling rush of sparks and a shimmer rising like a released soul."""
    length = int(RATE * 2.6)
    t = seconds(2.6)
    boom = thump(t, 110, 26, 2.2) * np.exp(-t * 1.6)
    rush = band(noise(2.6), 600, 7000) * np.clip(t / 0.15, 0, 1) * np.exp(-np.maximum(t - 0.2, 0) / 0.8)
    shimmer = np.zeros(length)
    for i, hz in enumerate([440, 554, 659, 880, 1109, 1318]):
        start = 0.25 + i * 0.16
        env = np.clip((t - start) / 0.02, 0, 1) * np.exp(-np.maximum(t - start, 0) / 0.7)
        shimmer += np.sin(2 * np.pi * hz * t) * env * 0.25
    zap = band(noise(2.6), 3000, 9000) * (np.sin(2 * np.pi * 31 * t) > 0.3) * np.exp(-t * 2.5) * 0.5
    return fade_out(normalise(boom * 1.1 + rush * 0.8 + shimmer + zap, 0.7), 0.4)


def title_wave() -> np.ndarray:
    """JOB-1: a wave runs up the beach and back: a soft swell of low water, then the hiss of the foam."""
    t = seconds(1.7)
    swell = np.sin(np.pi * np.clip(t / 0.9, 0, 1)) ** 2
    foam = np.clip((t - 0.25) / 0.35, 0, 1) * np.exp(-np.maximum(t - 0.6, 0) / 0.38)
    wash = 1 + 0.25 * np.sin(2 * np.pi * 7 * t + 2 * np.sin(2 * np.pi * 1.3 * t))
    out = band(noise(1.7), 90, 520) * swell * 1.3 + band(noise(1.7), 900, 4200) * foam * wash * 0.55
    return fade_out(normalise(out, 0.6), 0.25)


def wave_run(length: float, low: tuple[float, float], high: tuple[float, float], rise: float, hiss_at: float, hiss_decay: float, foam_level: float) -> np.ndarray:
    """One wave of its own shape (your wish 22 Dec: different buttons, different waves): the low swell and the foam after it."""
    t = seconds(length)
    swell = np.sin(np.pi * np.clip(t / rise, 0, 1)) ** 2
    foam = np.clip((t - hiss_at) / 0.2, 0, 1) * np.exp(-np.maximum(t - hiss_at - 0.2, 0) / hiss_decay)
    out = band(noise(length), *low) * swell * 1.3 + band(noise(length), *high) * foam * foam_level
    return fade_out(normalise(out, 0.6), min(0.25, length / 4))


def title_waves() -> list[tuple[str, np.ndarray]]:
    return [
        ("wave-back", wave_run(1.1, (60, 280), (500, 1800), 0.8, 0.45, 0.2, 0.35)),  # a wave drawing back: low and dull
        ("wave-splash", wave_run(0.9, (200, 900), (2200, 7000), 0.25, 0.08, 0.16, 0.8)),  # a short bright splash
        ("wave-lap", wave_run(0.6, (250, 700), (1200, 3200), 0.4, 0.15, 0.1, 0.3)),  # a small lap against the hull
        ("wave-surf", wave_run(2.2, (50, 420), (700, 3600), 1.3, 0.7, 0.55, 0.7)),  # a long heavy surf
    ]


def ship_bell() -> np.ndarray:
    """JOB-1: a small bright ship's bell, ding-ding, ding: the overtones of a bell are not whole multiples, the high ones die first."""
    t = seconds(2.2)
    out = np.zeros_like(t)
    for start, loud in [(0.0, 0.8), (0.2, 1.0), (0.62, 0.9)]:
        s = np.maximum(t - start, 0)
        for ratio, level, decay in [(0.5, 0.25, 0.9), (1.0, 1.0, 0.75), (1.19, 0.45, 0.55), (1.5, 0.3, 0.45), (2.0, 0.55, 0.4), (2.67, 0.25, 0.22), (4.1, 0.15, 0.1)]:
            out += np.where(t >= start, np.sin(2 * np.pi * 1175 * ratio * s) * np.exp(-s / decay) * level * loud * np.clip(s / 0.002, 0, 1), 0)
    return fade_out(normalise(out, 0.5), 0.3)


def write(name: str, signal: np.ndarray) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    data = (np.clip(signal, -1, 1) * 32767).astype("<i2")
    with wave.open(str(OUT / f"{name}.wav"), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(data.tobytes())
    print(f"{name + '.wav':16} {len(signal) / RATE:4.1f} s  {len(data) * 2 // 1024:4d} KB")


def main() -> None:
    if "--neon" in sys.argv:  # LS-7b: only the two neon sounds, the other files stay as they are
        write("neon-zap", neon_zap())
        write("neon-boom", neon_boom())
        write("dutchman-laugh", dutchman_laugh())
        return
    if "--title" in sys.argv:  # JOB-1: only the two sounds of the title screen
        write("title-wave", title_wave())
        write("ship-bell", ship_bell())
        for name, signal in title_waves():
            write(name, signal)
        return
    # The boarding sounds come last, so the older ones keep their random numbers (the same files as before).
    for name, make in [("cannon", cannon), ("splash", splash), ("hit_wood", hit_wood), ("hit_canvas", hit_canvas), ("sink", sink), ("musket", musket), ("steel", steel), ("roar", roar)]:
        write(name, make())


if __name__ == "__main__":
    main()
