/** What can be done to several melodies at once, all made from one of them. Each line keeps its own 25 keys. */
import type { Family, Rule } from "./deep.ts";
import { type Melody, type MelodyNote, withPins } from "./melody.ts";
import type { MelodyOver } from "./melodyIdeas.ts";
import { resizeMelody, shiftMelody, speedOfMelody } from "./melodyShape.ts";
import { written } from "./melodySource.ts";
import { STEPS } from "./rhythm.ts";
import { KEYS_ABOVE, mod, moveBy, nearest, onKeys, stepsBetween } from "./scale.ts";
import { CYCLE_SETS, weave } from "./weave.ts";

/** Lines together: one tune several times, voices that go along with it, and how the lengths and hits fall. */
export const TOGETHER_LANES = ["copies", "voices", "lengths"] as const;
export type TogetherLane = (typeof TOGETHER_LANES)[number];
/** The first line of these is the one that the others are made from. */
export type Together = { melodies: Melody[] };

const OCTAVE = 12;
const clean = (melody: Melody): MelodyNote[] =>
  melody.notes
    .filter(({ at }) => at < melody.steps)
    .map(({ at, length, pitch }) => ({ at, length: Math.min(length, melody.steps - at), pitch }));
/** The tune of one line on the keys of another. */
const copied = (from: Melody, to: Melody): Melody => ({
  ...from,
  low: to.low,
  seed: to.seed,
  notes: clean(from).map((note) => ({ ...note, pitch: onKeys(note.pitch, to.low) })),
});
/** The same rhythm with other pitches, on the keys of another line. */
const voiced = (
  from: Melody,
  to: Melody,
  make: (note: MelodyNote, i: number, all: MelodyNote[]) => number,
): Melody => ({
  ...copied(from, to),
  notes: clean(from).map((note, i, all) => ({ ...note, pitch: onKeys(make(note, i, all), to.low) })),
});

type Place = MelodyOver & {
  /** Which of the others it is, from 1. */
  count: number;
  of: number;
};
type Way = { name: string; make: (from: Melody, to: Melody, place: Place) => Melody | null };
/** Writes every other line from the first. */
const family =
  (id: string, why: string, ways: Way[]) =>
  (over: MelodyOver): Family<Together> =>
    ways.map(({ name, make }): Rule<Together> => ({
      ...{ id: `${id} ${name}`, name, why },
      make({ melodies: [first, ...others] }) {
        const from = written(first);
        if (!others.length || !from.notes.length) return null;
        const made = others.map((to, i) => make(from, to, { ...over, count: i + 1, of: others.length }));
        if (made.some((each) => !each?.notes.length)) return null;
        return { melodies: [first, ...made.map((each, i) => withPins(others[i], each!))] };
      },
    }));
const signed = (by: number) => `${by > 0 ? "+" : "−"}${Math.abs(by)}`;

const upsideDown = (melody: Melody, { chordAt }: Place): Melody => {
  const [first] = melody.notes;
  return {
    ...melody,
    notes: melody.notes.map((note) => {
      const { scale } = chordAt(note.at);
      const pitch = moveBy(first.pitch, -stepsBetween(first.pitch, note.pitch, scale), scale);
      return { ...note, pitch: onKeys(pitch, melody.low) };
    }),
  };
};
const turnedAround = (melody: Melody): Melody => ({
  ...melody,
  notes: melody.notes.map((note, i, all) => ({ ...note, pitch: all[all.length - 1 - i].pitch })),
});

