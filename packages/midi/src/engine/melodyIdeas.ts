/**
 * What can be done to one melody, a lane for each thing that can change: its pitches, its scale, its rhythm, how it goes
 * with the chords, and how it goes on. Every rule works on the melody that is there, and none is a tune of its own.
 * Notes placed by hand stay.
 */
import { evenly, groupings, NUMBER_RHYTHMS, startsOf } from "./counting.ts";
import type { Family, Rule } from "./deep.ts";
import { NOTE_NAMES } from "./harmony.ts";
import { type Around, HARMONIES, type Melody, type MelodyNote, MOST_MELODY_STEPS, withPins } from "./melody.ts";
import { resizeMelody, shiftMelody, speedOfMelody } from "./melodyShape.ts";
import { written } from "./melodySource.ts";
import { euclid, random, STEPS } from "./rhythm.ts";
import { degreeIn, KEYS_ABOVE, mod, moveBy, nearest, onKeys, rubs, stepsBetween } from "./scale.ts";
import { scalesFrom } from "./scales.ts";

/** The chords it plays over, the key, and the rhythms of other tabs that it can take. */
export type MelodyOver = Pick<Around, "chordAt"> & {
  /** The key's first note and its scale, as pitch classes. */
  home: number;
  key: number[];
  /** How long the chords are before they come again. */
  round?: number;
  rhythms?: { name: string; hits: boolean[] }[];
};
export const MELODY_LANES = ["shape", "scale", "rhythm", "chords", "form"] as const;
export type MelodyLane = (typeof MELODY_LANES)[number];

const OCTAVE = 12;
const MOST_WAYS = 40;
/** The shortest note that counts as a long one. */
const LONG = 3;
/** Keeps these draws apart from the ones a melody makes with the same seed. */
const SALT = { habits: 31, row: 33 };
/** How much a line changes at least once an idea is about its changes. */
const LIVELY = 0.6;

type Make = (melody: Melody, over: MelodyOver) => Melody | null;
type Way = { name: string; make: Make };

const pitches = ({ notes }: Melody) => notes.map(({ pitch }) => pitch);
const withPitches = (melody: Melody, make: (note: MelodyNote, i: number, all: number[]) => number): Melody => {
  const all = pitches(melody);
  return {
    ...melody,
    notes: melody.notes.map((note, i) => ({ ...note, pitch: onKeys(make(note, i, all), melody.low) })),
  };
};
/** Notes in order of their place, each ended by the next. Of two on one step, the first stays. */
function tidied(notes: MelodyNote[], steps: number): MelodyNote[] {
  const sorted = notes
    .filter(({ at }) => at >= 0 && at < steps)
    .sort((a, b) => a.at - b.at)
    .filter(({ at }, i, all) => at !== all[i - 1]?.at);
  return sorted.map((note, i) => ({
    ...note,
    length: Math.max(1, Math.min(note.length, (sorted[i + 1]?.at ?? steps) - note.at)),
  }));
}
/** The pitches in order on other steps, each held up to the next or for `longest`. */
function onSteps(melody: Melody, places: number[], steps = melody.steps, longest = 6): Melody | null {
  const { notes } = melody;
  if (!places.length || !notes.length || steps > MOST_MELODY_STEPS) return null;
  const made = places.map((at, i) => ({ ...notes[i % notes.length], at, length: longest }));
  return { ...melody, steps, notes: tidied(made, steps), density: 0.5, even: 0 };
}
/** The same steps again and again until the melody ends. */
const filling = (steps: number, size: number, places: number[]) =>
  Array.from({ length: Math.ceil(steps / size) }, (_, i) => places.map((at) => i * size + at))
    .flat()
    .filter((at) => at < steps);
/** The note with a pitch class that is closest to a pitch, on the melody's keys. */
function keyNear(pitch: number, pitchClass: number, { low }: Melody): number {
  const keys = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).filter(
    (note) => mod(note, OCTAVE) === mod(pitchClass, OCTAVE),
  );
  return keys.reduce((best, note) => (Math.abs(note - pitch) < Math.abs(best - pitch) ? note : best));
}
const nearestOf = (list: number[], pitch: number) =>
  list.reduce((best, each) => (Math.abs(each - pitch) < Math.abs(best - pitch) ? each : best));

