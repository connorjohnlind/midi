import { NOTE_NAMES } from "@connorjohnlind/midi";
import { isBlack } from "./tabs/chords/keys.ts";

/** The keys of a small keyboard, from one C to the C two octaves up. */
export const KEY_COUNT = 25;
const WHITE_COUNT = 15;
/** The shape of the keys on the `Piano` of `@connorjohnlind/ui`. */
const BLACK_WIDTH = 0.6;
const BLACK_HEIGHT = 0.6;

/** Where a key lies, as fractions of the keyboard's width and height. */
export type KeyPlace = { note: number; x: number; width: number; height: number; isBlack: boolean };

/** The 25 keys from `low`, a C, upward. The white keys come first, so the black ones lie over them. */
export function keyLayout(low: number): KeyPlace[] {
  const each = 1 / WHITE_COUNT;
  let whites = 0;
  const keys = Array.from({ length: KEY_COUNT }, (_, i) => {
    const note = low + i;
    return isBlack(note)
      ? { note, x: (whites - BLACK_WIDTH / 2) * each, width: each * BLACK_WIDTH, height: BLACK_HEIGHT, isBlack: true }
      : { note, x: whites++ * each, width: each, height: 1, isBlack: false };
  });
  return keys.sort((a, b) => Number(a.isBlack) - Number(b.isBlack));
}

/** The part of a white key that no black key covers, as an SVG path in a box of 100 by 100. */
export function whiteShape(low: number, note: number): string {
  const covered = (neighbor: number) =>
    neighbor >= low && neighbor < low + KEY_COUNT && isBlack(neighbor) ? (BLACK_WIDTH / 2) * 100 : 0;
  const [left, right, down] = [covered(note - 1), 100 - covered(note + 1), BLACK_HEIGHT * 100];
  return `M${left} 0H${right}V${down}H100V100H0V${down}H${left}Z`;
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
