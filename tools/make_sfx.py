#!/usr/bin/env python3
"""
Synthesise the DRAFT gentle sound effects for Play Stories (original, no licensing issues).

These are placeholders made from simple waveforms: soft, short and quiet. Listen to each
one on a real device before approving; replace any (especially "pig") with a reviewed,
licensed recording if preferred - keep the same file names.

Needs: numpy, scipy, ffmpeg.   Usage: python3 tools/make_sfx.py
Output: assets/audio/sfx/*.mp3
"""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "audio" / "sfx"
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, attack=0.005, decay=0.2):
    x = np.arange(n) / SR
    a = np.clip(x / max(attack, 1e-4), 0, 1)
    return a * np.exp(-x / decay)


def bandpass(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), hi / (SR / 2)], btype="band")
    return lfilter(b, a, x)


def lowpass(x, hi, order=2):
    b, a = butter(order, hi / (SR / 2), btype="low")
    return lfilter(b, a, x)


def tone(freq, sec, decay=0.3, attack=0.004, harm=0.15):
    x = t(sec)
    f = np.full_like(x, freq) if np.isscalar(freq) else freq
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + harm * np.sin(2 * ph)) * env(len(x), attack, decay)


def place(total, parts):
    out = np.zeros(int(SR * total))
    for start, sig in parts:
        i = int(SR * start)
        n = min(len(sig), len(out) - i)
        out[i:i + n] += sig[:n]
    return out


def resonator(x, f, bw):
    r = np.exp(-np.pi * bw / SR)
    c = 2 * r * np.cos(2 * np.pi * f / SR)
    return lfilter([1 - r], [1, -c, r * r], x)


def fade(x, ms=12):
    n = int(SR * ms / 1000)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x


def chime():
    notes = [1046.5, 1318.5, 1568.0, 2093.0]
    return place(1.9, [(i * 0.12, 0.8 * tone(f, 1.5, decay=0.45, harm=0.08)) for i, f in enumerate(notes)])


def sparkle():
    notes = [2093, 2637, 3136, 2637]
    return place(0.8, [(i * 0.07, 0.5 * tone(f, 0.45, decay=0.12, harm=0.05)) for i, f in enumerate(notes)])


def pop():
    x = t(0.18)
    return tone(np.linspace(650, 280, len(x)), 0.18, decay=0.05, harm=0.0)


def boing():
    x = t(0.5)
    f = 220 + 240 * (1 - np.exp(-x / 0.12)) + 12 * np.sin(2 * np.pi * 14 * x)
    return 0.8 * tone(f, 0.5, decay=0.18, attack=0.01, harm=0.1)


def tap():
    return 0.6 * tone(880, 0.09, decay=0.025, harm=0.0)


def straw():
    n = rng.standard_normal(int(SR * 0.22))
    return 0.9 * bandpass(n, 2500, 7000) * env(len(n), 0.01, 0.06)


def stick():
    body = tone(950, 0.14, decay=0.03, harm=0.4) + 0.5 * tone(1480, 0.14, decay=0.02, harm=0)
    click = bandpass(rng.standard_normal(len(body)), 2000, 6000) * env(len(body), 0.0005, 0.004)
    return 0.7 * body + 0.4 * click


def brick():
    body = tone(380, 0.16, decay=0.035, harm=0.3)
    noise = bandpass(rng.standard_normal(len(body)), 900, 3200) * env(len(body), 0.001, 0.02)
    return 0.8 * body + 0.6 * noise


def footsteps():
    def step(v):
        thump = tone(85 + 10 * v, 0.12, decay=0.035, harm=0.2)
        pad = lowpass(rng.standard_normal(len(thump)), 900) * env(len(thump), 0.004, 0.03)
        return 0.9 * thump + 0.7 * pad
    return place(3.1, [(0.05 + i * 0.5, (0.85 + 0.15 * (i % 2)) * step(i % 2)) for i in range(6)])


def wind():
    n = rng.standard_normal(int(SR * 2.8))
    x = np.arange(len(n)) / SR
    swell = np.sin(np.pi * np.clip(x / 2.8, 0, 1)) ** 1.6
    wob = 0.75 + 0.25 * np.sin(2 * np.pi * 0.9 * x)
    return 0.9 * bandpass(lowpass(n, 1600), 250, 1400) * swell * wob


def birds():
    def chirp(f0, f1, d):
        x = t(d)
        return 0.35 * tone(np.linspace(f0, f1, len(x)), d, decay=d / 2.5, attack=0.006, harm=0)
    parts = [(0.05, chirp(3200, 4300, 0.08)), (0.16, chirp(3300, 4500, 0.07)),
             (0.75, chirp(2800, 3600, 0.1)), (0.9, chirp(3600, 2900, 0.09)), (1.02, chirp(3000, 3800, 0.08))]
    return place(1.4, parts)


def pig():
    """Two soft cartoon 'oinks': glottal pulses through nasal formants (draft - review!)."""
    def oink(d, f_hi, f_lo):
        x = t(d)
        f0 = np.linspace(f_hi, f_lo, len(x))
        ph = np.cumsum(f0) / SR
        src = 2 * (ph % 1) - 1                                   # sawtooth glottal source
        src += 0.15 * rng.standard_normal(len(x))                # breathy/snorty
        v = sum(resonator(src, f, bw) * g for f, bw, g in [(480, 90, 1.0), (1150, 130, 0.6), (2400, 220, 0.25)])
        return v * env(len(x), 0.015, d / 2.2)
    a, b = oink(0.2, 230, 170), oink(0.17, 250, 185)
    return place(0.55, [(0.0, a), (0.26, 0.8 * b)])


SOUNDS = {"chime": chime, "sparkle": sparkle, "pop": pop, "boing": boing, "tap": tap, "straw": straw,
          "stick": stick, "brick": brick, "footsteps": footsteps, "wind": wind, "birds": birds, "pig": pig}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in SOUNDS.items():
        x = fade(np.asarray(fn(), dtype=float))
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.5                # peak −6 dBFS; app plays at 35 %
        with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
            wavfile.write(tmp.name, SR, (x * 32767).astype(np.int16))
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-ac", "1", "-b:a", "96k",
                            str(OUT / f"{name}.mp3")], check=True)
        print(f"{name:10s} {len(x)/SR:.2f}s")


if __name__ == "__main__":
    main()
