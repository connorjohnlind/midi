/**
 * Beats that keep changing, on any kit: a line is whatever sound you point it at, and nothing here knows what that is.
 * Each bar moves away from the pattern and back while the lines listen to each other. The same seed, rules and bar
 * always give the same bar.
 */
import { mod } from "./chords.ts";
import { ACCENT, GHOST, HIT, strengthOf } from "./drums.ts";
import { euclid, mix, random, STEPS } from "./rhythm.ts";
import { repeatsAfter } from "./weave.ts";

/** The tracks of a Digitakt II. */
export const MOST_DRUM_LINES = 16;
export const LONGEST_LINE = 64;
/** The line the others listen to. It keeps its first hit, and gets no echo. */
const LEADER = 0;

/** Every rule runs from 0 to 1. */
export type RuleId =
  | "leash"
  | "change"
  | "anchor"
  | "crowd"
  | "grip"
  | "breathe"
  | "echo"
  | "hop"
  | "cycle"
  | "chop"
  | "stutter"
  | "roll"
  | "bend"
  | "late"
  | "count";
export type Rules = Record<RuleId, number>;

/** What a person turns, each from 0, where it does nothing, to 1. Most move more than one rule. */
export const LIVING_KNOBS = ["change", "loose", "cut", "rolls", "lengths", "react", "echo", "time"] as const;
export type LivingKnob = (typeof LIVING_KNOBS)[number];
export type LivingKnobs = Record<LivingKnob, number>;
export const livingKnobsAt = (value: number) =>
  Object.fromEntries(LIVING_KNOBS.map((name) => [name, value])) as LivingKnobs;
/** With every knob at 0, a pattern plays exactly as it is. `count` is whether the lines that count others react. */
export const rulesOf = (
  { change, loose, cut, rolls, lengths, react, echo, time }: LivingKnobs,
  count: 0 | 1 = 1,
): Rules => ({
  leash: change,
  change: 0.8 * change,
  anchor: 1 - loose,
  crowd: 0.5,
  grip: react,
  breathe: 0.6 * react ** 2,
  echo,
  hop: 0.5 * echo * loose,
  cycle: lengths,
  chop: 0.8 * cut,
  stutter: cut,
  roll: rolls,
  // First each line gets its own time, then the whole bar stretches.
  late: Math.min(1, 1.5 * time),
  bend: Math.max(0, time - 0.4),
  count,
});
/** Places to start turning from. */
export const WAYS: { name: string; knobs: LivingKnobs }[] = [
  {
    name: "Mutate",
    knobs: { change: 0.65, loose: 0.7, cut: 0.4, rolls: 0.35, lengths: 0.45, react: 0.6, echo: 0.15, time: 0.6 },
  },
  {
    name: "Pocket",
    knobs: { change: 0.3, loose: 0.05, cut: 0.25, rolls: 0.12, lengths: 0, react: 0.35, echo: 0, time: 0.5 },
  },
  {
    name: "Dub",
    knobs: { change: 0.25, loose: 0, cut: 0, rolls: 0.05, lengths: 0.35, react: 0.5, echo: 0.8, time: 0.15 },
  },
  {
    name: "Drift",
    knobs: { change: 0.1, loose: 0, cut: 0, rolls: 0, lengths: 0.9, react: 0.2, echo: 0, time: 0.25 },
  },
  {
    name: "Stutter",
    knobs: { change: 0.35, loose: 0.3, cut: 0.85, rolls: 0.8, lengths: 0, react: 0.3, echo: 0, time: 0.1 },
  },
  {
    name: "Loose",
    knobs: { change: 1, loose: 1, cut: 0.6, rolls: 0.5, lengths: 1, react: 1, echo: 0.5, time: 1 },
  },
];

/**
 * What a line can do once another one has hit a number of times: hit two steps later or together with it, roll, echo it
 * three times or hit in threes, rest for four steps or until the bar ends, play louder, softer or what it didn't, or
 * start over, go backwards, or stick on its last steps.
 */
export const REACTIONS = [
  ...(["hit", "roll", "skip", "jump"] as const),
  ...(["join", "echo", "threes", "stop", "loud", "soft", "flip", "back", "stick"] as const),
] as const;
/** What a line does once another one has hit a number of times. The count goes on across bars. */
export type Chain = { line: number; every: number; target: number; then: (typeof REACTIONS)[number] };

/** What a hit of the pattern has besides how loud it is. */
export type Mark = {
  /** How late it plays, in steps, below 1. */
  late?: number;
  roll?: Roll;
  /** It plays only on one of so many times around: the first one is 0. */
  turn?: { on: number; of: number };
};
/** Quick repeats: how many hits, over how many steps, above 1 when they speed up, and whether they get louder. */
export type Roll = { hits: number; steps: number; curve: number; swells?: boolean };

/** What a person sets for one line. Null leaves it as the pattern has it. All the others run from 0 to 1. */
export type LineValues = {
  /** After how many steps it starts over. */
  length: number | null;
  /** How many of its steps are hit, from 0 to 1. */
  amount: number | null;
  /** How many steps later it starts. */
  turn: number;
  /** How far its hits move to where they would be spread evenly. */
  even: number;
  /** How often a hit is left out. */
  drop: number;
  /** How far apart loud and soft are. At a half they are as written. */
  accent: number;
  /** How late all of it plays, up to half a step. */
  late: number;
  /** How often a hit becomes quick repeats. */
  roll: number;
  /** How many of its silent steps get a soft hit. */
  ghosts: number;
  /** How much the knobs for all lines move it. */
  chaos: number;
};
export const LINE_START: LineValues = {
  length: null,
  amount: null,
  turn: 0,
  even: 0,
  drop: 0,
  accent: 0.5,
  late: 0,
  roll: 0,
  ghosts: 0,
  chaos: 1,
};

