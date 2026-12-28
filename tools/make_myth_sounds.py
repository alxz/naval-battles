#!/usr/bin/env python3
"""FUN-2: the song of the sirens and the thunder; HYD-1: the hydra and her fire. Made by code, no downloaded sounds. 22050 Hz, mono, 16 bit.

  uv run --with numpy tools/make_myth_sounds.py [outdir]     # default client/public/assets/sounds
"""
import sys

import numpy as np

from make_legend_sounds import SR, lowpass, norm, reverb, save, t

rng = np.random.default_rng(1701)


def voice(notes, sec, detune, vib):
    """One singer: a soft 'ah' that slides from note to note. notes: (start s, Hz)."""
    tt = t(sec)
    f = np.interp(tt, [a for s, _ in notes for a in (s, s + 0.22)][1:] + [sec], [hz for _, hz in notes for _ in (0, 1)][:-1] + [notes[-1][1]])
    f = f * detune * (1 + 0.011 * np.sin(2 * np.pi * vib * tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.16 * np.sin(3 * ph) + 0.05 * np.sin(4 * ph)
    breath = lowpass(rng.normal(size=tt.size), 0.25) * 0.07
    return (x + breath) * np.minimum(1, tt / 0.7) * np.minimum(1, (sec - tt) / 1.4)


def song(sec=7.0):
    # an old-sounding mode on D: up, a leap, and slowly home
    high = [(0, 587), (1.2, 698), (2.1, 880), (3.3, 784), (4.2, 698), (5.0, 587)]
    low = [(0, 440), (1.2, 440), (2.1, 523), (3.3, 587), (4.2, 440), (5.0, 440)]
    x = voice(high, sec, 1.0, 5.1) + 0.7 * voice(low, sec, 1.003, 4.6)
    return norm(reverb(lowpass(x, 0.5), 0.9), 0.7)


def thunder(sec=4.5):
    tt = t(sec)
    n = rng.normal(size=tt.size)
    crack = (n - lowpass(n, 0.3)) * np.exp(-tt / 0.07) * 1.6
    roll = lowpass(lowpass(n, 0.09), 0.09) * 14 * (np.exp(-tt / 1.3) * (0.65 + 0.35 * np.sin(2 * np.pi * 2.3 * tt + 1) * np.sin(2 * np.pi * 0.9 * tt)))
    return norm(reverb(crack + roll * np.minimum(1, tt / 0.03), 0.5) * np.minimum(1, (sec - tt) / 0.8), 0.9)


def hydra(sec=3.4):
    """Five throats, not quite together: a growl that rises into a shriek, and a hiss."""
    tt = t(sec)
    x = np.zeros(tt.size)
    for k in range(5):
        late = 0.13 * k
        u = np.maximum(0, tt - late)
        f = (62 + 17 * k) * (1 + 1.5 * np.exp(-((u - 0.9) / 0.5) ** 2)) * (1 + 0.03 * np.sin(2 * np.pi * (23 + 3 * k) * tt))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x += (np.sin(ph) + 0.5 * np.sign(np.sin(ph * 1.5)) + 0.3 * np.sin(3 * ph)) * np.minimum(1, u / 0.2) * np.exp(-np.maximum(0, u - 1.1) / 0.6)
    n = rng.normal(size=tt.size)
    hiss = (n - lowpass(n, 0.35)) * np.minimum(1, tt / 0.6) * np.exp(-np.maximum(0, tt - 1.2) / 0.7)
    return norm(reverb(lowpass(x, 0.3) + 0.9 * hiss, 0.45) * np.minimum(1, (sec - tt) / 0.5), 0.88)


def spit(sec=1.3):
    tt = t(sec)
    n = rng.normal(size=tt.size)
    body = lowpass(n, 0.12) * 4 * np.exp(-((tt - 0.28) / 0.24) ** 2)
    air = (n - lowpass(n, 0.4)) * 0.6 * np.minimum(1, tt / 0.08) * np.exp(-tt / 0.35)
    return norm(reverb(body + air, 0.2) * np.minimum(1, (sec - tt) / 0.3), 0.8)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'client/public/assets/sounds'
    save(f'{out}/siren-song.wav', song())
    save(f'{out}/thunder.wav', thunder())
    save(f'{out}/hydra-roar.wav', hydra())
    save(f'{out}/fire-spit.wav', spit())
    print('wrote siren-song, thunder, hydra-roar, fire-spit to', out)