/** Plays one part of the melody several times, each time through `make`. */
function repeated(
  melody: Melody,
  times: number,
  make: (note: MelodyNote, time: number, i: number, all: MelodyNote[]) => MelodyNote | null,
  size = partOf(melody, times),
): Melody | null {
  if (size * times > MOST_MELODY_STEPS) return null;
  const part = tidied(melody.notes, size);
  const notes = Array.from({ length: times }, (_, time) =>
    part.flatMap((note, i) => {
      const made = make(note, time, i, part);
      return made ? [{ ...made, at: made.at + time * size, pitch: onKeys(made.pitch, melody.low) }] : [];
    }),
  ).flat();
  return { ...melody, steps: size * times, notes: tidied(notes, size * times) };
}
/** How much of a melody is said again: as many whole bars as fit that often, or else all of it. */
const partOf = ({ steps }: Melody, times: number) =>
  steps >= times * STEPS ? Math.floor(steps / times / STEPS) * STEPS : steps;

/** A family from ways of one rule. */
const family =
  (id: string, why: string, ways: Way[]) =>
  (over: MelodyOver): Family<Melody> =>
    evenly(ways, MOST_WAYS).map(({ name, make }): Rule<Melody> => ({
      ...{ id: `${id} ${name}`, name, why },
      make(from) {
        if (!from.notes.length) return null;
        const melody = written(from);
        const made = make(melody, over);
        return made?.notes.length ? withPins(melody, made) : null;
      },
    }));
const signed = (by: number) => `${by > 0 ? "+" : "−"}${Math.abs(by)}`;
const counted = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Shape: the same rhythm with other pitches

