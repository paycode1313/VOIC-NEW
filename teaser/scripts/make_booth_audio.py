"""
Builds the sound for the Booth-Loop video: public/booth/booth-audio.wav (music bed + sound effects, exactly 34 s).

The music is 16 bars, so the tempo is set to fit 34 s exactly (about 113 BPM) and the downbeat of bar 1 follows
bar 16. Everything that rings past 34 s (pad releases, the last whoosh) is folded back onto the start, so the file
loops without a click or a gap, just like the picture. Softer than the teaser's music: it plays all day at a booth.
No voices, no third-party music; reuses the synthesis helpers in make_audio.py.

usage (from teaser/): python scripts/make_booth_audio.py  (or: npm run audio:booth)
"""

import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wave  # noqa: E402

from make_audio import SR, bass_note, ding, env, hat, highpass, impact, kick, lowpass_fast, note, pad_chord, place, pop, t_axis, whoosh  # noqa: E402

FPS = 30
LOOP_FRAMES = 1020  # LOOP in src/booth/parts.tsx
LOOP = LOOP_FRAMES / FPS
BARS = 16
BAR = LOOP / BARS
BEAT = BAR / 4
TAIL = 3.0  # rendered past the loop end, then folded onto the start
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "booth", "booth-audio.wav")

# Sound cues in video frames, taken from src/booth/BoothLoop.tsx (SCENES and each scene's own delays).
WHOOSH = [165, 330, 525, 720, 870, 1005]  # every scene crossfade
RING = [169 + 36 * k for k in range(3)]  # Incoming: the phone buzzes every 36 frames until it is answered
ANSWER = 165 + 112  # Incoming: ACCEPT
CARD_POPS = [330 + 22 + 9 * i for i in range(3)]  # Callers: cards land
SPOTLIGHT = [330 + 70 + 40 * i for i in range(3)]  # Callers: spotlight moves to each card
CAPTIONS = [525 + 14, 525 + 76, 525 + 144]  # Live: each speaker turn starts
NOTE_POPS = [720 + 18 + 12 * i for i in range(3)]  # Notes: rows slide in
QR_DONE = 720 + 120  # Notes: scan line finishes
CTA_HIT = 870 + 10  # Closing: the big headline springs in


def sec(frame):
    return frame / FPS


def pluck(freq, seconds=0.6, decay=0.18):
    """Soft marimba-like tone (sine + a quiet octave) for the ringtone and the arpeggio."""
    t = t_axis(seconds)
    s = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t) * np.exp(-t / 0.05)
    return s * env(len(t), 0.003, decay)


def ringtone():
    """One ring: a short rising three-note phrase, the kind a phone plays."""
    out = np.zeros(int(1.0 * SR))
    for i, n in enumerate(("E5", "G#5", "B5")):
        place(out, pluck(note(n), 0.5, 0.14), i * 0.09, 0.5)
    return out


def answer_blip():
    """Call connected: two quick rising notes."""
    out = np.zeros(int(0.6 * SR))
    place(out, pluck(note("C6"), 0.4, 0.08), 0.0, 0.45)
    place(out, pluck(note("G6"), 0.4, 0.1), 0.07, 0.45)
    return out


def make_music(length):
    rng = np.random.default_rng(2026)
    pads = np.zeros(length)
    drums = np.zeros(length)
    sparkle = np.zeros(length)
    # A minor feel like the teaser (Am - F - C - G), one chord per bar.
    progression = [("A3", "C4", "E4"), ("F3", "A3", "C4"), ("C4", "E4", "G4"), ("G3", "B3", "D4")]
    roots = ["A1", "F1", "C2", "G1"]
    arps = [("A4", "C5", "E5", "C5"), ("A4", "C5", "F5", "C5"), ("G4", "C5", "E5", "C5"), ("G4", "B4", "D5", "B4")]
    for b in range(BARS):
        t = b * BAR
        place(pads, pad_chord([note(n) for n in progression[b % 4]], BAR + 0.4), t, 0.75)
        for e in range(4):  # quarter-note bass, lighter than the teaser's eighths
            place(pads, bass_note(note(roots[b % 4]), BEAT * 0.9), t + e * BEAT, 0.7 if e % 2 == 0 else 0.45)
        for k in range(4):
            beat_t = t + k * BEAT
            place(drums, kick(), beat_t, 0.8 if k in (0, 2) else 0.35)
            place(drums, hat(rng), beat_t + BEAT / 2, 0.55)
            place(drums, hat(rng, 0.025), beat_t + BEAT / 4, 0.25)
            place(drums, hat(rng, 0.025), beat_t + 3 * BEAT / 4, 0.25)
        if b >= BARS // 2:  # second half: a soft eighth-note arpeggio on top, so the loop has a little arc
            for e in range(8):
                place(sparkle, pluck(note(arps[b % 4][e % 4]), 0.5, 0.16), t + e * BEAT / 2, 0.16)
    # Sidechain: duck pads and bass under every beat, wrapping round the loop.
    duck = np.ones(length)
    n = int(0.25 * SR)
    curve = 1 - 0.4 * np.exp(-np.arange(n) / SR / 0.09)
    for k in range(BARS * 4 + int(TAIL / BEAT) + 1):
        s = int(k * BEAT * SR)
        seg = duck[s:s + n]
        duck[s:s + len(seg)] = np.minimum(seg, curve[: len(seg)])
    return pads * duck + drums + sparkle


def make_sfx(length):
    rng = np.random.default_rng(7)
    sfx = np.zeros(length)
    for f in WHOOSH:
        place(sfx, whoosh(rng), sec(f) - 0.1, 0.45)
    for f in RING:
        place(sfx, ringtone(), sec(f), 1.0)
    place(sfx, answer_blip(), sec(ANSWER), 1.0)
    for f in CARD_POPS + NOTE_POPS:
        place(sfx, pop(), sec(f), 0.6)
    for f in SPOTLIGHT:
        place(sfx, pluck(note("E6"), 0.5, 0.12), sec(f), 0.14)
    for f in CAPTIONS:
        place(sfx, pop(), sec(f), 0.35)
    place(sfx, ding(), sec(QR_DONE), 1.0)
    hit = impact(rng)
    place(sfx, highpass(lowpass_fast(hit, 3000), 60), sec(CTA_HIT), 0.45)
    return sfx


def write_loop_wav(path, data, stereo_width=0.35):
    """Like make_audio.write_wav, but the right channel's 12 ms delay wraps round instead of starting silent."""
    data = data / (np.max(np.abs(data)) or 1.0) * 0.89
    right = np.roll(data, int(0.012 * SR))
    frames = np.stack([data, right * (1 - stereo_width) + data * stereo_width], axis=1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(frames, -1, 1) * 32767).astype("<i2").tobytes())


def main():
    n = int(round(LOOP * SR))
    length = n + int(TAIL * SR)
    mix = make_music(length) * 0.8 + make_sfx(length)
    # Fold the tail onto the start: whatever is still ringing at 34 s keeps ringing from 0 s.
    loop = mix[:n].copy()
    loop[: length - n] += mix[n:]
    loop = np.tanh(loop * 1.1)
    write_loop_wav(OUT, loop)
    print(f"booth audio {len(loop) / SR:.3f} s, {60 / BEAT:.2f} BPM -> {OUT}")


if __name__ == "__main__":
    main()
