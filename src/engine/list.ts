// SPDX-License-Identifier: GPL-3.0-or-later

/** The item at an index that is known to exist. */
export function at<T>(list: ArrayLike<T>, index: number): T {
  const item = list[index];
  if (item === undefined) throw new RangeError(`no item at ${index}`);
  return item;
}

/** The whole numbers from 0 up to, but not including, n. */
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

const kept = new Map<string, readonly (readonly number[])[]>();

/** Every way to pick k of the numbers below n, in order. The solver asks for the same few again and again. */
export function combinations(k: number, n: number): readonly (readonly number[])[] {
  const key = `${k} of ${n}`;
  let ways = kept.get(key);
  if (!ways) {
    const extend = (picked: readonly number[]): number[][] =>
      picked.length === k
        ? [[...picked]]
        : range(n)
            .slice((picked.at(-1) ?? -1) + 1)
            .flatMap((i) => extend([...picked, i]));
    ways = extend([]);
    kept.set(key, ways);
  }
  return ways;
}
