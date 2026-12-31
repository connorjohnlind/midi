/**
 * Next moves for a beat. Each is one device applied to one line, by a rule, so the same beat always gets the
 * same moves. A move that would lose the beat isn't offered.
 */
import { ACCENT, type DrumLine, GHOST, HIT, lineFrom, strengthOf, writtenLine } from "./drums.ts";
import { STEPS } from "./rhythm.ts";

/** The velocity of each step of a line, 0 for silence. */
export type Hits = number[];
export type DrumIdea = {
  name: string;
  /** What it does in this beat. */
  why: string;
  /** The line it changes, or null for all of them. */
  line: number | null;
  /** Every line of the beat, changed or not. */
  beat: Hits[];
};

const BEAT = 4;
const LONGEST = 4 * STEPS;
/** How many beats of every bar something still marks, so the pulse can be heard. */
const MARKED_BEATS = 2;
const MOST_IN_BAR = 12;

const stepsOf = (hits: Hits) => hits.flatMap((velocity, step) => (velocity ? [step] : []));
const weakFirst = (steps: number[]) => [...steps].sort((a, b) => strengthOf(a) - strengthOf(b) || b - a);
const put = (hits: Hits, changes: Record<number, number>) => hits.map((velocity, step) => changes[step] ?? velocity);
const from = (steps: number[], length: number): Hits =>
  Array.from({ length }, (_, step) => (steps.includes(step % STEPS) ? HIT : 0));
/** How people count a step: the beat, then its part. */
const count = (step: number) => `${(Math.floor(step / BEAT) % BEAT) + 1}${["", "e", "&", "a"][step % BEAT]}`;

/** A line that plays these hits. In one bar, plain ones stay with Density, which can take them away again. */
export function lineOf(hits: Hits, { seed, knobs: { drop, accent } }: DrumLine): DrumLine {
  const isPlain = (velocity: number) => velocity === HIT;
  const own =
    hits.length > STEPS
      ? writtenLine(hits, seed)
      : {
          ...lineFrom(hits.map(isPlain), seed),
          written: hits.map((velocity) => (velocity && !isPlain(velocity) ? velocity : null)),
        };
  return { ...own, knobs: { ...own.knobs, drop, accent } };
}

/** What a device can do to a line, the best first. */
type Move = { why: string; hits: Hits };
type Device = {
  name: string;
  /** Which kinds of line suit it, the best first. The kick is 0, the backbeat 1, hats 2 and the rest 3. */
  roles: number[];
  moves: (hits: Hits, beat: Hits[]) => Move[];
};

/**
 * What sets IDM and trip-hop beats apart the most comes first: kicks off the beat, soft hits beside loud ones, few
 * lines and uneven spacing. Then what makes loops change, and last the way back to a plain beat.
 */
