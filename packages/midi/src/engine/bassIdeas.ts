/**
 * Ideas for a bass: rules for what a bass does, each one applied to the line that is there. None is a line of its own.
 * Each changes one thing and leaves the rest, and the knobs still work on what comes out.
 */
import {
  type BassAround,
  type BassFigure,
  bassPlaces,
  type BassShape,
  type GroundNote,
  type Lead,
  LONGEST_FIGURE,
  MOST_GROUND,
} from "./bass.ts";
import { evenly, groupings, NUMBER_RHYTHMS, startsOf } from "./counting.ts";
import type { Family } from "./deep.ts";
import { weightOf } from "./melody.ts";
import { euclid, STEPS } from "./rhythm.ts";
import { KEYS_ABOVE, mod, moveBy, nearest, onKeys } from "./scale.ts";

/** What can change, one thing at a time: with the kick, its rhythm, where it goes, what it plays around that, and touch. */
export const BASS_LANES = ["kick", "rhythm", "ground", "notes", "touch"] as const;
export type BassLane = (typeof BASS_LANES)[number];
export type BassLine = { figure: BassFigure; ground: GroundNote[] };
export type BassIdeasOver = {
  /** What a line hears. It follows from the line, since a ground decides which chord is over each note. */
  aroundOf: (line: BassLine) => BassAround;
  /** The rhythms of other parts that it can take. */
  rhythms?: { name: string; hits: boolean[] }[];
};

const OCTAVE = 12;
const MOST_WAYS = 40;
/** The shortest a note of the ground can be and still be cut in two. */
const LEAST_TO_SPLIT = 8;

type Way = { name: string; make: (line: BassLine) => Partial<BassLine> | null };
const family = (id: string, why: string, ways: Way[]): Family<BassLine> =>
  evenly(ways, MOST_WAYS).map(({ name, make }) => ({
    ...{ id: `${id} ${name}`, name, why },
    make(line) {
      const part = make(line);
      return part && { ...line, ...part };
    },
  }));
/** Ways that only change the figure. */
const figures = (
  id: string,
  why: string,
  ways: { name: string; make: (figure: BassFigure) => Partial<BassFigure> | null }[],
) =>
  family(
    id,
    why,
    ways.map(({ name, make }) => ({
      name,
      make({ figure }) {
        const part = make(figure);
        return part && { figure: { ...figure, ...part } };
      },
    })),
  );

const counted = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const bar = Array.from({ length: STEPS }, (_, at) => at);
/** Hits on these steps, in place of the ones drawn and of those put in by hand. */
const on = (places: number[], steps: number = STEPS, part: Partial<BassFigure> = {}): Partial<BassFigure> | null => {
  const sorted = [...new Set(places)].filter((at) => at >= 0 && at < steps).sort((a, b) => a - b);
  if (!sorted.length || steps > LONGEST_FIGURE) return null;
  return { places: sorted, hits: sorted.length, steps, even: 0, kick: 0.5, hand: {}, ...part };
};
/** The first beat of every bar left empty. */
const noOne = (steps: number = STEPS) => ({
  hand: Object.fromEntries(Array.from({ length: Math.ceil(steps / STEPS) }, (_, i) => [i * STEPS, null])),
});
/** The ones that weigh most in a bar. */
const strongest = (places: number[], count: number) =>
  [...places].sort((a, b) => weightOf(a) - weightOf(b)).slice(0, count);
/** The figure said several times, each through `make`. */
const repeated = (figure: BassFigure, times: number, make: (places: number[], time: number) => number[]) => {
  const size = figure.steps;
  const places = bassPlaces(figure);
  return on(
    Array.from({ length: times }, (_, time) => make(places, time).map((at) => mod(at, size) + time * size)).flat(),
    size * times,
  );
};

// With the kick

