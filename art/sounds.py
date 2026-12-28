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
from scipy.signal import butter, fftconvolve, istft, sosfilt, stft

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
    """A breath of fire."""
    t = seconds(length)
    roar = shaped(
        length,
        lambda t, f: band(f, 170, 1.1) * 1.4 + band(f, 750, 1.0) * 0.55 + band(f, 2600, 0.8) * 0.12,
    )
    flutter = 0.6 + 0.4 * wander(length, 22, -1, 1)
    return roar * flutter * swell(t, attack, length - attack - release, release)


def growl(length: float, pitches, rough: float = 0.5) -> np.ndarray:
    """A throat: a buzzing pitch through three resonances. `pitches` are (moment from 0 to 1, Hz)."""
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
    return np.tanh(out * 5) * 0.5


def flap(length: float = 0.2) -> np.ndarray:
    """One beat of a leather wing."""
    t = seconds(length)
    air = shaped(length, lambda t, f: band(f, 420 * np.exp(-t * 5) + 70, 0.9))
    return air * np.sin(np.pi * np.clip(t / length, 0, 1) ** 0.6) ** 2


def level(signal: np.ndarray, peak: float) -> np.ndarray:
    return signal / (np.max(np.abs(signal)) or 1) * peak


# The sounds.

GLASS = [(1, 1, 1.6), (2.0, 0.25, 1.1), (2.76, 0.4, 0.7), (5.4, 0.16, 0.35), (8.9, 0.05, 0.15)]
BELL = [(0.5, 0.5, 4), (1, 1, 3.2), (1.19, 0.5, 2.4), (1.5, 0.3, 2), (2, 0.6, 1.8), (2.74, 0.25, 1), (4.1, 0.12, 0.6)]
WOOD = [(1, 1, 0.12), (2.4, 0.5, 0.07), (4.1, 0.25, 0.04)]


def mark() -> np.ndarray:
    """A cross is cut into the glass: two short strokes."""

    def stroke(length: float, start: float, end: float) -> np.ndarray:
        t = seconds(length)
        scrape = shaped(length, lambda t, f: band(f, start + (end - start) * t / length, 0.35))
        grip = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * np.cumsum(wander(length, 40, 110, 190)) / RATE))
        return scrape * lowpass(grip, 900) * swell(t, 0.012, length * 0.35, length * 0.55)

    return hall(mix(0.3, (0, stroke(0.1, 2300, 3400)), (0.12, stroke(0.11, 3100, 2100))), 0.5, 0.12)


def unmark() -> np.ndarray:
    """A square is wiped clean."""
    length = 0.22
    wipe = shaped(length, lambda t, f: band(f, 1500 - 3500 * t, 0.7)) * swell(seconds(length), 0.05, 0.02, 0.14)
    return hall(wipe, 0.5, 0.12)


def land() -> np.ndarray:
    """A dragon lands: two beats of its wings, and its weight on the stone."""
    t = seconds(0.45)
    drop = 2 * np.pi * np.cumsum(38 + 45 * np.exp(-t * 18)) / RATE
    weight = np.sin(drop) * np.exp(-t * 11) + 0.35 * lowpass(rng.standard_normal(len(t)), 300) * np.exp(-t * 20)
    dust = shaped(0.5, lambda t, f: band(f, 900, 0.9) * np.exp(-t * 9)) * 0.5
    claws = sum((mix(0.45, (d, struck(p, WOOD, 0.12))) for d, p in ((0.01, 900), (0.03, 1230), (0.045, 1010))), silence(0.45))
    dry = mix(
        1.0,
        (0, flap(0.17) * 0.9),
        (0.15, flap(0.15)),
        (0.27, weight * 1.1),
        (0.27, dust),
        (0.27, claws * 0.07),
        (0.42, growl(0.4, [(0, 62), (0.4, 78), (1, 48)]) * swell(seconds(0.4), 0.08, 0.1, 0.22) * 0.22),
    )
    return hall(dry, 1.1, 0.25)


