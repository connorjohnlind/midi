import { VOICES } from "@connorjohnlind/midi";

const OCTAVE = 12;
/** The keys of a small keyboard. */
const KEY_COUNT = 25;
const WHITE = [0, 2, 4, 5, 7, 9, 11];

export const isBlack = (note: number) => !WHITE.includes(note % OCTAVE);

const EVERY_VOICE = Array.from({ length: VOICES }, (_, i) => i);
/** The voice that can move to a note without crossing another: the one being edited, or else the closest. */
export function voiceFor(notes: number[], note: number, edited: number, among = EVERY_VOICE): number | null {
  const able = among.filter(
    (i) => note !== notes[i] && note > (notes[i - 1] ?? -Infinity) && note < (notes[i + 1] ?? Infinity),
  );
  if (!able.length || able.includes(edited)) return able.length ? edited : null;
  return able.reduce((best, i) => (Math.abs(notes[i] - note) < Math.abs(notes[best] - note) ? i : best));
}

/** The lowest and highest C a 25-key piano can start on and still show the notes a chord can have. */
const LOWS = [24, 72];
/**
 * The C a 25-key piano starts on: the one that shows the most of the selected chord,
 * then the most of the loop, and the closest to its usual place when they are equal.
 */
export function windowFor(selected: number[], loop: number[], usual: number): number {
  const outside = (notes: number[], low: number) => notes.filter((note) => !isShown(note, low)).length;
  const cost = (low: number) => (outside(selected, low) * 1000 + outside(loop, low)) * 1000 + Math.abs(low - usual);
  let best = usual;
  for (let low = LOWS[0]; low <= LOWS[1]; low += OCTAVE) if (cost(low) < cost(best)) best = low;
  return best;
}
export const isShown = (note: number, low: number) => note >= low && note < low + KEY_COUNT;
/** Moves a 25-key piano by octaves, as far as it goes. */
export const shiftWindow = (low: number, octaves: number) =>
  Math.max(LOWS[0], Math.min(LOWS[1], low + octaves * OCTAVE));
