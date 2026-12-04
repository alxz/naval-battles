"""M4-12 (D100): the auction bell, a short bright ring. Writes client/public/assets/sounds/bell.wav (22050 Hz, mono, 16 bit).
Run: uv run --with numpy tools/make_bell.py"""
import wave
from pathlib import Path

import numpy as np

RATE = 22050
SECONDS = 1.1
t = np.arange(int(RATE * SECONDS)) / RATE
# a handbell: a base note and inharmonic partials, each dying away at its own speed
partials = [(1.0, 1.0, 5.0), (2.0, 0.5, 7.0), (2.4, 0.35, 8.0), (3.0, 0.25, 10.0), (4.2, 0.15, 14.0)]
wave_ = sum(a * np.sin(2 * np.pi * 880 * f * t) * np.exp(-d * t) for f, a, d in partials)
wave_ *= np.minimum(1.0, t / 0.004)  # a soft click-free start
wave_ = 0.8 * wave_ / np.max(np.abs(wave_))
out = Path(__file__).resolve().parent.parent / 'client' / 'public' / 'assets' / 'sounds' / 'bell.wav'
with wave.open(str(out), 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes((wave_ * 32767).astype('<i2').tobytes())
print('wrote', out)