def leave() -> np.ndarray:
    """A dragon goes up in smoke."""
    length = 0.75
    puff = shaped(length, lambda t, f: band(f, 260 + 1100 * t, 1.0)) * swell(seconds(length), 0.04, 0.02, 0.65)
    return hall(mix(length, (0, puff), (0.03, flap(0.16) * 0.7), (0.05, crackle(0.6, 22, 0.5))), 1.0, 0.25)


def duel() -> np.ndarray:
    """Two dragons growl and trade fire."""
    length = 1.5
    dry = mix(
        length,
        (0, growl(0.85, [(0, 70), (0.35, 118), (1, 66)]) * swell(seconds(0.85), 0.1, 0.3, 0.42) * 0.8),
        (0.18, growl(0.95, [(0, 52), (0.4, 88), (1, 46)]) * swell(seconds(0.95), 0.12, 0.35, 0.45) * 0.7),
        (0.3, flames(1.1, 0.1, 0.65) * 0.9),
        (0.35, crackle(1.0, 38, 0.6)),
    )
    return hall(dry, 1.3, 0.25)


def hint() -> np.ndarray:
    """Three glass notes that rise."""
    notes = [(0, 587.33), (0.11, 880.0), (0.22, 1318.51)]
    return hall(mix(1.6, *((at, struck(pitch, GLASS, 1.3) * 0.8) for at, pitch in notes)), 1.6, 0.35)


def wrong() -> np.ndarray:
    """Check found a mistake: two dull knocks on oak."""
    knock = lambda pitch: struck(pitch, WOOD, 0.3) + 0.4 * lowpass(rng.standard_normal(int(0.3 * RATE)), 500) * np.exp(-seconds(0.3) * 45)  # noqa: E731
    return hall(mix(0.55, (0, knock(196)), (0.16, knock(147))), 0.9, 0.22)


def right() -> np.ndarray:
    """Check found none: one soft bell."""
    return hall(struck(587.33, BELL, 1.4) * 0.8, 1.4, 0.3)