const SHIFTS = [-2, 2, -3, 3, 1, -4, -1, 4, 5, -5, 6, -6];
const SHAPE = [
  family(
    "habits",
    "from each note it only goes where the tune has already gone",
    [0, 1, 2, 3, 4, 5, 6, 7].map((take) => ({
      name: take ? `Same habits ${take + 1}` : "Same habits",
      make(melody) {
        const all = pitches(melody);
        if (new Set(all).size < 3) return null;
        let at = all[0];
        return withPitches({ ...melody, seed: melody.seed + 1 + take }, (_, i) => {
          if (!i) return at;
          const next = all.flatMap((pitch, place) => (pitch === at ? [all[(place + 1) % all.length]] : []));
          at = next[Math.floor(random(melody.seed + take, SALT.habits, i) * next.length)];
          return at;
        });
      },
    })),
  ),
  family("backwards", "the same rhythm with the pitches from last to first", [
    { name: "Backwards", make: (melody) => withPitches(melody, (_, i, all) => all[all.length - 1 - i]) },
    {
      name: "Halves backwards",
      make: (melody) =>
        withPitches(melody, (_, i, all) => {
          const half = Math.ceil(all.length / 2);
          return i < half ? all[half - 1 - i] : all[all.length - 1 - (i - half)];
        }),
    },
  ]),
  family(
    "upside down",
    "every move up becomes one down of the same size",
    [0, 2, 4, -2, 1, 3].map((axis) => ({
      name: axis ? `Upside down ${signed(axis)}` : "Upside down",
      make: (melody, { chordAt }) =>
        withPitches(melody, ({ at, pitch }, _, [first]) => {
          const { scale } = chordAt(at);
          return moveBy(first, axis - stepsBetween(first, pitch, scale), scale);
        }),
    })),
  ),
  family(
    "anchor",
    "one note stays, so the others sound like they move around it",
    (["Low", "High"] as const).flatMap((side) =>
      [2, 3, 4].flatMap((every) =>
        [0, 4, 2].map((degree) => ({
          name: `${side} ${["home", "", "third", "", "fifth"][degree]} every ${every}`,
          make: (melody: Melody, { chordAt, home }: MelodyOver) => {
            const all = pitches(melody);
            const at = keyNear(side === "Low" ? Math.min(...all) : Math.max(...all), home, melody);
            const anchor = onKeys(moveBy(at, degree, chordAt(0).scale), melody.low);
            return withPitches(melody, ({ pitch }, i) => (i % every === every - 1 ? anchor : pitch));
          },
        })),
      ),
    ),
  ),
  family(
    "few",
    "every pitch goes to the nearest of the ones heard most, so each matters more",
    [3, 2, 4, 5, 1].map((count) => ({
      name: counted(count, "note"),
      make(melody) {
        const heard = new Map<number, number>();
        for (const { pitch, length } of melody.notes) heard.set(pitch, (heard.get(pitch) ?? 0) + length);
        if (heard.size <= count) return null;
        const kept = [...heard]
          .sort((a, b) => b[1] - a[1] || a[0] - b[0])
          .slice(0, count)
          .map(([pitch]) => pitch);
        return withPitches(melody, ({ pitch }) => nearestOf(kept, pitch));
      },
    })),
  ),
  family(
    "later pitch",
    "the same rhythm and pitches, but it starts on another one",
    [1, 2, 3, 4, 5, 6, 7].map((by) => ({
      name: `Start on note ${by + 1}`,
      make: (melody) =>
        melody.notes.length <= by ? null : withPitches(melody, (_, i, all) => all[(i + by) % all.length]),
    })),
  ),
  family(
    "jumps",
    "reads the pitches in jumps, so it turns into another tune of the same notes",
    [3, 2, 5, 4, 7, 6].map((by) => ({
      name: `Every ${by === 2 ? "2nd" : by === 3 ? "3rd" : `${by}th`} pitch`,
      make: (melody) =>
        withPitches(melody, (_, i, all) => all[(i * by + Math.floor((i * by) / all.length)) % all.length]),
    })),
  ),
  family(
    "wider",
    "its moves become larger or smaller around the first note",
    [2, 0.5, 3, 1.5, 4, -2].map((by) => ({
      name: `Moves × ${by}`.replace("0.5", "½").replace("1.5", "1½").replace("-", "−"),
      make: (melody, { chordAt }) =>
        withPitches(melody, ({ at, pitch }, _, [first]) => {
          const { scale } = chordAt(at);
          return moveBy(first, Math.round(stepsBetween(first, pitch, scale) * by), scale);
        }),
    })),
  ),
  family(
    "neighbors",
    "some notes become the neighbor of the one before, which turns jumps into figures",
    [2, 3, 4].flatMap((every) =>
      [1, -1, 2, -2].map((by) => ({
        name: `Neighbor ${signed(by)} every ${every}`,
        make: (melody: Melody, { chordAt }: MelodyOver) =>
          withPitches(melody, ({ at, pitch }, i, all) =>
            i && i % every === every - 1 ? moveBy(all[i - 1], by, chordAt(at).scale) : pitch,
          ),
      })),
    ),
  ),
  family(
    "half steps",
    "slides into some notes from a half step away, in the key or not",
    [2, 3, 4].flatMap((every) =>
      [-1, 1].map((by) => ({
        name: `Half step ${by < 0 ? "under" : "over"} every ${every}`,
        make: (melody: Melody) =>
          withPitches(melody, ({ pitch }, i, all) =>
            i % every === every - (2 % every) && i + 1 < all.length ? all[i + 1] + by : pitch,
          ),
      })),
    ),
  ),
  family(
    "octaves",
    "some notes leap an octave and the line breaks into two",
    [2, 3, 4, 5].flatMap((every) =>
      [1, -1].map((way) => ({
        name: `Octave ${way > 0 ? "up" : "down"} every ${every}`,
        make: (melody: Melody) =>
          withPitches(melody, ({ pitch }, i) => {
            const to = pitch + way * OCTAVE;
            const isOn = to >= melody.low && to <= melody.low + KEYS_ABOVE;
            return i % every === every - 1 ? (isOn ? to : pitch - way * OCTAVE) : pitch;
          }),
      })),
    ),
  ),
  family("sorted", "the same pitches put in order", [
    { name: "Climb", make: (melody) => withPitches(melody, (_, i, all) => [...all].sort((a, b) => a - b)[i]) },
    { name: "Fall", make: (melody) => withPitches(melody, (_, i, all) => [...all].sort((a, b) => b - a)[i]) },
    {
      name: "Hill",
      make: (melody) =>
        withPitches(melody, (_, i, all) => {
          const up = [...all].sort((a, b) => a - b);
          return 2 * i < up.length ? up[2 * i] : up[2 * (up.length - 1 - i) + 1];
        }),
    },
    {
      name: "Outside in",
      make: (melody) =>
        withPitches(melody, (_, i, all) => {
          const up = [...all].sort((a, b) => a - b);
          return i % 2 ? up[up.length - 1 - (i >> 1)] : up[i >> 1];
        }),
    },
  ]),
];

// Scale: the same tune in another set of notes, from one note changed to no key at all

