import type { LoopChord } from "@connorjohnlind/midi";

/** The chords as written, and how long they loop. */
export type Written = { loop: LoopChord[]; bars: number };
/** One loop of the song, by its letter. */
export type Section = Written & { id: number; letter: string };

const LETTERS = "ABCDEFGH";
/** As many as fit side by side on a phone. */
export const MAX_SECTIONS = LETTERS.length;

export const inOrder = (sections: Section[]) => sections.toSorted((a, b) => a.letter.localeCompare(b.letter));

/** The letter after the last one, or the first that is free once H is taken. Null when all are. */
export function nextLetter(sections: Section[]) {
  const last = Math.max(...sections.map(({ letter }) => LETTERS.indexOf(letter)));
  return LETTERS[last + 1] ?? [...LETTERS].find((each) => sections.every(({ letter }) => letter !== each)) ?? null;
}

/** In order, with a letter each. */
export function lettered(sections: Section[]): Section[] {
  const sorted = inOrder(sections);
  const isUnique = new Set(sorted.map(({ letter }) => letter)).size === sorted.length;
  return isUnique ? sorted : sorted.map((each, i) => ({ ...each, letter: LETTERS[i] }));
}