const withKick = (kicks: number[]): Family<BassLine>[] =>
  kicks.length
    ? [
        figures("between", "never on a kick, so each has the low end to itself", [
          { name: "Between the kicks", make: () => ({ kick: 0 }) },
          { name: "Rather between", make: () => ({ kick: 0.2 }) },
        ]),
        figures("together", "both land as one sound", [
          { name: "On the kick", make: () => ({ kick: 1, hand: {} }) },
          { name: "Rather on it", make: () => ({ kick: 0.8 }) },
        ]),
        figures(
          "behind",
          "comes so many steps after each kick, like its tail",
          [2, 3, 1, 4, 5, 6, 7].map((by) => ({
            name: `${counted(by, "step")} behind it`,
            make: () =>
              on(
                kicks.map((at) => mod(at + by, STEPS)),
                STEPS,
                noOne(),
              ),
          })),
        ),
        figures(
          "before",
          "comes before each kick, so the kick answers it",
          [1, 2, 3].map((by) => ({
            name: `${counted(by, "step")} before it`,
            make: () =>
              on(
                kicks.map((at) => mod(at - by, STEPS)),
                STEPS,
                noOne(),
              ),
          })),
        ),
        figures(
          "both",
          "on every kick, and again some steps later",
          [2, 3, 1, 5].map((by) => ({
            name: `On it and +${by}`,
            make: () => on(kicks.flatMap((at) => [at, mod(at + by, STEPS)])),
          })),
        ),
        figures("gaps", "plays exactly where the kick rests", [
          {
            name: "Every gap",
            make: () =>
              on(
                bar.filter((at) => !kicks.includes(at)),
                STEPS,
                noOne(),
              ),
          },
          {
            name: "Every other gap",
            make: () =>
              on(
                bar.filter((at) => !kicks.includes(at)).filter((_, i) => i % 2),
                STEPS,
                noOne(),
              ),
          },
          {
            name: "The middle of each gap",
            make: () =>
              on(
                kicks.map((at, i) => Math.floor((at + (kicks[i + 1] ?? kicks[0] + STEPS)) / 2) % STEPS),
                STEPS,
                noOne(),
              ),
          },
        ]),
        figures("turned kick", "the rhythm of the kick, turned around", [
          { name: "Kick backwards", make: () => on(kicks.map((at) => mod(-at, STEPS))) },
          { name: "Kick half a bar later", make: () => on(kicks.map((at) => mod(at + STEPS / 2, STEPS))) },
          {
            name: "Kick at half speed",
            make: () =>
              on(
                kicks.map((at) => at * 2),
                2 * STEPS,
              ),
          },
        ]),
      ]
    : [];

// Rhythm

