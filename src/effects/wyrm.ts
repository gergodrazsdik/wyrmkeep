// SPDX-License-Identifier: GPL-3.0-or-later
// The dragon that flies over the keep, in three dimensions: a tube with a spine, two jointed wings,
// and its faces drawn from back to front on a 2D canvas.

type Vector = readonly [number, number, number];
type Point = readonly [number, number];

const add = (a: Vector, b: Vector, k = 1): Vector => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: Vector, b: Vector): Vector => add(a, b, -1);
const times = (a: Vector, k: number): Vector => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vector): Vector => times(a, 1 / (Math.hypot(...a) || 1));
const mix = (a: Vector, b: Vector, t: number): Vector => add(times(a, 1 - t), b, t);
const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** How thick the body is, from the snout to the tail's end. */
const GIRTH: readonly Point[] = [
  [0, 0.09],
  [0.03, 0.15],
  [0.07, 0.27],
  [0.115, 0.17],
  [0.2, 0.2],
  [0.3, 0.36],
  [0.4, 0.5],
  [0.5, 0.42],
  [0.62, 0.22],
  [0.8, 0.1],
  [1, 0.012],
];

function girth(at: number): number {
  let [from, thick] = GIRTH[0] ?? [0, 0];
  for (const [to, next] of GIRTH) {
    if (at <= to) return to === from ? next : thick + (next - thick) * smooth((at - from) / (to - from));
    [from, thick] = [to, next];
  }
  return thick;
}

type Kind = "hide" | "belly" | "horn" | "skin";
/** Each kind's darkest and lightest colour. */
const TONES: Record<Kind, readonly [Vector, Vector]> = {
  hide: [
    [30, 13, 38],
    [190, 112, 122],
  ],
  belly: [
    [34, 14, 28],
    [176, 104, 84],
  ],
  horn: [
    [30, 16, 30],
    [214, 168, 140],
  ],
  skin: [
    [44, 14, 42],
    [178, 62, 54],
  ],
};

interface Face {
  points: readonly Vector[];
  kind: Kind;
  /** The body's middle there: the face looks away from it. */
  inside?: Vector;
}
interface Bone {
  from: Vector;
  to: Vector;
  width: number;
}
interface Ring {
  centre: Vector;
  up: Vector;
  right: Vector;
  girth: number;
  points: readonly Vector[];
}
interface Pose {
  faces: readonly Face[];
  bones: readonly Bone[];
  eyes: readonly Vector[];
  head: Vector;
  mouth: Vector;
  ahead: Vector;
}

const RINGS = 40;
const SIDES = 14;

/** The wings: where they are in their beat, in radians, and how much it glides, from 0 to 1. */
export interface Wings {
  beat: number;
  glide: number;
}

