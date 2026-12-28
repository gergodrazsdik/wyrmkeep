# SPDX-License-Identifier: GPL-3.0-or-later
"""A height map to carve in: tubes, plates, leaves, towers and heads, and the light that falls on them."""

import numpy as np, math
from numba import njit
from scipy import ndimage
from PIL import Image, ImageDraw
from pathlib import Path
from emblems import emblem as emblem_picture

PICTURES = Path(__file__).resolve().parents[2] / "src" / "assets" / "carving"
K = 4.0
NONE, SCALE, BARK, BRICK, SHINGLE, SKIN, FLUTE, PLAIN = 0, 1, 2, 3, 4, 5, 6, 7


@njit(cache=True)
def _tube(Z, U, V, R, KD, P, pts, kind, k, ox, oy, s0, flat):
    h, w = Z.shape
    s = s0
    for i in range(len(pts) - 1):
        ax, ay, az, ar = pts[i]
        bx, by, bz, br = pts[i + 1]
        L = math.hypot(bx - ax, by - ay)
        L3 = math.sqrt(L * L + (bz - az) ** 2)
        n = max(1, int(L3 * k / max(1.0, min(ar, br) * k * 0.10)))
        tx = (bx - ax) / (L + 1e-6)
        ty = (by - ay) / (L + 1e-6)
        for j in range(n):
            t = j / n
            x = ax + (bx - ax) * t
            y = ay + (by - ay) * t
            z = az + (bz - az) * t
            r = ar + (br - ar) * t
            ss = s + L3 * t
            if r <= 0.05:
                continue
            x0 = max(0, int((x - r - ox) * k))
            x1 = min(w - 1, int((x + r - ox) * k) + 1)
            y0 = max(0, int((y - r - oy) * k))
            y1 = min(h - 1, int((y + r - oy) * k) + 1)
            for py in range(y0, y1 + 1):
                dy = (py + 0.5) / k + oy - y
                for px in range(x0, x1 + 1):
                    dx = (px + 0.5) / k + ox - x
                    q = r * r - dx * dx - dy * dy
                    if q > 0:
                        zz = z + math.sqrt(q) * flat
                        if zz > Z[py, px]:
                            Z[py, px] = zz
                            U[py, px] = ss + dx * tx + dy * ty
                            V[py, px] = (dx * -ty + dy * tx) / r
                            R[py, px] = r
                            KD[py, px] = kind
                            P[py, px] = 1
        s += L3
    return s


@njit(cache=True)
def _tri(Z, U, V, R, KD, a, b, c, kind, k, ox, oy):
    h, w = Z.shape
    x = [(q[0] - ox) * k for q in (a, b, c)]
    y = [(q[1] - oy) * k for q in (a, b, c)]
    d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
    if abs(d) < 1e-9:
        return
    for py in range(max(0, int(min(y))), min(h - 1, int(max(y)) + 1) + 1):
        for px in range(max(0, int(min(x))), min(w - 1, int(max(x)) + 1) + 1):
            fx = px + 0.5
            fy = py + 0.5
            l0 = ((y[1] - y[2]) * (fx - x[2]) + (x[2] - x[1]) * (fy - y[2])) / d
            l1 = ((y[2] - y[0]) * (fx - x[2]) + (x[0] - x[2]) * (fy - y[2])) / d
            l2 = 1 - l0 - l1
            if l0 >= -0.02 and l1 >= -0.02 and l2 >= -0.02:
                z = l0 * a[2] + l1 * b[2] + l2 * c[2]
                if z > Z[py, px]:
                    Z[py, px] = z
                    KD[py, px] = kind
                    U[py, px] = l0 * a[3] + l1 * b[3] + l2 * c[3]
                    V[py, px] = l0 * a[4] + l1 * b[4] + l2 * c[4]
                    R[py, px] = 1