const COPIES = [
  family(
    "canon",
    "the same tune again a moment later",
    [3, 2, 4, 6, 1, 8, 5, 7, 12, 16].map((by) => ({
      name: `One after another +${by}`,
      make: (from, to, { count }) => shiftMelody(copied(from, to), count * by),
    })),
  ),
  family(
    "moved canon",
    "the same tune later and somewhere else in the scale",
    [4, 3, 2, 5, 1, -3].flatMap((degrees) =>
      [4, 8, 3].map((by) => ({
        name: `+${by}, moved ${signed(degrees)}`,
        make: (from: Melody, to: Melody, { count, chordAt }: Place) =>
          shiftMelody(
            voiced(from, to, ({ at, pitch }) => moveBy(pitch, count * degrees, chordAt(at).scale)),
            count * by,
          ),
      })),
    ),
  ),
  family(
    "mirror canon",
    "the same tune later and turned around",
    [4, 3, 8, 2, 6].flatMap((by) => [
      {
        name: `Upside down +${by}`,
        make: (from: Melody, to: Melody, place: Place) =>
          shiftMelody(place.count % 2 ? upsideDown(copied(from, to), place) : copied(from, to), place.count * by),
      },
      {
        name: `Backwards +${by}`,
        make: (from: Melody, to: Melody, { count }: Place) =>
          shiftMelody(count % 2 ? turnedAround(copied(from, to)) : copied(from, to), count * by),
      },
    ]),
  ),
  family(
    "speeds",
    "the same tune at several speeds at once",
    (
      [
        [1, 2],
        [2, 1],
        [2, 3],
        [3, 2],
        [3, 4],
        [4, 3],
        [1, 3],
        [1, 4],
      ] as const
    ).map(([up, down]) => ({
      name: `Speeds 1 and ${down === 1 ? up : `${up}/${down}`}`,
      make(from, to, { count }) {
        let made: Melody | null = copied(from, to);
        for (let i = 0; i < count && made; i++) made = speedOfMelody(made, up, down);
        return made;
      },
    })),
  ),
  family(
    "slide",
    "they start as one, drift apart, and meet again much later",
    [1, 2, 3, 4, 5, 7].map((by) => ({
      name: `Slide apart by ${by}`,
      make(from, to, { count }) {
        const steps = from.steps - count * by;
        return steps < 4 ? null : resizeMelody(copied(from, to), steps);
      },
    })),
  ),
];

