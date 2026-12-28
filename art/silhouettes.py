# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["shapely==2.2.0"]
# ///
"""Draw the silhouettes: the dragon, and the signs of the twists. `just silhouettes` runs this.

Each one is a function that builds a shape on a 512 x 512 grid from ribbons, spikes and smooth outlines.
The result is one filled SVG path each, in src/assets/silhouettes.ts.
"""

from math import cos, hypot, pi, sin
from pathlib import Path

from shapely import affinity
from shapely.geometry import MultiPolygon, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "silhouettes.ts"


# ----- the pen -----


def spline(points, steps=12, closed=False):
    """A smooth curve through points of any dimension (Catmull-Rom)."""
    count = len(points)
    padded = [points[0], *points, points[-1]]
    curve = []
    for i in range(count if closed else count - 1):
        a, b, c, d = (points[(i + k - 1) % count] if closed else padded[i + k] for k in range(4))
        for step in range(steps):
            t = step / steps
            curve.append(
                tuple(
                    0.5
                    * (
                        2 * q
                        + (r - p) * t
                        + (2 * p - 5 * q + 4 * r - s) * t**2
                        + (3 * q - p - 3 * r + s) * t**3
                    )
                    for p, q, r, s in zip(a, b, c, d)
                )
            )
    return curve if closed else [*curve, points[-1]]


def bend(a, via, b, steps=16):
    """A curve from a to b, pulled towards via."""
    ts = [i / steps for i in range(steps + 1)]
    return [
        tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(a, via, b)) for t in ts
    ]


def disk(x, y, radius):
    return Point(x, y).buffer(radius, 32)


def outline(points, steps=12):
    return Polygon(spline(points, steps, closed=True)).buffer(0)


def ribbon(points):
    """A stroke through (x, y, half width)."""
    curve = [disk(x, y, max(width, 0.3)) for x, y, width in spline(points, 20)]
    return unary_union([a.union(b).convex_hull for a, b in zip(curve, curve[1:])])


def spike(a, via_a, tip, via_b, b):
    """A curved thorn standing on the line from a to b."""
    return Polygon(bend(a, via_a, tip) + bend(tip, via_b, b)).buffer(0)


def spiral(x, y, start, turns, radii, widths, steps=40):
    points = []
    for i in range(steps + 1):
        t = i / steps
        angle = start + turns * 2 * pi * t
        radius = radii[0] + (radii[1] - radii[0]) * t
        points.append(
            (x + cos(angle) * radius, y + sin(angle) * radius, widths[0] + (widths[1] - widths[0]) * t)
        )
    return ribbon(points)


def melt(shape):
    """Fills hairline gaps where parts meet."""
    return shape.buffer(1.5).buffer(-1.5)


# ----- the pictures -----


def bat_wing(shoulder, elbow, wrist, tips, root, claw):
    """An arm, a membrane hanging in scallops between the finger tips, and slits beside the fingers."""

    def towards_wrist(point, share):
        return tuple(p + (w - p) * share for p, w in zip(point, wrist))

    first = tips[0]
    middle = towards_wrist(first, 0.5)
    lift = (first[1] - wrist[1]) * 0.12, (wrist[0] - first[0]) * 0.12
    edge = [wrist, *bend(wrist, (middle[0] + lift[0], middle[1] + lift[1]), first)]
    for a, b in zip(tips, [*tips[1:], root]):
        edge += bend(a, towards_wrist(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 0.51), b)
    membrane = Polygon([*edge, shoulder, elbow]).buffer(0)
    arm = ribbon([(*shoulder, 15), (*elbow, 11), (*wrist, 9)])
    slits = [
        ribbon(
            [(*towards_wrist(tip, 0.8), 1), (*towards_wrist(tip, 0.5), 5.2), (*towards_wrist(tip, 0.2), 1)]
        )
        for tip in tips[1:]
    ]
    return unary_union([membrane, arm, claw]).difference(unary_union(slits))


