# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "scipy"]
# ///
"""Cuts the crackling fire out of a recording, into src/assets/sounds/fire.mp3 (`just fire`).

The recording is "Fire in the stove 2" by mcmikai, https://freesound.org/s/533428/, in the public
domain (CC0). Freesound's own MP3 of it is fetched, and cut, levelled and written again with ffmpeg.
"""

import subprocess
import urllib.request
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfiltfilt

RATE = 44100
SOURCE = "https://cdn.freesound.org/previews/533/533428_9735871-hq.mp3"
START, LENGTH = 4.0, 11.0
OUT = Path(__file__).parent.parent / "src/assets/sounds/fire.mp3"


def ffmpeg(arguments: list[str], data: bytes) -> bytes:
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *arguments]
    return subprocess.run(command, input=data, check=True, capture_output=True).stdout


def cut(recording: bytes, start: float, length: float) -> np.ndarray:
    """A passage of the recording: without its rumble, and with its loudest snaps held back."""
    window = ["-ss", str(start), "-t", str(length)]
    raw = ffmpeg(["-i", "-", *window, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], recording)
    sound = sosfiltfilt(butter(2, 90, "high", fs=RATE, output="sos"), np.frombuffer(raw, "<f4"))
    # Most snaps come out about a third of full scale, and none can startle.
    blocks = np.abs(sound[: len(sound) // 2205 * 2205]).reshape(-1, 2205).max(axis=1)
    sound = 0.75 * np.tanh(sound * 0.45 / np.percentile(blocks, 90))
    edge = np.linspace(0, 1, RATE // 50)
    sound[: len(edge)] *= edge
    sound[-len(edge) :] *= edge[::-1]
    return sound


def write(out: Path, sound: np.ndarray, bits: str) -> None:
    pcm = (sound * 32767).astype("<i2").tobytes()
    source = ["-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1"]
    ffmpeg([*source, "-codec:a", "libmp3lame", "-b:a", bits, str(out)], pcm)
    print(f"{out.name}: {len(sound) / RATE:.1f} s, {out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    with urllib.request.urlopen(SOURCE) as response:
        write(OUT, cut(response.read(), START, LENGTH), "48k")
