# SPDX-License-Identifier: GPL-3.0-or-later
"""The silhouettes as pictures, for the frame's shields."""

import sys
from functools import cache
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.append(str(Path(__file__).resolve().parents[1]))
import silhouettes  # noqa: E402


@cache
def emblem(name, size):
    """A white silhouette on black, size x size."""
    shape = getattr(silhouettes, name)()
    picture = Image.new("L", (1024, 1024))
    pen = ImageDraw.Draw(picture)
    for part in getattr(shape, "geoms", [shape]):
        pen.polygon([(x * 2, y * 2) for x, y in part.exterior.coords], fill=255)
        for hole in part.interiors:
            pen.polygon([(x * 2, y * 2) for x, y in hole.coords], fill=0)
    return picture.resize((size, size), Image.Resampling.LANCZOS)