const RHYTHM: Family<BassLine>[] = [
  figures(
    "late",
    "the first beat is left to the drums",
    [2, 3, 4, 1, 6, 8].map((late) => ({
      name: late === 2 ? "Skip the one" : `Come in on step ${late + 1}`,
      make: (figure) =>
        on([late, ...bassPlaces(figure).filter((at) => at % STEPS > late)], figure.steps, noOne(figure.steps)),
    })),
  ),
  figures("off", "every hit falls between two beats", [
    { name: "Off the beat", make: () => on([2, 6, 10, 14], STEPS, noOne()) },
    { name: "Off the beat, twice", make: () => on([2, 3, 6, 7, 10, 11, 14, 15], STEPS, noOne()) },
    { name: "Off the beat, now and then", make: () => on([2, 6, 7, 10, 14, 15], STEPS, noOne()) },
    { name: "Only the weakest steps", make: () => on([1, 3, 5, 7, 9, 11, 13, 15], STEPS, noOne()) },
    { name: "Just before each beat", make: () => on([3, 7, 11, 15], STEPS, noOne()) },
  ]),
  figures("less", "only the hits that weigh most are left", [
    ...(
      [
        [2, "Half as much"],
        [3, "A third of it"],
        [4, "A quarter of it"],
      ] as const
    ).map(([by, name]) => ({
      name,
      make: (figure: BassFigure) => {
        const places = bassPlaces(figure);
        return on(strongest(places, Math.ceil(places.length / by)), figure.steps, { kick: figure.kick });
      },
    })),
    {
      name: "Without the strong ones",
      make: (figure: BassFigure) => {
        const places = bassPlaces(figure);
        const gone = strongest(places, Math.ceil(places.length / 3));
        return on(
          places.filter((at) => !gone.includes(at)),
          figure.steps,
        );
      },
    },
  ]),
  figures(
    "fill",
    "one long note, and a few more just before the bar ends",
    [[10, 12, 14], [12, 13, 14], [11, 14], [13, 14, 15], [8, 11, 14], [14], [9, 10, 12, 13, 15]].map((fill, i) => ({
      name: i ? `Wait until ${Math.min(...fill) + 1}` : "Wait, then move",
      make: () => on([0, ...fill], STEPS, { hold: 0.9 }),
    })),
  ),
  figures(
    "groups",
    "groups of uneven size against the four of the drums",
    [[3, 3, 3, 3, 4], [3, 3, 2, 3, 3, 2], [3, 3, 4, 3, 3], ...groupings()].map((sizes) => ({
      name: sizes.join(" "),
      make: () => on(startsOf(sizes)),
    })),
  ),
  figures(
    "steady",
    "the same distance all the time, so only the notes move",
    [2, 4, 1, 8].map((every) => ({
      name: every === 1 ? "Every step" : `Every ${every} steps`,
      make: () => on(bar.filter((at) => at % every === 0)),
    })),
  ),
  figures(
    "across",
    "one distance that never fits the bar",
    [3, 5, 6, 7, 9].map((every) => ({
      name: `Every ${every} steps, across`,
      make: () => on([0], every),
    })),
  ),
  figures(
    "uneven",
    "starts over before or after the bar does, so it falls elsewhere each time",
    [12, 14, 10, 15, 7, 11, 13, 9, 5, 6, 20, 24, 18].map((steps) => ({
      name: `Over after ${steps} steps`,
      make(figure) {
        const places = bassPlaces(figure);
        const again = Array.from({ length: Math.ceil(steps / figure.steps) }, (_, i) =>
          places.map((at) => at + i * figure.steps),
        ).flat();
        return steps === figure.steps ? null : on([0, ...again], steps);
      },
    })),
  ),
  figures(
    "spread",
    "so many hits, as evenly as they come",
    [5, 3, 7, 9, 6, 11, 10, 13].map((count) => ({
      name: `${count} spread out`,
      make: () => on(euclid(count, STEPS).flatMap((isHit, at) => (isHit ? [at] : []))),
    })),
  ),
  figures(
    "turned",
    "the same rhythm, and the bar starts somewhere else in it",
    [2, 1, -1, 3, 4, 6, 8, -2, -3, 5].map((by) => ({
      name: `${counted(Math.abs(by), "step")} ${by > 0 ? "later" : "sooner"}`,
      make: (figure) =>
        on(
          bassPlaces(figure).map((at) => mod(at + by, figure.steps)),
          figure.steps,
          noOne(figure.steps),
        ),
    })),
  ),
  figures("turned around", "the same hits in another order", [
    {
      name: "Backwards",
      make: (figure) =>
        on(
          bassPlaces(figure).map((at) => mod(-at, figure.steps)),
          figure.steps,
        ),
    },
    {
      name: "Hits where it rests",
      make(figure) {
        const places = bassPlaces(figure);
        return on(
          Array.from({ length: figure.steps }, (_, at) => at).filter((at) => at % 2 === 0 && !places.includes(at)),
          figure.steps,
          noOne(figure.steps),
        );
      },
    },
    {
      name: "Halves swapped",
      make: (figure) =>
        on(
          bassPlaces(figure).map((at) => mod(at + Math.floor(figure.steps / 2), figure.steps)),
          figure.steps,
        ),
    },
  ]),
  figures(
    "speed",
    "the same rhythm at another speed",
    (
      [
        [1, 2],
        [2, 1],
        [3, 2],
        [2, 3],
        [3, 4],
      ] as const
    ).map(([up, down]) => ({
      name: `Speed × ${down === 1 ? up : `${up}/${down}`}`,
      make(figure) {
        const steps = Math.round((figure.steps * down) / up);
        return on(
          bassPlaces(figure).map((at) => Math.round((at * down) / up)),
          steps,
        );
      },
    })),
  ),
  figures("bars", "what comes back is not quite the same", [
    {
      name: "Every other bar answers",
      make: (figure) =>
        repeated(figure, 2, (places, time) => (time ? places.filter((at) => at >= figure.steps / 2) : places)),
    },
    {
      name: "Every other bar rests",
      make: (figure) => repeated(figure, 2, (places, time) => (time ? [0] : places)),
    },
    {
      name: "A hole in the fourth bar",
      make: (figure) => repeated(figure, 4, (places, time) => (time === 3 ? places.slice(0, 1) : places)),
    },
    {
      name: "A run in the fourth bar",
      make: (figure) =>
        repeated(figure, 4, (places, time) =>
          time === 3 ? [...places, ...[1, 2, 3, 4].map((back) => figure.steps - back)] : places,
        ),
    },
    {
      name: "Build up",
      make: (figure) =>
        repeated(figure, 4, (places, time) => places.slice(0, Math.ceil(((time + 1) * places.length) / 4))),
    },
    {
      name: "Fall apart",
      make: (figure) =>
        repeated(figure, 4, (places, time) => places.slice(0, Math.ceil(((4 - time) * places.length) / 4))),
    },
  ]),
  figures(
    "slide",
    "each bar comes some steps later than the last",
    [1, 2, 3].map((by) => ({
      name: `Slide ${counted(by, "step")} a bar`,
      make: (figure) => repeated(figure, 4, (places, time) => places.map((at) => at + time * by)),
    })),
  ),
  figures(
    "numbers",
    "a rule of numbers chooses the steps",
    NUMBER_RHYTHMS.map(({ name, has }) => ({
      name,
      make: () => on(Array.from({ length: 2 * STEPS }, (_, at) => at).filter(has), 2 * STEPS),
    })),
  ),
];
const borrowed = (rhythms: BassIdeasOver["rhythms"] = []) =>
  figures(
    "borrowed",
    "takes the rhythm of another part",
    rhythms.map(({ name, hits }) => ({
      name: `With ${name}`,
      make: () =>
        on(
          hits.flatMap((isHit, at) => (isHit ? [at] : [])),
          hits.length,
        ),
    })),
  );