const DEVICES: Device[] = [
  {
    name: "Off the beat",
    roles: [0, 1, 3, 2],
    moves: (hits) =>
      weakFirst(stepsOf(hits).filter((step) => step % STEPS && step % BEAT === 0)).flatMap((step) =>
        [step - 1, step + 2]
          .filter((to) => !hits[to])
          .map((to) => ({
            why: `the hit on ${count(step)} moves to ${count(to)}`,
            hits: put(hits, { [step]: 0, [to]: hits[step] }),
          })),
      ),
  },
  {
    name: "Soft hits",
    roles: [1, 0, 3],
    moves(hits, beat) {
      const isQuiet = (step: number) => beat.every((line) => !line[step % line.length]);
      const between = hits.flatMap((velocity, step) => (step % 2 && !velocity ? [step] : []));
      const quiet = between.filter(isQuiet);
      const free = quiet.length > 1 ? quiet : between;
      if (free.length < 2) return [];
      const [a, b] = [free[Math.floor(free.length / 4)], free[Math.floor((free.length * 3) / 4)]];
      return [
        {
          why: `quiet ones on ${[...new Set([count(a), count(b)])].join(" and ")}`,
          hits: put(hits, { [a]: GHOST, [b]: GHOST }),
        },
      ];
    },
  },
  {
    name: "Make room",
    roles: [2, 3, 0, 1],
    moves: (hits) =>
      stepsOf(hits).length < 2
        ? []
        : weakFirst(stepsOf(hits)).map((step) => ({
            why: `without the hit on ${count(step)}`,
            hits: put(hits, { [step]: 0 }),
          })),
  },
  {
    name: "Uneven groups",
    roles: [3, 2, 0],
    moves: (hits) =>
      hits.length % STEPS
        ? []
        : [
            [3, 3, 4, 3, 3],
            [3, 3, 2, 3, 3, 2],
            [5, 5, 6],
            [3, 3, 3, 3, 4],
          ]
            .sort((a, b) => far(a.length, hits) - far(b.length, hits))
            .map((groups) => ({
              why: `hits in groups of ${groups.join("+")}`,
              hits: from(
                groups.map((_, i) => groups.slice(0, i).reduce((sum, size) => sum + size, 0)),
                hits.length,
              ),
            })),
  },
  {
    name: "Drift",
    roles: [3, 2, 1],
    moves: (hits) =>
      hits.length === STEPS
        ? [12, 14, 13].map((length) => ({
            why: `loops in ${length} steps, lines up in ${lapOf(length)} bars`,
            hits: hits.slice(0, length),
          }))
        : [],
  },
  {
    name: "Bar by bar",
    roles: [0, 2, 3, 1],
    moves(hits) {
      if (hits.length !== STEPS) return [];
      const add = weakFirst(stepsOf(hits)).find((step) => step > 0 && !hits[step - 1]);
      const second = add === undefined ? hits : put(hits, { [add - 1]: HIT });
      const cut = weakFirst(stepsOf(hits)).find((step) => step > 0 && step !== add);
      const third = cut === undefined ? second : put(second, { [cut]: 0 });
      const gap = [14, 10, 6, 2].find((step) => !third[step]);
      const fourth = gap === undefined ? third : put(third, { [gap]: HIT });
      return [{ why: "4 bars, each with one more change", hits: [...hits, ...second, ...third, ...fourth] }];
    },
  },
  {
    name: "Roll",
    roles: [1, 2, 3],
    moves(hits) {
      const long = hits.length === STEPS ? [...hits, ...hits] : hits;
      return stepsOf(long)
        .filter((step) => step >= long.length - STEPS && step > 1 && !long[step - 1] && !long[step - 2])
        .reverse()
        .map((step) => ({
          why: `two quick hits into ${count(step)}${hits.length === STEPS ? ", bar 2" : ""}`,
          hits: put(long, { [step - 2]: GHOST, [step - 1]: 75, [step]: ACCENT }),
        }));
    },
  },
  {
    name: "Half a beat early",
    roles: [3, 2, 1],
    moves: (hits) => [{ why: "every hit 2 steps sooner", hits: [...hits.slice(2), ...hits.slice(0, 2)] }],
  },
  {
    name: "Start over",
    roles: [2, 3, 1, 0],
    moves: (hits) =>
      hits.length === STEPS
        ? [{ why: "bar 2 plays its first half twice", hits: [...hits, ...hits.slice(0, 8), ...hits.slice(0, 8)] }]
        : [],
  },
  {
    name: "Plain",
    roles: [0, 1, 3, 2],
    moves: (hits) =>
      weakFirst(stepsOf(hits).filter((step) => step % BEAT)).flatMap((step) => {
        const beats = hits.flatMap((velocity, at) => (at % BEAT || velocity ? [] : [at]));
        const to = beats.sort((a, b) => Math.abs(a - step) - Math.abs(b - step))[0];
        if (to === undefined) return [];
        return [
          { why: `the hit on ${count(step)} goes to beat ${count(to)}`, hits: put(hits, { [step]: 0, [to]: HIT }) },
        ];
      }),
  },
];