/** Why a hit is there, to show it. */
export type Why = "home" | "changed" | "line" | "echo" | "cut" | "tap";
export type LivingHit = {
  velocity: number;
  /** The velocity before the line faded. */
  full: number;
  why: Why;
  /** How late it plays, in steps. */
  late: number;
  roll: Roll | null;
};
/** One bar: the 16 steps of every line. */
export type LivingBar = (LivingHit | null)[][];
/** The velocities of one loop of every line, each as long as it is. */
export type Figure = number[][];
/** For each line, what its hits have besides their velocity, by their place. */
export type Marks = Record<number, Mark>[];

export type LivingBeat = {
  seed: number;
  rules: Rules;
  /** How far from the pattern each bar of the round should be, from 0 to 1. After the last it starts over. */
  stray: number[];
  chains: Chain[];
  /** The pattern, before the lines got their own values. */
  figure: Figure;
  /** What its hits have besides a velocity, by their place in the figure. */
  marks: Marks;
  /** The same by their place in the loop. */
  homeMarks: Marks;
  values: LineValues[];
  /** After how many steps each line starts over. */
  lengths: number[];
  /** Where in its loop each line is on the bar the pattern was chosen on. */
  phases: number[];
  /** The pattern with the values of its lines: one loop of each. */
  home: Figure;
  /** Where the changes go on from, so that turning a knob never rewrites what you hear. */
  from: { bar: number; hits: Figure; before: Figure[] };
  /** The bar the pattern was chosen on. Rounds and loops count from it. */
  since: number;
  /** Steps set by hand, for each line by their place in its loop. Nothing else moves them, and 0 is silence. */
  taps: Record<number, number>[];
};

const sumOf = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const steps = Array.from({ length: STEPS }, (_, step) => step);
const around = <T>(items: T[], at: number): T => items[mod(at, items.length)];
const chance = (...keys: number[]) => random(...keys);

// Hits from nothing

type Pool = { loud?: string; soft?: string; hits: [number, number]; ghosts?: [number, number]; always?: number[] };
/**
 * Ways a line can move, whatever sound it has. A digit says how often a step is chosen. Most come from counting
 * transcribed IDM, trip-hop and hip-hop beats. New lines take the first ones in order, so that they fit together.
 */
const CHARACTERS: Pool[] = [
  { loud: "8022201131222120", hits: [3, 5], always: [0] },
  { loud: "1000701112117111", hits: [2, 3], soft: "1101000111010323", ghosts: [1, 3], always: [4] },
  { loud: "6252526373514272", hits: [4, 7], soft: "2443323312442235", ghosts: [2, 5] },
  { loud: "0011003012103040", hits: [1, 2] },
  { loud: "3151306051603071", hits: [3, 4], soft: "3132014242322262", ghosts: [1, 3] },
  { loud: "1003001002010300", hits: [1, 2] },
  { loud: "0101001100110011", hits: [2, 3], soft: "0101001303010213", ghosts: [1, 3], always: [4, 12] },
  { loud: "0001001100010012", hits: [4, 6], always: [0, 4, 8, 12] },
  { loud: "0101010101010101", hits: [4, 5], soft: "2202220222022202", ghosts: [1, 5], always: [2, 6, 10, 14] },
  { loud: "9080908090809080", hits: [7, 9], soft: "0302030302020304", ghosts: [1, 3] },
];
const LOUD = 75;

/** Draws steps without putting any back, each as likely as its digit says. */
function draw(digits: string, count: number, taken: number[], ...keys: number[]): number[] {
  const picked: number[] = [];
  for (let i = 0; i < count; i++) {
    const left = steps.filter((step) => !taken.includes(step) && !picked.includes(step) && Number(digits[step]));
    let at = chance(...keys, i) * sumOf(left.map((step) => Number(digits[step])));
    const step = left.find((each) => (at -= Number(digits[each])) < 0);
    if (step !== undefined) picked.push(step);
  }
  return picked;
}

function poolHits({ loud, soft, hits, ghosts = [0, 0], always = [] }: Pool, ...keys: number[]): number[] {
  const between = ([low, high]: number[], salt: number) => low + Math.floor(chance(...keys, salt) * (high - low + 1));
  const strong = [...always, ...draw(loud ?? "", between(hits, 1) - always.length, always, ...keys, 2)];
  const quiet = draw(soft ?? "", between(ghosts, 3), strong, ...keys, 4);
  return steps.map((step) => (strong.includes(step) ? (step % 8 === 4 ? 112 : HIT) : quiet.includes(step) ? GHOST : 0));
}

/** The way of moving that a line is nearest to, by where its loud hits are and how many. */
function characterOf(own: number[]): number {
  const bars = Math.max(1, own.length / STEPS);
  const loud = own.flatMap((velocity, step) => (velocity >= LOUD ? [step % STEPS] : []));
  const count = loud.length / bars;
  const scores = CHARACTERS.map(({ loud: digits = "", hits: [least, most], always = [] }) => {
    const fits = sumOf(loud.map((step) => (always.includes(step) ? 9 : Number(digits[step] ?? 0)))) / 9;
    const missing = always.filter((step) => !loud.includes(step)).length;
    const off = Math.max(0, least - count, count - most);
    return fits / Math.max(1, loud.length) - 0.3 * missing - 0.15 * off;
  });
  return scores.indexOf(Math.max(...scores));
}

