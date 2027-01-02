/** The notes a line may play over each chord, which go wherever the chord goes. */
import { type Chord, KEYS_ABOVE, type LoopChord, type Melody, mod, scalesFrom } from "@connorjohnlind/midi";
import { harmony } from "../../services.ts";
import { chords } from "../chords/chords.ts";
import { changeAll, edit, melodics } from "./melodics.ts";

const OCTAVE = 12;

/** What a line may play over a chord, lowest first. Without any, it plays as if no note had been chosen. */
export const poolOf = ({ pools }: Melody, chord: number): number[] => pools?.[chord] ?? [];
/** Whether every chord has notes chosen for it, so that nothing else says what a melody plays. */
export const isAllChosen = (melody: Melody) => chords.get().loop.every((_, i) => poolOf(melody, i).length > 0);

/** Chooses the notes a line may play over some chords. */
export const setPools = (line: number, over: number[], make: (pool: number[], chord: number) => number[]) =>
  edit("", [line], ({ pools, ...melody }) => {
    const next = chords.get().loop.map((_, i) => {
      const pool = pools?.[i] ?? [];
      return over.includes(i) ? [...new Set(make(pool, i))].sort((a, b) => a - b) : pool;
    });
    return next.some(({ length }) => length) ? { ...melody, pools: next } : melody;
  });
/** Puts a key in, or takes it out. One off the 25 keys goes to the nearest octave on them. */
export function toggleKey(line: number, chord: number, key: number) {
  const { low } = melodics.state.get().lines[line].melody;
  const note = key < low || key > low + KEYS_ABOVE ? low + mod(key - low, OCTAVE) : key;
  setPools(line, [chord], (pool) => (pool.includes(note) ? pool.filter((each) => each !== note) : [...pool, note]));
}
/** What can be chosen over a chord in one tap. */
export const FILLS = ["chord", "scale", "colors", "five", "above", "out", "all"] as const;
export type Fill = (typeof FILLS)[number];
const KEYS = Array.from({ length: OCTAVE }, (_, key) => key);
const by = (steps: number[], from: number) => steps.map((step) => mod(from + step, OCTAVE));
const TRIADS = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 4, 8],
  [0, 3, 6],
  [0, 5, 7],
  [0, 2, 7],
];
const FIVES = [
  [0, 3, 5, 7, 10],
  [0, 2, 5, 7, 10],
  [0, 2, 3, 7, 9],
  [0, 4, 7, 9, 10],
  [0, 2, 3, 7, 8],
  [0, 1, 5, 7, 8],
  [0, 4, 6, 7, 11],
];
const EVEN = [
  [0, 2, 4, 6, 8, 10],
  [0, 1, 3, 4, 6, 7, 9, 10],
  [0, 3, 4, 7, 8, 11],
  [0, 1, 2, 5, 6, 7, 8, 11],
];
/** Sets of notes, those with the fewest notes outside a scale first. */
const nearFirst = (sets: number[][], scale: number[]) => {
  const outside = (set: number[]) => set.filter((key) => !scale.includes(key)).length;
  return [...sets].sort((a, b) => outside(a) - outside(b));
};
/** Every way to fill a chord, as pitch classes, from the plainest to the farthest from it. */
function waysOf(fill: Fill, { root, tones, scale }: Chord): number[][] {
  const colors = scale.filter((key) => !tones.includes(key));
  const ways: Record<Fill, () => number[][]> = {
    chord: () => [tones, ...tones.map((tone) => tones.filter((each) => each !== tone)), ...tones.map((tone) => [tone])],
    scale: () => [
      scale,
      ...scalesFrom(scale, root)
        .flatMap(({ scales }) => scales.map(({ notes }) => notes))
        .sort((a, b) => b.filter((key) => tones.includes(key)).length - a.filter((key) => tones.includes(key)).length),
    ],
    colors: () => [
      colors,
      ...colors.map((color) => [...tones, color]),
      ...colors.map((color) => colors.filter((each) => each !== color)),
      ...KEYS.filter((key) => !scale.includes(key)).map((key) => [...tones, key]),
    ],
    five: () =>
      nearFirst(
        FIVES.flatMap((steps) => KEYS.map((key) => by(steps, root + key))),
        scale,
      ),
    above: () =>
      nearFirst(
        TRIADS.flatMap((steps) => KEYS.map((key) => by(steps, root + key))),
        scale,
      ).filter((set) => set.some((key) => !tones.includes(key))),
    out: () => [
      KEYS.filter((key) => !scale.includes(key)),
      ...[1, -1, 6, 3, -3, 4, -4, 2, -2].map((step) => by(tones, step)),
      ...[1, -1].map((step) => by(scale, step)),
      ...EVEN.map((steps) => by(steps, root)),
    ],
    all: () => [KEYS],
  };
  const known = new Set<string>();
  return ways[fill]().filter((set) => {
    const id = idOf(set);
    return set.length > 0 && !known.has(id) && known.add(id);
  });
}
const idOf = (keys: number[]) => [...new Set(keys.map((key) => mod(key, OCTAVE)))].sort((a, b) => a - b).join();

/** The chord of the loop, as it is when its turn comes. */
const chordOf = (chord: number) =>
  harmony.chordAt(
    chords
      .get()
      .loop.slice(0, chord)
      .reduce((sum, { length }) => sum + length, 0),
  );
/** Chooses notes for some chords in one tap. Where a chord already has one of these sets, it gets the next. */
export function fillPools(line: number, over: number[], fill: Fill) {
  const { low } = melodics.state.get().lines[line].melody;
  setPools(line, over, (pool, chord) => {
    const ways = waysOf(fill, chordOf(chord)).map((keys) => ({ id: idOf(keys), keys }));
    const now = ways.findIndex(({ id }) => id === idOf(pool));
    const { keys } = ways[(now + 1) % ways.length];
    return Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).filter((key) => keys.includes(key % OCTAVE));
  });
}

/** What the lines played over a chord that is no longer in the loop, in case Undo brings it back. */
const gone = new WeakMap<LoopChord, number[][]>();

/** Where each chord of a loop was in the one before, or -1 for a new one. */
function placesBefore(before: LoopChord[], after: LoopChord[]): number[] {
  const isKept = (chord: LoopChord) => after.includes(chord);
  return after.map((chord, i) => {
    if (before[i] === chord) return i;
    const at = before.indexOf(chord);
    if (at >= 0) return at;
    if (gone.has(chord)) return -1;
    // A chord that was changed is a new one in the same place, and a copy has the same notes.
    if (before.length === after.length && !isKept(before[i])) return i;
    return before.findIndex(({ notes }) => notes.join() === chord.notes.join());
  });
}

let loop = chords.get().loop;
chords.onChange(({ loop: after }) => {
  if (after === loop) return;
  const before = loop;
  loop = after;
  const { lines } = melodics.state.get();
  if (!lines.some(({ melody }) => melody.pools)) return;
  const places = placesBefore(before, after);
  before.forEach((chord, i) => {
    if (!after.includes(chord))
      gone.set(
        chord,
        lines.map(({ melody }) => poolOf(melody, i)),
      );
  });
  changeAll((melody, line) => {
    const pools = after.map((chord, i) =>
      places[i] < 0 ? (gone.get(chord)?.[line] ?? []) : poolOf(melody, places[i]),
    );
    return melody.pools || pools.some(({ length }) => length) ? { ...melody, pools } : melody;
  });
});
