import { VOICES } from "@connorjohnlind/midi";

const OCTAVE = 12;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK_WIDTH = 0.62;

export type PianoKey = { note: number; x: number; width: number; isBlack: boolean };

export const isBlack = (note: number) => !WHITE.includes(note % OCTAVE);

/** The keys from the C or F at or below `low` to the B or E at or above `high`, across a width. The white keys come first. */
export function pianoKeys(low: number, high: number, width: number): PianoKey[] {
  while (![0, 5].includes(low % OCTAVE)) low--;
  while (![4, 11].includes(high % OCTAVE)) high++;
  const notes = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const whites = notes.filter((note) => !isBlack(note));
  const each = width / whites.length;
  return [
    ...whites.map((note, i) => ({ note, x: i * each, width: each, isBlack: false })),
    ...notes.filter(isBlack).map((note) => ({
      note,
      x: (whites.indexOf(note - 1) + 1 - BLACK_WIDTH / 2) * each,
      width: each * BLACK_WIDTH,
      isBlack: true,
    })),
  ];
}

/** The voice that can move to a note without crossing another: the one being edited, or else the closest. */
export function voiceFor(notes: number[], note: number, edited: number): number | null {
  const able = Array.from({ length: VOICES }, (_, i) => i).filter(
    (i) => note !== notes[i] && note > (notes[i - 1] ?? -Infinity) && note < (notes[i + 1] ?? Infinity),
  );
  if (!able.length || able.includes(edited)) return able.length ? edited : null;
  return able.reduce((best, i) => (Math.abs(notes[i] - note) < Math.abs(notes[best] - note) ? i : best));
}