/** New hits for a line that move the way its own do. An empty one takes the way of its place among the lines. */
export function drawLine(seed: number, line: number, own: number[] = []): number[] {
  const character = own.some(Boolean) ? characterOf(own) : line % CHARACTERS.length;
  const length = own.length || STEPS;
  const last = Math.ceil(length / STEPS) - 1;
  // A longer line repeats its bar, and ends on another one.
  const bar = (at: number) => poolHits(CHARACTERS[character], seed, line, at && at === last ? 1 : 0);
  const bars = Array.from({ length: last + 1 }, (_, at) => bar(at));
  return bars.flat().slice(0, length);
}

// What each line makes of its hits

const LENGTHS = [12, 14, 10, 15, 7, 11, 9, 13, 6, 5];
/**
 * How far a rule has to go before it reaches a line, spread over the lines as evenly as they come. It never reaches the
 * leader, and it depends on nothing but the place of the line, so that lines can come and go.
 */
const reachOf = (seed: number, line: number, salt: number) =>
  line === LEADER ? Infinity : mix(0.05, 0.85, (random(seed, salt) + line * 0.618) % 1);

/**
 * Moves hits toward where they are as far apart as whole steps allow, in the turn that is nearest to them. A hit on
 * the first step stays there. They stay in order, and two never meet, because both the hits and their places are at least a step apart.
 * Gives the step that each hit comes from.
 */
function spread(hits: number[], amount: number): (number | null)[] {
  const at = hits.flatMap((velocity, step) => (velocity ? [step] : []));
  const places = hits.map((velocity, step) => (velocity ? step : null));
  if (!at.length || !amount) return places;
  const ways = hits.map((_, turn) =>
    euclid(at.length, hits.length, turn).flatMap((isHit, step) => (isHit ? [step] : [])),
  );
  const open = hits[0] ? ways.filter(([first]) => !first) : ways;
  const far = (places: number[]) => sumOf(places.map((place, i) => (place - at[i]) ** 2));
  const best = open.reduce((near, places) => (far(places) < far(near) ? places : near));
  const moved = hits.map((): number | null => null);
  at.forEach((step, i) => (moved[Math.round(mix(step, best[i], amount))] = step));
  return moved;
}

/** The steps of a line in the order they are hit as it plays more: its own from loud to soft, then the rest. */
const orderOf = (own: number[], seed: number) =>
  own
    .map((velocity, step) => ({ step, weight: velocity * 10 + strengthOf(step) + random(seed, step, 99) }))
    .sort((a, b) => b.weight - a.weight)
    .map(({ step }) => step);

/** The share of the silent steps that Ghosts can fill. */
const MOST_GHOSTS = 0.75;
/** Puts soft hits on silent steps, first beside the hits that are there. */
function withGhosts(hits: number[], amount: number, seed: number): number[] {
  if (!amount || !hits.some(Boolean)) return hits;
  const isHit = (step: number) => hits[mod(step, hits.length)] > 0;
  const weight = (step: number) =>
    (isHit(step + 1) ? 0.5 : 0) + (isHit(step - 1) ? 0.3 : 0) + (step % 4 ? 0.2 : 0) + random(seed, step, 98);
  const silent = hits.flatMap((velocity, step) => (velocity ? [] : [step])).sort((a, b) => weight(b) - weight(a));
  const filled = new Set(silent.slice(0, Math.round(amount * MOST_GHOSTS * silent.length)));
  return hits.map((velocity, step) => (filled.has(step) ? GHOST : velocity));
}

/** Gives every line its length, and thins, fills, spreads and turns the ones that ask for it. */
function shapeOf(
  seed: number,
  figure: Figure,
  marks: Marks,
  rules: Rules,
  values: LineValues[],
): Pick<LivingBeat, "home" | "homeMarks" | "lengths"> {
  const homeMarks: Marks = [];
  const home = figure.map((drawn, line) => {
    const { length, amount, turn, even, ghosts, chaos } = values[line];
    const shorter = LENGTHS[Math.floor(random(seed, line, 97) * LENGTHS.length)];
    // A line whose hits all come later would fall silent, so it keeps its length.
    const isDealt = rules.cycle * chaos > reachOf(seed, line, 96) && drawn.slice(0, shorter).some(Boolean);
    const size = length ?? (isDealt ? shorter : Math.max(1, drawn.length));
    // A longer loop goes through the pattern again.
    const own = Array.from({ length: size }, (_, step) => drawn[step % drawn.length] ?? 0);
    const heard = amount === null ? null : new Set(orderOf(own, seed + line).slice(0, Math.round(amount * size)));
    const played = heard ? own.map((velocity, step) => (heard.has(step) ? velocity || HIT : 0)) : own;
    const from = spread(played, even);
    const hits = withGhosts(
      from.map((step) => (step === null ? 0 : played[step])),
      ghosts,
      seed + line,
    );
    homeMarks[line] = Object.fromEntries(
      from.flatMap((step, place) => {
        const mark = step === null ? undefined : marks[line]?.[step % drawn.length];
        return mark ? [[mod(place + turn, size), mark]] : [];
      }),
    );
    return hits.map((_, step) => hits[mod(step - turn, size)]);
  });
  return { home, homeMarks, lengths: home.map(({ length }) => length) };
}

/** Changes what the pattern is made of. Steps that start the same as before stay as they have become. */
export function reshape(
  beat: LivingBeat,
  bar: number,
  change: Partial<Pick<LivingBeat, "figure" | "marks" | "rules" | "values">>,
): LivingBeat {
  // A line with other hits has none of the marks of the old ones.
  const marks =
    change.marks ?? beat.marks.map((own, i) => ((change.figure ?? beat.figure)[i] === beat.figure[i] ? own : {}));
  const next = { ...beat, ...change, marks };
  const shape = shapeOf(next.seed, next.figure, next.marks, next.rules, next.values);
  const now = changedHits(beat, bar);
  const hits = shape.home.map((line, i) =>
    line.map((velocity, step) =>
      next.values[i].chaos && velocity === beat.home[i][step] ? (now[i][step] ?? velocity) : velocity,
    ),
  );
  return { ...next, ...shape, from: fromNow(beat, bar, hits) };
}

