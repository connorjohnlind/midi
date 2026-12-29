/**
 * Tools that change one chord. Each one lists what a chord can become, in order,
 * so a knob can walk the list and a button can pick from it. Pinned notes stay.
 */
import {
  bassNear,
  BASS_HIGHEST,
  HIGHEST_NOTE,
  identify,
  type LoopChord,
  LOWEST_NOTE,
  mod,
  pitchClass,
  pitchClasses,
  sum,
  tonesOf,
  travel,
  voice,
  voicings,
} from "./chords.ts";

/** The seven modes from dark to bright, as semitones above their first note. */
const SHADES = [
  [0, 1, 3, 5, 6, 8, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 2, 4, 5, 7, 9, 10],
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 4, 6, 7, 9, 11],
];
/** Chord types from bare to clouded. */
const COLORS = [
  ["5", "sus2", "sus4", "", "6", "add9", "add11", "7sus4", "7", "maj7", "maj7♯5", "maj9", "maj7♯11"],
  ["5", "sus2", "sus4", "m", "m6", "m(add9)", "m7", "m(maj7)", "m9", "m11"],
  ["aug", "maj7♯5"],
  ["dim", "m7♭5", "dim7"],
];
/** How far Spread looks for wider and closer voicings, in semitones. */
const SPREAD_REACH = 14;

/** What a tool can turn a chord into. `at` is where the chord is in the list now, or -1. */
export type Choices = { list: number[][]; at: number };

const isSame = (a: number[], b: number[]) => a.every((note, i) => note === b[i]);
const isInOrder = (notes: number[]) =>
  notes[0] >= LOWEST_NOTE &&
  notes[notes.length - 1] <= HIGHEST_NOTE &&
  notes.every((note, i) => !i || note > notes[i - 1]);
const keepsPins = ({ notes, pins }: LoopChord, next: number[]) =>
  next.every((note, i) => !pins[i] || note === notes[i]);

function choices(chord: LoopChord, options: (number[] | null)[]): Choices {
  const list: number[][] = [];
  for (const notes of options) {
    if (notes && isInOrder(notes) && keepsPins(chord, notes) && !list.some((other) => isSame(other, notes))) {
      list.push(notes);
    }
  }
  return { list, at: list.findIndex((notes) => isSame(notes, chord.notes)) };
}

/** The place in a list a turn leads to. From a chord outside the list it starts at the closest one. */
export function turnTo({ list, at }: Choices, from: number[], by: number): number[] {
  if (!list.length) return from;
  if (at >= 0) return list[Math.max(0, Math.min(list.length - 1, at + by))];
  return list.reduce((best, notes) => (travel(from, notes) < travel(from, best) ? notes : best));
}

/** The same chord with its notes taken from darker and brighter scales on `home`, from dark to bright. */
export function shades(chord: LoopChord, home: number): Choices {
  const above = chord.notes.map((note) => mod(note - home, 12));
  const hasFifth = above.includes(7);
  const degree = (interval: number) =>
    interval === 6 ? (hasFifth ? 3 : 4) : [0, 1, 1, 2, 2, 3, 0, 4, 5, 5, 6, 6][interval];
  const shaded = SHADES.map((scale) => chord.notes.map((note, i) => note - above[i] + scale[degree(above[i])]));
  return choices(
    chord,
    shaded.filter((notes) => identify(notes).type || isSame(notes, chord.notes)),
  );
}

/** The chord types on the same root, from bare to clouded. A bare chord counts as major. */
export function colors(chord: LoopChord): Choices {
  const { root, type } = identify(chord.notes);
  const id = type?.id ?? "";
  const family = COLORS.find((ids) => ids.includes(id)) ?? COLORS[0];
  return choices(
    chord,
    family.map((each) => (each === type?.id ? chord.notes : colored(chord, root, each))),
  );
}