/** Every pitch goes to the same place in another scale, or to its nearest note when the two differ in size. */
const inScale = (melody: Melody, from: number[], to: number[], root: number): Melody => ({
  ...withPitches(melody, ({ pitch }) => {
    if (to.length !== from.length) return nearest(to, pitch);
    const own = nearest(from, pitch);
    const sorted = (scale: number[]) => [...scale].sort((a, b) => mod(a - root, OCTAVE) - mod(b - root, OCTAVE));
    const degree = degreeIn(sorted(from), own);
    const target = sorted(to)[degree];
    const by = mod(target - mod(own, OCTAVE) + 6, OCTAVE) - 6;
    return pitch + by;
  }),
  harmony: "stay",
  color: 0.5,
});
const scaleFamilies = (over: MelodyOver): Family<Melody>[] => {
  const groups = scalesFrom(over.key, over.home).map(({ why, scales }) =>
    family(
      `scale ${why}`,
      why,
      scales.map(({ name, notes }) => ({ name, make: (melody) => inScale(melody, over.key, notes, over.home) })),
    )(over),
  );
  const moved = family(
    "key",
    "the whole tune goes to another key while the chords stay",
    [7, 5, 2, 10, 3, 9, 4, 8, 1, 11, 6].map((by) => ({
      name: `In ${NOTE_NAMES[mod(over.home + by, OCTAVE)]}`,
      make: (melody) => ({
        ...withPitches(melody, ({ pitch }) => pitch + (by > 6 ? by - OCTAVE : by)),
        harmony: "stay",
        color: 0.5,
      }),
    })),
  );
  const rows = family(
    "row",
    "no note comes back before all twelve were heard, so nothing is home",
    Array.from({ length: 12 }, (_, take) => ({
      name: `Twelve tones ${take + 1}`,
      make(melody) {
        const row = Array.from({ length: OCTAVE }, (_, i) => i).sort(
          (a, b) => random(melody.seed, SALT.row, take, a) - random(melody.seed, SALT.row, take, b),
        );
        return {
          ...withPitches(melody, ({ pitch }, i) => nearest([row[i % OCTAVE]], pitch)),
          harmony: "stay",
          leash: 0,
          color: 0.5,
        };
      },
    })),
  );
  return [...groups, moved(over), rows(over)];
};

// Rhythm: the same pitches on other steps

