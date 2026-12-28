// SPDX-License-Identifier: GPL-3.0-or-later
// The carved frame's parts. Positions are in the window's units: it is 600 wide.
import frame from "./carving/frame.json";
import headL from "./carving/headL.webp";
import headR from "./carving/headR.webp";
import headT from "./carving/headT.webp";
import wingL from "./carving/wingL.webp";
import wingR from "./carving/wingR.webp";
import wingT from "./carving/wingT.webp";

const PICTURES = { wingT, wingL, wingR, headT, headL, headR };
export type PartName = keyof typeof PICTURES;

export interface Part {
  name: PartName;
  picture: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Where it turns. */
  pivot: readonly [number, number];
  /** A head's eye: its middle and its radius. */
  eye: readonly [number, number, number] | undefined;
  mouth: readonly [number, number] | undefined;
}

/** The heads and wings, back to front. */
export const PARTS: readonly Part[] = (["wingT", "wingL", "wingR", "headT", "headL", "headR"] as const).map((name) => {
  const part: { box: number[]; pivot: number[]; eye?: number[]; mouth?: number[] } = frame.parts[name];
  const [x = 0, y = 0, right = 0, bottom = 0] = part.box;
  const [pivotX = 0, pivotY = 0] = part.pivot;
  const [eyeX = 0, eyeY = 0, radius = 0] = part.eye ?? [];
  const [mouthX = 0, mouthY = 0] = part.mouth ?? [];
  return {
    name,
    picture: PICTURES[name],
    x,
    y,
    width: right - x,
    height: bottom - y,
    pivot: [pivotX, pivotY],
    eye: part.eye && [eyeX, eyeY, radius],
    mouth: part.mouth && [mouthX, mouthY],
  };
});

/** The lit windows in the carved towers: x, y, width, height. */
export const WINDOWS: readonly (readonly number[])[] = frame.lit;

/** The ivy's leaves: x, y, angle, size, and which of the four pictures. */
export const LEAVES: readonly (readonly number[])[] = frame.leaves;
