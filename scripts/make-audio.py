#!/usr/bin/env python3
"""Generate aset audio lokal NEXSENSE: alarm REM + sweep spirit box.

Semua sintesis lokal (tanpa layanan berbayar, tanpa sampel orang lain):
- assets/alarm.wav  : beep 880Hz berdenyut 1,2 detik untuk REM Pod alarm.
- assets/sweep.wav  : noise sweep ala radio spirit box 6 detik, loopable,
  potongan noise dengan filter sederhana yang frekuensinya melompat.
"""
import math
import random
import struct
import wave
from pathlib import Path

SR = 22050
OUT = Path(__file__).resolve().parent.parent / "assets"
OUT.mkdir(exist_ok=True)


def write_wav(name: str, samples: list[float]) -> None:
    path = OUT / name
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(
            struct.pack("<h", int(max(-1.0, min(1.0, s)) * 32767)) for s in samples
        )
        w.writeframes(frames)
    print(path, len(samples) / SR, "detik")


# Alarm: 3 denyut beep 880 Hz.
alarm: list[float] = []
for pulse in range(3):
    for i in range(int(SR * 0.18)):
        t = i / SR
        env = min(1.0, i / 400) * min(1.0, (SR * 0.18 - i) / 800)
        alarm.append(0.55 * env * math.sin(2 * math.pi * 880 * t))
    alarm.extend([0.0] * int(SR * 0.12))
write_wav("alarm.wav", alarm)

# Sweep: segmen noise 90ms, lowpass satu kutub dengan cutoff melompat acak
# deterministik (seed tetap) — bunyi seperti radio mencari stasiun.
random.seed(7)
sweep: list[float] = []
seg = int(SR * 0.09)
y = 0.0
for s in range(67):  # ~6 detik
    alpha = random.choice([0.04, 0.08, 0.15, 0.3, 0.55, 0.9])
    gain = random.choice([0.25, 0.4, 0.55, 0.7])
    for i in range(seg):
        x = random.uniform(-1, 1)
        y += alpha * (x - y)
        # fade halus di tepi segmen agar tidak klik keras
        env = min(1.0, i / 300, (seg - i) / 300)
        sweep.append(gain * env * y * 1.6)
write_wav("sweep.wav", sweep)