const RHYTHM = [
  family(
    "turning",
    "a few pitches turn over the rhythm and never line up with it",
    [3, 5, 4, 2, 7, 6, 9, 11].map((count) => ({
      name: `${count} notes turning`,
      make: (melody) => (melody.notes.length <= count ? null : { ...melody, pitchLoop: count }),
    })),
  ),
  family(
    "groups",
    "long and short hits that push against the beat",
    [[3, 3, 2], [2, 3, 3], [3, 2, 3], ...groupings()].map((sizes) => ({
      name: sizes.join(" "),
      make: (melody) => {
        const size = sizes.reduce((sum, each) => sum + each, 0);
        return onSteps(melody, filling(melody.steps, size, startsOf(sizes)));
      },
    })),
  ),
  family(
    "every",
    "the same distance all the time, across the beat",
    [3, 2, 5, 6, 4, 7, 9, 1, 11, 13].map((every) => ({
      name: every === 1 ? "Every step" : `Every ${every} steps`,
      make: (melody) => onSteps(melody, filling(melody.steps, every, [0])),
    })),
  ),
  family(
    "later",
    "the same tune, and the bar falls somewhere else in it",
    [2, 1, 3, 4, 6, 8, -1, -2, -3, 5, 7].map((by) => ({
      name: `${counted(Math.abs(by), "step")} ${by > 0 ? "later" : "sooner"}`,
      make: (melody) => shiftMelody(melody, by),
    })),
  ),
  family("leaning", "holds into the next bar, so the chord changes under it", [
    {
      name: "Lean over the bar",
      make(melody) {
        const notes = melody.notes.filter(({ at }, i) => at % STEPS >= 2 || !i);
        return {
          ...melody,
          notes: notes.map((note, i) => {
            const next = notes[i + 1]?.at ?? melody.steps;
            const isLast = Math.floor(next / STEPS) > Math.floor(note.at / STEPS);
            return isLast ? { ...note, length: Math.min(STEPS, next - note.at) } : note;
          }),
        };
      },
    },
  ]),
  family(
    "silence",
    "the silence lets the last note ring",
    [0.7, 0.5, 0.8, 0.6, 0.4, 0.25].map((share) => ({
      name: `Breathe ${Math.round((1 - share) * 100)}%`,
      make(melody) {
        const end = Math.round(melody.steps * share);
        const notes = melody.notes.filter(({ at }) => at < end);
        const last = notes.at(-1);
        if (!last || notes.length === melody.notes.length) return null;
        const room = Math.round((melody.steps - last.at) * 0.6);
        return {
          ...melody,
          notes: [...notes.slice(0, -1), { ...last, length: Math.min(STEPS, Math.max(last.length, room)) }],
        };
      },
    })),
  ),
  family(
    "speed",
    "the same tune at another speed",
    (
      [
        [1, 2],
        [2, 1],
        [2, 3],
        [3, 2],
        [3, 4],
        [4, 3],
        [3, 1],
        [1, 3],
        [1, 4],
      ] as const
    ).map(([up, down]) => ({
      name: `Speed × ${down === 1 ? up : `${up}/${down}`}`,
      make: (melody) => speedOfMelody(melody, up, down),
    })),
  ),
  family(
    "spread",
    "so many hits, as evenly as they come",
    [5, 7, 3, 9, 11, 6, 13, 4, 10].flatMap((count) =>
      [STEPS, 12, 14].map((size) => ({
        name: `${count} over ${size}`,
        make: (melody: Melody) =>
          count >= size
            ? null
            : onSteps(
                melody,
                filling(
                  melody.steps,
                  size,
                  euclid(count, size).flatMap((isHit, at) => (isHit ? [at] : [])),
                ),
              ),
      })),
    ),
  ),
  family("turned", "the rhythm from its end to its start, and the pitches as they were", [
    {
      name: "Rhythm backwards",
      make: (melody) => {
        const places = melody.notes.filter(({ at }) => at < melody.steps).map(({ at }) => mod(-at, melody.steps));
        return onSteps(
          melody,
          places.sort((a, b) => a - b),
        );
      },
    },
    {
      name: "Hits where it rests",
      make: (melody) => {
        const taken = new Set(melody.notes.map(({ at }) => at));
        return onSteps(
          melody,
          Array.from({ length: melody.steps }, (_, at) => at).filter((at) => !taken.has(at) && at % 2 === 0),
        );
      },
    },
  ]),
  family(
    "again",
    "each note is said again right away, like an echo",
    [1, 2, 3].flatMap((after) =>
      [1, 2, 3].map((every) => ({
        name: `Say ${every === 1 ? "all" : `every ${every}`} again +${after}`,
        make: (melody: Melody) => ({
          ...melody,
          notes: tidied(
            melody.notes.flatMap((note, i) =>
              i % every ? [note] : [note, { ...note, at: note.at + after, length: 1, pinned: false }],
            ),
            melody.steps,
          ),
        }),
      })),
    ),
  ),
  family(
    "thin",
    "leaves some notes out",
    [3, 2, 4, 5].flatMap((every) => [
      {
        name: `Without every ${every}`,
        make: (melody: Melody) => ({ ...melody, notes: melody.notes.filter((_, i) => i % every !== every - 1) }),
      },
      {
        name: `Only every ${every}`,
        make: (melody: Melody) => ({ ...melody, notes: melody.notes.filter((_, i) => i % every === 0) }),
      },
    ]),
  ),
  family(
    "accents",
    "the loud hits loop at a length of their own",
    [
      [3, 9],
      [2, 7],
      [3, 8],
      [5, 11],
      [1, 5],
      [1, 3],
      [5, 13],
      [4, 7],
      [1, 7],
    ].map(([loud, size]) => ({
      name: `${loud} loud in ${size}`,
      make: (melody) => ({ ...melody, accents: euclid(loud, size) }),
    })),
  ),
  family(
    "numbers",
    "a rule of numbers chooses the steps",
    NUMBER_RHYTHMS.map(({ name, has }) => ({
      name,
      make: (melody) =>
        onSteps(
          melody,
          Array.from({ length: melody.steps }, (_, at) => at).filter((at) => has(at)),
        ),
    })),
  ),
];
const borrowed = ({ rhythms = [] }: MelodyOver) =>
  family(
    "borrowed",
    "takes the rhythm of another part",
    rhythms.flatMap(({ name, hits }) => [
      {
        name: `With ${name}`,
        make: (melody: Melody) =>
          onSteps(
            melody,
            Array.from({ length: melody.steps }, (_, at) => at).filter((at) => hits[at % hits.length]),
          ),
      },
      {
        name: `Between ${name}`,
        make: (melody: Melody) => ({
          ...melody,
          notes: melody.notes.filter(({ at }) => !hits[at % hits.length]),
        }),
      },
    ]),
  );

// Chords: what it does when the chord changes, from staying put to another chord altogether

/** Makes the melody as long as the chords, so that what is written for each of them is there. */
const overAll = (melody: Melody, { round = 0 }: MelodyOver) =>
  round > melody.steps && round <= MOST_MELODY_STEPS ? resizeMelody(melody, round) : melody;
