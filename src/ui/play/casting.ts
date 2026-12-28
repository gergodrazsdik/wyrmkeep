// SPDX-License-Identifier: GPL-3.0-or-later

/** A puzzle being made: which try it is on, or that it failed. */
export interface Casting {
  attempt: number;
  failed: boolean;
}
