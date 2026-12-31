import { NOTE_NAMES } from "@connorjohnlind/midi";
import { isBlack } from "./tabs/chords/keys.ts";

/** The keys of a small keyboard, from one C to the C two octaves up. */
export const KEY_COUNT = 25;
/** As on the `Piano` of `@connorjohnlind/ui`. */
const BLACK_HEIGHT = 0.6;
/** At the top, where the black keys are, all the keys are equally wide. */
const HALF_STEP = 1 / KEY_COUNT;
/** Below the black keys, the white ones share out the half steps from C to E, and from F to B. */
const WHITE_EDGES = [0, 5 / 3, 10 / 3, 5, 6.75, 8.5, 10.25];

/** The middle of a key's top, as a fraction of the keyboard's width. */
export const middleOf = (low: number, note: number) => (note - low + 0.5) * HALF_STEP;

/** Where a key lies, as fractions of the keyboard's width and height. */
export type KeyPlace = { note: number; x: number; width: number; height: number; isBlack: boolean };

/** The 25 keys from `low`, a C, upward. The white keys come first, so the black ones lie over them. */
export function keyLayout(low: number): KeyPlace[] {
  let whites = 0;
  const keys = Array.from({ length: KEY_COUNT }, (_, i) => {
    const note = low + i;
    if (isBlack(note)) return { note, x: i * HALF_STEP, width: HALF_STEP, height: BLACK_HEIGHT, isBlack: true };
    const edge = (white: number) => Math.floor(white / 7) * 12 + WHITE_EDGES[white % 7];
    const x = edge(whites++) * HALF_STEP;
    // The last one is as wide as its top.
    return { note, x, width: Math.min(1, edge(whites) * HALF_STEP) - x, height: 1, isBlack: false };
  });
  return keys.sort((a, b) => Number(a.isBlack) - Number(b.isBlack));
}

/** The key at a point, given as fractions of the keyboard's width and height. Outside it, the closest one. */
export function keyAt(low: number, x: number, y: number): number {
  const across = Math.max(0, Math.min(1 - 1e-9, x));
  // The last one covers the ones before it.
  return keyLayout(low).findLast(
    (key) => y < key.height + (key.isBlack ? 0 : Infinity) && across >= key.x && across < key.x + key.width,
  )!.note;
}

/** A note's name and octave, where C4 is 60. */
export const fullName = (note: number) =>
  `${NOTE_NAMES[note % NOTE_NAMES.length]}${Math.floor(note / NOTE_NAMES.length) - 1}`;
