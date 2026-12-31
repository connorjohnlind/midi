/**
 * One change to a whole phrase at a time, for making the next melody out of this
 * one. Each returns null when it has nothing to change, and leaves the notes
 * placed by hand where they are.
 */
import { mod, moveBy } from "./lanes.ts";
import {
  type Around,
  type Melody,
  type MelodyNote,
  MOST_MELODY_STEPS,
  nearest,
  stepsBetween,
  withPins,
} from "./melody.ts";
import { KEYS_ABOVE, onKeys } from "./phrase.ts";
import { STEPS } from "./rhythm.ts";

/** The chords it plays over, and the key's home note as a pitch class. */
export type MoveOver = Pick<Around, "chordAt"> & { home: number };
type Move = (melody: Melody, over: MoveOver) => Melody | null;

/** The shortest note that counts as a long one. */
const LONG = 3;
/** Scale steps down to the next chord note but one, which keeps the color of the phrase. */
const LOWER = -2;

const scaleAt = ({ chordAt }: MoveOver, at: number) => chordAt(at).scale;
const pitches = ({ notes }: Melody) => notes.map(({ pitch }) => pitch);
/** The same rhythm with other pitches. */
const withPitches = (melody: Melody, make: (note: MelodyNote, i: number) => number): Melody => ({
  ...melody,
  notes: melody.notes.map((note, i) => ({ ...note, pitch: onKeys(make(note, i), melody.low) })),
});
/** The home note closest to a pitch, on the melody's keys. */
function homeNear(pitch: number, { low }: Melody, home: number): number {
  const keys = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).filter((note) => mod(note, 12) === home);
  return keys.reduce((best, note) => (Math.abs(note - pitch) < Math.abs(best - pitch) ? note : best));
}

/** Plays the first half twice, the second time through `make`. A melody of one bar grows to two. */
function answered(melody: Melody, make: (note: MelodyNote, i: number, all: MelodyNote[]) => number): Melody | null {
  const { steps, notes, low } = melody;
  const half = steps >= 2 * STEPS ? Math.floor(steps / 2 / STEPS) * STEPS : steps;
  if (half * 2 > MOST_MELODY_STEPS) return null;
  const first = notes
    .filter(({ at }) => at < half)
    .map((note) => ({ ...note, length: Math.min(note.length, half - note.at) }));
  const second = first.map((note, i) => ({ ...note, at: note.at + half, pitch: onKeys(make(note, i, first), low) }));
  return { ...melody, steps: half * 2, notes: [...first, ...second] };
}

/** The pitches in order, on a rhythm of lengths that repeat. */
function onLengths(melody: Melody, lengths: number[]): Melody {
  const { steps, notes } = melody;
  const made: MelodyNote[] = [];
  for (let at = 0, i = 0; at < steps; at += lengths[i++ % lengths.length]) {
    const length = Math.min(lengths[i % lengths.length], steps - at);
    made.push({ at, length, pitch: notes[i % notes.length].pitch });
  }
  return { ...melody, notes: made, density: 0.5 };
}