const HARMONY_WORDS: Record<Melody["harmony"], { name: string; why: string }> = {
  stay: { name: "Never move", why: "the same note feels different over each chord" },
  follow: { name: "Go with the chords", why: "the line and the chord travel together" },
  chord: { name: "Outline the chords", why: "the line alone lets you hear which chord plays" },
  fit: { name: "Soften the clashes", why: "only a note that rubs steps aside" },
  open: { name: "Only colors", why: "every note is outside the chord and none rubs" },
  above: { name: "A third over the chords", why: "travels with the chord, and never on its root" },
  against: { name: "Against the chords", why: "goes down when the chord goes up" },
  early: { name: "Ahead of the chords", why: "plays the next chord a beat before it comes" },
  late: { name: "Behind the chords", why: "holds on to the chord before for a beat" },
  out: { name: "Half step outside", why: "weak steps lean on each chord note from a half step under it" },
};
const orders = (list: number[]): number[][] =>
  list.length < 2
    ? [list]
    : list.flatMap((first, i) => orders(list.filter((_, at) => at !== i)).map((rest) => [first, ...rest]));
const ARPEGGIOS = [...orders([0, 1, 2, 3]), [0, 1, 2, 3, 2, 1], [0, 2, 3], [0, 1, 2, 4], [0, 4, 2, 3], [0, 2, 1, 4, 3]];

/** Three or four notes over the root of a chord, with how many of them rub against it. */
const STRUCTURES = [
  { name: "triad", tones: [0, 4, 7] },
  { name: "minor triad", tones: [0, 3, 7] },
  { name: "augmented", tones: [0, 4, 8] },
  { name: "fourths", tones: [0, 5, 10] },
];
const BY_WORDS = ["", "♭9", "9", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];
/** Every structure over a minor seventh and a major seventh chord, the ones that rub least first. */
const OVER_ROOT = STRUCTURES.flatMap(({ name, tones }) =>
  BY_WORDS.map((on, by) => {
    const above = tones.map((tone) => mod(tone + by, OCTAVE));
    const clash = [
      [0, 3, 7, 10],
      [0, 4, 7, 11],
    ].reduce((sum, chord) => sum + above.filter((tone) => rubs(tone, chord)).length, 0);
    return { name: on ? `${name} on the ${on}` : name, above, clash, by };
  }),
)
  .filter(({ by, name }) => by || name === "fourths")
  .sort((a, b) => a.clash - b.clash);

const CHORDS = [
  ...HARMONIES.map((harmony) =>
    family(`harmony ${harmony}`, HARMONY_WORDS[harmony].why, [
      { name: HARMONY_WORDS[harmony].name, make: (melody) => ({ ...melody, harmony }) },
    ]),
  ),
  family(
    "one note",
    "the same note means something else over each chord",
    [0, 1, 2, 3, 4, 5].map((rank) => ({
      name: rank ? `One note ${rank + 1}` : "One note",
      make(melody, { chordAt }) {
        const all = [...new Set(pitches(melody))];
        if (all.length < 2 || rank >= all.length) return null;
        const chords = melody.notes.map(({ at }, i) => chordAt(at + i * STEPS));
        const fit = (pitch: number) =>
          chords.filter(({ tones }) => tones.includes(mod(pitch, OCTAVE))).length -
          chords.filter(({ tones }) => rubs(mod(pitch, OCTAVE), tones)).length;
        const note = all.sort((a, b) => fit(b) - fit(a))[rank];
        return { ...withPitches(melody, () => note), harmony: "stay" };
      },
    })),
  ),
  family(
    "color",
    "a long note just outside the chord feels open, as if it is not finished",
    [0, 1, 2, 3].map((which) => ({
      name: which ? `Hold a color ${which + 1}` : "Hold a color",
      make: (melody, over) =>
        withPitches(overAll(melody, over), ({ at, length, pitch }) => {
          const { tones, scale } = over.chordAt(at);
          const open = scale.filter((tone) => !tones.includes(tone) && !rubs(tone, tones));
          if (length < LONG || !open.length) return pitch;
          return nearest(which ? [open[(which - 1) % open.length]] : open, pitch);
        }),
    })),
  ),
  family(
    "arpeggio",
    "the notes of the chord in an order",
    [2, 3, 1, 4].flatMap((gap) =>
      evenly(ARPEGGIOS, 10).map((order) => ({
        name: `Roll ${order.map((at) => at + 1).join("")}${gap === 2 ? "" : ` every ${gap}`}`,
        make: (melody: Melody, { chordAt }: MelodyOver): Melody => ({
          ...melody,
          harmony: "chord",
          density: 0.5,
          pitchLoop: null,
          notes: Array.from({ length: Math.ceil(melody.steps / gap) }, (_, i) => {
            const at = i * gap;
            const { root, tones } = chordAt(at);
            const above = tones.map((tone) => mod(tone - root, OCTAVE)).sort((a, b) => a - b);
            const turn = order[i % order.length];
            const by = above[turn % above.length] + OCTAVE * Math.floor(turn / above.length);
            const pitch = onKeys(nearest([root], melody.low + 9) + by, melody.low);
            return { at, length: Math.min(gap, melody.steps - at), pitch };
          }),
        }),
      })),
    ),
  ),
  family(
    "members",
    "stays on one or two notes of each chord, so you hear how they lead on",
    (
      [
        ["Thirds and sevenths", [1, 3]],
        ["Only thirds", [1]],
        ["Only sevenths", [3]],
        ["Only fifths", [2]],
        ["Fifths and sevenths", [2, 3]],
      ] as const
    ).map(([name, which]) => ({
      name,
      make: (melody, over) => ({
        ...withPitches(overAll(melody, over), ({ at, pitch }) => {
          const { root, tones } = over.chordAt(at);
          const above = [...tones].sort((a, b) => mod(a - root, OCTAVE) - mod(b - root, OCTAVE));
          return nearest(
            which.map((each) => above[each % above.length]),
            pitch,
          );
        }),
        harmony: "stay",
      }),
    })),
  ),
  family(
    "another chord",
    "plays another chord over each one that is there, from near to far outside",
    OVER_ROOT.map(({ name, above }) => ({
      name: name[0].toUpperCase() + name.slice(1),
      make: (melody, over) => ({
        ...withPitches(overAll(melody, over), ({ at, pitch }) => {
          const { root } = over.chordAt(at);
          return nearest(
            above.map((tone) => mod(root + tone, OCTAVE)),
            pitch,
          );
        }),
        harmony: "stay",
        color: 0.5,
      }),
    })),
  ),
  family(
    "slip",
    "part of each bar slips out of the key and comes back",
    [1, -1, 6, 3, -3].flatMap((by) =>
      [4, 8].map((from) => ({
        name: `Slip ${signed(by)} in the last ${from === 4 ? "three beats" : "half"}`,
        make: (melody: Melody): Melody => ({
          ...withPitches(melody, ({ at, pitch }) =>
            at % STEPS >= from && at % STEPS < STEPS - 2 ? pitch + by : pitch,
          ),
          harmony: "stay",
        }),
      })),
    ),
  ),
];

