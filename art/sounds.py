# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "scipy"]
# ///
"""Makes the game's sounds from noise and sine waves, into src/assets/sounds/ (`just sounds`).

Nothing is sampled. Each sound is a function that returns a mono signal; `main` levels it and
writes it as an MP3 with ffmpeg. The same program always makes the same sounds.
"""

import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, istft, resample_poly, sosfilt, stft

RATE = 44100
OUT = Path(__file__).parent.parent / "src/assets/sounds"
rng = np.random.default_rng(8)


# Tools.


def seconds(length: float) -> np.ndarray:
    return np.arange(int(length * RATE)) / RATE


def silence(length: float) -> np.ndarray:
    return np.zeros(int(length * RATE))


def mix(length: float, *parts: tuple[float, np.ndarray]) -> np.ndarray:
    """Lays signals over one another, each starting at its own second."""
    out = silence(length)
    for start, signal in parts:
        at = int(start * RATE)
        n = min(len(signal), len(out) - at)
        out[at : at + n] += signal[:n]
    return out


def shaped(length: float, strength) -> np.ndarray:
    """Noise whose spectrum changes: strength(t, f) gives how loud each frequency is at each time."""
    size = 1024
    noise = rng.standard_normal(int(length * RATE) + size)
    f, t, bands = stft(noise, RATE, nperseg=size)
    _, out = istft(bands * strength(t[None, :], np.maximum(f[:, None], 1.0)), RATE, nperseg=size)
    return out[: int(length * RATE)]


def band(f, middle, octaves):
    """A soft hill in the spectrum, this many octaves wide."""
    return np.exp(-0.5 * (np.log2(f / middle) / octaves) ** 2)


def wander(length: float, speed: float, low: float, high: float) -> np.ndarray:
    """A value that drifts between two others, changing `speed` times a second."""
    points = rng.uniform(low, high, int(length * speed) + 4)
    x = seconds(length) * speed + 1
    i = x.astype(int)
    u = x - i
    u = u * u * (3 - 2 * u)
    return points[i] * (1 - u) + points[i + 1] * u


def swell(t, attack: float, hold: float, release: float):
    """Rises, stays, and falls away smoothly."""
    up = np.clip(t / attack, 0, 1)
    down = np.clip((t - attack - hold) / release, 0, 1)
    return np.sin(up * np.pi / 2) ** 2 * np.cos(down * np.pi / 2) ** 2


