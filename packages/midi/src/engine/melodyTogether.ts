/** Changes to several lines at once, all made from one of them. Each line keeps its own 25 keys. */
import { type Melody, type MelodyNote, MOST_MELODY_STEPS, withPins } from "./melody.ts";
import { written } from "./melodySource.ts";
import { type MoveOver, way } from "./melodyMoves.ts";
import { mod, moveBy, nearest, onKeys } from "./scale.ts";

const byPlace = (a: MelodyNote, b: MelodyNote) => a.at - b.at;
const clean = (melody: Melody): MelodyNote[] =>
  melody.notes
    .filter(({ at }) => at < melody.steps)
    .map(({ at, length, pitch }) => ({ at, length: Math.min(length, melody.steps - at), pitch }));

/** Starts the melody later, and brings what passes its end back to its start. Notes that wait past the end stay there. */
export function shiftMelody(melody: Melody, by: number): Melody {
  const { steps } = melody;
  const moved = melody.notes
    .filter(({ at }) => at < steps)
    .map((note) => ({ ...note, at: mod(note.at + by, steps) }))
    .sort(byPlace);
  // A note can ring past the end, over the start of the next time round.
  const inside = moved.map((note, i) => ({
    ...note,
    length: Math.min(note.length, (moved[i + 1]?.at ?? moved[0].at + steps) - note.at),
  }));
  return {
    ...melody,
    shift: mod(melody.shift + by, steps),
    notes: [...inside, ...melody.notes.filter(({ at }) => at >= steps)],
  };
}

/** Gives the melody another length. Notes past the end wait there, and a longer one starts over inside. */
export function resizeMelody(melody: Melody, steps: number): Melody {
  if (steps <= melody.steps) return { ...melody, steps };
  const inside = melody.notes.filter(({ at }) => at < melody.steps);
  const waiting = melody.notes.filter(({ at }) => at >= melody.steps && at < steps);
  const again: MelodyNote[] = [];
  for (let from = melody.steps; from < steps && !waiting.length; from += melody.steps)
    for (const { pinned: _, ...note } of inside)
      if (from + note.at < steps)
        again.push({ ...note, at: from + note.at, length: Math.min(note.length, steps - from - note.at) });
  return { ...melody, steps, notes: [...inside, ...waiting, ...again] };
}

/** Plays it twice as slow, or null when it would be too long. */
export const slowMelody = (melody: Melody): Melody | null =>
  melody.steps * 2 > MOST_MELODY_STEPS
    ? null
    : {
        ...melody,
        steps: melody.steps * 2,
        notes: melody.notes.map((note) => ({ ...note, at: note.at * 2, length: note.length * 2 })),
      };

/** Plays it twice as fast. Of two notes that meet on a step, the first stays. */
export function speedMelody(melody: Melody): Melody | null {
  if (melody.steps < 4) return null;
  const notes = melody.notes
    .map((note) => ({ ...note, at: Math.floor(note.at / 2), length: Math.max(1, Math.floor(note.length / 2)) }))
    .filter(({ at }, i, all) => at !== all[i - 1]?.at);
  return { ...melody, steps: Math.ceil(melody.steps / 2), notes };
}

type Together = (from: Melody, to: Melody, place: { count: number; of: number } & MoveOver) => Melody | null;
/** The tune of one line on the keys of another. */
const copied = (from: Melody, to: Melody): Melody => ({
  ...from,
  low: to.low,
  seed: to.seed,
  notes: clean(from).map((note) => ({ ...note, pitch: onKeys(note.pitch, to.low) })),
});
const CANON_STEPS = [3, 2, 4, 6, 1, 8, 5];

const TOGETHER = {
  /** The same tune, each line a little later. */
  canon: (from, to, { count, ...over }) => shiftMelody(copied(from, to), count * way(over, CANON_STEPS)),
  /** The same tune, each line one step shorter, so they slide apart and meet again. */
  slideApart: (from, to, { count, ...over }) => {
    const steps = from.steps - count * way(over, [1, 2, 3, 4, 5]);
    return steps < 4 ? null : resizeMelody(copied(from, to), steps);
  },
  /** The same tune, each line at half the speed of the one before. */
  twoSpeeds: (from, to, { count }) => {
    let made: Melody | null = copied(from, to);
    for (let i = 0; i < count && made; i++) made = slowMelody(made);
    return made;
  },
  /** Deals the steps where the first line rests to the others in turn, on notes of the chord. */
  fillGaps: (from, to, { count, of, chordAt, take = 0 }) => {
    const notes = clean(from);
    if (!notes.length) return null;
    const taken = new Set(notes.map(({ at }) => at));
    const free = Array.from({ length: from.steps }, (_, at) => at).filter(
      (at) => at % 2 === 0 && !taken.has(at) && !taken.has(at + 1),
    );
    const mine = free.filter((_, i) => i % of === count - 1);
    return {
      ...copied(from, to),
      listen: "lines",
      pitchLoop: null,
      notes: mine.map((at, i) => ({
        at,
        length: 1,
        pitch: onKeys(nearest(chordAt(at).tones, notes[(i * 2 + take) % notes.length].pitch), to.low),
      })),
    };
  },
  /** The same rhythm in thirds below. */
  singLower: (from, to, { count, chordAt, ...over }) => ({
    ...copied(from, to),
    notes: clean(from).map((note) => ({
      ...note,
      pitch: onKeys(moveBy(note.pitch, way(over, [-2, -5, 2, -3, 4]) * count, chordAt(note.at).scale), to.low),
    })),
  }),
} satisfies Record<string, Together>;

export type TogetherMove = keyof typeof TOGETHER;
export const TOGETHER_MOVES = Object.keys(TOGETHER) as TogetherMove[];

/**
 * Writes the lines in `others` from the line `id`, in their order. The line itself
 * stays as it is, and so do notes placed by hand. Returns null when nothing changes.
 */
export function moveTogether(
  melodies: Melody[],
  id: number,
  others: number[],
  move: TogetherMove,
  over: MoveOver,
): Melody[] | null {
  const from = written(melodies[id]);
  if (!others.length || !from.notes.length) return null;
  const make: Together = TOGETHER[move];
  const made = [...melodies];
  for (const [i, to] of others.entries()) {
    const next = make(from, melodies[to], { ...over, count: i + 1, of: others.length });
    if (!next?.notes.length) return null;
    made[to] = withPins(melodies[to], next);
  }
  return JSON.stringify(made) === JSON.stringify(melodies) ? null : made;
}