// Where it goes, under the chords that are there

const startsIn = (ground: GroundNote[]) => startsOf(ground.map(({ length }) => length));
const MEMBERS = ["root", "third", "fifth", "seventh"];

function grounds({ aroundOf }: BassIdeasOver): Family<BassLine>[] {
  /** The same lengths on other notes. */
  const moved =
    (
      noteAt: (
        each: GroundNote,
        i: number,
        at: { tones: number[] | null; scale: number[]; all: GroundNote[]; low: number },
      ) => number,
    ) =>
    (line: BassLine): Partial<BassLine> => {
      const { ground, figure } = line;
      const { groundAt } = aroundOf(line);
      const starts = startsIn(ground);
      return {
        ground: ground.map((each, i) => {
          const { tones, scale } = groundAt(starts[i]);
          return { ...each, note: onKeys(noteAt(each, i, { tones, scale, all: ground, low: figure.low }), figure.low) };
        }),
      };
    };
  const many = (make: (line: BassLine) => Partial<BassLine> | null) => (line: BassLine) =>
    line.ground.length > 1 ? make(line) : null;
  /** What belongs over a note of the ground: its chord, or the key. */
  const inChord = ({ tones, scale }: { tones: number[] | null; scale: number[] }, note: number) =>
    tones ?? [0, 2, 4, 6].map((degree) => mod(moveBy(note, degree, scale), OCTAVE));
  return [
    family(
      "pedal",
      "it stays while everything over it moves",
      [0, 4, 3, 2, 6, 1, 5].map((degree) => ({
        name: degree
          ? `The ${["", "2nd", "3rd", "4th", "5th", "6th", "7th"][degree]} under it all`
          : "One note under it all",
        make: many(moved((_, _i, { all, scale }) => moveBy(all[0].note, degree, scale))),
      })),
    ),
    family(
      "steps",
      "the nearest other note each time, so the chords turn over",
      [-1, 1].map((way) => ({
        name: way < 0 ? "Small steps down" : "Small steps up",
        make: many((line) => {
          let at = line.ground[0].note;
          return moved((_, i, { tones, scale, low }) => {
            if (i) at = nextIn(tones ?? scale, at, way, low);
            return at;
          })(line);
        }),
      })),
    ),
    family(
      "slide",
      "a slow slide by the same distance. Some notes leave the key",
      [-1, 1, -2, 2, 3, -3, 4, -4, 5, -5, 6].map((by) => ({
        name: `${by > 0 ? "Up" : "Down"} by ${["", "half steps", "whole steps", "minor thirds", "major thirds", "fourths", "tritones"][Math.abs(by)]}`,
        make: many(moved((_, i, { all }) => all[0].note + by * i)),
      })),
    ),
    family(
      "members",
      "the same chords stand on another of their notes",
      [1, 2, 3].flatMap((member) =>
        (["all", "after the first", "every other"] as const).map((which) => ({
          name: `On the ${MEMBERS[member]}s${which === "after the first" ? "" : `, ${which}`}`,
          make: moved(({ note }, i, at) => {
            const isIt = which === "all" || (which === "every other" ? i % 2 === 1 : i > 0);
            const tone = isIt ? at.tones?.[member] : undefined;
            return tone === undefined ? note : nearest([tone], note);
          }),
        })),
      ),
    ),
    family(
      "timing",
      "each new note comes before its time or after it",
      [2, 4, 1, -2, -4, -1].map((ahead) => ({
        name: `Move ${counted(Math.abs(ahead), "step")} ${ahead > 0 ? "early" : "late"}`,
        make: many(({ ground }) =>
          ground.every(({ length }) => length > Math.abs(ahead))
            ? {
                ground: ground.map((each, i) => ({
                  ...each,
                  length: each.length + (i === 0 ? -ahead : i === ground.length - 1 ? ahead : 0),
                })),
              }
            : null,
        ),
      })),
    ),
    family("half", "each note stays for several, so the chords change over it", [
      ...[2, 4].map((by) => ({
        name: by === 2 ? "Move half as often" : "Move a quarter as often",
        make: many(({ ground }) => ({
          ground: ground
            .filter((_, i) => i % by === 0)
            .map((each, i) => ({
              ...each,
              length: ground.slice(i * by, (i + 1) * by).reduce((sum, { length }) => sum + length, 0),
            })),
        })),
      })),
    ]),
    family(
      "twice",
      "goes somewhere else half way through each",
      [2, 1, 3, -1, -2].map((member) => ({
        name:
          member === -1
            ? "Half a step under, half way"
            : member === -2
              ? "An octave away, half way"
              : `To the ${MEMBERS[member]}, half way`,
        make(line) {
          const { ground, figure } = line;
          if (ground.length * 2 > MOST_GROUND || ground.some(({ length }) => length < LEAST_TO_SPLIT)) return null;
          const { groundAt } = aroundOf(line);
          const starts = startsIn(ground);
          return {
            ground: ground.flatMap(({ note, length }, i) => {
              const tone = inChord(groundAt(starts[i]), note)[member];
              const other =
                member === -1
                  ? note - 1
                  : member === -2
                    ? note + (note + OCTAVE > figure.low + KEYS_ABOVE ? -OCTAVE : OCTAVE)
                    : nearest([tone ?? mod(note + 7, OCTAVE)], note);
              const half = Math.floor(length / 2);
              return [
                { note, length: length - half },
                { note: onKeys(other, figure.low), length: half },
              ];
            }),
          };
        },
      })),
    ),
    family("order", "the same notes in another order", [
      { name: "Backwards", make: many(moved((_, i, { all }) => all[all.length - 1 - i].note)) },
      {
        name: "The first stays, the rest backwards",
        make: many(moved(({ note }, i, { all }) => (i ? all[all.length - i].note : note))),
      },
      ...[1, 2, 3].map((by) => ({
        name: `Start on note ${by + 1}`,
        make: many((line) =>
          line.ground.length > by ? moved((_, i, { all }) => all[(i + by) % all.length].note)(line) : null,
        ),
      })),
    ]),
    family(
      "upside down",
      "where it went up it goes down, as far",
      [0, 1].map((isExact) => ({
        name: isExact ? "Upside down, out of the key" : "Upside down",
        make: many(
          moved(({ note }, _, { all, scale }) => {
            const to = 2 * all[0].note - note;
            return isExact ? to : nearest(scale, to);
          }),
        ),
      })),
    ),
    family(
      "swapped",
      "under a dominant chord, a tritone away is the same chord altered",
      (["every other", "the last", "all"] as const).map((which) => ({
        name: `A tritone away, ${which}`,
        make: many(
          moved(({ note }, i, { all }) =>
            which === "all" || (which === "the last" ? i === all.length - 1 : i % 2) ? note + 6 : note,
          ),
        ),
      })),
    ),
    family(
      "approach",
      "the end of each note already points at the next",
      (["from a half step over", "from a half step under", "from its fifth"] as const).map((how) => ({
        name: `The next, ${how}`,
        make: many(({ ground, figure }) =>
          ground.length * 2 > MOST_GROUND || ground.some(({ length }) => length < LEAST_TO_SPLIT)
            ? null
            : {
                ground: ground.flatMap((each, i) => {
                  const next = ground[(i + 1) % ground.length].note;
                  const by = { "from a half step over": 1, "from a half step under": -1, "from its fifth": 7 }[how];
                  return [
                    { ...each, length: each.length - 4 },
                    { note: onKeys(next + by, figure.low), length: 4 },
                  ];
                }),
              },
        ),
      })),
    ),
    family(
      "lengths",
      "the same notes, held unevenly",
      (
        [
          [3, 1],
          [1, 3],
          [5, 3],
          [3, 5],
        ] as const
      ).map(([long, short]) => ({
        name: `Held ${long} to ${short}`,
        make: many(({ ground }) => {
          if (ground.length % 2) return null;
          return {
            ground: ground.map((each, i) => {
              const pair = each.length + ground[i % 2 ? i - 1 : i + 1].length;
              const first = Math.round((pair * long) / (long + short));
              return { ...each, length: i % 2 ? pair - first : first };
            }),
          };
        }),
      })),
    ),
  ];
}

