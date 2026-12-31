import { NOTE_NAMES } from "@connorjohnlind/midi";
import { isBlack } from "./tabs/chords/keys.ts";

/** The keys of a small keyboard, from one C to the C two octaves up. */
export const KEY_COUNT = 25;
const WHITE_COUNT = 15;
/** As on the `Piano` of `@connorjohnlind/ui`. */
const BLACK_HEIGHT = 0.6;
/** Every half step is equally wide at the top of the keys: 12 of them across 7 white ones. */
const HALF_STEP = 7 / 12 / WHITE_COUNT;

/** The middle of a note's half step, as a fraction of the keyboard's width. It lies over the note's key. */
export const middleOf = (low: number, note: number) => (note - low + 0.5) * HALF_STEP;

/** Where a key lies, as fractions of the keyboard's width and height. */
export type KeyPlace = { note: number; x: number; width: number; height: number; isBlack: boolean };

/** The 25 keys from `low`, a C, upward. The white keys come first, so the black ones lie over them. */
export function keyLayout(low: number): KeyPlace[] {
  const each = 1 / WHITE_COUNT;
  let whites = 0;
  const keys = Array.from({ length: KEY_COUNT }, (_, i) => {
    const note = low + i;
    return isBlack(note)
      ? { note, x: i * HALF_STEP, width: HALF_STEP, height: BLACK_HEIGHT, isBlack: true }
      : { note, x: whites++ * each, width: each, height: 1, isBlack: false };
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