def lowpass(signal: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    return sosfilt(butter(order, cutoff, "low", fs=RATE, output="sos"), signal)


def highpass(signal: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    return sosfilt(butter(order, cutoff, "high", fs=RATE, output="sos"), signal)


def hall(signal: np.ndarray, length: float = 1.8, wet: float = 0.3, dark: float = 3500) -> np.ndarray:
    """The echo of a stone hall. The high frequencies die away first."""
    t = seconds(length)
    room = rng.standard_normal(len(t)) * np.exp(-t * 6.9 / length)
    bright = np.exp(-t * 9 / length)
    room = lowpass(room, dark) * (1 - bright) + room * bright
    room[: int(0.012 * RATE)] = 0
    room /= np.sqrt(np.sum(room**2))
    out = np.concatenate([signal, silence(length)])
    out[: len(signal)] *= 1 - wet * 0.5
    echo = fftconvolve(signal, room)[: len(out)]
    out[: len(echo)] += wet * echo
    return out


def struck(pitch: float, partials, length: float) -> np.ndarray:
    """Something struck: (ratio, loudness, seconds to die away) for each partial."""
    t = seconds(length)
    out = np.zeros_like(t)
    for ratio, loud, decay in partials:
        out += loud * np.sin(2 * np.pi * pitch * ratio * t + rng.uniform(0, 6)) * np.exp(-t * 4.6 / decay)
    return out * np.clip(t / 0.002, 0, 1) * np.clip((length - t) / (length * 0.4), 0, 1)


def crackle(length: float, rate: float, loud: float = 1.0) -> np.ndarray:
    """Wood that cracks in a fire, `rate` times a second."""
    out = silence(length)
    for at in np.sort(rng.uniform(0, length, rng.poisson(rate * length))):
        snap = rng.standard_normal(int(rng.uniform(0.002, 0.014) * RATE))
        snap *= np.exp(-np.linspace(0, 6, len(snap)))
        snap = snap * rng.pareto(2.2) * 0.25
        i = int(at * RATE)
        n = min(len(snap), len(out) - i)
        out[i : i + n] += np.clip(snap[:n], -1.2, 1.2)
    return loud * lowpass(highpass(out, 700), 6500)


def flames(length: float, attack: float, release: float) -> np.ndarray:
    """A breath of fire: one rush of air that swells, opens and sinks. Any faster change sounds like a broken speaker."""
    t = seconds(length)
    shape = swell(t, attack, length - attack - release, release)
    push = wander(length, 4, 0.75, 1)

    def rush(t, f):
        open_ = np.interp(t, seconds(length), shape)
        return band(f, 130 + 120 * open_, 0.9) + 0.75 * band(f, 380 + 420 * open_, 1.0) + 0.14 * open_ * band(f, 2400, 0.8)

    fire = shaped(length, rush)
    return fire / np.std(fire) * 0.25 * shape * push


def roar(length: float, pitches) -> np.ndarray:
    """A dragon close by: a deep steady voice with breath in it, dark, and as wide as its chest."""
    t = seconds(length)
    moments, values = zip(*pitches, strict=True)
    pitch = np.interp(t / length, moments, values)
    # Straight lines between the pitches would be heard as corners.
    n = int(0.12 * RATE)
    pitch = np.convolve(np.pad(pitch, n, "edge"), np.hanning(n) / np.hanning(n).sum(), "same")[n:-n]
    out = np.zeros_like(t)
    for detune, loud in ((1, 1), (0.5, 0.5), (1.008, 0.6)):
        # Made four times finer and brought down, so no harmonic folds back as a wrong note.
        fine = np.interp(np.arange(len(t) * 4) / 4, np.arange(len(t)), pitch * detune * (1 + 0.012 * wander(length, 5, -1, 1)))
        phase = np.cumsum(fine) / (RATE * 4) + rng.uniform()
        out += loud * resample_poly(2 * (phase % 1) - 1, 1, 4)[: len(t)]
    breath = rng.standard_normal(len(t)) * 0.55
    f, times, bands = stft(out + breath, RATE, nperseg=2048, noverlap=1536)
    f = np.maximum(f[:, None], 1.0)
    mouth = np.sin(np.clip(times / length, 0, 1) * np.pi)[None, :]
    throat = (
        band(f, 85, 0.7)
        + band(f, 230 + 150 * mouth, 0.5)
        + 0.5 * mouth * band(f, 560 + 260 * mouth, 0.4)
        + 0.06 * mouth * band(f, 1700, 0.5)
    )
    _, out = istft(bands * throat, RATE, nperseg=2048, noverlap=1536)
    out = np.pad(out, (0, max(0, len(t) - len(out))))[: len(t)]
    return out / np.std(out) * 0.25


def growl(length: float, pitches, rough: float = 0.5) -> np.ndarray:
    """A dragon far away, which the echo makes smooth: a buzzing pitch through three resonances. `pitches` are (moment from 0 to 1, Hz)."""
    t = seconds(length)
    moments, values = zip(*pitches, strict=True)
    pitch = np.interp(t / length, moments, values) * (1 + 0.05 * wander(length, 30, -1, 1))
    phase = np.cumsum(pitch) / RATE
    buzz = 2 * (phase % 1) - 1
    # Every other beat of the throat is weaker, which makes it rough and low.
    buzz *= 1 - rough * (np.floor(phase) % 2) * wander(length, 14, 0.3, 1)
    buzz += rng.standard_normal(len(t)) * 0.35 * (0.4 + 0.6 * (1 - phase % 1))
    f, times, bands = stft(buzz, RATE, nperseg=1024)
    f = np.maximum(f[:, None], 1.0)
    opening = np.sin(np.clip(times / length, 0, 1) * np.pi)[None, :]
    throat = (
        band(f, 260 + 160 * opening, 0.42)
        + 0.7 * band(f, 620 + 420 * opening, 0.3)
        + 0.25 * band(f, 1900 + 500 * opening, 0.35)
        + 0.5 * band(f, 90, 0.6)
    )
    _, out = istft(bands * throat, RATE, nperseg=1024)
    out = out[: len(t)] if len(out) >= len(t) else np.pad(out, (0, len(t) - len(out)))
    # Only the loudest moments are pressed down a little: more than that sounds broken.
    out /= np.sqrt(np.mean(out**2)) * 4
    return np.tanh(out)


def level(signal: np.ndarray, peak: float) -> np.ndarray:
    return signal / (np.max(np.abs(signal)) or 1) * peak


# The sounds.

GLASS = [(1, 1, 1.6), (2.0, 0.25, 1.1), (2.76, 0.4, 0.7), (5.4, 0.16, 0.35), (8.9, 0.05, 0.15)]
DING = [(1, 1, 0.9), (2.76, 0.3, 0.35), (5.4, 0.1, 0.15)]
# The minor third of a real bell (1.19) would rub against a major chord.
CLEAR_BELL = [(0.5, 0.35, 3), (1, 1, 2.6), (2, 0.5, 1.6), (3, 0.2, 1), (4.2, 0.08, 0.5)]
CHIME = [(1, 1, 2.2), (2.76, 0.35, 1.0), (5.4, 0.12, 0.4)]
WOOD = [(1, 1, 0.12), (2.4, 0.5, 0.07), (4.1, 0.25, 0.04)]


def mark() -> np.ndarray:
    """A cross is cut into the stone: a tap of the chisel for each stroke, and the grit it frees."""

    def cut(pitch: float, loud: float) -> np.ndarray:
        length = 0.13
        t = seconds(length)
        tap = struck(pitch, [(1, 1, 0.035), (2.7, 0.6, 0.02), (4.9, 0.3, 0.012)], length)
        grit = shaped(length, lambda t, f: band(f, 3400 - 12000 * t, 0.7)) * np.exp(-t * 38) * np.clip(t / 0.002, 0, 1)
        return (tap * 0.5 + grit * 1.6) * loud

    return hall(mix(0.3, (0, cut(1150, 1)), (0.13, cut(960, 0.75))), 0.5, 0.14)


def unmark() -> np.ndarray:
    """A square is wiped clean."""
    length = 0.22
    wipe = shaped(length, lambda t, f: band(f, 1500 - 3500 * t, 0.7)) * swell(seconds(length), 0.05, 0.02, 0.14)
    return hall(wipe, 0.5, 0.12)


def land() -> np.ndarray:
    """A dragon settles: its weight on the flagstones, rubble that rolls away, and a low breath."""
    t = seconds(0.8)
    drop = 2 * np.pi * np.cumsum(41 + 60 * np.exp(-t * 26)) / RATE
    weight = np.sin(drop) * np.exp(-t * 7) + 0.5 * lowpass(rng.standard_normal(len(t)), 240) * np.exp(-t * 16)
    slab = struck(152, [(1, 1, 0.25), (1.58, 0.6, 0.16), (2.44, 0.4, 0.1), (3.7, 0.2, 0.06)], 0.4)
    rubble = silence(0.8)
    for at in 0.06 + 0.6 * rng.random(9) ** 1.6:
        grain = np.exp(-seconds(0.05) * rng.uniform(70, 160)) * np.clip(seconds(0.05) / 0.001, 0, 1)
        stone = shaped(0.05, lambda t, f, middle=rng.uniform(500, 1600): band(f, middle, 0.5)) * grain
        stone *= rng.uniform(0.5, 1.6) * (1 - at)
        i = int(at * RATE)
        n = min(len(stone), len(rubble) - i)
        rubble[i : i + n] += stone[:n]
    breath = roar(0.95, [(0, 62), (0.35, 80), (1, 52)]) * swell(seconds(0.95), 0.25, 0.15, 0.55)
    dry = mix(1.3, (0, weight), (0, slab * 0.35), (0, rubble * 0.5), (0.22, breath * 0.8))
    return hall(dry, 1.4, 0.28)


def leave() -> np.ndarray:
    """A dragon goes up in smoke: a soft rush that rises and thins out."""
    length = 0.9
    puff = shaped(length, lambda t, f: band(f, 180 + 620 * t, 0.9)) * swell(seconds(length), 0.09, 0.03, 0.75)
    return hall(puff, 1.2, 0.3)


def duel(length: float) -> np.ndarray:
    """Two dragons roar and breathe fire at each other, one after the other."""
    voices = [[(0, 70), (0.3, 118), (0.6, 108), (1, 62)], [(0, 54), (0.35, 88), (0.6, 82), (1, 48)]]
    turns = max(2, round(length / 0.95))
    parts = []
    for i in range(turns):
        at = i * (length - 1.5) / (turns - 1)
        cry = rng.uniform(1.15, 1.4)
        parts.append((at, roar(cry, voices[i % 2]) * swell(seconds(cry), 0.14, cry - 0.8, 0.66)))
        breath = rng.uniform(1.2, 1.4)
        parts.append((at + 0.22, flames(breath, 0.3, 0.75) * 0.95))
    return hall(mix(length + 0.4, *parts), 1.7, 0.3)


def hint() -> np.ndarray:
    """Three glass notes that rise."""
    notes = [(0, 587.33), (0.11, 880.0), (0.22, 1318.51)]
    return hall(mix(1.6, *((at, struck(pitch, GLASS, 1.3) * 0.8) for at, pitch in notes)), 1.6, 0.35)


def wrong() -> np.ndarray:
    """Check found a mistake: two dull knocks on oak."""
    knock = lambda pitch: struck(pitch, WOOD, 0.3) + 0.4 * lowpass(rng.standard_normal(int(0.3 * RATE)), 500) * np.exp(-seconds(0.3) * 45)  # noqa: E731
    return hall(mix(0.55, (0, knock(196)), (0.16, knock(147))), 0.9, 0.22)


def right() -> np.ndarray:
    """Check found none: two small dings."""
    return hall(mix(1.1, (0, struck(1174.66, DING, 0.9) * 0.8), (0.15, struck(1760.0, DING, 0.9) * 0.6)), 1.0, 0.25)


def new() -> np.ndarray:
    """A new puzzle: chimes stir in the draught."""
    notes = [1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32]
    chimes = [
        (1.0 * (i / 9) ** 0.8 + rng.uniform(0, 0.05), struck(rng.choice(notes), CHIME, 1.7) * rng.uniform(0.3, 1))
        for i in range(10)
    ]
    return hall(mix(2.4, *((at, chime * 0.13) for at, chime in chimes)), 1.7, 0.3)


def voices(chord, length: float, envelope) -> np.ndarray:
    """A low choir that sings "ah"."""
    t = seconds(length)
    out = np.zeros_like(t)
    for pitch in chord:
        for _ in range(4):
            detuned = pitch * 2 ** (rng.normal(0, 7) / 1200)
            shake = 1 + 0.004 * np.sin(2 * np.pi * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6))
            phase = np.cumsum(detuned * shake) / RATE + rng.uniform()
            out += (2 * (phase % 1) - 1) / len(chord)
    f, _, bands = stft(out, RATE, nperseg=2048)
    f = np.maximum(f[:, None], 1.0)
    ah = band(f, 600, 0.35) + 0.6 * band(f, 1050, 0.25) + 0.15 * band(f, 2500, 0.2) + 0.5 * band(f, 200, 0.8)
    _, out = istft(bands * ah, RATE, nperseg=2048)
    return np.pad(out, (0, max(0, len(t) - len(out))))[: len(t)] * envelope(t)


def solved() -> np.ndarray:
    """The keep is safe: a choir rises from minor to major, and bells ring."""
    low = voices([73.42, 146.83, 174.61, 220.0], 2.4, lambda t: swell(t, 0.7, 0.7, 1.0))
    high = voices([73.42, 146.83, 220.0, 293.66, 369.99], 3.4, lambda t: swell(t, 0.6, 1.0, 1.8))
    bells = [(1.75, 587.33), (1.95, 739.99), (2.15, 880.0), (2.4, 1174.66)]
    dry = mix(
        5.0,
        (0.0, low * 1.1),
        (1.55, high * 1.4),
        *((at, struck(pitch, CLEAR_BELL, 2.4) * 0.13) for at, pitch in bells),
    )
    return hall(dry, 2.2, 0.38)


def owl() -> np.ndarray:
    """An owl in the distance."""

    def hoot(length: float, pitch: float) -> np.ndarray:
        t = seconds(length)
        bend = pitch * (1 + 0.05 * np.sin(np.pi * np.clip(t / length, 0, 1)))
        phase = 2 * np.pi * np.cumsum(bend) / RATE
        tone = np.sin(phase) + 0.18 * np.sin(2 * phase) + 0.05 * np.sin(3 * phase)
        breath = shaped(length, lambda t, f: band(f, pitch * 1.4, 0.4)) * 0.05
        return (tone * 0.5 + breath) * swell(t, length * 0.25, length * 0.3, length * 0.45)

    dry = mix(2.4, (0, hoot(0.38, 345)), (0.75, hoot(0.16, 335)), (0.98, hoot(0.16, 340)), (1.25, hoot(0.75, 350)))
    return lowpass(hall(dry, 2.6, 0.5, 1800), 1800)


def far(calls) -> np.ndarray:
    """A dragon far away behind the hills. `calls` are (start, length, highest pitch)."""
    parts = [
        (
            at,
            growl(long, [(0, top * 0.55), (0.25, top), (0.6, top * 0.9), (1, top * 0.5)], 0.3)
            * swell(seconds(long), long * 0.15, long * 0.35, long * 0.5),
        )
        for at, long, top in calls
    ]
    end = max(at + long for at, long, _ in calls)
    return lowpass(hall(mix(end, *parts), 3.2, 0.9, 900), 700)


def looped(make, length: float, overlap: float = 4.0) -> np.ndarray:
    """A sound whose end runs into its start."""
    long = make(length + overlap)
    n = int(overlap * RATE)
    fade = np.sin(np.linspace(0, np.pi / 2, n))
    out = long[: int(length * RATE)].copy()
    out[:n] = out[:n] * fade + long[int(length * RATE) :][:n] * fade[::-1]
    return out


def wind(length: float) -> np.ndarray:
    """Wind around the towers, in gusts: the harder it blows, the higher it sings."""
    t = seconds(length)
    gusts = np.zeros_like(t)
    at = 0.6
    while at < length:
        rise, fall, force = rng.uniform(0.9, 1.8), rng.uniform(2.0, 3.6), rng.uniform(0.45, 1)
        gusts = np.maximum(gusts, force * swell(t - at, rise, 0.3, fall) * (t >= at))
        at += rise + fall * rng.uniform(0.7, 1.3) + rng.uniform(0, 1.5)
    force = np.clip(0.16 + 0.84 * gusts, 0, 1) * wander(length, 1.6, 0.85, 1)
    middle = 230 + 390 * force * wander(length, 0.6, 0.85, 1.1)

    def air(t, f):
        now, loud = np.interp(t, seconds(length), middle), np.interp(t, seconds(length), force)
        return (band(f, now, 0.45) + 0.55 * band(f, now * 0.4, 0.8) + 0.05 * loud * band(f, now * 3.1, 0.12)) * loud

    return shaped(length, air)


def fire(length: float) -> np.ndarray:
    """Torches on the wall: small snaps all the time and a big one now and then, with silence between them."""
    return np.tanh(crackle(length, 9, 1.2) + crackle(length, 1.2, 2.4))


# The hum's harmonies: the notes of each and how loud they are. The player goes from one to the next.
HARMONIES = {
    "hum1": ((73.42, 1), (110.0, 0.7), (146.83, 0.6), (220.0, 0.28), (261.63, 0.16), (329.63, 0.12)),  # D minor
    "hum2": ((58.27, 0.9), (116.54, 0.8), (146.83, 0.55), (174.61, 0.4), (220.0, 0.26), (261.63, 0.12)),  # B flat
    "hum3": ((65.41, 0.9), (98.0, 0.8), (130.81, 0.6), (196.0, 0.35), (293.66, 0.16), (329.63, 0.12)),  # C
    "hum4": ((49.0, 0.7), (98.0, 0.9), (146.83, 0.6), (196.0, 0.3), (233.08, 0.2), (349.23, 0.1)),  # G minor
}


def hum(length: float, chord) -> np.ndarray:
    """A low hum that opens and closes."""
    t = seconds(length)
    out = np.zeros_like(t)
    for pitch, loud in chord:
        breathing = wander(length, 0.25, 0.25, 1)
        for cents in (-6, 0, 5):
            phase = 2 * np.pi * pitch * 2 ** (cents / 1200) * t + rng.uniform(0, 6)
            out += loud * breathing * (np.sin(phase) + 0.22 * np.sin(2 * phase) + 0.08 * np.sin(3 * phase)) / 3
    return out


# Each sound's function and its loudest point.
EFFECTS = {
    "mark": (mark, 0.4),
    "unmark": (unmark, 0.3),
    "land": (land, 0.75),
    "leave": (leave, 0.55),
    "duel1": (lambda: duel(2.2), 0.65),
    "duel2": (lambda: duel(3.3), 0.65),
    "hint": (hint, 0.45),
    "wrong": (wrong, 0.6),
    "right": (right, 0.3),
    "new": (new, 0.5),
    "solved": (solved, 0.65),
    "owl": (owl, 0.3),
    "far1": (lambda: far([(0, 1.1, 120)]), 0.3),
    "far2": (lambda: far([(0, 2.0, 142)]), 0.35),
    "far3": (lambda: far([(0, 1.2, 104), (1.5, 3.0, 156)]), 0.35),
}
RICH = ("solved", "land", "duel1", "duel2")
DARK = ("owl", "far1", "far2", "far3")

# What goes on all the time: the function, its loudest point, how many seconds until it repeats, and
# the file's bit rate and sample rate. The files go on a little longer, because an MP3 has silence at
# its ends: the player loops from LOOP_START on (src/audio/).
LOOPS = {
    "wind": (wind, 0.55, 23.0, "32k", 32000),
    "fire": (fire, 0.6, 16.0, "32k", 32000),
    **{name: (lambda length, chord=chord: hum(length, chord), 0.25, 12.0, "16k", 16000) for name, chord in HARMONIES.items()},
}
LOOP_START = 0.1


def write(name: str, signal: np.ndarray, bits: str, rate: int = RATE) -> None:
    out = OUT / f"{name}.mp3"
    pcm = (np.clip(signal, -1, 1) * 32767).astype("<i2").tobytes()
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1"]
    command += ["-i", "-", "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", bits, "-ar", str(rate), str(out)]
    subprocess.run(command, input=pcm, check=True)
    print(f"{name}: {len(signal) / RATE:.2f} s, {out.stat().st_size / 1024:.0f} KB")


def main(names: list[str]) -> None:
    global rng
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (make, peak) in EFFECTS.items():
        if names and name not in names:
            continue
        # A seed of its own, so changing one sound leaves the others as they are.
        rng = np.random.default_rng(list(name.encode()))
        signal = highpass(make(), 30)
        # Cut the echo's silent end.
        heard = np.nonzero(np.abs(signal) > np.max(np.abs(signal)) * 0.004)[0][-1]
        signal = signal[: heard + 1]
        tail = min(len(signal), int(0.05 * RATE))
        signal[-tail:] *= np.linspace(1, 0, tail)
        write(name, level(signal, peak), "32k" if name in DARK else "64k" if name == "solved" else "56k")
    for name, (make, peak, length, bits, rate) in LOOPS.items():
        if names and name not in names:
            continue
        rng = np.random.default_rng(list(name.encode()))
        signal = level(looped(make, length), peak)
        write(name, np.concatenate([signal, signal[: int(3 * LOOP_START * RATE)]]), bits, rate)


if __name__ == "__main__":
    main(sys.argv[1:])