/** The same beat with a line more at the end. */
export function withLine(beat: LivingBeat, bar: number, line: number[], values = LINE_START): LivingBeat {
  const from = fromNow(beat, bar);
  const add = (lines: Figure) => [...lines, line];
  const next = { ...beat, figure: add(beat.figure), marks: [...beat.marks, {}], values: [...beat.values, values] };
  return {
    ...next,
    ...shapeOf(next.seed, next.figure, next.marks, next.rules, next.values),
    phases: [...beat.phases, 0],
    taps: [...beat.taps, {}],
    from: { ...from, hits: add(from.hits), before: from.before.map(add) },
  };
}
/** The same beat without one of its lines, or what other lines did about it. */
export function withoutLine(beat: LivingBeat, bar: number, line: number): LivingBeat {
  const from = fromNow(beat, bar);
  const drop = <T>(all: T[]) => all.filter((_, i) => i !== line);
  const moved = (i: number) => (i > line ? i - 1 : i);
  return {
    ...beat,
    figure: drop(beat.figure),
    marks: drop(beat.marks),
    homeMarks: drop(beat.homeMarks),
    values: drop(beat.values),
    lengths: drop(beat.lengths),
    home: drop(beat.home),
    phases: drop(beat.phases),
    taps: drop(beat.taps),
    chains: beat.chains
      .filter((chain) => chain.line !== line && chain.target !== line)
      .map((chain) => ({ ...chain, line: moved(chain.line), target: moved(chain.target) })),
    from: { ...from, hits: drop(from.hits), before: from.before.map(drop) },
  };
}

// Changes

/** How many steps of a bar of one line can differ from the pattern. */
const FURTHEST = 5;
const MOST_IN_BAR = 12;
const AT_ONCE = 4;

/** How many steps are not as they were at the start. */
export const distanceOf = (home: Figure, hits: Figure) =>
  sumOf(hits.map((line, i) => line.filter((velocity, step) => velocity !== home[i][step]).length));

/** Whether a hit belongs to the pulse, which Anchor keeps. The leader never leaves its first step. */
const isHeld = ({ home, seed, rules, lengths, values }: LivingBeat, line: number, step: number) =>
  home[line][step] >= HIT &&
  (!values[line].chaos ||
    (line === LEADER && !step) ||
    (lengths[line] % STEPS === 0 && step % 4 === 0 && chance(seed, line, step, 6) < rules.anchor));

/** How much of each line can change. An empty line is silent on purpose, so it stays that way. */
const roomOf = ({ home, lengths, values }: LivingBeat, line: number) =>
  home[line].some(Boolean) ? (values[line].chaos * lengths[line]) / STEPS : 0;

function pick<T>(from: T[], weight: (item: T) => number, at: number): T | undefined {
  let left = at * sumOf(from.map(weight));
  return from.find((item) => (left -= weight(item)) < 0);
}

/** One change to one line: a hit moves by a step, comes, goes or gets louder or softer. */
function changeOne(beat: LivingBeat, hits: Figure, ...keys: number[]) {
  const { rules, lengths } = beat;
  const line = pick([...hits.keys()], (i) => roomOf(beat, i), chance(...keys, 1));
  if (line === undefined) return;
  const own = hits[line];
  const loop = own.map((_, step) => step);
  const kind = chance(...keys, 2);
  const placed = loop.filter((step) => own[step] && !isHeld(beat, line, step));
  const open = loop.filter((step) => !own[step]);
  const weak = (step: number) => 1.1 - strengthOf(step);
  if (kind < 0.45) {
    const step = pick(placed, weak, chance(...keys, 3));
    const to =
      step === undefined ? [] : [step - 1, step + 1].filter((next) => next > 0 && next < loop.length && !own[next]);
    if (!to.length) return;
    own[to[Math.floor(chance(...keys, 4) * to.length)]] = own[step!];
    own[step!] = 0;
  } else if (kind < 0.85) {
    if (chance(...keys, 5) < rules.crowd) {
      if (loop.length - open.length >= MOST_IN_BAR * (lengths[line] / STEPS)) return;
      // Beside a hit is likelier, so changes gather into figures.
      const step = pick(open, (at) => weak(at) + (own[at + 1] || own[at - 1] ? 0.8 : 0), chance(...keys, 3));
      if (step !== undefined) own[step] = chance(...keys, 4) < 0.55 ? GHOST : HIT;
    } else {
      const step = pick(placed, weak, chance(...keys, 3));
      if (step !== undefined && placed.length > 1) own[step] = 0;
    }
  } else {
    const step = pick(placed, () => 1, chance(...keys, 3));
    if (step !== undefined) own[step] = own[step] < HIT ? HIT : chance(...keys, 4) < 0.5 ? GHOST : ACCENT;
  }
}

/** Puts one changed step back as it was at the start. */
function putBackOne({ home }: LivingBeat, hits: Figure, ...keys: number[]) {
  const changed = hits.flatMap((line, i) =>
    line.flatMap((velocity, step) => (velocity !== home[i][step] ? [[i, step]] : [])),
  );
  if (!changed.length) return;
  const [line, step] = changed[Math.floor(chance(...keys, 7) * changed.length)];
  hits[line][step] = home[line][step];
}