/** The dragon in its own space: x is forward, y up, z to its right. */
function pose(time: number, { beat, glide }: Wings, turn: number): Pose {
  const faces: Face[] = [];
  const bones: Bone[] = [];
  const spine = (u: number): Vector => {
    const tail = Math.max(0, u - 0.5) * 2;
    const neck = 1 - smooth(u / 0.3);
    return [
      2.5 - u * 7,
      neck * 0.95 -
        0.34 * Math.sin(u * 21) * neck * (1 - neck * 0.4) +
        Math.sin(time * 2.1 - u * 7) * 0.3 * tail -
        0.18 * tail +
        Math.sin(beat + 0.6) * 0.1 * (1 - glide),
      Math.sin(time * 1.5 - u * 6) * 0.3 * tail - turn * (tail * tail * 1.5 - neck * 0.55),
    ];
  };
  const ring = (i: number): Ring => {
    const u = i / RINGS;
    const centre = spine(u);
    const forward = unit(sub(spine(Math.max(0, u - 0.01)), spine(Math.min(1, u + 0.01))));
    const right = unit(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const thick = girth(u) * 1.18;
    const flat = u < 0.1 ? 0.78 : 1;
    const points = Array.from({ length: SIDES }, (_, k) => {
      const angle = (k / SIDES) * Math.PI * 2;
      return add(add(centre, right, Math.sin(angle) * thick), up, Math.cos(angle) * thick * flat);
    });
    return { centre, up, right, girth: thick, points };
  };

  let last = ring(0);
  for (let i = 1; i <= RINGS; i++) {
    const next = ring(i);
    for (const [k, a] of last.points.entries()) {
      const b = last.points[(k + 1) % SIDES] ?? a;
      const c = next.points[(k + 1) % SIDES] ?? a;
      const d = next.points[k] ?? a;
      faces.push({ points: [a, b, c, d], inside: last.centre, kind: k > 4 && k < 10 ? "belly" : "hide" });
    }
    // The crest along its back.
    if (i > 3 && i < RINGS) {
      const back = add(next.centre, next.up, next.girth);
      const tip = add(back, next.up, 0.1 + last.girth * 0.5);
      faces.push({
        points: [add(last.centre, last.up, last.girth), back, add(tip, sub(next.centre, last.centre), 0.7)],
        kind: "horn",
      });
    }
    last = next;
  }

  // The head: horns, jaw, eyes.
  const snout = ring(0);
  const head = ring(2);
  const ahead = unit(sub(ring(1).centre, ring(3).centre));
  for (const side of [1, -1]) {
    const brow = add(add(head.centre, head.up, head.girth * 0.6), head.right, side * head.girth * 0.55);
    const cheek = add(head.centre, head.right, side * head.girth * 0.9);
    faces.push(
      {
        points: [
          add(brow, ahead, 0.1),
          add(brow, ahead, -0.12),
          add(add(add(brow, ahead, -0.62), head.up, 0.34), head.right, side * 0.14),
        ],
        kind: "horn",
      },
      {
        points: [
          cheek,
          add(cheek, ahead, -0.12),
          add(add(add(head.centre, ahead, -0.4), head.right, side * 0.34), head.up, -0.02),
        ],
        kind: "horn",
      },
    );
  }
  const open = 0.1 + 0.16 * Math.max(0, Math.sin(time * 0.7));
  const throat = add(head.centre, head.up, -head.girth * 0.5);
  faces.push({
    points: [
      add(throat, head.right, 0.1),
      add(throat, head.right, -0.1),
      add(add(snout.centre, head.up, -0.08 - open), ahead, -0.04),
    ],
    kind: "hide",
  });
  const eyes = [1, -1].map((side) =>
    add(add(add(head.centre, ahead, 0.1), head.up, head.girth * 0.38), head.right, side * head.girth * 0.82),
  );

  // The blade at the tail's end.
  const end = ring(RINGS);
  const back = unit(sub(ring(RINGS - 2).centre, end.centre));
  faces.push({
    points: [
      add(end.centre, back, 0.3),
      add(add(end.centre, end.right, 0.3), back, -0.12),
      add(end.centre, back, -0.6),
      add(add(end.centre, end.right, -0.3), back, -0.12),
    ],
    kind: "skin",
  });

  // The wings: arm, forearm and four fingers, with skin between them that sags.
  const lift = Math.sin(beat) * (1 - glide * 0.82) + glide * 0.22;
  const lag = Math.sin(beat - 0.95) * (1 - glide * 0.8) + glide * 0.05;
  const shoulders = ring(13);
  const hips = ring(25);
  const thighs = ring(22);
  const knees = ring(23);
  const chest = ring(14);
  const bone = (from: Vector, to: Vector, width: number) => bones.push({ from, to, width });
  for (const side of [1, -1]) {
    const reach = (sweep: number, angle: number): Vector =>
      unit([-Math.sin(sweep), Math.sin(angle) * Math.cos(sweep * 0.6), Math.cos(angle) * side * Math.cos(sweep)]);
    const shoulder = add(add(shoulders.centre, shoulders.up, 0.26), shoulders.right, side * 0.3);
    const hip = add(hips.centre, hips.right, side * 0.14);
    const elbow = add(shoulder, reach(0.35, lift * 0.82 + 0.12), 1.35);
    const wrist = add(elbow, reach(-0.42, lift * 0.3 + lag * 0.62), 1.5);
    const fingers = (
      [
        [0.05, 2.7],
        [0.55, 2.95],
        [1.02, 2.8],
        [1.42, 2.6],
      ] as const
    ).map(([sweep, length], i) => {
      const angle = lag * 0.85 - 0.1 - i * 0.05;
      const middle = add(wrist, reach(sweep * 0.8, angle), length * 0.55);
      return { middle, end: add(middle, reach(sweep * 1.12, angle - 0.28), length * 0.5) };
    });
    const web = (origin: Vector, a: { middle: Vector; end: Vector }, b: { middle: Vector; end: Vector }) => {
      const sag = add(mix(mix(a.end, b.end, 0.5), origin, 0.24), [0, 0.1 * lag, 0]);
      for (const points of [
        [origin, a.middle, b.middle],
        [a.middle, a.end, sag],
        [b.middle, sag, b.end],
        [a.middle, sag, b.middle],
      ]) {
        faces.push({ points, kind: "skin" });
      }
    };
    const forearm = mix(wrist, elbow, 0.5);
    const root = { middle: mix(elbow, hip, 0.5), end: hip };
    fingers.forEach((finger, i) => {
      const next = fingers[i + 1];
      if (next) {
        web(wrist, finger, next);
        return;
      }
      web(forearm, finger, root);
      faces.push(
        { points: [wrist, finger.middle, forearm], kind: "skin" },
        { points: [forearm, root.middle, elbow], kind: "skin" },
        { points: [shoulder, elbow, hip], kind: "skin" },
      );
    });
    bone(shoulder, elbow, 0.17);
    bone(elbow, wrist, 0.13);
    for (const finger of fingers) {
      bone(wrist, finger.middle, 0.075);
      bone(finger.middle, finger.end, 0.045);
    }
    bone(wrist, add(wrist, [0.42, 0.16, 0]), 0.06);
    // The legs, tucked in.
    const knee = add(add(knees.centre, knees.right, side * 0.3), [-0.15, -0.34, 0]);
    bone(add(thighs.centre, thighs.right, side * 0.2), knee, 0.3);
    bone(knee, add(knee, [-0.62, 0.1, 0]), 0.15);
    const claw = add(add(chest.centre, chest.right, side * 0.28), [0.05, -0.52, 0]);
    bone(add(chest.centre, chest.right, side * 0.2), claw, 0.2);
    bone(claw, add(claw, [-0.4, -0.02, 0]), 0.11);
  }
  return { faces, bones, eyes, head: head.centre, mouth: add(snout.centre, head.up, -0.06), ahead };
}

/** Where it is and how it is seen. The world: x to the right, y up, z away from the viewer. */
export interface View {
  position: Vector;
  forward: Vector;
  bank: number;
  turn: number;
  /** The lens: how wide one unit is at a distance of one. */
  focus: number;
  /** The middle of the picture. */
  x: number;
  y: number;
  light: Vector;
  scale: number;
}

/** Where its fire comes from, which way it goes, and how big one unit is there. */
export interface Mouth {
  at: Point;
  aim: Point;
  unit: number;
}

interface Item {
  depth: number;
  draw: () => void;
}

export function drawWyrm(g: CanvasRenderingContext2D, time: number, view: View, wings: Wings): Mouth {
  const { focus, scale } = view;
  const forward = unit(view.forward);
  const flatRight = unit(cross(forward, [0, 1, 0]));
  const flatUp = cross(flatRight, forward);
  const [c, s] = [Math.cos(view.bank), Math.sin(view.bank)];
  const up = add(times(flatUp, c), flatRight, s);
  const right = add(times(flatRight, c), flatUp, -s);
  const world = ([x, y, z]: Vector): Vector =>
    add(add(add(view.position, forward, x * scale), up, y * scale), right, z * scale);
  const screen = ([x, y, z]: Vector): Point => [view.x + (x / z) * focus, view.y - (y / z) * focus];
  const { faces, bones, eyes, head, mouth, ahead } = pose(time, wings, view.turn);
  const light = unit(view.light);
  const items: Item[] = [];

  for (const face of faces) {
    const points = face.points.map(world);
    const [a, b, d] = points;
    if (!a || !b || !d) continue;
    let normal = unit(cross(sub(b, a), sub(d, a)));
    const middle = times(
      points.reduce((sum, point) => add(sum, point), [0, 0, 0]),
      1 / points.length,
    );
    if (face.inside) {
      if (dot(normal, sub(middle, world(face.inside))) < 0) normal = times(normal, -1);
      // It looks away from the viewer.
      if (dot(normal, middle) > 0.05 * middle[2]) continue;
    }
    const lit = dot(dot(normal, middle) > 0 ? times(normal, -1) : normal, light);
    const rim = 1 - Math.abs(dot(normal, unit(middle)));
    const skin = face.kind === "skin";
    // Light shines through the wings from behind.
    const bright = skin ? (lit > 0 ? lit * 0.6 : -lit * 0.95) + 0.1 : Math.max(0, lit) * 0.75 + rim ** 2.5 * 0.75;
    const value = Math.min(1, bright + 0.1);
    const [low, high] = TONES[face.kind];
    const tone = (v: number) => `rgb(${mix(low, high, v).map(Math.round).join()})`;
    const flat = points.map(screen);
    items.push({
      depth: middle[2],
      draw: () => {
        const [origin = [0, 0], ...others] = flat;
        let fill: string | CanvasGradient = tone(value);
        if (skin) {
          const x = others.reduce((sum, point) => sum + point[0], 0) / others.length;
          const y = others.reduce((sum, point) => sum + point[1], 0) / others.length;
          fill = g.createLinearGradient(
            ...origin,
            origin[0] + (x - origin[0]) * 1.3,
            origin[1] + (y - origin[1]) * 1.3,
          );
          fill.addColorStop(0, tone(value * 0.32));
          fill.addColorStop(1, tone(value));
        }
        g.fillStyle = g.strokeStyle = fill;
        g.lineWidth = 0.7;
        g.beginPath();
        for (const point of flat) g.lineTo(...point);
        g.closePath();
        g.fill();
        // Closes the hairlines between faces.
        g.stroke();
      },
    });
  }
  for (const { from, to, width } of bones) {
    const [a, b] = [world(from), world(to)];
    const thick = Math.max(0.7, (width * scale * focus) / a[2]);
    const [start, end] = [screen(a), screen(b)];
    items.push({
      depth: (a[2] + b[2]) / 2 - 0.06,
      draw: () => {
        for (const [colour, line, raise] of [
          ["#2b1526", thick, 0],
          ["#7d4a58", thick * 0.28, thick * 0.22],
        ] as const) {
          g.strokeStyle = colour;
          g.lineWidth = line;
          g.beginPath();
          g.moveTo(start[0], start[1] - raise);
          g.lineTo(end[0], end[1] - raise);
          g.stroke();
        }
      },
    });
  }
  g.lineJoin = g.lineCap = "round";
  for (const { draw } of items.sort((a, b) => b.depth - a.depth)) draw();

  g.fillStyle = "#ffce54";
  for (const eye of eyes) {
    const at = world(eye);
    if (dot(sub(at, world(head)), at) >= 0) continue;
    g.beginPath();
    g.arc(...screen(at), Math.max(0.6, (0.055 * scale * focus) / at[2]), 0, Math.PI * 2);
    g.fill();
  }
  const at = screen(world(mouth));
  const next = screen(world(add(mouth, ahead)));
  return { at, aim: [next[0] - at[0], next[1] - at[1]], unit: (scale * focus) / view.position[2] };
}
