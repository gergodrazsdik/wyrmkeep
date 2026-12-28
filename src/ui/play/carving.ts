// SPDX-License-Identifier: GPL-3.0-or-later
// The carved frame's parts. Positions are in the window's units: it is 600 wide.
import frame from "../../assets/carving/frame.json";
import headL from "../../assets/carving/headL.webp";
import headR from "../../assets/carving/headR.webp";
import headT from "../../assets/carving/headT.webp";
import wingL from "../../assets/carving/wingL.webp";
import wingR from "../../assets/carving/wingR.webp";
import wingT from "../../assets/carving/wingT.webp";

const PICTURES = { wingT, wingL, wingR, headT, headL, headR };

interface Part {
  picture: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** A head's eye: its middle and its radius. */
  eye: readonly number[] | undefined;
}

/** The heads and wings, back to front. */
export const PARTS: readonly Part[] = (["wingT", "wingL", "wingR", "headT", "headL", "headR"] as const).map((name) => {
  const part: { box: number[]; eye?: number[] } = frame.parts[name];
  const [x = 0, y = 0, right = 0, bottom = 0] = part.box;
  return { picture: PICTURES[name], x, y, width: right - x, height: bottom - y, eye: part.eye };
});

/** The lit windows in the carved towers: x, y, width, height. */
export const WINDOWS: readonly (readonly number[])[] = frame.lit;