const walks = new WeakMap<LivingBeat, Figure[]>();
/** The hits a bar has before the lines listen to each other. Each bar goes on from the one before. */
export function changedHits(beat: LivingBeat, bar: number): Figure {
  const { from, rules, stray, home, seed } = beat;
  const known = walks.get(beat) ?? [from.hits];
  walks.set(beat, known);
  if (bar < from.bar) return from.before[bar - from.bar + from.before.length] ?? from.hits;
  if (!rules.leash) return home;
  const room = sumOf(home.map((_, line) => roomOf(beat, line)));
  const wanted = bar - from.bar;
  while (known.length <= wanted) {
    const at = from.bar + known.length;
    const hits = known[known.length - 1].map((line) => [...line]);
    const target = Math.round(rules.leash * FURTHEST * room * around(stray, at));
    // A round that starts over, or a sudden one such as a fill, gets there at once. Others go by degrees.
    const isSudden = !around(stray, at) || Math.abs(around(stray, at) - around(stray, at - 1)) > 0.5;
    const most = Math.ceil(room * (isSudden ? AT_ONCE : 0.5 + rules.change * 2));
    for (let tries = 0; tries < most; tries++) {
      const distance = distanceOf(home, hits);
      if (Math.abs(distance - target) <= 1) break;
      (distance < target ? changeOne : putBackOne)(beat, hits, seed, at, tries);
    }
    for (let i = 0; i < Math.ceil(rules.change * 0.8 * room) && target; i++) {
      putBackOne(beat, hits, seed, at, i, 1);
      changeOne(beat, hits, seed, at, i, 2);
    }
    known.push(hits);
  }
  return known[wanted];
}

// Lines listening to each other

/** Where a line is in its loop on a step of a bar. */
export const placeInLoop = ({ since, phases, lengths }: LivingBeat, line: number, bar: number, step: number) =>
  mod((bar - since) * STEPS + step + phases[line], lengths[line]);

/** Which time around its loop a line is on, from 0. */
const timeAround = ({ since, phases, lengths }: LivingBeat, line: number, bar: number, step: number) =>
  Math.floor(((bar - since) * STEPS + step + phases[line]) / lengths[line]);

/** What a line does about another one. Each listens to one above it, so there are no circles. */
type Listening = { how: "answer" | "avoid" | "double"; to: number };
const HOWS = ["answer", "avoid", "answer", "avoid", "double"] as const;
const listeningOf = (seed: number, line: number): Listening | null =>
  line === LEADER
    ? null
    : {
        to: Math.floor(random(seed, line, 90) * line),
        how: HOWS[Math.floor(random(seed, line, 91) * HOWS.length)],
      };

const hit = (velocity: number, why: Why): LivingHit => {
  const full = Math.max(1, Math.min(ACCENT, Math.round(velocity)));
  return { velocity: full, full, why, late: 0, roll: null };
};
const stepAt = (step: number) => mod(step, STEPS);

/** How much less often the loudest hits drop out. */
const LOUD_STAYS = 0.75;
/** The velocity a hit plays with, or 0 when Drop leaves it out. */
function heardAs(velocity: number, { drop, accent }: LineValues, step: number, ...keys: number[]): number {
  if (!velocity || (drop && chance(...keys, 17) < drop * (1 - (velocity / ACCENT) * LOUD_STAYS))) return 0;
  // Hits that are all as loud get louder on strong steps.
  const shape = Math.max(0, accent - 0.5) * 2 * (strengthOf(step) * 62 - 35);
  return Math.max(1, Math.min(ACCENT, Math.round(HIT + (velocity - HIT) * accent * 2 + shape)));
}

const woven = new WeakMap<LivingBeat, Map<number, LivingBar>>();
/** A bar after the lines have looped, answered, made room and come and gone. */
function wovenBar(beat: LivingBeat, bar: number): LivingBar {
  const known = woven.get(beat) ?? new Map<number, LivingBar>();
  woven.set(beat, known);
  const before = known.get(bar);
  if (before) return before;
  const { seed, rules, home, values, stray } = beat;
  const plain = changedHits(beat, bar).map((line, i) =>
    steps.map((step) => {
      const at = placeInLoop(beat, i, bar, step);
      const velocity = heardAs(line[at], values[i], step, seed, i, bar, step);
      if (!velocity) return null;
      if (line[at] !== home[i][at]) return hit(velocity, "changed");
      const { turn, late = 0, roll = null } = beat.homeMarks[i][at] ?? {};
      if (turn && mod(timeAround(beat, i, bar, step), turn.of) !== turn.on) return null;
      return { ...hit(velocity, "home"), late, roll };
    }),
  );
  const isPulse = (i: number, step: number) => isHeld(beat, i, placeInLoop(beat, i, bar, step));
  const lines: LivingBar = [];
  for (const [i, line] of plain.entries()) {
    const own = [...line];
    const listening = listeningOf(seed, i);
    const grip = rules.grip * values[i].chaos;
    if (listening && grip && home[i].some(Boolean)) {
      const heard = lines[listening.to];
      const reacts = (step: number, salt: number) => chance(seed, i, step, salt) < grip;
      if (listening.how === "answer") {
        const gap = 2 + Math.floor(chance(seed, i, 12) * 3);
        for (const step of steps) if (own[step] && !isPulse(i, step) && reacts(step, 13)) own[step] = null;
        for (const step of steps) {
          const cue = heard[step];
          if (cue && cue.velocity >= LOUD && reacts(step, 14))
            own[stepAt(step + gap)] ??= hit(cue.velocity * 0.85, "line");
        }
      } else if (listening.how === "avoid") {
        for (const step of steps)
          if (own[step] && heard[step] && !isPulse(i, step) && reacts(step, 15)) own[step] = null;
      } else {
        for (const step of steps)
          if (heard[step] && reacts(step, 16)) own[step] ??= hit(heard[step].velocity * 0.6, "line");
      }
    }
    // A line that would fall silent plays its own hits instead.
    lines.push(own.some(Boolean) ? own : line);
  }
  // Each line fades out and in over a round, each at its own time.
  const faded = lines.map((line, i) =>
    line.map((each, step) => {
      const breathe = rules.breathe * values[i].chaos;
      if (!each || !breathe || i === LEADER || isPulse(i, step)) return each;
      const at = (bar + step / STEPS) / Math.max(4, stray.length) + i * 0.37;
      const velocity = each.velocity * (1 - breathe * (0.5 + 0.5 * Math.cos(2 * Math.PI * at)));
      return velocity < 18 ? null : { ...each, velocity: Math.round(velocity) };
    }),
  );
  known.set(bar, faded);
  return faded;
}