// Form: how it goes on, over a few bars

const scaleMoved = (note: MelodyNote, by: number, { chordAt }: MelodyOver) => ({
  ...note,
  pitch: moveBy(note.pitch, by, chordAt(note.at).scale),
});
const FORM = [
  family(
    "ending",
    "the start comes again and its end is new, like an answer",
    [2, 3, 1, 4].flatMap((changed) =>
      (
        [
          [1, 0, "down home"],
          [-1, 0, "up home"],
          [1, 4, "down to the fifth"],
          [2, 0, "home in thirds"],
        ] as const
      ).map(([from, to, where]) => ({
        name: `New end, ${where}${changed === 2 ? "" : ` (${changed})`}`,
        make: (melody: Melody, { chordAt, home }: MelodyOver) =>
          repeated(melody, 2, (note, time, i, all) => {
            const left = all.length - 1 - i;
            if (!time || left >= changed) return note;
            const end = keyNear(all.at(-1)!.pitch, home, melody);
            return { ...note, pitch: moveBy(end, to + left * from, chordAt(note.at).scale) };
          }),
      })),
    ),
  ),
  family(
    "moved",
    "the same shape comes again somewhere else",
    SHIFTS.map((by) => ({
      name: `Answer ${signed(by)}`,
      make: (melody, over) => repeated(melody, 2, (note, time) => (time ? scaleMoved(note, by, over) : note)),
    })),
  ),
  family(
    "walk home",
    "small steps to the home note say that the phrase is over",
    [4, 3, 5, 6].flatMap((size) =>
      [1, -1].map((way) => ({
        name: `Walk ${way > 0 ? "down" : "up"} home${size === 4 ? "" : ` (${size})`}`,
        make(melody: Melody, { chordAt, home }: MelodyOver) {
          const { notes } = melody;
          if (notes.length < size + 1) return null;
          const end = keyNear(notes.at(-1)!.pitch, home, melody);
          return withPitches(melody, ({ at, pitch }, i) => {
            const left = notes.length - 1 - i;
            return left >= size ? pitch : moveBy(end, left * way, chordAt(at).scale);
          });
        },
      })),
    ),
  ),
  family("mirrored", "what comes back is the same, turned around", [
    {
      name: "Answer upside down",
      make: (melody, { chordAt }) =>
        repeated(melody, 2, (note, time, _, [first]) => {
          const { scale } = chordAt(note.at);
          return time
            ? { ...note, pitch: moveBy(first.pitch, -stepsBetween(first.pitch, note.pitch, scale), scale) }
            : note;
        }),
    },
    {
      name: "Answer backwards",
      make: (melody) =>
        repeated(melody, 2, (note, time, i, all) => (time ? { ...note, pitch: all[all.length - 1 - i].pitch } : note)),
    },
    {
      name: "Answer with a rest",
      make: (melody) =>
        repeated(melody, 2, (note, time, _, all) => (time && note.at < all.at(-1)!.at / 2 ? null : note)),
    },
    {
      name: "Answer an octave away",
      make: (melody) =>
        repeated(melody, 2, (note, time) =>
          time ? { ...note, pitch: note.pitch + (note.pitch > melody.low + 12 ? -12 : 12) } : note,
        ),
    },
  ]),
  family(
    "ladder",
    "the same bar four times, each a little further",
    [1, -1, 2, -2, 3, -3].flatMap((by) => [
      {
        name: `Ladder ${signed(by)}`,
        make: (melody: Melody, over: MelodyOver) =>
          repeated(melody, 4, (note, time) => scaleMoved(note, by * time, over)),
      },
      {
        name: `Ladder ${signed(by)} half steps`,
        make: (melody: Melody): Melody | null => {
          const made = repeated(melody, 4, (note, time) => ({ ...note, pitch: note.pitch + by * time }));
          return made && { ...made, harmony: "stay" };
        },
      },
    ]),
  ),
  family(
    "song form",
    "one bar goes somewhere else, and the others bring it back",
    (["AABA", "AAAB", "ABAC", "ABAB", "ABCA", "ABBA"] as const).flatMap((form) =>
      [3, -2, 4].map((by) => ({
        name: by === 3 ? form : `${form} ${signed(by)}`,
        make: (melody: Melody, over: MelodyOver) =>
          repeated(melody, 4, (note, time) =>
            scaleMoved(note, by * ("ABC".indexOf(form[time]) % 3) * (form[time] === "C" ? -0.5 : 1) || 0, over),
          ),
      })),
    ),
  ),
  family("building", "one note more each time, until all of it is there", [
    {
      name: "Build up",
      make: (melody) =>
        repeated(melody, 4, (note, time, i, all) => (i < Math.ceil(((time + 1) * all.length) / 4) ? note : null)),
    },
    {
      name: "Build from the end",
      make: (melody) =>
        repeated(melody, 4, (note, time, i, all) =>
          all.length - i <= Math.ceil(((time + 1) * all.length) / 4) ? note : null,
        ),
    },
    {
      name: "Fall apart",
      make: (melody) =>
        repeated(melody, 4, (note, time, i, all) => (i < Math.ceil(((4 - time) * all.length) / 4) ? note : null)),
    },
  ]),
  family(
    "sliding",
    "each time it comes some steps later, until it meets the bar again",
    [1, 2, 3, 4, 6].map((by) => ({
      name: `Slide ${counted(by, "step")} a bar`,
      make(melody) {
        const size = partOf(melody, 4);
        return repeated(melody, 4, (note, time) => ({ ...note, at: (note.at + time * by) % size }));
      },
    })),
  ),
  family(
    "own length",
    "starts over at a length of its own, so it takes long to meet the bar",
    [12, 14, 20, 24, 10, 15, 7, 9, 11, 13, 5, 28, 40, 48].map((steps) => ({
      name: `Every ${steps} steps`,
      make: (melody) => (steps === melody.steps ? null : resizeMelody(melody, steps)),
    })),
  ),
  family("changes", "what is new from round to round", [
    {
      name: "Moving hits",
      make: (melody) => ({ ...melody, leash: Math.max(melody.leash, LIVELY), changes: "rhythm" }),
    },
    { name: "Steady hits", make: (melody) => ({ ...melody, leash: Math.max(melody.leash, LIVELY), changes: "notes" }) },
    { name: "Never the same", make: (melody) => ({ ...melody, leash: 1, changes: "both" }) },
    { name: "Always the same", make: (melody) => ({ ...melody, leash: 0 }) },
  ]),
];

/** Every family of a lane, for a melody over some chords. */
export function melodyIdeas(lane: MelodyLane, over: MelodyOver): Family<Melody>[] {
  if (lane === "scale") return scaleFamilies(over);
  if (lane === "rhythm") return [...RHYTHM, borrowed(over)].map((make) => make(over));
  return { shape: SHAPE, chords: CHORDS, form: FORM }[lane].map((make) => make(over));
}