def new() -> np.ndarray:
    """A new puzzle rolls in: a stone door, and a gust of smoke."""
    length = 1.5
    t = seconds(length)
    grind = shaped(length, lambda t, f: band(f, 95, 0.8) + 0.18 * band(f, 480, 0.6))
    grind *= (0.5 + 0.5 * wander(length, 26, 0, 1)) * swell(t, 0.25, 0.45, 0.7)
    gust = shaped(length, lambda t, f: band(f, 300 + 700 * np.sin(np.clip(t / length, 0, 1) * np.pi), 0.6))
    gust *= swell(t, 0.5, 0.1, 0.85)
    return hall(mix(length, (0, grind * 1.2), (0.05, gust * 0.7)), 1.4, 0.3)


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
    """The keep is safe: the dragons roar, a choir rises from minor to major, and bells ring."""
    length = 5.0
    low = voices([73.42, 146.83, 174.61, 220.0], 2.4, lambda t: swell(t, 0.7, 0.7, 1.0))
    high = voices([73.42, 146.83, 220.0, 293.66, 369.99], 3.4, lambda t: swell(t, 0.6, 1.0, 1.8))
    t = seconds(1.6)
    drum = np.sin(2 * np.pi * np.cumsum(52 + 26 * np.exp(-t * 14)) / RATE) * np.exp(-t * 3.2)
    bells = [(1.75, 587.33), (1.95, 739.99), (2.15, 880.0), (2.4, 1174.66)]
    dry = mix(
        length,
        (0.25, growl(1.5, [(0, 58), (0.3, 104), (0.7, 96), (1, 50)]) * swell(seconds(1.5), 0.15, 0.6, 0.7) * 0.42),
        (0.35, flames(1.6, 0.2, 0.9) * 0.3),
        (0.0, low * 1.1),
        (1.55, high * 1.4),
        (1.6, drum * 0.45),
        *((at, struck(pitch, BELL, 2.4) * 0.16) for at, pitch in bells),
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


def far() -> np.ndarray:
    """A dragon far away behind the hills."""
    call = growl(2.0, [(0, 78), (0.25, 142), (0.6, 128), (1, 70)], 0.3) * swell(seconds(2.0), 0.3, 0.7, 1.0)
    return lowpass(hall(call, 3.2, 0.9, 900), 700)


def looped(make, length: float, overlap: float = 4.0) -> np.ndarray:
    """A sound whose end runs into its start."""
    long = make(length + overlap)
    n = int(overlap * RATE)
    fade = np.sin(np.linspace(0, np.pi / 2, n))
    out = long[: int(length * RATE)].copy()
    out[:n] = out[:n] * fade + long[int(length * RATE) :][:n] * fade[::-1]
    return out


def night(length: float) -> np.ndarray:
    """Wind around the towers, and a torch on the wall."""
    middle = wander(length, 0.35, 260, 620)
    loud = wander(length, 0.3, 0.25, 1)

    def air(t, f):
        now = np.interp(t, seconds(length), middle)
        return (band(f, now, 0.45) + 0.55 * band(f, now * 0.4, 0.8) + 0.05 * band(f, now * 3.1, 0.12)) * np.interp(
            t, seconds(length), loud
        )

    hearth = shaped(length, lambda t, f: band(f, 130, 0.9) + 0.25 * band(f, 700, 0.8))
    hearth *= 0.5 + 0.5 * wander(length, 9, 0, 1)
    return shaped(length, air) * 0.8 + hearth * 0.12 + crackle(length, 5, 0.22)


def spell(length: float) -> np.ndarray:
    """A low hum under the wind that opens and closes, in D."""
    t = seconds(length)
    out = np.zeros_like(t)
    for pitch, loud in ((73.42, 1), (110.0, 0.7), (146.83, 0.6), (220.0, 0.28), (261.63, 0.16), (329.63, 0.12)):
        breathing = wander(length, 0.16, 0.15, 1)
        for cents in (-6, 0, 5):
            phase = 2 * np.pi * pitch * 2 ** (cents / 1200) * t + rng.uniform(0, 6)
            out += loud * breathing * (np.sin(phase) + 0.22 * np.sin(2 * phase) + 0.08 * np.sin(3 * phase)) / 3
    return out


# Each sound's function and its loudest point.
EFFECTS = {
    "mark": (mark, 0.4),
    "unmark": (unmark, 0.3),
    "land": (land, 0.8),
    "leave": (leave, 0.55),
    "duel": (duel, 0.85),
    "hint": (hint, 0.45),
    "wrong": (wrong, 0.6),
    "right": (right, 0.4),
    "new": (new, 0.6),
    "solved": (solved, 0.9),
    "owl": (owl, 0.3),
    "far": (far, 0.35),
}
# The ambience repeats after this many seconds. The files go on a little longer, because an MP3 has
# silence at its ends: the player loops from LOOP_START to LOOP_START + LOOP (src/audio/).
LOOP = 32.0
LOOP_START = 0.1


def write(name: str, signal: np.ndarray, rate: str) -> None:
    out = OUT / f"{name}.mp3"
    pcm = (np.clip(signal, -1, 1) * 32767).astype("<i2").tobytes()
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1"]
    command += ["-i", "-", "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", rate, str(out)]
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
        signal = make()
        signal = highpass(signal, 30)
        # Cut the echo's silent end.
        heard = np.nonzero(np.abs(signal) > np.max(np.abs(signal)) * 0.004)[0][-1]
        signal = signal[: heard + 1]
        tail = min(len(signal), int(0.05 * RATE))
        signal[-tail:] *= np.linspace(1, 0, tail)
        write(name, level(signal, peak), "32k" if name in ("owl", "far") else "64k")
    if not names or "ambience" in names:
        rng = np.random.default_rng(list(b"night"))
        wind = level(looped(night, LOOP), 0.5)
        rng = np.random.default_rng(list(b"spell"))
        hum = level(looped(spell, LOOP), 0.2)
        for name, signal, rate in (("wind", wind, "48k"), ("hum", hum, "24k")):
            write(name, np.concatenate([signal, signal[: int(3 * LOOP_START * RATE)]]), rate)


if __name__ == "__main__":
    main(sys.argv[1:])