/** A count starts over with every pattern the box can hold. */
const COUNTED_BARS = 8;
const SKIPPED = 4;
const JUMPED = 8;
/** The steps of a bar on which a line has just hit as often as asked. Ghosts don't count. */
function countedSteps(beat: LivingBeat, { line, every }: Chain, bar: number): number[] {
  if (bar < 0) return [];
  const first = bar - mod(bar - beat.since, COUNTED_BARS);
  let count = 0;
  const found: number[] = [];
  for (let at = Math.max(0, first); at <= bar; at++)
    wovenBar(beat, at)[line].forEach((each, step) => {
      if (each && each.velocity >= LOUD && ++count % every === 0 && at === bar) found.push(step);
    });
  return found;
}

/** One round of a reaction: the steps of the hits that are counted, the ones that set it off, and how long it is. */
export function chainRound(beat: LivingBeat, chain: Chain, first: number) {
  const bars = Array.from({ length: COUNTED_BARS }, (_, i) => i);
  const inRound = (find: (bar: number) => number[]) =>
    bars.flatMap((i) => find(first + i).map((step) => i * STEPS + step));
  const hits = inRound((bar) =>
    wovenBar(beat, bar)[chain.line].flatMap((each, step) => (each && each.velocity >= LOUD ? [step] : [])),
  );
  const cues = inRound((bar) => countedSteps(beat, chain, bar));
  const isCue = new Set(cues);
  // The bars to record: the fewest that go on into themselves.
  const repeats = bars
    .filter((size) => size && COUNTED_BARS % size === 0)
    .find((size) => cues.every((at) => isCue.has((at + size * STEPS) % (COUNTED_BARS * STEPS))));
  return { hits, cues, bars: repeats ?? COUNTED_BARS };
}

const chained = new WeakMap<LivingBeat, Map<number, LivingBar>>();
/** A bar after the lines that count others have reacted. */
function chainedBar(beat: LivingBeat, bar: number): LivingBar {
  const known = chained.get(beat) ?? new Map<number, LivingBar>();
  chained.set(beat, known);
  const before = known.get(bar);
  if (before) return before;
  const lines = wovenBar(beat, bar).map((line) => [...line]);
  for (const chain of beat.rules.count ? beat.chains : []) {
    const { target, then } = chain;
    if (!chain.every || target === chain.line || !lines[target] || !lines[chain.line]) continue;
    const own = lines[target];
    const set = (step: number, to: LivingHit | null) => {
      if (step >= 0 && step < STEPS) own[step] = to;
    };
    // What a count sets off can go on into the next bar.
    const cues = [...countedSteps(beat, chain, bar - 1).map((step) => step - STEPS), ...countedSteps(beat, chain, bar)];
    for (const cue of cues) {
      const change = (from: number, to: number, make: (each: LivingHit | null, step: number) => LivingHit | null) => {
        for (let step = Math.max(0, from); step < Math.min(STEPS, to); step++) own[step] = make(own[step], step);
      };
      const until = Math.ceil((cue + 1) / 4) * 4;
      if (then === "hit") set(cue + 2, hit(HIT, "line"));
      else if (then === "join") set(cue, hit(HIT, "line"));
      else if (then === "echo") [3, 6, 9].forEach((by, i) => set(cue + by, hit(HIT * 0.7 ** i, "line")));
      else if (then === "threes") {
        set(cue + 1, null);
        set(cue, { ...hit(HIT, "line"), roll: { hits: 3, steps: 4, curve: 1 } });
        change(cue + 2, cue + 4, () => null);
      } else if (then === "stop") {
        // A count near the end of a bar takes the first beat of the next one.
        change(cue + 1, cue < 0 ? (cue >= -4 ? 4 : 0) : STEPS, () => null);
      } else if (then === "loud" || then === "soft")
        change(cue + 1, cue + 1 + JUMPED, (each) => each && { ...each, velocity: then === "loud" ? ACCENT : GHOST });
      else if (then === "flip")
        change(cue + 1, Math.max(until, cue + 5), (each) => (each ? null : hit(HIT * 0.8, "line")));
      else if (then === "back") {
        const before = [...own];
        change(cue + 1, cue + 1 + JUMPED, (_, step) => {
          const from = before[2 * cue + 1 + JUMPED - step];
          return from ? { ...from, why: "line" } : null;
        });
      } else if (then === "stick") {
        const before = [...own];
        change(cue + 3, cue + 3 + JUMPED, (_, step) => {
          const from = before[cue + 1 + ((step - cue - 1) % 2)];
          return from ? { ...from, why: "line" } : null;
        });
      } else if (then === "roll") {
        const hits = 3 + Math.floor(chance(beat.seed, chain.line, target, 99) * 4);
        set(cue + 1, { ...hit(HIT, "line"), roll: { hits, steps: 2, curve: 1 } });
        set(cue + 2, null);
      } else {
        const loop = changedHits(beat, bar)[target];
        for (let i = 1; i <= (then === "skip" ? SKIPPED : JUMPED); i++) {
          const from = loop[(i - 1) % loop.length];
          set(cue + i, then === "jump" && from ? hit(from, "line") : null);
        }
      }
    }
  }
  known.set(bar, lines);
  return lines;
}