/** The chord as another type on a root, with its bass kept if it wasn't the root. */
export function colored(chord: LoopChord, root: number, id: string): number[] | null {
  const now = identify(chord.notes);
  const notes = voice(root, id, chord.notes, { pinned: chord });
  if (!notes || now.bass === now.root || now.root !== root || chord.notes[0] >= notes[1]) return notes;
  return [chord.notes[0], ...notes.slice(1)];
}

export type BassChoice = { kind: "Root" | "In the chord" | "Held" | "Step"; notes: number[] };

/** Other notes to put under a chord. `before` is the chord that leads to it. */
export function basses(chord: LoopChord, before: LoopChord | null): BassChoice[] {
  const { notes } = chord;
  const [bass, ...upper] = notes;
  const { root, type } = identify(notes);
  const found: BassChoice[] = [];
  const add = (kind: BassChoice["kind"], next: number) => {
    const all = [next, ...upper];
    if (next > BASS_HIGHEST || !isInOrder(all) || !keepsPins(chord, all)) return;
    if (!found.some((other) => pitchClass(other.notes[0]) === pitchClass(next))) found.push({ kind, notes: all });
  };
  add("Root", bassNear(root, bass, upper[0]));
  for (const tone of type ? tonesOf(root, type) : pitchClasses(upper))
    add("In the chord", bassNear(tone, bass, upper[0]));
  if (before) add("Held", before.notes[0]);
  add("Step", bass - 1);
  add("Step", bass + 1);
  return found;
}

/** Moves the whole shape, or returns null when a pinned note or the range is in the way. */
export function shift(chord: LoopChord, by: number, withBass = true): number[] | null {
  const moved = chord.notes.map((note, i) => (chord.pins[i] || (!i && !withBass) ? note : note + by));
  return isInOrder(moved) ? moved : null;
}

/** Voicings of the same notes over the same bass, from close to wide. */
export function spreads(chord: LoopChord): Choices {
  const { notes } = chord;
  const upper = notes.slice(1);
  const center = sum(upper) / upper.length;
  const tones = pitchClasses(upper);
  const low = Math.max(notes[0] + 1, Math.round(center) - SPREAD_REACH);
  const high = Math.min(HIGHEST_NOTE, Math.round(center) + SPREAD_REACH);
  const best = new Map<number, { upper: number[]; cost: number }>([[spanOf(upper), { upper, cost: -1 }]]);
  for (const found of voicings(tones, tones, low, high)) {
    if (!keepsPins(chord, [notes[0], ...found.upper])) continue;
    const off = Math.abs(sum(found.upper) / upper.length - center);
    const cost = found.cost + off * 2 + travel(notes, [notes[0], ...found.upper]) / 4;
    const span = spanOf(found.upper);
    if (cost < (best.get(span)?.cost ?? Infinity)) best.set(span, { upper: found.upper, cost });
  }
  const sorted = [...best].sort(([a], [b]) => a - b);
  return choices(
    chord,
    sorted.map(([, { upper }]) => [notes[0], ...upper]),
  );
}

const spanOf = (upper: number[]) => upper[upper.length - 1] - upper[0];

/** Moves the lowest voice over the top, or the highest under the bottom, once for each step. Stops where it can't go on. */
export function revoice(chord: LoopChord, by: number): number[] {
  const tones = pitchClasses(chord.notes.slice(1));
  const isWhole = (upper: number[]) => tones.every((tone) => upper.some((note) => pitchClass(note) === tone));
  let { notes } = chord;
  for (let left = Math.abs(by); left > 0; left--) {
    const [bass, ...upper] = notes;
    const next = Array.from({ length: 12 }, (_, i) =>
      by > 0 ? [...upper.slice(1), upper[upper.length - 1] + i + 1] : [upper[0] - i - 1, ...upper.slice(0, -1)],
    )
      .filter((voices) => voices.every((note) => tones.includes(pitchClass(note))) && isWhole(voices))
      .map((voices) => [bass, ...voices])
      .find((voices) => isInOrder(voices) && keepsPins(chord, voices));
    if (!next) break;
    notes = next;
  }
  return notes;
}