@njit(cache=True)
def _disp(Z, U, V, R, KD, P, k):
    h, w = Z.shape
    for y in range(h):
        for x in range(w):
            kd = KD[y, x]
            if kd == 1:
                r = R[y, x]
                v = max(-1.0, min(1.0, V[y, x]))
                p = max(1.7, min(3.7, 1.0 + r * 0.24))
                p = round(p * 3) / 3
                a = math.asin(v) * r
                if v > 0.42 and r > 4:  # belly plates
                    q = U[y, x] / (p * 1.25)
                    Z[y, x] += (q - math.floor(q)) * 0.9 - 0.45
                else:
                    q = U[y, x] / p
                    row = math.floor(q)
                    best = -9.0
                    for o in (0, 1):  # this row and the one it overlaps
                        rw = row - o
                        c = a / (p * 1.12) + (0.5 if int(rw) % 2 else 0.0)
                        fx = c - math.floor(c) - 0.5
                        fy = q - rw
                        lim = 1.45 - fx * fx * 2.6
                        if fy < lim:
                            hh = 0.35 + fy * 0.55 - abs(fx) * 0.35 + (0.12 if abs(fx) < 0.07 else 0)
                            if o == 1:
                                hh -= 0
                            if hh > best:
                                best = hh
                    Z[y, x] += (best if best > -5 else 0) * min(1.5, p * 0.42) * (1 - v * v * 0.5) - 0.4
            elif kd == 2:
                r = R[y, x]
                a = math.asin(max(-1.0, min(1.0, V[y, x])))
                s = U[y, x]
                q = math.sin(a * 6 + s * 0.055 + math.sin(s * 0.11) * 0.8) + 0.6 * math.sin(
                    a * 13 - s * 0.09 + 1.7 * math.sin(s * 0.05)
                )
                Z[y, x] += q * min(0.7, r * 0.09)
            elif kd == 5:
                Z[y, x] += math.sin(V[y, x] * 9.4 + U[y, x] * 2) * 0.12