const ECHO_STEPS = 3;
const MOST_ECHOES = 8;
/** Only hits this loud are heard again. */
const ECHOED = 60;

function withEchoes(beat: LivingBeat, bar: number): LivingBar {
  const { seed, rules, values } = beat;
  const lines = chainedBar(beat, bar).map((line) => [...line]);
  if (!rules.echo) return lines;
  const heard = [...values.keys()].filter((line) => line !== LEADER && roomOf(beat, line));
  const keeps = 0.35 + 0.45 * rules.echo;
  for (const [rank, source] of heard.entries()) {
    if (rules.echo * values[source].chaos <= reachOf(seed, source, 95)) continue;
    for (let back = 1; back <= MOST_ECHOES; back++) {
      for (const step of steps) {
        const at = bar * STEPS + step - back * ECHO_STEPS;
        if (at < 0) continue;
        const sound = chainedBar(beat, Math.floor(at / STEPS))[source][at % STEPS];
        if (!sound || sound.velocity < ECHOED) continue;
        const velocity = sound.velocity * keeps ** back;
        if (velocity < 16) continue;
        const hops = chance(seed, source, at, back, 20) < rules.hop;
        const line = hops ? heard[(rank + back) % heard.length] : source;
        lines[line][step] ??= hit(velocity, "echo");
      }
    }
  }
  return lines;
}

// Time

/** How late lines can get, in steps, on and off the beat. Hits only ever wait, so a line that is on time rushes. */
const PUSHES = [
  [0, 0],
  [0.28, 0.28],
  [0.05, 0.42],
  [0.14, 0.2],
  [0, 0.3],
  [0.22, 0.1],
];
const LATEST = 0.5;
/** Later than this, a hit would come after the next one. */
const LAST_MOMENT = 1.5;
/** The leader rolls less, so that the beat keeps something to stand on. */
const LEADER_ROLLS = 0.15;

const finished = new WeakMap<LivingBeat, Map<number, LivingBar>>();
/** Everything one bar plays. */
export function livingBar(beat: LivingBeat, bar: number): LivingBar {
  const known = finished.get(beat) ?? new Map<number, LivingBar>();
  finished.set(beat, known);
  const before = known.get(bar);
  if (before) return before;
  const { rules, taps, values, seed } = beat;
  let lines = withEchoes(beat, bar);
  const again = (each: LivingHit | null, louder = 1): LivingHit | null => each && hit(each.velocity * louder, "cut");
  const isLast = bar % 4 === 3;
  const isCut = (i: number) => chance(seed, bar, i, 35) < values[i].chaos;

  // The bar is cut in four, and some quarters play another one. The first stays.
  const order = [0, 1, 2, 3].map((part) =>
    part && chance(seed, bar, part, 30) < rules.chop * (isLast ? 0.9 : 0.4)
      ? Math.floor(chance(seed, bar, part, 31) * 4)
      : part,
  );
  lines = lines.map((line, i) =>
    steps.map((step) => {
      const part = Math.floor(step / 4);
      return order[part] === part || !isCut(i) ? line[step] : again(line[order[part] * 4 + (step % 4)]);
    }),
  );
  // Then the lines stick on the same few steps until the bar ends.
  if (chance(seed, bar, 32) < rules.stutter * (isLast ? 1 : bar % 2 ? 0.5 : 0.2)) {
    const size = [2, 3, 3, 1][Math.floor(chance(seed, bar, 33) * 4)];
    const start = [7, 10, 12, 12][Math.floor(chance(seed, bar, 34) * 4)];
    const isEmpty = steps.slice(start, start + size).every((step) => lines.every((line) => !line[step]));
    if (!isEmpty)
      lines = lines.map((line, i) =>
        line.map((each, step) =>
          step < start + size || !isCut(i)
            ? each
            : again(line[start + ((step - start) % size)], 0.7 + (0.45 * (step - start)) / (STEPS - start)),
        ),
      );
  }

  lines = lines.map((line, i) =>
    steps.map((step) => {
      const tap = taps[i][placeInLoop(beat, i, bar, step)];
      return tap === undefined ? line[step] : tap ? hit(tap, "tap") : null;
    }),
  );

  // Time stretches toward the middle of the bar and catches up by the end.
  const pull = rules.bend * 1.6 * chance(seed, Math.floor(bar / 2), 40);
  const first = Math.floor(chance(seed, 100) * PUSHES.length);
  lines = lines.map((line, i) => {
    const { late: own, roll: rolled, chaos } = values[i];
    const push = PUSHES[(first + i) % PUSHES.length];
    const odds = rolled * 0.6 + rules.roll * 0.3 * chaos * (i === LEADER ? LEADER_ROLLS : 1);
    return line.map((each, step) => {
      if (!each) return null;
      const pushed =
        chaos * (pull * Math.sin((Math.PI * step) / STEPS) ** 2 + rules.late * push[step % 2]) + own * LATEST;
      // One that waits for a place between two steps waits in this time as well.
      const late = Math.min(LAST_MOMENT, each.late + pushed);
      if (each.roll || each.late || each.why === "echo" || each.why === "tap" || chance(seed, bar, i, step, 41) >= odds)
        return { ...each, late };
      const isLong = step < STEPS - 1 && !line[step + 1] && chance(seed, bar, i, step, 42) < 0.6;
      const hits = (isLong ? [3, 4, 5, 6] : [2, 2, 3, 3])[Math.floor(chance(seed, bar, i, step, 43) * 4)];
      const curve = isLong ? 0.6 + chance(seed, bar, i, step, 44) : 1;
      return { ...each, late, roll: { hits, steps: isLong ? 2 : 1, curve } };
    });
  });
  known.set(bar, lines);
  return lines;
}

