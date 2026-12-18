#!/usr/bin/env python3
"""LS-5b: sample sounds for the three legends, three variants each (no game wiring until the developer picks).

  uv run --with numpy tools/make_legend_sounds.py [outdir]     # default docs/sounds-ls5b

Files: bell-1..3.wav (the Flying Dutchman's bell), roar-1..3.wav (the kraken), whirl-1..3.wav (the whirlpool).
Made by code, no downloaded sounds. 22050 Hz, mono, 16 bit.
"""
import sys, wave
import numpy as np

SR = 22050
rng = np.random.default_rng(1650)


def t(sec):
    return np.arange(int(sec * SR)) / SR


def norm(x, peak=0.85):
    x = x - np.mean(x)
    return x * (peak / max(1e-9, np.max(np.abs(x))))


def lowpass(x, k):
    """One-pole low-pass, k in 0..1 (small = darker)."""
    y = np.empty_like(x)
    a = 0.0
    for i, v in enumerate(x):
        a += k * (v - a)
        y[i] = a
    return y


def reverb(x, wet=0.35):
    out = x.copy()
    for d, g in ((0.043, 0.5), (0.071, 0.38), (0.113, 0.28), (0.167, 0.2)):
        n = int(d * SR)
        out[n:] += g * wet * x[:-n]
    return out


def bell(f0, ratios, decay, sec, strikes=(0.0,), gap=0.0):
    x = np.zeros(int(sec * SR))
    for s in strikes:
        tt = t(sec - s)
        voice = sum(a * np.sin(2 * np.pi * f0 * r * tt + rng.uniform(0, 6.28)) * np.exp(-tt / (decay * d))
                    for r, a, d in ratios)
        n = int(s * SR)
        x[n:] += voice
    return x


def bell_variant(v):
    if v == 1:  # a ship's bell, bright, tolling twice, slow
        ratios = [(1, 1, 1), (2.01, 0.6, 0.7), (2.76, 0.45, 0.5), (4.1, 0.25, 0.35), (5.4, 0.15, 0.25)]
        x = bell(520, ratios, 1.4, 4.0, strikes=(0.0, 1.1))
    elif v == 2:  # a drowned, low bell, three slow strokes, with echo
        ratios = [(1, 1, 1), (1.5, 0.5, 0.8), (2.4, 0.4, 0.6), (3.3, 0.2, 0.4)]
        x = reverb(bell(260, ratios, 2.0, 5.5, strikes=(0.0, 1.5, 3.0)), 0.7)
    else:  # a cracked, hollow bell, uneven, slightly out of tune
        ratios = [(1, 1, 1), (1.19, 0.7, 0.6), (2.32, 0.5, 0.5), (3.7, 0.3, 0.3), (6.1, 0.15, 0.2)]
        x = reverb(bell(390, ratios, 1.2, 4.0, strikes=(0.0, 0.9, 2.1)), 0.5)
    return norm(x)


def roar_variant(v):
    sec = 3.2
    tt = t(sec)
    env = np.minimum(1, tt / 0.25) * np.exp(-np.maximum(0, tt - 0.8) / 1.0)
    if v == 1:  # deep bellow with a growl
        f = 55 + 25 * np.sin(2 * np.pi * 1.3 * tt) + 40 * np.exp(-tt / 0.6)
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = np.sign(np.sin(ph)) * 0.5 + np.sin(ph) + 0.4 * np.sin(2 * ph)
        x *= 0.7 + 0.3 * np.sin(2 * np.pi * 22 * tt)  # growl
        x = lowpass(x, 0.18)
    elif v == 2:  # a wet, gurgling, rising roar
        f = 40 + 90 * (tt / sec) ** 1.5
        ph = 2 * np.pi * np.cumsum(f) / SR
        noise = lowpass(rng.normal(size=tt.size), 0.12)
        x = np.sin(ph) * (0.6 + 0.4 * noise) + 1.5 * noise * np.sin(2 * np.pi * 9 * tt) ** 2
        x = lowpass(x, 0.2)
    else:  # a shriek and a low rumble: two voices
        f1 = 70 + 30 * np.exp(-tt / 0.8)
        f2 = 420 + 260 * np.sin(2 * np.pi * 0.9 * tt) + 300 * np.exp(-tt / 0.4)
        a = np.sin(2 * np.pi * np.cumsum(f1) / SR)
        b = np.sign(np.sin(2 * np.pi * np.cumsum(f2) / SR)) * 0.25
        x = lowpass(a + b * np.exp(-tt / 1.0) + 0.5 * rng.normal(size=tt.size) * np.exp(-tt / 0.3), 0.25)
    return norm(reverb(x * env, 0.3))


def whirl_variant(v):
    sec = 4.0
    tt = t(sec)
    env = np.minimum(1, tt / 0.8) * np.minimum(1, (sec - tt) / 0.8)
    n = rng.normal(size=tt.size)
    if v == 1:  # a steady swirling rush, filtered noise sweeping up and down
        sweep = 0.06 + 0.1 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.7 * tt))
        x = np.empty_like(n)
        a = 0.0
        for i in range(n.size):
            a += sweep[i] * (n[i] - a)
            x[i] = a
        x *= 1 + 0.5 * np.sin(2 * np.pi * 1.4 * tt)
    elif v == 2:  # a deep drain: low hum rising in pitch with gurgling bursts
        f = 50 + 70 * (tt / sec) ** 2
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.8 + 0.5 * lowpass(n, 0.1) * (0.5 + 0.5 * np.sin(2 * np.pi * 5 * tt)) ** 2
    else:  # surf and wind: two noise bands beating against each other
        low = lowpass(n, 0.04)
        hi = n - lowpass(n, 0.3)
        x = 3 * low * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * tt)) + 0.25 * hi * (0.5 + 0.5 * np.sin(2 * np.pi * 0.5 * tt + 1.5))
    return norm(reverb(x * env, 0.3))


def save(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'docs/sounds-ls5b'
    import os
    os.makedirs(out, exist_ok=True)
    for v in (1, 2, 3):
        save(f'{out}/bell-{v}.wav', bell_variant(v))
        save(f'{out}/roar-{v}.wav', roar_variant(v))
        save(f'{out}/whirl-{v}.wav', whirl_variant(v))
    print('wrote 9 samples to', out)
