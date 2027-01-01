/** The notes a line may play over each chord, which go wherever the chord goes. */
import { KEYS_ABOVE, type LoopChord, type Melody, mod } from "@connorjohnlind/midi";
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
/** Chooses every key of each chord, or of its scale. */
export function fillPools(line: number, over: number[], from: "tones" | "scale") {
  const { low } = melodics.state.get().lines[line].melody;
  setPools(line, over, (_, chord) => {
    const start = chords
      .get()
      .loop.slice(0, chord)
      .reduce((sum, { length }) => sum + length, 0);
    const pitches = harmony.chordAt(start)[from];
    return Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).filter((key) => pitches.includes(key % OCTAVE));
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