/** When each hit of a roll plays, in steps from the first, and how loud. */
export const rollHits = ({ velocity, roll }: LivingHit) =>
  !roll
    ? [{ at: 0, velocity }]
    : Array.from({ length: roll.hits }, (_, i) => ({
        at: roll.steps * (i / roll.hits) ** roll.curve,
        velocity: Math.max(
          1,
          Math.round(velocity * (roll.swells ? mix(0.35, 1, i / (roll.hits - 1)) : mix(1, 0.45, i / roll.hits))),
        ),
      }));

/** A bar as hits to start from, without its echoes. */
export const hitsOfBar = (bar: LivingBar): Figure =>
  bar.map((line) => line.map((each) => (each && each.why !== "echo" ? each.full : 0)));

const MOST_REMEMBERED = 32;
const fromNow = (beat: LivingBeat, bar: number, hits = changedHits(beat, bar)) => ({
  bar,
  hits,
  before: Array.from({ length: Math.min(bar, MOST_REMEMBERED) }, (_, i) =>
    changedHits(beat, Math.max(0, bar - MOST_REMEMBERED) + i),
  ),
});

/** The same beat with something changed at a bar. What the lines have become goes on from there. */
export const changeAt = (beat: LivingBeat, bar: number, change: Partial<LivingBeat>): LivingBeat => ({
  ...beat,
  from: fromNow(beat, bar),
  ...change,
});

/** Makes a bar the pattern, as it was heard, and plays it from `at`. Its echoes come back by themselves. */
export function keepBar(beat: LivingBeat, bar: number, at = bar): LivingBeat {
  const played = livingBar(beat, bar);
  const bare = hitsOfBar(played);
  // A line that was changed on the way no longer repeats within the bar, so then it lasts the whole of it.
  const lengths = bare.map((line, i) => {
    const length = beat.lengths[i];
    return length < STEPS && line.every((velocity, step) => velocity === line[step % length]) ? length : STEPS;
  });
  const phases = lengths.map((length, i) => (length < STEPS ? placeInLoop(beat, i, bar, 0) : 0));
  const figure = bare.map((line, i) => {
    const loop = Array<number>(lengths[i]).fill(0);
    for (let step = 0; step < lengths[i]; step++) loop[(phases[i] + step) % lengths[i]] = line[step];
    return loop;
  });
  // Its turn has come, so a hit that waited for one is always there from now on.
  const marks: Marks = lengths.map((length, i) =>
    Object.fromEntries(
      played[i].slice(0, length).flatMap((each, step) => {
        const { late, roll } = beat.homeMarks[i][placeInLoop(beat, i, bar, step)] ?? {};
        return each?.why === "home" && (late || roll) ? [[(phases[i] + step) % length, { late, roll }]] : [];
      }),
    ),
  );
  return {
    ...beat,
    figure,
    // What was heard is written down now. When it plays and how far Chaos moves it are not.
    values: beat.values.map(({ late, chaos }) => ({ ...LINE_START, late, chaos })),
    lengths,
    phases,
    home: figure,
    marks,
    homeMarks: marks,
    from: { bar: at, hits: figure, before: [] },
    since: at,
    taps: figure.map(() => ({})),
  };
}

type NewBeat = { seed?: number; rules?: Rules; values?: LineValues[]; chains?: Chain[]; marks?: Marks };
/** A beat that starts from a figure, with as many lines as it has. */
export function newLivingBeat(
  figure: Figure,
  {
    seed = 1,
    rules = rulesOf(livingKnobsAt(0)),
    values = figure.map(() => LINE_START),
    chains = [],
    marks = figure.map(() => ({})),
  }: NewBeat = {},
): LivingBeat {
  const shape = shapeOf(seed, figure, marks, rules, values);
  return {
    seed,
    rules,
    stray: [1],
    chains,
    figure,
    marks,
    values,
    ...shape,
    phases: figure.map(() => 0),
    from: { bar: 0, hits: shape.home, before: [] },
    since: 0,
    taps: figure.map(() => ({})),
  };
}

/** After how many steps a line repeats what it plays from a bar on, or null while it keeps changing. */
export const lineRepeats = (beat: LivingBeat, line: number, bar: number, bars: number) =>
  // A box records the loudness of the first time around, so it may differ in the others.
  repeatsAfter((step) => {
    const sound = livingBar(beat, bar + Math.floor(step / STEPS))[line][step % STEPS];
    return sound ? `${sound.late.toFixed(2)} ${sound.roll?.hits ?? 1}` : "";
  }, bars * STEPS);

/** How loud a line starts out on a step of the song, before anything changes it. */
export const homeAt = (beat: LivingBeat, line: number, step: number) => {
  const place = placeInLoop(beat, line, Math.floor(step / STEPS), mod(step, STEPS));
  return beat.taps[line][place] ?? beat.home[line][place];
};
/** How many of its steps a line hits at the start, from 0 to 1. */
export function amountOf({ figure, lengths, values }: LivingBeat, line: number): number {
  const size = lengths[line];
  const drawn = Array.from({ length: size }, (_, step) => figure[line][step % figure[line].length]);
  return values[line].amount ?? drawn.filter(Boolean).length / size;
}