const MOVES = {
  /** The second half starts the same and comes home by step. */
  newEnding: (melody, over) =>
    answered(melody, (note, i, all) => {
      const left = all.length - 1 - i;
      if (left > 1 || (left && all.length < 3)) return note.pitch;
      return moveBy(homeNear(all.at(-1)!.pitch, melody, over.home), left, scaleAt(over, note.at));
    }),
  /** The second half is the same shape, lower. */
  phraseLower: (melody, over) => answered(melody, ({ at, pitch }) => moveBy(pitch, LOWER, scaleAt(over, at))),
  /** Every second note is the same low one. */
  keepComingBack: (melody, over) => {
    const anchor = homeNear(Math.min(...pitches(melody)), melody, over.home);
    const isHigh = anchor + 7 > melody.low + KEYS_ABOVE;
    return withPitches(melody, ({ at, pitch }, i) =>
      i % 2 ? anchor : pitch === anchor ? moveBy(pitch, isHigh ? -3 : 4, scaleAt(over, at)) : pitch,
    );
  },
  /** Long notes move to a note outside the chord that doesn't rub. */
  holdColor: (melody, { chordAt }) =>
    withPitches(melody, ({ at, length, pitch }) => {
      const { tones, scale } = chordAt(at);
      const open = scale.filter((pc) => !tones.includes(pc) && !tones.some((tone) => mod(pc - tone, 12) === 1));
      return length < LONG || !open.length ? pitch : nearest(open, pitch);
    }),
  /** Keeps the three pitches heard most, one of them home. */
  threeNotes: (melody, { home }) => {
    const heard = new Map<number, number>();
    for (const { pitch, length } of melody.notes) heard.set(pitch, (heard.get(pitch) ?? 0) + length);
    if (heard.size <= 3) return null;
    const kept = [...heard]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([pitch]) => pitch);
    if (!kept.some((pitch) => mod(pitch, 12) === home)) kept[2] = homeNear(kept[0], melody, home);
    return withPitches(melody, ({ pitch }) =>
      kept.reduce((best, each) => (Math.abs(each - pitch) < Math.abs(best - pitch) ? each : best)),
    );
  },
  /** The last four notes step down to home. */
  walkHome: (melody, over) => {
    const { notes } = melody;
    if (notes.length < 5) return null;
    const home = homeNear(notes.at(-1)!.pitch, melody, over.home);
    return withPitches(melody, ({ at, pitch }, i) => {
      const left = notes.length - 1 - i;
      return left > 3 ? pitch : moveBy(home, left, scaleAt(over, at));
    });
  },
  /** The same rhythm, with the pitches from last to first. */
  backwards: (melody) => {
    const all = pitches(melody).reverse();
    return withPitches(melody, (_, i) => all[i]);
  },
  /** Reads every third pitch, or the next jump that reaches them all. */
  inJumps: (melody) => {
    const all = pitches(melody);
    let jump = 3;
    while (gcd(jump, all.length) > 1) jump++;
    return jump >= all.length ? null : withPitches(melody, (_, i) => all[(i * jump) % all.length]);
  },
  /** Every move up becomes one down of the same size. */
  upsideDown: (melody, over) => {
    const [first] = pitches(melody);
    return withPitches(melody, ({ at, pitch }) => {
      const scale = scaleAt(over, at);
      return moveBy(first, -stepsBetween(first, pitch, scale), scale);
    });
  },
  /** Three pitches turn over the same rhythm. */
  turnThree: (melody) => (melody.notes.length < 4 ? null : { ...melody, pitchLoop: 3 }),
  everyThree: (melody) => onLengths(melody, [3]),
  longLongShort: (melody) => onLengths(melody, [3, 3, 2]),
  /** The last note of each bar holds over the start of the next one. */
  leanOver: (melody) => {
    const notes = melody.notes.filter(({ at }, i) => at % STEPS >= 2 || !i);
    const made = notes.map((note, i) => {
      const next = notes[i + 1]?.at ?? melody.steps;
      const isLast = Math.floor(next / STEPS) > Math.floor(note.at / STEPS);
      return isLast ? { ...note, length: Math.min(STEPS, next - note.at) } : note;
    });
    return { ...melody, notes: made };
  },
  /** The last part of the phrase rests, and the note before it rings. */
  breathe: (melody) => {
    const end = Math.round(melody.steps * 0.7);
    const notes = melody.notes.filter(({ at }) => at < end);
    if (!notes.length) return null;
    const last = notes[notes.length - 1];
    const room = Math.round((melody.steps - last.at) * 0.6);
    return {
      ...melody,
      notes: [...notes.slice(0, -1), { ...last, length: Math.min(STEPS, Math.max(last.length, room)) }],
    };
  },
} satisfies Record<string, Move>;

export type MelodyMove = keyof typeof MOVES;
export const MELODY_MOVES = Object.keys(MOVES) as MelodyMove[];

/** Makes one move. Returns null when it would change nothing. */
export function moveMelody(melody: Melody, move: MelodyMove, over: MoveOver): Melody | null {
  if (!melody.notes.length) return null;
  const make: Move = MOVES[move];
  const made = make(melody, over);
  const next = made && withPins(melody, made);
  return next && JSON.stringify(next) !== JSON.stringify(melody) ? next : null;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