class Relief:
    def __init__(s, x0, y0, x1, y1, k=K):
        s.k = k
        s.ox, s.oy = x0, y0
        s.w = int(round((x1 - x0) * k))
        s.h = int(round((y1 - y0) * k))
        f = lambda v, t=np.float32: np.full((s.h, s.w), v, t)
        s.Z = f(-1e3)
        s.U = f(0)
        s.V = f(0)
        s.R = f(1)
        s.KD = f(0, np.int8)
        s.P = f(0, np.int8)
        s.lit = []

    def curve(s, c, n=14):
        c = np.array(c, float)
        q = np.vstack([2 * c[0] - c[1], c, 2 * c[-1] - c[-2]])
        out = []
        for i in range(1, len(q) - 2):
            for j in range(n):
                t = j / n
                out.append(
                    0.5
                    * (
                        2 * q[i]
                        + (q[i + 1] - q[i - 1]) * t
                        + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t
                        + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t**3
                    )
                )
        out.append(c[-1])
        o = np.array(out)
        o[:, 3] = np.maximum(0.05, o[:, 3])
        return o

    def tube(s, c, kind=NONE, n=14, flat=1.0, s0=0):
        p = s.curve(c, n) if len(c) > 2 else np.array(c, float)
        _tube(s.Z, s.U, s.V, s.R, s.KD, s.P, p, kind, s.k, s.ox, s.oy, s0, flat)
        return p

    def ball(s, x, y, z, r, flat=1.0):
        s.tube([(x, y, z, r), (x + 0.01, y, z, r)], flat=flat)

    def patch(s, f, nu, nv, kind=NONE):  # f(u,v) -> x,y,z
        g = [[(*f(i / nu, j / nv), i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]
                _tri(s.Z, s.U, s.V, s.R, s.KD, a, b, c, kind, s.k, s.ox, s.oy)
                _tri(s.Z, s.U, s.V, s.R, s.KD, a, c, d, kind, s.k, s.ox, s.oy)

    def grid(s):
        y, x = np.mgrid[0 : s.h, 0 : s.w].astype(np.float32)
        return (x + 0.5) / s.k + s.ox, (y + 0.5) / s.k + s.oy

    def mask(s, poly):
        im = Image.new("L", (s.w, s.h))
        ImageDraw.Draw(im).polygon([((x - s.ox) * s.k, (y - s.oy) * s.k) for x, y in poly], fill=1)
        return np.array(im, bool)

    def put(s, box, z, m, kind=PLAIN):  # box slices; z on that window where m
        Z = s.Z[box]
        q = m & (z > Z)
        Z[q] = z[q]
        s.KD[box][q] = kind

    def win(s, x0, y0, x1, y1):
        a = lambda v, o, l: int(max(0, min(l, round((v - o) * s.k))))
        b = (slice(a(y0, s.oy, s.h), a(y1, s.oy, s.h)), slice(a(x0, s.ox, s.w), a(x1, s.ox, s.w)))
        yy, xx = np.mgrid[b[0], b[1]].astype(np.float32)
        return b, (xx + 0.5) / s.k + s.ox, (yy + 0.5) / s.k + s.oy

    def plate(s, poly, z, bevel=2, rise=2, rim=0, rimh=0, emblem=None, box=None, dome=0):
        xs = [p[0] for p in poly]
        ys = [p[1] for p in poly]
        b, X, Y = s.win(min(xs) - 1, min(ys) - 1, max(xs) + 1, max(ys) + 1)
        m = s.mask(poly)[b]
        d = ndimage.distance_transform_edt(m) / s.k
        t = np.clip(d / bevel, 0, 1)
        h = z + rise * np.sqrt(1 - (1 - t) ** 2)
        if rim:
            h = h - rimh * np.clip((d - rim) * 1.6, 0, 1)
        if dome:
            h = h + dome * np.clip(d / max(1, d.max()), 0, 1) ** 0.7
        if emblem is not None:
            n, cx, cy, sz, a = emblem
            e = emblem_picture(n, int(sz * s.k))
            E = np.zeros(m.shape, bool)
            q = np.array(e) > 128
            oy = int((cy - sz / 2 - s.oy) * s.k) - b[0].start
            ox = int((cx - sz / 2 - s.ox) * s.k) - b[1].start
            yy, xx = np.nonzero(q)
            yy += oy
            xx += ox
            ok = (yy >= 0) & (xx >= 0) & (yy < E.shape[0]) & (xx < E.shape[1])
            E[yy[ok], xx[ok]] = 1
            de = ndimage.distance_transform_edt(E) / s.k
            h = h + a * np.sqrt(np.clip(de / 1.3, 0, 1))
        s.put(b, h, m)

    def pit(s, x, y, rx, ry, depth, arch=False):
        b, X, Y = s.win(x - rx - 1, y - ry - 1, x + rx + 1, y + ry + 1)
        q = ((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2
        if arch:
            q = np.where(
                Y > y - ry + rx,
                np.maximum(np.abs(X - x) / rx, (Y - y) / ry),
                np.hypot((X - x) / rx, (Y - (y - ry + rx)) / rx),
            )
        s.Z[b] -= (depth * np.clip((1 - q) * 3, 0, 1)).astype(np.float32)

    # ---- castles
    def tower(s, x, w, y0, y1, z, roof=0, wins=(), flag=False, crown=True):
        b, X, Y = s.win(x - w, y0, x + w, y1)
        v = (X - x) / w
        c = np.sqrt(np.clip(1 - v * v, 0, 1))
        a = np.arcsin(np.clip(v, -1, 1)) * w
        r = (Y - y0) / 2.6
        row = np.floor(r)
        br = a / 4.2 + 0.5 * (row % 2)
        j = np.minimum(np.minimum(r - row, 1 - (r - row)) * 2.6, np.abs(br - np.round(br)) * 4.2)
        var = np.sin(np.floor(br + 0.5) * 12.9 + row * 78.2) * 0.18
        s.put(b, z + c * w * 0.85 + var - 0.5 * np.clip(1 - j / 0.42, 0, 1), np.abs(v) <= 1)
        for yy in (y0 + 2,):
            s.band(x, w * 1.12, yy - 2, yy + w * 0.42, z, 1.0)
        if roof:
            H = roof
            b, X, Y = s.win(x - w * 1.4, y0 - H, x + w * 1.4, y0 + 1.5)
            t = np.clip((Y - (y0 - H)) / H, 0, 1)
            ww = w * 1.32 * (t**1.12) + 0.35
            v = (X - x) / ww
            q = t * H / 2.5
            row = np.floor(q)
            a = np.arcsin(np.clip(v, -1, 1)) * ww / 2.6 + 0.5 * (row % 2)
            s.put(
                b,
                z
                + np.sqrt(np.clip(1 - v * v, 0, 1)) * ww * 0.85
                + (q - row) * 0.75
                - 0.35 * np.clip(1 - np.abs(a - np.round(a)) * 7, 0, 1),
                np.abs(v) <= 1,
            )
            s.tube([(x, y0 - H + 1, z + 1, 0.8), (x, y0 - H - 4.5, z + 1, 0.35)])
            s.ball(x, y0 - H - 1, z + 1, 1.25)
            if flag:
                s.patch(
                    lambda u, vv: (
                        x + u * 9,
                        y0 - H - 9 + vv * 5 * (1 - u * 0.35) + math.sin(u * 5) * 0.9,
                        z + 1.5 + math.sin(u * 7) * 0.6,
                    ),
                    10,
                    4,
                )
                s.tube([(x, y0 - H, z + 1, 0.45), (x, y0 - H - 10, z + 1, 0.4)])
        elif crown:
            s.band(x, w * 1.22, y0 - 3, y0 + 1, z, 0.8)
            n = 5
            b, X, Y = s.win(x - w * 1.3, y0 - 7, x + w * 1.3, y0 - 2.5)
            v = (X - x) / (w * 1.22)
            a = np.arcsin(np.clip(v, -1, 1)) / math.pi * n * 1.0
            s.put(
                b,
                z + np.sqrt(np.clip(1 - v * v, 0, 1)) * w * 0.9 + 0.8,
                (np.abs(v) <= 1) & ((a + 50.25) % 1 < 0.55),
            )
        for wx, wy, ww, hh in wins:
            s.window(x + wx, wy, ww, hh)

    def band(s, x, w, y0, y1, z, e):
        b, X, Y = s.win(x - w, y0, x + w, y1)
        v = (X - x) / w
        t = (Y - y0) / (y1 - y0)
        s.put(
            b,
            z
            + np.sqrt(np.clip(1 - v * v, 0, 1)) * w * 0.85
            + e * np.sin(np.clip(t, 0, 1) * math.pi) ** 0.5
            - 0.3,
            np.abs(v) <= 1,
        )

    def window(s, x, y, w, h):
        s.pit(x, y, w + 0.9, h + 0.9, -0.7, True)
        s.pit(x, y, w, h, 4.5, True)
        s.lit.append((round(x, 1), round(y, 1), w, h))

    def wall(s, x0, x1, y0, y1, z, teeth=True, brick=4.4):
        b, X, Y = s.win(x0, y0, x1, y1)
        r = (Y - y0) / 2.6
        row = np.floor(r)
        br = X / brick + 0.5 * (row % 2)
        j = np.minimum(np.minimum(r - row, 1 - (r - row)) * 2.6, np.abs(br - np.round(br)) * brick)
        var = np.sin(np.floor(br + 0.5) * 12.9 + row * 78.2) * 0.25
        s.put(b, z + var - 0.6 * np.clip(1 - j / 0.42, 0, 1), np.ones_like(X, bool))
        if teeth:
            b, X, Y = s.win(x0 - 0.5, y0 - 4.5, x1 + 0.5, y0 + 1.5)
            s.put(b, np.full_like(X, z + 1.1), (Y > y0 - 1) | (((X - x0) / 4.6) % 1 < 0.58))

    def gable(s, x, w, y, h, y1, z):
        s.wall(x - w, x + w, y, y1, z, False)
        s.plate([(x - w, y + 0.5), (x, y - h), (x + w, y + 0.5)], z - 1, 1, 1.2)
        for q in (-1, 1):
            s.tube([(x + q * (w + 1.5), y + 1.5, z + 1, 1.1), (x, y - h - 1, z + 1, 1.1)])
        s.ball(x, y - h - 2, z + 1, 1.5)

    # ---- dragons
    def head(s, x, y, ang, sz, flip=1, z=20, open_=0.3):  # profile head: x,y is where the neck ends
        ca, sa = math.cos(ang), math.sin(ang)
        at = lambda u, v, dz=0, r=1: (
            x + (u * ca - v * flip * sa) * sz,
            y + (u * sa + v * flip * ca) * sz,
            z + dz * sz,
            r * sz,
        )
        s.tube(
            [
                at(-0.35, 0.02, 0, 0.42),
                at(0, -0.02, 0.05, 0.46),
                at(0.35, -0.02, 0.05, 0.4),
                at(0.75, 0.02, 0.02, 0.29),
                at(1.1, 0.03, 0, 0.25),
                at(1.34, 0.08, -0.02, 0.17),
            ],
            n=10,
        )
        s.tube(
            [
                at(0.0, 0.22, -0.02, 0.34),
                at(0.35, 0.36 + open_ * 0.2, -0.04, 0.22),
                at(0.8, 0.38 + open_ * 0.45, -0.04, 0.16),
                at(1.15, 0.36 + open_ * 0.6, -0.05, 0.12),
                at(1.24, 0.31 + open_ * 0.6, -0.05, 0.07),
            ],
            n=10,
        )
        s.tube([at(1.05, -0.1, 0.18, 0.1), at(1.2, -0.12, 0.2, 0.1), at(1.3, -0.02, 0.16, 0.05)])
        s.tube(
            [
                at(0.12, -0.26, 0.28, 0.1),
                at(0.4, -0.28, 0.34, 0.13),
                at(0.68, -0.16, 0.28, 0.1),
                at(0.95, -0.12, 0.22, 0.05),
            ]
        )  # brow and nose ridge
        for a, b, c, l, r in ((-0.05, -0.3, 0.2, 1.15, 0.17), (-0.2, -0.1, 0.3, 0.85, 0.13)):
            s.tube(
                [
                    at(a, b, c, r),
                    at(a - 0.42 * l, b - 0.28 * l, c + 0.06, r * 0.85),
                    at(a - 0.85 * l, b - 0.34 * l, c + 0.05, r * 0.55),
                    at(a - 1.25 * l, b - 0.16 * l, c, 0.03),
                ],
                n=10,
            )
        for a, b in ((-0.15, 0.35), (0.08, 0.5), (0.32, 0.6)):
            s.tube(
                [at(a, b, 0.15, 0.1), at(a - 0.25, b + 0.16, 0.18, 0.07), at(a - 0.5, b + 0.2, 0.15, 0.02)],
                n=8,
            )
        for i in range(5):
            u = 0.55 + i * 0.15
            s.tube([at(u, 0.18, 0.16, 0.06), at(u + 0.02, 0.34, 0.17, 0.01)])
            if i < 4:
                s.tube(
                    [
                        at(u + 0.06, 0.36 + open_ * (0.3 + i * 0.07), 0.08, 0.05),
                        at(u + 0.07, 0.2 + open_ * (0.3 + i * 0.07), 0.1, 0.01),
                    ]
                )
        ex, ey, *_ = at(0.42, -0.1)
        s.pit(ex, ey, 0.17 * sz, 0.13 * sz, 0.16 * sz)
        s.ball(ex, ey, z + 0.27 * sz, 0.12 * sz)
        nx, ny, *_ = at(1.2, 0.0)
        s.pit(nx, ny, 0.06 * sz, 0.05 * sz, 0.14 * sz)
        m = at(1.25, 0.25 + open_ * 0.3)
        return dict(eye=(ex, ey, 0.12 * sz), mouth=m[:2])

    def wing(s, sh, el, wr, tips, z, skin_root=None, r=2.2, sag=3.5, claw=1):
        P = lambda a, b: np.array([*a, b], float)
        s.tube(
            [
                (*sh, z + 2, r * 1.35),
                (*[(a + b) / 2 for a, b in zip(sh, el)], z + 3, r * 1.15),
                (*el, z + 3, r * 1.05),
            ]
        )
        s.tube(
            [
                (*el, z + 3, r * 1.05),
                (*[(a + b) / 2 + q for a, b, q in zip(el, wr, (0, 0))], z + 3.6, r * 0.85),
                (*wr, z + 4, r * 0.95),
            ]
        )
        if claw:
            s.tube(
                [
                    (*wr, z + 4, r * 0.7),
                    (wr[0] + (wr[0] - el[0]) * 0.12, wr[1] + (wr[1] - el[1]) * 0.12 - 2, z + 5, r * 0.45),
                    (wr[0] + (wr[0] - el[0]) * 0.22, wr[1] + (wr[1] - el[1]) * 0.1 - 5, z + 4, 0.1),
                ]
            )
        ribs = []
        for i, (tx, ty, bow) in enumerate(tips):
            mx, my = (wr[0] + tx) / 2, (wr[1] + ty) / 2
            dx, dy = tx - wr[0], ty - wr[1]
            m = (mx - dy * bow, my + dx * bow)
            c = [(*wr, z + 3.5, r * 0.62), (*m, z + 3.2, r * 0.5), (tx, ty, z + 0.8, 0.25)]
            ribs.append(s.tube(c, n=16))
        if skin_root:
            ribs.append(
                np.array(
                    [
                        (*[a + (b - a) * t for a, b in zip(el, skin_root)], z + 2.5 - 1.5 * t, 1)
                        for t in np.linspace(0, 1, 33)
                    ]
                )
            )
        for a, b in zip(ribs, ribs[1:]):
            na, nb = len(a) - 1, len(b) - 1

            def f(u, v, a=a, b=b):
                q = u * (1 - 0.24 * 4 * v * (1 - v))
                p = a[int(round(q * na))] * (1 - v) + b[int(round(q * nb))] * v
                return (
                    p[0],
                    p[1],
                    p[2] - sag * 4 * v * (1 - v) * (0.35 + 0.65 * u) + math.sin(v * math.pi * 3) * 0.35 * u,
                )

            s.patch(f, 32, 12, SKIN)
        return ribs

    def leaf(s, x, y, a, l, w, z):
        ca, sa = math.cos(a), math.sin(a)

        def f(u, v):
            t = v * 2 - 1
            ww = w * math.sin(math.pi * u**0.75) * (1 + 0.12 * math.sin(u * 22))
            return (
                x + ca * u * l - sa * t * ww,
                y + sa * u * l + ca * t * ww,
                z
                + 2.2 * math.sin(u * 2.6)
                - 1.3 * abs(t) ** 1.5
                + (0.5 if abs(t) < 0.12 else 0)
                + 0.25 * math.sin(u * 20 - abs(t) * 7),
            )

        s.patch(f, 14, 8)


def fbm(h, w, sy, sx, seed, octv=4):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1
    t = 0
    for o in range(octv):
        gy, gx = max(2, int(h / sy * 2**o) + 3), max(2, int(w / sx * 2**o) + 3)
        g = r.random((gy, gx)).astype(np.float32)
        out += amp * np.array(Image.fromarray(g).resize((w, h), Image.BICUBIC))
        t += amp
        amp *= 0.5
    return out / t


@njit(cache=True)
def _shadow(Z, k, lx, ly, lz, steps):
    h, w = Z.shape
    out = np.ones((h, w), np.float32)
    n = math.hypot(lx, ly)
    dx = lx / n
    dy = ly / n
    sl = lz / n
    for y in range(h):
        for x in range(w):
            z = Z[y, x]
            if z < -500:
                continue
            m = 1.0
            d = 1.5
            for i in range(steps):
                px = int(x + dx * d)
                py = int(y + dy * d)
                if px < 0 or py < 0 or px >= w or py >= h:
                    break
                g = (z + d / k * sl + 0.25 - Z[py, px]) / (d / k) * 3.2
                if g < m:
                    m = g
                if m <= 0:
                    m = 0
                    break
                d *= 1.16
                d += 0.8
            out[y, x] = m
    return out


def shade(s, out, seed=1, horizontal=None, moss=1.0, edge=0, tone=1.0, wear=1.0, calm=None):
    WM = wear if calm is None else (wear * (1 - 0.8 * calm(s))).astype(np.float32)
    W3 = WM if np.isscalar(WM) else WM[..., None]
    _disp(s.Z, s.U, s.V, s.R, s.KD, s.P, s.k)
    Z = s.Z
    h, w = Z.shape
    on = Z > -500
    k = s.k
    floor = np.where(on, Z, edge)
    X, Y = s.grid()
    chisel = fbm(h, w, 9 * k / 1.0, 5 * k / 1.0, seed, 3)
    fine = fbm(h, w, 26 * k, 1.1 * k, seed + 1, 3)
    if horizontal is not None:
        fh = fbm(h, w, 1.1 * k, 26 * k, seed + 2, 3)
        fine = np.where(horizontal(X, Y), fh, fine)
    flat = lambda a, b, sd, o=3: (
        lambda v, q: np.where(horizontal(X, Y), q, v) if horizontal is not None else v
    )(fbm(h, w, a * k, b * k, sd, o), fbm(h, w, b * k, a * k, sd + 1, o) if horizontal is not None else None)
    # weather: chipped edges, raised grain, splits along the grain, worm holes
    soft = ndimage.gaussian_filter(floor, 1.3 * k)
    crest = np.clip((floor - soft) * 1.1, 0, 1) * on
    chip = np.clip((fbm(h, w, 7 * k, 5 * k, seed + 21, 3) - 0.55) * 9, 0, 1) * crest * WM
    F = floor - (floor - ndimage.gaussian_filter(floor, 0.7 * k)) * chip * 0.9 - chip * 0.5
    g2 = flat(34, 1.5, seed + 31)
    ridge = 1 - np.abs(g2 - 0.5) * 2
    F = F + (chisel - 0.5) * 0.9 + (fine - 0.5) * (0.35 + 0.3 * WM) + (ridge - 0.8) * 1.0 * WM
    c1 = np.abs(flat(46, 6.5, seed + 41, 4) - 0.5)
    gate = np.clip((fbm(h, w, 60 * k, 34 * k, seed + 45, 2) - 0.47) * 8, 0, 1)
    crack = np.clip(1 - c1 / (0.004 + 0.010 * gate), 0, 1) * gate * WM
    F = F - crack * 2.3
    rr = np.random.default_rng(seed + 50)
    holes = np.zeros((h, w), np.float32)
    m = int(h * w / k / k / 900 * wear)
    hy, hx = rr.integers(3, h - 3, m), rr.integers(3, w - 3, m)
    holes[hy, hx] = 1
    hole = np.clip(ndimage.gaussian_filter(holes, 0.34 * k) * (2 * np.pi * (0.34 * k) ** 2) * 1.6, 0, 1)
    F = F - hole * 1.6
    F = ndimage.gaussian_filter(F, 0.75)
    gy, gx = np.gradient(F, 1 / k)
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    nx, ny = -gx * nz, -gy * nz
    L = np.array([-0.46, -0.62, 0.64])
    L /= np.linalg.norm(L)
    dif = nx * L[0] + ny * L[1] + nz * L[2]
    sh = ndimage.gaussian_filter(
        _shadow(np.where(on, F, -1e3).astype(np.float32), k, L[0], L[1], L[2], 34), 1.6
    )
    ao = np.ones((h, w), np.float32)
    for r, a in ((1.1, 0.34), (3, 0.13), (8, 0.06), (18, 0.024)):
        ao *= np.exp(-np.clip(ndimage.gaussian_filter(F, r * k, truncate=2.5) - F, 0, None) * a)
    fill = np.clip(nx * 0.5 + ny * 0.25 + nz * 0.55, 0, 1)
    hv = nx * L[0] * 0.5 + ny * L[1] * 0.5 + nz * np.sqrt((1 + L[2]) / 2)
    spec = np.clip(nx * -0.25 + ny * -0.34 + nz * 0.905, 0, 1) ** 38
    lum = (np.clip(dif, 0, 1) * (0.12 + 0.88 * sh) * 1.02 + 0.16 * fill + 0.1) * ao
    ring = fbm(h, w, 60 * k, 9 * k, seed + 5, 2)
    al = 0.84 + 0.34 * (fine - 0.5) + 0.34 * (ring - 0.5) + 0.2 * (chisel - 0.5)
    base = np.stack([0.66 * al, 0.385 * al**1.15, 0.19 * al**1.3], -1)
    cav = np.clip(1 - ao, 0, 1)[..., None]
    base = base * (1 - cav * 0.55) + np.array([0.20, 0.085, 0.035]) * cav * 0.55
    if moss:
        n = fbm(h, w, 22 * k, 22 * k, seed + 9, 4)
        m = (
            np.clip((n - 0.53) * 7, 0, 1)
            * np.clip(-ny * 1.6 + 0.25 + cav[..., 0] * 0.9, 0, 1)
            * np.clip((Y - 90) / 620 * 0.8 + 0.25, 0, 1)
            * moss
        )
        m = np.clip(m, 0, 0.85)
        m_ = m
        m = m[..., None]
        g = fbm(h, w, 1.3 * k, 1.3 * k, seed + 11, 2)[..., None]
        base = base * (1 - m) + (np.array([0.20, 0.27, 0.07]) * (0.75 + 0.5 * g)) * m
        lum = lum * (1 + (g[..., 0] - 0.5) * m[..., 0] * 0.5)
    # colour: bleached silver where sun and rain reach, dark water stains, pale lichen
    if wear:
        up = np.clip(-ny * 0.9 + nz * 0.55, 0, 1)
        pat = (
            np.clip((fbm(h, w, 46 * k, 30 * k, seed + 61, 4) - 0.36) * 3.2, 0, 1)
            * np.clip(ao * 1.25 - 0.2, 0, 1)
            * (0.45 + 0.55 * up)
            * (1 - (m_ if moss else 0))
        )
        grey = np.array([0.52, 0.455, 0.375]) * (
            0.72 + 0.56 * (ridge[..., None] * 0.6 + fine[..., None] * 0.4)
        )
        q = (pat * 0.74 * WM)[..., None]
        base = base * (1 - q) + grey * q
        run = np.clip((flat(70, 7, seed + 71, 3) - 0.53) * 5, 0, 1) * np.clip(
            (fbm(h, w, 50 * k, 50 * k, seed + 75, 2) - 0.4) * 4, 0, 1
        )
        base *= 1 - (run * 0.5 * WM)[..., None]
        base = base * (1 - (chip * 0.45)[..., None]) + np.array([0.70, 0.52, 0.33]) * (chip * 0.45)[..., None]
        base *= 1 - (np.clip(crack * 0.75 + hole * 0.8, 0, 0.9))[..., None]
        ln = (
            np.clip((fbm(h, w, 5 * k, 5 * k, seed + 81, 3) - 0.66) * 14, 0, 1)
            * np.clip((fbm(h, w, 70 * k, 70 * k, seed + 85, 2) - 0.5) * 6, 0, 1)
            * up
            * WM
            * 0.6
        )
        base = base * (1 - ln[..., None]) + np.array([0.50, 0.54, 0.40]) * ln[..., None]
    warm = np.array([1.05, 1.0, 0.93])
    cool = np.array([0.62, 0.50, 0.78])
    t = np.clip(lum * 1.5, 0, 1)[..., None]
    c = (
        base * lum[..., None] * 1.62 * tone * (warm * t + cool * (1 - t))
        + spec[..., None]
        * (1 - 0.6 * W3)
        * np.array([0.30, 0.24, 0.17])
        * sh[..., None]
        * ao[..., None]
        * 0.55
    )
    c = np.clip(c, 0, None)
    c = c / (1 + c * 0.18)
    c = np.clip(c, 0, 1) ** (1 / 1.35)
    return np.dstack([c, on.astype(float)]).astype(np.float32)


def save(rgba, scale, path, q=82):
    a = rgba[..., 3:]
    p = np.dstack([rgba[..., :3] * a, a])
    h, w = a.shape[:2]
    H, W = int(round(h * scale)), int(round(w * scale))
    ch = [
        np.array(
            Image.fromarray(p[..., i].astype(np.float32)).resize(
                (W, H), Image.BOX if scale < 0.6 else Image.LANCZOS
            )
        )
        for i in range(4)
    ]
    A = np.clip(ch[3], 0, 1)
    rgb = np.stack(ch[:3], -1) / np.maximum(A, 1e-3)[..., None]
    im = Image.fromarray((np.clip(np.dstack([rgb, A]), 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    path and im.save(PICTURES / path, quality=q, method=6)
    return im
