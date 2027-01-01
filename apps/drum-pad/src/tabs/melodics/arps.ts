/** The notes each line plays over each chord, which go wherever the chord goes. */
import { type LoopChord, type Melody } from "@connorjohnlind/midi";
import { chords } from "../chords/chords.ts";
import { changeAll, edit, melodics } from "./melodics.ts";

export const MOST_IN_ARP = 8;

/** What a line plays over a chord, in order. Without any, it plays its own melody there. */
export const arpOf = ({ arps }: Melody, chord: number): number[] => arps?.[chord] ?? [];
export const setArp = (line: number, chord: number, pitches: number[]) =>
  edit("", [line], (melody) => ({
    ...melody,
    arps: chords.get().loop.map((_, i) => (i === chord ? pitches : arpOf(melody, i))),
  }));
export const clearArps = (line: number) => edit("", [line], ({ arps: _, ...melody }) => melody);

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
  if (!lines.some(({ melody }) => melody.arps)) return;
  const places = placesBefore(before, after);
  before.forEach((chord, i) => {
    if (!after.includes(chord))
      gone.set(
        chord,
        lines.map(({ melody }) => arpOf(melody, i)),
      );
  });
  changeAll((melody, line) => {
    const arps = after.map((chord, i) => (places[i] < 0 ? (gone.get(chord)?.[line] ?? []) : arpOf(melody, places[i])));
    return melody.arps || arps.some(({ length }) => length) ? { ...melody, arps } : melody;
  });
});