def dragon():
    # Drawn facing left, and mirrored at the end. Neck, body and tail are one ribbon.
    spine = [
        (206, 86, 19), (238, 98, 23), (256, 132, 27), (246, 176, 34), (228, 226, 47), (238, 290, 58),
        (280, 350, 50), (340, 388, 33), (406, 394, 22), (458, 368, 15), (480, 328, 9),
    ]  # fmt: skip
    barb = Polygon(
        bend((480, 332), (462, 336), (440, 330))
        + bend((440, 330), (462, 308), (466, 272))
        + bend((466, 272), (484, 302), (510, 312))
        + bend((510, 312), (492, 326), (480, 332))
    ).buffer(0)
    head = unary_union([
        outline([
            (250, 78), (228, 50), (196, 44), (172, 54), (146, 62), (120, 70), (108, 80), (110, 92), (132, 94),
            (160, 94), (178, 102), (160, 116), (136, 126), (130, 134), (152, 140), (186, 134), (216, 120), (240, 110),
        ], 10),
        spike((206, 52), (236, 38), (276, 2), (262, 46), (236, 74)),
        spike((228, 64), (264, 64), (306, 46), (280, 82), (244, 92)),
        spike((210, 118), (216, 138), (206, 160), (230, 146), (238, 118)),
        spike((186, 128), (184, 142), (172, 152), (196, 150), (206, 126)),
        Polygon([(128, 92), (136, 107), (144, 92)]),
        Polygon([(150, 93), (157, 105), (164, 94)]),
    ])  # fmt: skip
    eye = outline([(178, 74), (192, 64), (208, 68), (196, 79)], 8)
    crest = [
        affinity.translate(
            affinity.rotate(Polygon([(-10, 3), (5, -height), (10, 3)]), angle, origin=(0, 0)), x, y
        )
        for x, y, angle, height in [(262, 100, 40, 20), (282, 128, 66, 17)]
    ]

    def foot(x, y):
        return [
            ribbon([(x, y, 11), (x - 28, y + 8, 8), (x - 50, y + 30, 0.6)]),
            ribbon([(x, y, 11), (x - 10, y + 22, 8), (x - 20, y + 46, 0.6)]),
            ribbon([(x, y, 11), (x + 16, y + 16, 7), (x + 18, y + 42, 0.6)]),
        ]

    legs = [
        ribbon([(222, 316, 34), (184, 358, 25), (178, 398, 14), (158, 436, 11)]),
        ribbon([(284, 350, 34), (276, 404, 20), (296, 436, 13), (284, 462, 11)]),
        *foot(158, 436),
        *foot(284, 462),
    ]
    wings = unary_union([
        bat_wing(
            (262, 214), (330, 120), (394, 44), [(500, 96), (504, 212), (436, 254), (366, 258)], (268, 280),
            spike((382, 50), (384, 26), (366, 4), (402, 18), (406, 42)),
        ),
        bat_wing(
            (226, 226), (140, 206), (66, 150), [(8, 214), (18, 318), (84, 344), (152, 322)], (214, 290),
            spike((56, 156), (52, 130), (30, 112), (70, 116), (80, 142)),
        ),
    ])  # fmt: skip
    # A gap keeps the head and neck apart from the wing behind them.
    wings = wings.difference(head.union(ribbon(spine[:4])).buffer(9))
    body = unary_union([ribbon(spine), barb, head, *crest, *legs])
    return affinity.scale(melt(wings.union(body).difference(eye)), -1, 1, origin=(256, 256))


def griffin():
    def feather(a, b, width):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = hypot(dx, dy)
        nx, ny = -dy / length * width, dx / length * width
        x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        far = (b[0] - dx * 0.08 + nx * 0.75, b[1] - dy * 0.08 + ny * 0.75)
        return outline([a, (x + nx, y + ny), far, b, (x - nx * 0.8, y - ny * 0.8)], 10)

    wing = Polygon()
    for a, b in [
        ((272, 160), (130, 244)), ((246, 134), (80, 226)), ((226, 106), (44, 182)),
        ((212, 82), (24, 128)), ((206, 62), (22, 70)), ((214, 50), (40, 14)),
    ]:  # fmt: skip
        blade = feather(a, b, 21)
        wing = wing.difference(blade.buffer(6)).union(blade)
    wing = wing.union(ribbon([(346, 208, 34), (282, 140, 30), (226, 72, 24), (214, 40, 14)]))

    head = unary_union([
        outline([
            (340, 110), (352, 72), (392, 56), (430, 66), (462, 92), (470, 128),
            (456, 144), (448, 122), (424, 118), (408, 132), (392, 150), (352, 150),
        ]),
        spike((352, 84), (338, 52), (318, 24), (368, 36), (384, 66)),
    ])  # fmt: skip
    spine = [(372, 120, 34), (362, 170, 48), (318, 226, 60), (246, 266, 54), (176, 286, 56), (140, 320, 44)]
    neck = ribbon([(372, 120, 34), (362, 170, 48), (340, 200, 40)])

    def talons(x, y):
        return [
            ribbon([(x, y, 9), (x + 22, y - 8, 7), (x + 38, y + 4, 0.6)]),
            ribbon([(x, y, 9), (x + 18, y + 10, 7), (x + 28, y + 28, 0.6)]),
            ribbon([(x, y, 9), (x - 2, y + 16, 6), (x + 4, y + 34, 0.6)]),
        ]

    legs = [
        ribbon([(352, 216, 34), (404, 232, 20), (440, 214, 13), (466, 220, 9)]),
        ribbon([(330, 250, 30), (372, 292, 19), (414, 296, 12), (438, 312, 8)]),
        *talons(462, 220),
        *talons(434, 312),
        ribbon([(170, 304, 56), (208, 364, 34), (176, 412, 18), (196, 458, 15), (230, 468, 11)]),
        ribbon([(134, 322, 44), (120, 384, 27), (76, 410, 16), (74, 452, 13), (104, 466, 10)]),
    ]
    tail = [
        ribbon([(128, 306, 16), (80, 340, 11), (36, 330, 10), (26, 292, 8), (40, 270, 7)]),
        outline([(26, 282), (34, 248), (64, 232), (66, 260), (52, 288)]),
    ]
    body = unary_union([ribbon(spine), head, *legs, *tail])
    return melt(wing.difference(head.union(neck).buffer(8)).union(body).difference(disk(412, 92, 8)))


