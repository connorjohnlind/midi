/**
 * One change to a whole phrase at a time, for making the next melody out of this
 * one. Each returns null when it has nothing to change, and leaves the notes
 * placed by hand where they are.
 */
import { type Around, type Melody, type MelodyNote, MOST_MELODY_STEPS, withPins } from "./melody.ts";
import { written } from "./melodySource.ts";
import { random, STEPS } from "./rhythm.ts";
import { gcd, KEYS_ABOVE, mod, moveBy, nearest, onKeys, rubs, stepsBetween } from "./scale.ts";

/** The chords it plays over, and the key's home note as a pitch class. */
export type MoveOver = Pick<Around, "chordAt"> & {
  home: number;
  /** Which version of each change to make. Without one, it is the plainest. */
  take?: number;
};
/** One way of several to make a change: the first one, or another for every take. */
export const way = <T>({ take }: Pick<MoveOver, "take">, list: T[], salt = 0): T =>
  list[take ? Math.floor(random(take, WAY, salt) * list.length) : 0];
const WAY = 53;
type Move = (melody: Melody, over: MoveOver) => Melody | null;

/** The shortest note that counts as a long one. */
const LONG = 3;
/** Scale steps to move a phrase by. Two down is the next chord note but one, which keeps its color. */
const SHIFTS = [-2, 2, -3, 3, 1, -4, -1, 4];
/** Keeps these draws apart from the ones a melody makes with the same seed. */
const HABITS = 31;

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
  newEnding: (melody, over) => {
    const changed = way(over, [2, 3, 1, 4]);
    const from = way(over, [1, -1, 2], 1);
    const to = way(over, [0, 0, 4, 2], 2);
    return answered(melody, (note, i, all) => {
      const left = all.length - 1 - i;
      if (left >= changed || (left && all.length < 3)) return note.pitch;
      const end = homeNear(all.at(-1)!.pitch, melody, over.home);
      return moveBy(end, to + left * from, scaleAt(over, note.at));
    });
  },
  /** The second half is the same shape, lower. */
  phraseLower: (melody, over) =>
    answered(melody, ({ at, pitch }) => moveBy(pitch, way(over, SHIFTS), scaleAt(over, at))),
  /** Every second note is the same low one. */
  keepComingBack: (melody, over) => {
    const all = pitches(melody);
    const home = homeNear(way(over, [Math.min(...all), Math.max(...all)]), melody, over.home);
    const anchor = onKeys(moveBy(home, way(over, [0, 0, 4, 2], 1), scaleAt(over, 0)), melody.low);
    const every = way(over, [2, 3, 2, 4], 2);
    const isHigh = anchor + 7 > melody.low + KEYS_ABOVE;
    return withPitches(melody, ({ at, pitch }, i) =>
      i % every === every - 1 ? anchor : pitch === anchor ? moveBy(pitch, isHigh ? -3 : 4, scaleAt(over, at)) : pitch,
    );
  },
  /** Long notes move to a note outside the chord that doesn't rub. */
  holdColor: (melody, over) =>
    withPitches(melody, ({ at, length, pitch }, i) => {
      const { tones, scale } = over.chordAt(at);
      const open = scale.filter((pc) => !tones.includes(pc) && !rubs(pc, tones));
      return length < LONG || !open.length ? pitch : nearest(over.take ? [way(over, open, i)] : open, pitch);
    }),
  /** Every note is the one pitch that fits the most chords, so the chords do the moving. */
  oneNote: (melody, over) => {
    const { chordAt } = over;
    if (new Set(pitches(melody)).size < 2) return null;
    const chords = melody.notes.map(({ at }, i) => chordAt(at + i * STEPS));
    const fit = (pitch: number) =>
      chords.filter(({ tones }) => tones.includes(mod(pitch, 12))).length -
      chords.filter(({ tones }) => rubs(mod(pitch, 12), tones)).length;
    const ranked = [...new Set(pitches(melody))].sort((a, b) => fit(b) - fit(a));
    const best = way(over, ranked.slice(0, 4));
    return { ...withPitches(melody, () => best), harmony: "stay" };
  },
  /**
   * A Markov chain that knows only this phrase: from each note it goes somewhere
   * the phrase has already gone from there.
   */
  ownHabits: (melody, { take = 0 }) => {
    const all = pitches(melody);
    if (new Set(all).size < 3) return null;
    let at = all[0];
    return withPitches({ ...melody, seed: melody.seed + 1 + take }, (_, i) => {
      if (!i) return at;
      const next = all.flatMap((pitch, place) => (pitch === at ? [all[(place + 1) % all.length]] : []));
      at = next[Math.floor(random(melody.seed + take, HABITS, i) * next.length)];
      return at;
    });
  },
  /** The notes of the chord in order, on every second step. */
  arpeggio: (melody, over) => {
    const { chordAt } = over;
    const gap = way(over, [2, 3, 1, 4]);
    const shape = way(
      over,
      [
        [0, 1, 2, 3],
        [3, 2, 1, 0],
        [0, 2, 1, 3],
        [0, 3, 1, 2],
        [0, 1, 2, 3, 2, 1],
        [0, 2, 3],
      ],
      1,
    );
    return {
      ...melody,
      harmony: "chord",
      density: 0.5,
      pitchLoop: null,
      notes: Array.from({ length: Math.ceil(melody.steps / gap) }, (_, i) => {
        const at = i * gap;
        const { root, tones } = chordAt(at);
        const above = [...tones].sort((a, b) => mod(a - root, 12) - mod(b - root, 12));
        const from = nearest([root], melody.low + 9);
        const pitch = from + mod(above[shape[i % shape.length] % above.length] - root, 12);
        return { at, length: Math.min(gap, melody.steps - at), pitch: onKeys(pitch, melody.low) };
      }),
    };
  },
  /** Keeps the three pitches heard most, one of them home. */
  threeNotes: (melody, over) => {
    const { home } = over;
    const count = way(over, [3, 2, 4, 3]);
    const heard = new Map<number, number>();
    for (const { pitch, length } of melody.notes) heard.set(pitch, (heard.get(pitch) ?? 0) + length);
    if (heard.size <= count) return null;
    const kept = [...heard]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(way(over, [0, 0, 1], 1))
      .slice(0, count)
      .map(([pitch]) => pitch);
    if (!kept.some((pitch) => mod(pitch, 12) === home)) kept[kept.length - 1] = homeNear(kept[0], melody, home);
    return withPitches(melody, ({ pitch }) =>
      kept.reduce((best, each) => (Math.abs(each - pitch) < Math.abs(best - pitch) ? each : best)),
    );
  },
  /** The last four notes step down to home. */
  walkHome: (melody, over) => {
    const { notes } = melody;
    const size = way(over, [4, 3, 5, 6]);
    const from = way(over, [1, 1, -1], 1);
    if (notes.length < size + 1) return null;
    const home = homeNear(notes.at(-1)!.pitch, melody, over.home);
    return withPitches(melody, ({ at, pitch }, i) => {
      const left = notes.length - 1 - i;
      return left >= size ? pitch : moveBy(home, left * from, scaleAt(over, at));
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
  turnThree: (melody, over) => {
    const count = way(over, [3, 5, 4, 2, 7]);
    return melody.notes.length <= count ? null : { ...melody, pitchLoop: count };
  },
  everyThree: (melody, over) => onLengths(melody, [way(over, [3, 5, 6, 7, 9])]),
  longLongShort: (melody, over) =>
    onLengths(
      melody,
      way(over, [
        [3, 3, 2],
        [2, 3, 3],
        [3, 2, 3],
        [5, 5, 6],
        [4, 3, 5, 4],
        [3, 3, 3, 3, 4],
        [1, 1, 6],
        [7, 2, 7],
      ]),
    ),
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
  breathe: (melody, over) => {
    const end = Math.round(melody.steps * way(over, [0.7, 0.5, 0.8, 0.6]));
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
export function moveMelody(from: Melody, move: MelodyMove, over: MoveOver): Melody | null {
  if (!from.notes.length) return null;
  const melody = written(from);
  const make: Move = MOVES[move];
  const made = make(melody, over);
  const next = made && withPins(melody, made);
  return next && JSON.stringify(next) !== JSON.stringify(melody) ? next : null;
}