// What it plays around its note

const CHORD_NAMES = ["1", "3", "5", "7"];
const nameIn = (of: BassShape["of"], by: number) => {
  if (of === "half") return by < 0 ? `−${-by}` : String(by);
  const size = of === "chord" ? CHORD_NAMES.length : 7;
  const at = mod(by, size);
  const mark = by < 0 ? "↓" : by >= size ? "↑" : "";
  return `${of === "chord" ? CHORD_NAMES[at] : at + 1}${mark}`;
};
/** Every figure of a length that starts on the ground's own note, without saying a note twice in a row. */
const turnsOf = (size: number, notes: number[]): number[][] =>
  size === 1
    ? [[0]]
    : turnsOf(size - 1, notes).flatMap((start) =>
        notes.filter((note) => note !== start.at(-1)).map((note) => [...start, note]),
      );
/** How far a figure travels, its way back included. */
const travel = (steps: number[]) => steps.reduce((sum, at, i) => sum + Math.abs(at - steps[(i + 1) % steps.length]), 0);
const shapes = (of: BassShape["of"], why: string, steps: number[][]) =>
  figures(
    `shape ${of}`,
    why,
    steps.map((each) => ({
      name: `${{ chord: "Chord", scale: "Steps", half: "Half steps" }[of]} ${each.map((by) => nameIn(of, by)).join(" ")}`,
      make: () => ({ shape: { of, steps: each }, jumps: 0, hand: {} }),
    })),
  );