def ghost():
    robe = outline([
        (256, 96), (312, 128), (336, 200), (344, 290), (368, 372), (410, 436), (436, 482), (388, 462), (352, 440),
        (340, 494), (306, 452), (270, 506), (240, 452), (196, 490), (188, 440), (140, 462), (86, 470), (134, 420),
        (158, 360), (168, 280), (176, 200), (200, 128),
    ])  # fmt: skip
    arm = unary_union([
        ribbon([(188, 196, 30), (120, 220, 22), (76, 176, 14), (58, 128, 9)]),
        *(ribbon([(58, 130, 8), (58 + a, 106, 6), (58 + b, 76, 0.6)]) for a, b in [(-20, -38), (-4, -8), (12, 26)]),
    ])  # fmt: skip
    crown = Polygon([(194, 116), (172, 26), (218, 66), (256, 4), (294, 66), (340, 26), (318, 116)])
    eye = outline([(210, 146), (236, 152), (246, 172), (222, 176)])
    holes = [
        eye,
        affinity.scale(eye, -1, 1, origin=(256, 0)),
        outline([(238, 204), (256, 196), (274, 204), (270, 246), (256, 262), (242, 246)]),
        ribbon([(204, 104, 4), (256, 112, 4), (308, 104, 4)]),
    ]
    whole = unary_union([robe, arm, affinity.scale(arm, -1, 1, origin=(256, 0)), crown])
    return melt(whole.difference(unary_union(holes)))


def fire():
    flame = outline([
        (256, 504), (150, 482), (88, 400), (92, 300), (142, 226), (150, 290), (184, 310), (178, 214), (222, 120),
        (300, 10), (296, 112), (352, 186), (366, 262), (396, 222), (400, 170), (438, 262), (432, 372), (384, 458),
    ])  # fmt: skip
    hollow = outline([
        (258, 474), (196, 440), (190, 380), (224, 330), (238, 366), (262, 330), (268, 262), (322, 344), (330, 404),
        (306, 452),
    ])  # fmt: skip
    core = outline([(260, 466), (232, 440), (236, 408), (262, 366), (288, 408), (288, 444)], 10)
    return flame.difference(hollow).union(core)


def portal():
    arms = [spiral(256, 256, i * pi / 2, 0.62, (72, 246), (30, 2)) for i in range(4)]
    return melt(unary_union([*arms, disk(256, 256, 88)]).difference(disk(256, 256, 46)))


def fog():
    def bank(y, start, end, width, up):
        length, radius = end - start, width * 2
        turn = 0.74 if (length > 0) != (up > 0) else -0.74
        return [
            ribbon([
                (start, y, 3), (start + length * 0.3, y + 10, width * 0.8), (start + length * 0.7, y - 6, width),
                (end, y, width),
            ]),
            spiral(end, y - radius * up, up * pi / 2, turn, (radius, radius * 0.66), (width, width * 0.4)),
        ]  # fmt: skip

    return unary_union([*bank(156, 20, 372, 28, 1), *bank(290, 496, 124, 26, 1), *bank(390, 16, 372, 28, -1)])


# ----- the file -----


def path(shape):
    """An SVG path in whole numbers. Holes run the other way round, so either fill rule works."""
    parts = shape.geoms if isinstance(shape, MultiPolygon) else [shape]
    commands = []
    for part in parts:
        if part.area < 20:
            continue
        part = orient(part)
        for ring in [part.exterior, *part.interiors]:
            points = [(round(x), round(y)) for x, y in ring.simplify(0.5).coords[:-1]]
            points = [p for i, p in enumerate(points) if p != points[i - 1]]
            steps = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:])]
            commands.append("M{} {}l".format(*points[0]) + " ".join(f"{x} {y}" for x, y in steps) + "z")
    return "".join(commands).replace(" -", "-")


HEADER = """\
// SPDX-License-Identifier: GPL-3.0-or-later
// Made by art/silhouettes.py (`just silhouettes`). Don't edit it by hand.

/** Each silhouette as one filled SVG path on a 512 × 512 grid. */
export const SILHOUETTES = {
"""


def main():
    lines = [
        f'  {draw.__name__}:\n    "{path(draw())}",\n' for draw in (dragon, griffin, ghost, fire, portal, fog)
    ]
    OUT.write_text(
        HEADER + "".join(lines) + "} as const;\nexport type Silhouette = keyof typeof SILHOUETTES;\n"
    )


if __name__ == "__main__":
    main()
