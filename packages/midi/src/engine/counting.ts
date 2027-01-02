/** Rhythms and orders that come from counting: groups that fill a bar, and number sequences. */
import { euclid, STEPS } from "./rhythm.ts";
import { mod } from "./scale.ts";

/** Where groups of these sizes begin. */
export const startsOf = (sizes: number[]) =>
  sizes.map((_, i) => sizes.slice(0, i).reduce((sum, size) => sum + size, 0));

const sizesInto = (total: number, sizes: number[]): number[][] =>
  total === 0
    ? [[]]
    : sizes.flatMap((size, i) =>
        size > total ? [] : sizesInto(total - size, sizes.slice(i)).map((rest) => [size, ...rest]),
      );

/** Deals the smaller groups among the larger ones as evenly as they come. */
function dealt(sizes: number[]): number[] {
  const most = Math.max(...sizes);
  const few = sizes.filter((size) => size !== most);
  let next = 0;
  return euclid(few.length, sizes.length, 1).map((isFew) => (isFew ? few[next++] : most));
}

/**
 * Every way to fill some steps with groups of 2 to 7, from the most even to the least. Each set of sizes comes with the
 * small groups last, first, and dealt among the others.
 */
export function groupings(total = STEPS, sizes = [7, 6, 5, 4, 3, 2]): number[][] {
  const spread = (all: number[]) => all.reduce((sum, size) => sum + (size - total / all.length) ** 2, 0);
  const sets = sizesInto(total, sizes).filter((all) => new Set(all).size > 1 && all.length > 2);
  const orders = sets
    .sort((a, b) => new Set(a).size - new Set(b).size || spread(a) - spread(b))
    .map((all) => [all, dealt(all), [...all].reverse()]);
  const known = new Set<string>();
  return [0, 1, 2]
    .flatMap((way) => orders.map((ways) => ways[way]))
    .filter((all) => !known.has(all.join()) && known.add(all.join()));
}

const ones = (at: number): number => (at ? (at & 1) + ones(at >> 1) : 0);
const isPrime = (at: number) => at > 1 && !Array.from({ length: at }, (_, i) => i).some((i) => i > 1 && at % i === 0);
const GOLDEN = (1 + Math.sqrt(5)) / 2;

/** Rules that say yes or no to every step, without ever settling into a bar. */
export const NUMBER_RHYTHMS: { name: string; why: string; has: (at: number) => boolean }[] = [
  {
    name: "Golden steps",
    why: "one and two steps apart in the order of the golden ratio",
    has: (at) => Math.floor((at + 1) / GOLDEN) > Math.floor(at / GOLDEN),
  },
  {
    name: "Rabbits",
    why: "gaps of 2 and 3 in the order of the Fibonacci word",
    has: (at) => Math.floor((at + 1) / GOLDEN ** 2) > Math.floor(at / GOLDEN ** 2),
  },
  {
    name: "Never three alike",
    why: "the Thue-Morse sequence, which never says the same thing three times in a row",
    has: (at) => ones(at) % 2 === 0,
  },
  {
    name: "No gap twice",
    why: "every two hits are another distance apart (a Golomb ruler)",
    has: (at) => [0, 1, 4, 9, 11].includes(at % STEPS),
  },
  {
    name: "Widening",
    why: "each gap is one step longer than the last",
    has: (at) => [0, 1, 3, 6, 10, 15, 21, 28].includes(at % 32),
  },
  {
    name: "Closing in",
    why: "each gap is one step shorter than the last",
    has: (at) => [0, 7, 13, 18, 22, 25, 27, 28].includes(at % 32),
  },
  { name: "Primes", why: "only on the prime numbers", has: isPrime },
  {
    name: "Square root of 2",
    why: "a pulse that no grid can hold, put on the nearest steps",
    has: (at) => Math.floor((at + 1) / (2 * Math.SQRT2)) > Math.floor(at / (2 * Math.SQRT2)),
  },
];

/** Per Nørgård's infinity series: a line that holds itself, slower and upside down, at every size. */
export function infinitySeries(at: number): number {
  if (!at) return 0;
  const half = infinitySeries(at >> 1);
  return at % 2 ? half + 1 : -half;
}
/** The digits of a number in base 2 from last to first, from 0 up to 1. It goes everywhere and never near where it was. */
export function bitsBack(at: number): number {
  let [value, size] = [0, 0.5];
  for (let left = at; left; left >>= 1, size /= 2) value += (left & 1) * size;
  return value;
}
export const goldenAt = (at: number) => (at * (GOLDEN - 1)) % 1;
/** Folds a number back from both ends until it is between 0 and `most`. */
export function foldInto(value: number, most: number): number {
  if (!most) return 0;
  const at = mod(value, 2 * most);
  return at > most ? 2 * most - at : at;
}

/** At most so many of a list, taken evenly from all of it, so that the strange end is not cut off. */
export const evenly = <T>(list: T[], most: number): T[] =>
  list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]);
