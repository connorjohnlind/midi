/** Shapes many lines at once: how long each one loops, and how their hits fall against each other. */
import { mod } from "./chords.ts";
import { STEPS } from "./rhythm.ts";

/** One line of any part, as something that can be shaped together with others. */
export type WovenLine = {
  /** How loud it plays on a step of the song, from 0 to 127, before it listens to other parts. */
  velocityAt: (step: number) => number;
  /** How many steps pass before it starts over. */
  cycle: number;
  setCycle: (steps: number) => void;
  /** How much it plays, from 0 to 1. */
  amount: number;
  setAmount: (amount: number) => void;
  /** How evenly its hits are spread, from 0, where they are as written, to 1. */
  even: number;
  setEven: (even: number) => void;
  /** The length to give its track on a box: how many steps it plays before it repeats, or null while it keeps changing. */
  repeats: () => number | null;
  /** How many steps later it starts. */
  shift: number;
  setShift: (steps: number) => void;
};

/** The longest loop a line can have, which is what a box's pattern holds. */
export const LONGEST_CYCLE = 128;
/** Lengths that move against each other, for the first line, the second and so on. After the last they start over. */
export const CYCLE_SETS = [
  { name: "Straight", cycles: [16] },
  { name: "3 on 4", cycles: [16, 12] },
  { name: "Drift", cycles: [16, 15, 14, 13] },
  { name: "Odd", cycles: [16, 7, 11, 5, 13, 9] },
];

const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : a);
/** How many steps pass until lines of these lengths start together again. */
export const meetsAfter = (cycles: number[]) => cycles.reduce((a, b) => (a * b) / divisor(a, b), 1);

/** How far to look for hits that fall together. */
const HEARD = 8 * STEPS;

/**
 * How many steps later each line has to start so that their hits fall in each other's gaps, or on each other.
 * The first line stays, and every next one is fitted to those before it. `lines` has the steps of one loop of each.
 */
export function weave(lines: boolean[][], how: "apart" | "together"): number[] {
  const heard = Array<number>(HEARD).fill(0);
  return lines.map((line, i) => {
    const met = (by: number) =>
      heard.reduce((sum, count, step) => sum + (line[mod(step - by, line.length)] ? count : 0), 0);
    let best = 0;
    if (i)
      for (let by = 1, least = met(0); by < line.length; by++) {
        const found = met(by);
        if (how === "apart" ? found < least : found > least) [best, least] = [by, found];
      }
    for (let step = 0; step < HEARD; step++) if (line[mod(step - best, line.length)]) heard[step]++;
    return best;
  });
}

/**
 * After how many steps a line repeats itself, or null when it doesn't within half of `steps`. A box track with that
 * length plays the line from its first time around alone. `soundAt` gives the same value for steps that sound the same.
 */
export function repeatsAfter(soundAt: (step: number) => string | number, steps: number): number | null {
  const sounds = Array.from({ length: steps }, (_, step) => soundAt(step));
  for (let length = 1; length <= steps / 2; length++)
    if (sounds.every((sound, step) => step < length || sound === sounds[step - length])) return length;
  return null;
}