const LEAD_WORDS: [Exclude<Lead, "none">, string][] = [
  ["half", "a half step"],
  ["step", "a step of the key"],
  ["fifth", "its fifth"],
  ["over", "a half step on the far side"],
  ["chromatic", "two half steps"],
  ["walk", "two steps of the key"],
  ["around", "both sides of it"],
  ["run", "a run of four"],
];
const NOTES: Family<BassLine>[] = [
  figures("only", "nothing but the note it rests on, so the harmony is clear", [
    { name: "Only its note", make: () => ({ around: 0, jumps: 0, shape: undefined, hand: {} }) },
  ]),
  figures(
    "octaves",
    "the same note low and high: it moves, and the harmony doesn’t",
    [0.5, 0.35, 0.7, 1].map((jumps) => ({
      name: jumps === 0.5 ? "Octaves" : `Octaves ${Math.round(jumps * 100)}%`,
      make: () => ({ around: 0, jumps, shape: undefined, hand: {} }),
    })),
  ),
  figures(
    "around",
    "more notes of the chord, and then of the key",
    [0.35, 0.6, 0.8, 1].map((by, i) => ({
      name: ["Further around", "Much further around", "Far around", "Anywhere"][i],
      make: ({ around }) => ({ around: Math.min(1, around + by), shape: undefined }),
    })),
  ),
  shapes(
    "chord",
    "a figure through the notes of each chord",
    [...turnsOf(2, [1, 2, 3, 4]), ...turnsOf(3, [0, 1, 2, 3, 4]), ...turnsOf(4, [0, 1, 2, 3, 4, -1])].sort(
      (a, b) => a.length - b.length || travel(a) - travel(b),
    ),
  ),
  shapes("scale", "a figure through the key, as a walking bass does", [
    [0, 1, 2, 3],
    [0, 1, 2, 4],
    [0, -1, -2, -3],
    ...turnsOf(4, [-2, -1, 0, 1, 2, 4]).sort((a, b) => travel(a) - travel(b)),
    ...turnsOf(5, [0, 1, 2, 3, 4]).filter((_, i) => i % 17 === 0),
  ]),
  shapes("half", "a figure of fixed distances, in the key or not", [
    [0, 12],
    [0, 7],
    [0, 7, 12],
    [0, 10, 12],
    [0, -1],
    [0, 1],
    [0, 1, 2, 3],
    [0, -1, -2, -3],
    [0, 5, 10],
    [0, 2, 4, 6],
    [0, 3, 6, 9],
    [0, 4, 8],
    [0, 6],
    [0, 1, 6, 7],
    [0, 11],
    [0, 13],
    [0, 8, 1, 9],
    [0, 1, 4, 6],
    [0, 4, 7, 1],
    [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6],
  ]),
  figures(
    "lead",
    "what comes just before each move points at it",
    LEAD_WORDS.map(([lead, words]) => ({ name: `In from ${words}`, make: () => ({ lead }) })),
  ),
];

