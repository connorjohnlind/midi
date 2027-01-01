import type { LoopChord } from "@connorjohnlind/midi";

/** The chords as written, and how long they loop. */
export type Written = { loop: LoopChord[]; bars: number };
/** One loop of the song: a section with a letter, or a numbered variation of it. */
export type Section = Written & {
  id: number;
  letter: string;
  number: number;
  /** The section it began as a copy of. */
  from: number | null;
};

const LETTERS = "ABCDEFGH";
/** As many as fit side by side on a phone. */
export const MAX_SECTIONS = LETTERS.length;

/** The first of a letter goes by the letter alone: A, A2, A3, B. */
export const nameOfSection = ({ letter, number }: Pick<Section, "letter" | "number">) =>
  number > 1 ? `${letter}${number}` : letter;

export const inOrder = (sections: Section[]) =>
  sections.toSorted((a, b) => a.letter.localeCompare(b.letter) || a.number - b.number);

/** The letter after the last one, or the first that is free once H is taken. */
export function nextLetter(sections: Section[]) {
  const last = Math.max(...sections.map(({ letter }) => LETTERS.indexOf(letter)));
  return LETTERS[last + 1] ?? [...LETTERS].find((each) => sections.every(({ letter }) => letter !== each)) ?? null;
}

export const nextNumber = (sections: Section[], letter: string) =>
  1 + Math.max(0, ...sections.filter((each) => each.letter === letter).map(({ number }) => number));

/** What a variation is heard against: what it was copied from, or else the first one left with its letter. */
export function sourceOf(sections: Section[], { id, letter, from }: Section) {
  const others = inOrder(sections).filter((each) => each.id !== id);
  return others.find((each) => each.id === from) ?? others.find((each) => each.letter === letter) ?? null;
}

const isSame = (a: LoopChord, b: LoopChord) =>
  a.length === b.length &&
  a.key?.root === b.key?.root &&
  a.key?.mode === b.key?.mode &&
  a.notes.join() === b.notes.join();

/** The places of the chords that aren't in the other loop in the same order, so one chord added marks only itself. */
export function changedChords(loop: LoopChord[], source: LoopChord[]): number[] {
  // The most chords that both share from each pair of places on.
  const shared = Array.from({ length: loop.length + 1 }, () => Array<number>(source.length + 1).fill(0));
  for (let i = loop.length - 1; i >= 0; i--)
    for (let j = source.length - 1; j >= 0; j--)
      shared[i][j] = isSame(loop[i], source[j])
        ? 1 + shared[i + 1][j + 1]
        : Math.max(shared[i + 1][j], shared[i][j + 1]);
  const changed: number[] = [];
  for (let i = 0, j = 0; i < loop.length;) {
    if (j < source.length && isSame(loop[i], source[j])) (i++, j++);
    else if (j < source.length && shared[i][j + 1] >= shared[i + 1][j]) j++;
    else changed.push(i++);
  }
  return changed;
}