/** The note of a chord next to a pitch, `rank` notes over it, or under it below 0. */
function besideIn(tones: number[], pitch: number, rank: number): number {
  let note = pitch;
  for (let left = Math.abs(rank); left > 0;) {
    note += Math.sign(rank);
    if (tones.includes(mod(note, OCTAVE))) left--;
  }
  return note;
}
const VOICES = [
  family(
    "along",
    "voices that move together make a simple tune fuller",
    [-2, -5, 2, -3, 4, -4, 3, 5, -6, 1, -1].map((by) => ({
      name: `Sing along ${signed(by)}`,
      make: (from, to, { count, chordAt }) =>
        voiced(from, to, ({ at, pitch }) => moveBy(pitch, by * count, chordAt(at).scale)),
    })),
  ),
  family(
    "bells",
    "the other voice only has notes of the chord, the next one to the tune (Arvo Pärt’s tintinnabuli)",
    [-1, 1, -2, 2].map((rank) => ({
      name: `Bells ${signed(rank)}`,
      make: (from, to, { count, chordAt }) =>
        voiced(from, to, ({ at, pitch }) => besideIn(chordAt(at).tones, pitch, rank * count)),
    })),
  ),
  family(
    "gaps",
    "each line plays where the others rest, so they share one tune",
    [0, 1, 2, 3].map((take) => ({
      name: take ? `Fill the gaps ${take + 1}` : "Fill the gaps",
      make(from, to, { count, of, chordAt }) {
        const notes = clean(from);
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
    })),
  ),
  family(
    "against",
    "one goes down when the other goes up, from the same note",
    [0, 2, 4, -2].map((from) => ({
      name: from ? `Mirror ${signed(from)}` : "Mirror",
      make: (own, to, place) =>
        place.count % 2
          ? upsideDown(
              voiced(own, to, ({ at, pitch }) => moveBy(pitch, from, place.chordAt(at).scale)),
              place,
            )
          : voiced(own, to, ({ at, pitch }) => moveBy(pitch, from || 2, place.chordAt(at).scale)),
    })),
  ),
  family(
    "shared",
    "one tune dealt out note by note, so no line has it alone",
    [1, 2, 3].map((each) => ({
      name: each === 1 ? "Hocket" : `Hocket by ${each}`,
      make: (from, to, { count, of }) => {
        const notes = clean(from).filter((_, i) => Math.floor(i / each) % of === count - 1);
        return { ...copied(from, to), notes: notes.map((note) => ({ ...note, pitch: onKeys(note.pitch, to.low) })) };
      },
    })),
  ),
  family(
    "ground",
    "long notes for the tune to stand on",
    (
      [
        ["Roots held", 0],
        ["Fifths held", 2],
        ["Sevenths held", 3],
        ["Thirds held", 1],
      ] as const
    ).map(([name, member]) => ({
      name,
      make: (from, to, { count, chordAt }) => ({
        ...copied(from, to),
        pitchLoop: null,
        density: 0.5,
        harmony: "stay",
        notes: Array.from({ length: Math.ceil(from.steps / STEPS) }, (_, bar) => {
          const at = bar * STEPS;
          const { root, tones } = chordAt(at);
          const above = [...tones].sort((a, b) => mod(a - root, OCTAVE) - mod(b - root, OCTAVE));
          const pitch = onKeys(nearest([above[(member + count - 1) % above.length]], to.low + KEYS_ABOVE / 2), to.low);
          return { at, length: Math.min(STEPS, from.steps - at), pitch };
        }),
      }),
    })),
  ),
  family(
    "skeleton",
    "a slower version of the same tune under it: only some of its notes, held",
    [2, 3, 4].map((every) => ({
      name: `Every ${every === 2 ? "2nd" : every === 3 ? "3rd" : "4th"} note, held`,
      make(from, to, { count }) {
        const notes = clean(from).filter((_, i) => i % (every * count) === 0);
        return {
          ...copied(from, to),
          notes: notes.map((note, i) => ({
            ...note,
            pitch: onKeys(note.pitch, to.low),
            length: Math.min(STEPS, (notes[i + 1]?.at ?? from.steps) - note.at),
          })),
        };
      },
    })),
  ),
];

const ODD_SETS = [
  [16, 15],
  [16, 14],
  [16, 20],
  [16, 24, 20],
  [16, 17],
  [16, 9],
  [32, 24, 20, 28],
  [16, 10, 6, 14],
  [13, 11, 7, 5],
  [32, 31, 29, 27],
  [8, 5, 13, 21],
  [64, 48, 40, 56],
];
/** Every line keeps its tune. Only how long it is or where it starts changes. */
const lengths = (): Family<Together>[] => [
  [...CYCLE_SETS.map(({ cycles }) => cycles), ...ODD_SETS].map((cycles) => ({
    ...{ id: `lengths ${cycles}`, name: cycles.length > 1 ? `Lengths ${cycles.join(" ")}` : "All one bar" },
    why: "each line starts over at its own length, so they take long to meet",
    make: ({ melodies }) => ({
      melodies: melodies.map((melody, i) => resizeMelody(melody, cycles[i % cycles.length])),
    }),
  })),
  (["apart", "together"] as const).map((how) => ({
    ...{ id: `start ${how}`, name: how === "apart" ? "Step aside" : "Meet" },
    why:
      how === "apart"
        ? "every line only starts later, where it meets the fewest hits of the others"
        : "every line only starts later, where it meets the most hits of the others",
    make({ melodies }) {
      const hits = melodies.map(({ notes, steps }) =>
        Array.from({ length: steps }, (_, step) => notes.some(({ at }) => at === step)),
      );
      const shifts = weave(hits, how);
      return { melodies: melodies.map((melody, i) => shiftMelody(melody, shifts[i])) };
    },
  })),
  [2, 1, 3, 4, 5, 8].map((by) => ({
    ...{
      id: `stagger ${by}`,
      name: `Each starts +${by}`,
      why: "every line keeps its tune and comes in after the one before",
    },
    make: ({ melodies }) => ({ melodies: melodies.map((melody, i) => shiftMelody(melody, i * by)) }),
  })),
  (["lines", "with", "after"] as const).map((listen) => ({
    id: `listen ${listen}`,
    name: { lines: "Keep out of the way", with: "Land together", after: "Answer each hit" }[listen],
    why: "the others go on listening to the first line while it changes",
    make: ({ melodies }) => ({ melodies: melodies.map((melody, i) => (i ? { ...melody, listen } : melody)) }),
  })),
];

/** Every family of a lane, for lines over some chords. */
export const togetherIdeas = (lane: TogetherLane, over: MelodyOver): Family<Together>[] =>
  lane === "lengths" ? lengths() : { copies: COPIES, voices: VOICES }[lane].map((make) => make(over));