const far = (size: number, hits: Hits) => Math.abs(size - (stepsOf(hits).length * STEPS) / hits.length);
/** How many bars pass before a loop and the bar start together again. */
function lapOf(length: number) {
  let bars = 1;
  while ((bars * STEPS) % length) bars++;
  return bars;
}

/** A beat to start from: a line for each role, on the steps where IDM and trip-hop beats hit most often. */
export const FIRST_BEAT: Hits[] = ["x..x.......x..x.", "....x....-..x...", "-.x.-.x.-.x.-.x.", "......x.......-."].map(
  (line) => [...line].map((step) => ({ x: HIT, "-": GHOST })[step] ?? 0),
);

const STARTS: [name: string, why: string, steps: number[]][] = [
  ["On the beat", "a hit on every beat", [0, 4, 8, 12]],
  ["Two and four", "the beats most snares take", [4, 12]],
  ["Between beats", "halfway to the next beat", [2, 6, 10, 14]],
  ["Uneven groups", "hits in groups of 3+3+4+3+3", [0, 3, 6, 10, 13]],
  ["One", "a hit on beat 1 alone", [0]],
];

/** What one line could do next. An empty one gets places to start. */
export function lineIdeas(beat: Hits[], line: number, roles: number[]): DrumIdea[] {
  if (stepsOf(beat[line]).length) return DEVICES.flatMap((device) => offer(device, beat, [line], roles));
  return STARTS.map(([name, why, steps]) => ({
    name,
    why,
    line,
    beat: beat.map((hits, i) => (i === line ? from(steps, hits.length) : hits)),
  }));
}

/** What the beat could do next. Each device goes to the line it suits best. */
export const beatIdeas = (beat: Hits[], roles: number[]): DrumIdea[] =>
  DEVICES.flatMap((device) => {
    const lines = device.roles.flatMap((role) => beat.flatMap((_, line) => (roles[line] === role ? [line] : [])));
    return offer(device, beat, lines, roles);
  });

const soundsAlike = (a: Hits, b: Hits) =>
  Array.from({ length: LONGEST }, (_, step) => a[step % a.length] === b[step % b.length]).every(Boolean);

/** The first thing a device can do that changes the beat and keeps it together. */
function offer({ name, moves }: Device, beat: Hits[], lines: number[], roles: number[]): DrumIdea[] {
  for (const line of lines) {
    if (!stepsOf(beat[line]).length) continue;
    for (const { why, hits } of moves(beat[line], beat)) {
      const next = beat.map((each, i) => (i === line ? hits : each));
      if (!soundsAlike(hits, beat[line]) && holds(beat, next, line, roles[line]))
        return [{ name, why, line, beat: next }];
    }
  }
  return [];
}

/** The limits of every move: beat 1 stays, the pulse stays marked, and no line gets crowded. */
function holds(before: Hits[], after: Hits[], line: number, role: number): boolean {
  if (role === 0 && before[line][0] && !after[line].every((velocity, step) => step % STEPS || velocity)) return false;
  if (hasOne(before) && !hasOne(after)) return false;
  if (fewestMarked(after) < Math.min(MARKED_BEATS, fewestMarked(before))) return false;
  const inBar = (hits: Hits) => (stepsOf(hits).length * STEPS) / hits.length;
  return inBar(after[line]) <= Math.max(MOST_IN_BAR, inBar(before[line]));
}
const plays = (beat: Hits[], step: number) => beat.some((hits) => hits[step % hits.length] > 0);
const hasOne = (beat: Hits[]) => plays(beat, 0);
/** The beats that something plays on, in the bar that has fewest. */
export const fewestMarked = (beat: Hits[]) =>
  Math.min(
    ...Array.from(
      { length: LONGEST / STEPS },
      (_, bar) => [0, 4, 8, 12].filter((step) => plays(beat, bar * STEPS + step)).length,
    ),
  );