// Touch

const TOUCH: Family<BassLine>[] = [
  figures(
    "long",
    "a few notes in a bar, held. More to feel than to follow",
    [2, 1, 3].map((count) => ({
      name: count === 2 ? "Long and low" : `${counted(count, "long note")}`,
      make: (figure) =>
        on(
          strongest(bassPlaces(figure), count).filter((at) => at < STEPS),
          STEPS,
          { around: 0, jumps: 0, shape: undefined, hold: 1, slide: 0 },
        ),
    })),
  ),
  figures(
    "hold",
    "how much air there is after each hit",
    (
      [
        ["Short", 0],
        ["Held to the next", 1],
        ["Half held", 0.75],
        ["Clipped", 0.25],
      ] as const
    ).map(([name, hold]) => ({ name, make: () => ({ hold, slide: 0 }) })),
  ),
  figures(
    "slides",
    "notes glide into the next. Set the sound to mono and legato",
    (
      [
        ["Slide through", 0.8],
        ["Every note slides", 1],
        ["A few slides", 0.4],
        ["No slides", 0],
      ] as const
    ).map(([name, slide]) => ({
      name,
      make: ({ hold }) => ({ slide, hold: slide ? Math.max(0.7, hold) : hold }),
    })),
  ),
  figures(
    "loud",
    "a few loud steps, and the rest stay back",
    [1, 2, 5, 4, 7, 3, 9, 11, 0, 16].map((accents) => ({
      name: accents === 16 ? "All loud" : accents ? `${accents} loud` : "None loud",
      make: () => ({ accents }),
    })),
  ),
  figures(
    "change",
    "how much is new each round",
    [0.3, 0.6, 1, 0].map((change) => ({
      name: change ? `${Math.round(change * 100)}% new each round` : "The same each round",
      make: () => ({ change }),
    })),
  ),
];

/** Every family of a lane, for a bass that hears some things. */
export function bassIdeas(lane: BassLane, over: BassIdeasOver, line: BassLine): Family<BassLine>[] {
  const { kickAt } = over.aroundOf(line);
  return {
    kick: () => withKick(bar.filter((at) => kickAt?.(at))),
    rhythm: () => [...RHYTHM, borrowed(over.rhythms)],
    ground: () => grounds(over),
    notes: () => NOTES,
    touch: () => TOUCH,
  }[lane]();
}

/** The nearest other key with one of these pitch classes, the one in the way it goes when two are about as near. */
function nextIn(pitchClasses: number[], from: number, way: number, low: number): number {
  const cost = (note: number) => Math.abs(note - from) + (Math.sign(note - from) === way ? 0 : 1.5);
  const keys = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i);
  const open = keys.filter((note) => note !== from && pitchClasses.includes(mod(note, OCTAVE)));
  return open.sort((a, b) => cost(a) - cost(b))[0] ?? from;
}
