/**
 * Beats that keep changing. A beat starts from hits drawn by chance from a way of playing, then moves away from them
 * and back while its lines listen to each other. The same seed, rules and bar always give the same bar.
 */
import { ACCENT, GHOST, HIT, strengthOf } from "./drums.ts";
import { mix, random, STEPS } from "./rhythm.ts";

export const LIVING_LINES = ["Kick", "Snare", "Hat", "Open hat", "Perc", "Stab"];
const [KICK, SNARE, HAT, , PERC, STAB] = LIVING_LINES.keys();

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
  | "slip"
  | "chop"
  | "stutter"
  | "roll"
  | "bend"
  | "late";
export type Rules = Record<RuleId, number>;

/** What a line does about another one. `to` past the last line is one of the parts in `outside`. */
export type Listening = { how: "free" | "answer" | "avoid" | "double"; to: number };

/** Why a hit is there, to show it. */
export type Why = "home" | "changed" | "line" | "echo" | "cut" | "tap";
export type LivingHit = {
  velocity: number;
  /** The velocity before the line faded. */
  full: number;
  why: Why;
  /** How late it plays, in steps. */
  late: number;
  /** Quick repeats: how many hits, over how many steps, and above 1 when they speed up. */
  roll: { hits: number; steps: number; curve: number } | null;
};
/** One bar: the 16 steps of every line. */
export type LivingBar = (LivingHit | null)[][];

type Pool = { loud?: string; soft?: string; hits?: [number, number]; ghosts?: [number, number]; always?: number[] };
export type Way = { name: string; bpm: number; rules: Rules; pools: Pool[]; web: (seed: number) => Listening[] };

const free = (): Listening => ({ how: "free", to: KICK });
/**
 * Three ways a beat behaves. The digits say how often each step is chosen. For the first two they come from counting
 * transcribed IDM, trip-hop and hip-hop beats. The third follows how dub techno is made: a still kick, and echoes.
 */
export const WAYS: Way[] = [
  {
    name: "Mutating",
    bpm: 104,
    rules: {
      leash: 0.65,
      change: 0.5,
      anchor: 0.3,
      crowd: 0.5,
      grip: 0.65,
      breathe: 0.25,
      echo: 0.15,
      hop: 0.6,
      slip: 0.45,
      chop: 0.35,
      stutter: 0.45,
      roll: 0.35,
      bend: 0.35,
      late: 0.1,
    },
    pools: [
      { loud: "8022201131222120", hits: [3, 5], always: [0] },
      { loud: "1000701112117111", hits: [2, 3], soft: "1101000111010323", ghosts: [1, 3], always: [4] },
      { loud: "6252526373514272", hits: [4, 6], soft: "2443323312442235", ghosts: [2, 5] },
      { loud: "0011003012103040", hits: [1, 2] },
      { loud: "3151306051603071", hits: [3, 4], soft: "3132014242322262", ghosts: [1, 3] },
      { loud: "1003001002010300", hits: [1, 2] },
    ],
    web: (seed) =>
      LIVING_LINES.map((_, line) => {
        if (line === KICK) return free();
        const to = Math.floor(random(seed, line, 90) * line);
        const how = (["answer", "avoid", "answer", "double"] as const)[Math.floor(random(seed, line, 91) * 4)];
        return { how: line < PERC && how === "double" ? "avoid" : how, to };
      }),
  },
  {
    name: "Boom bap",
    bpm: 89,
    rules: {
      leash: 0.3,
      change: 0.35,
      anchor: 0.95,
      crowd: 0.45,
      grip: 0.35,
      breathe: 0.1,
      echo: 0,
      hop: 0,
      slip: 0,
      chop: 0.3,
      stutter: 0.12,
      roll: 0.12,
      bend: 0,
      late: 0.6,
    },
    pools: [
      { loud: "8010112130612301", hits: [3, 4], soft: "0001000201001001", ghosts: [0, 1], always: [0] },
      { loud: "0000900000009000", hits: [2, 2], soft: "0101001303010213", ghosts: [2, 3], always: [4, 12] },
      { loud: "9080908090809080", hits: [6, 8], soft: "0302030302020304", ghosts: [1, 3] },
      { loud: "0000002000200060", hits: [1, 1] },
      { loud: "0021012100210142", hits: [1, 3], soft: "0022002200220022", ghosts: [0, 2] },
      { loud: "3002001000300100", hits: [1, 2] },
    ],
    web: () => [
      free(),
      free(),
      free(),
      { how: "avoid", to: SNARE },
      { how: "answer", to: SNARE },
      { how: "answer", to: KICK },
    ],
  },
  {
    name: "Dub techno",
    bpm: 122,
    rules: {
      leash: 0.25,
      change: 0.15,
      anchor: 1,
      crowd: 0.4,
      grip: 0.4,
      breathe: 0.75,
      echo: 0.8,
      hop: 0.15,
      slip: 0.15,
      chop: 0,
      stutter: 0,
      roll: 0.05,
      bend: 0,
      late: 0.15,
    },
    pools: [
      { hits: [4, 4], always: [0, 4, 8, 12] },
      { loud: "0000200000009001", hits: [1, 1] },
      { loud: "0020002000200020", hits: [4, 4], soft: "2202220222022202", ghosts: [3, 6], always: [2, 6, 10, 14] },
      { loud: "0010003000100060", hits: [1, 1] },
      { loud: "0103001201030021", hits: [1, 2], soft: "0111011101110111", ghosts: [2, 3] },
      { loud: "0028003100610210", hits: [1, 2] },
    ],
    web: () => [
      free(),
      free(),
      { how: "avoid", to: KICK },
      free(),
      { how: "avoid", to: STAB },
      { how: "avoid", to: KICK },
    ],
  },
];

/** The hits a beat starts from: the velocity of 16 steps for each line. */
export type Start = number[][];
export type LivingBeat = {
  seed: number;
  /** How much of each way there is. They add up to 1. */
  mix: number[];
  rules: Rules;
  /** How far from the start each bar of the journey should be, from 0 to 1. After the last it starts over. */
  stray: number[];
  web: Listening[];
  home: Start;
  /** Where the changes go on from, so that turning a knob never rewrites what you hear. */
  from: { bar: number; hits: Start; before: Start[] };
  /** The bar the start was chosen on. Journeys and slips count from it. */
  since: number;
  /** Whether the start was kept from a bar as it was heard, which is then not cut again. */
  isKept: boolean;
  /** Other instruments to listen to: the velocity of 16 steps, for each bar. They start over after their last. */
  outside: number[][][];
  /** Which bars start with a new chord. Fills lead into them, or into every fourth bar when there are none. */
  arrivals: boolean[];
  /** Bars that stay as they were, by number. */
  locks: Record<number, LivingBar>;
  /** Steps set by hand, which nothing else moves. Null leaves the step to the rules. */
  taps: (number | null)[][];
};

const sumOf = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const steps = Array.from({ length: STEPS }, (_, step) => step);
const around = <T>(items: T[], at: number): T => items[((at % items.length) + items.length) % items.length];
const chance = (...keys: number[]) => random(...keys);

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

function poolHits({ loud, soft, hits = [0, 0], ghosts = [0, 0], always = [] }: Pool, ...keys: number[]): number[] {
  const between = ([low, high]: number[], salt: number) => low + Math.floor(chance(...keys, salt) * (high - low + 1));
  const strong = [...always, ...draw(loud ?? "", between(hits, 1) - always.length, always, ...keys, 2)];
  const quiet = draw(soft ?? "", between(ghosts, 3), strong, ...keys, 4);
  return steps.map((step) => (strong.includes(step) ? (step % 8 === 4 ? 112 : HIT) : quiet.includes(step) ? GHOST : 0));
}

/** The hits to start from. Between two ways, each step comes from one or the other, so a small move changes a few. */
export function startOfWays(seed: number, shares: number[]): Start {
  const each = WAYS.map(({ pools }, way) => pools.map((pool, line) => poolHits(pool, seed, way, line)));
  return LIVING_LINES.map((_, line) =>
    steps.map((step) => {
      let at = chance(seed, line, step, 5);
      const way = shares.findIndex((share) => (at -= share) < 0);
      return each[Math.max(0, way)][line][step] || (line === KICK && !step ? HIT : 0);
    }),
  );
}

export const mixRules = (shares: number[]): Rules => {
  const rules = { ...WAYS[0].rules };
  for (const id of Object.keys(rules) as RuleId[])
    rules[id] = sumOf(shares.map((share, i) => share * WAYS[i].rules[id]));
  return rules;
};
export const webOf = (seed: number, shares: number[]) => WAYS[shares.indexOf(Math.max(...shares))].web(seed);

// Changes

const FURTHEST = 30;
const MOST_IN_BAR = 12;
const AT_ONCE = 24;
const LINE_MOVES = [0.7, 0.6, 1, 0.6, 1.3, 0.8];

/** How many steps are not as they were at the start. */
export const distanceOf = (home: Start, hits: Start) =>
  sumOf(hits.map((line, i) => line.filter((velocity, step) => velocity !== home[i][step]).length));

/** Whether a hit belongs to the pulse, which Anchor keeps. The kick never leaves beat 1. */
const isHeld = ({ home, seed, rules }: LivingBeat, line: number, step: number) =>
  line <= SNARE &&
  step % 4 === 0 &&
  home[line][step] >= HIT &&
  ((line === KICK && !step) || chance(seed, line, step, 6) < rules.anchor);

function pick<T>(from: T[], weight: (item: T) => number, at: number): T | undefined {
  let left = at * sumOf(from.map(weight));
  return from.find((item) => (left -= weight(item)) < 0);
}

/** One change to one line: a hit moves by a step, comes, goes or gets louder or softer. */
function changeOne(beat: LivingBeat, hits: Start, ...keys: number[]) {
  const { rules } = beat;
  const line = pick(
    [...LIVING_LINES.keys()],
    (i) => LINE_MOVES[i] * (i === KICK ? 1 - 0.85 * rules.anchor : 1),
    chance(...keys, 1),
  )!;
  const own = hits[line];
  const kind = chance(...keys, 2);
  const placed = steps.filter((step) => own[step] && !isHeld(beat, line, step));
  const open = steps.filter((step) => !own[step]);
  const weak = (step: number) => 1.1 - strengthOf(step);
  if (kind < 0.45) {
    const step = pick(placed, weak, chance(...keys, 3));
    const to = step === undefined ? [] : [step - 1, step + 1].filter((next) => next > 0 && next < STEPS && !own[next]);
    if (!to.length) return;
    own[to[Math.floor(chance(...keys, 4) * to.length)]] = own[step!];
    own[step!] = 0;
  } else if (kind < 0.85) {
    if (chance(...keys, 5) < rules.crowd) {
      if (STEPS - open.length >= MOST_IN_BAR) return;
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
function putBackOne({ home }: LivingBeat, hits: Start, ...keys: number[]) {
  const changed = hits.flatMap((line, i) =>
    steps.filter((step) => line[step] !== home[i][step]).map((step) => [i, step]),
  );
  if (!changed.length) return;
  const [line, step] = changed[Math.floor(chance(...keys, 7) * changed.length)];
  hits[line][step] = home[line][step];
}

const walks = new WeakMap<LivingBeat, Start[]>();
/** The hits a bar has before the lines listen to each other. Each bar goes on from the one before. */
export function changedHits(beat: LivingBeat, bar: number): Start {
  const { seed, from, rules, stray, home } = beat;
  const known = walks.get(beat) ?? [from.hits];
  walks.set(beat, known);
  if (bar < from.bar) return from.before[bar - from.bar + from.before.length] ?? from.hits;
  const wanted = bar - from.bar;
  while (known.length <= wanted) {
    const at = from.bar + known.length;
    const hits = known[known.length - 1].map((line) => [...line]);
    const target = Math.round(rules.leash * FURTHEST * around(stray, at));
    // A sudden journey, such as a fill, gets there at once. Others go by degrees.
    const isSudden = Math.abs(around(stray, at) - around(stray, at - 1)) > 0.5;
    const most = isSudden ? AT_ONCE : 3 + Math.round(rules.change * 12);
    let tries = 0;
    for (; tries < most; tries++) {
      const distance = distanceOf(home, hits);
      if (Math.abs(distance - target) <= 1) break;
      (distance < target ? changeOne : putBackOne)(beat, hits, seed, at, tries);
    }
    for (let i = 0; i < Math.round(rules.change * 5) && target; i++) {
      putBackOne(beat, hits, seed, at, AT_ONCE + i, 1);
      changeOne(beat, hits, seed, at, AT_ONCE + i, 2);
    }
    known.push(hits);
  }
  return known[wanted];
}

// Lines listening to each other

/** How many bars pass before each line slips by one step, from the least to the most Slip. 0 never slips. */
const SLIPS = [0, 0, 3, 2, 1, -1];
const SLIPS_FROM = [2, 2, 0.6, 0.45, 0.1, 0.3];
/** The bar a start was kept from plays as it was heard, before anything acts on it again. */
const isKeptBar = ({ isKept, since }: LivingBeat, bar: number) => isKept && bar === since;
const slipOf = ({ rules, since }: LivingBeat, line: number, bar: number) =>
  rules.slip > SLIPS_FROM[line] ? Math.trunc(Math.max(0, bar - since) / SLIPS[line]) : 0;

const hit = (velocity: number, why: Why): LivingHit => {
  const full = Math.round(velocity);
  return { velocity: full, full, why, late: 0, roll: null };
};
const stepAt = (step: number) => ((step % STEPS) + STEPS) % STEPS;

const woven = new WeakMap<LivingBeat, Map<number, LivingBar>>();
/** A bar after the lines have slipped, answered, made room and come and gone. */
function wovenBar(beat: LivingBeat, bar: number): LivingBar {
  const known = woven.get(beat) ?? new Map<number, LivingBar>();
  woven.set(beat, known);
  const before = known.get(bar);
  if (before) return before;
  const { seed, rules, home, web, stray, outside } = beat;
  const changed = changedHits(beat, bar);
  const plain = changed.map((line, i) => {
    const by = slipOf(beat, i, bar);
    return steps.map((step) => {
      const at = stepAt(step - by);
      return line[at] ? hit(line[at], line[at] === home[i][at] ? "home" : "changed") : null;
    });
  });
  if (isKeptBar(beat, bar)) {
    known.set(bar, plain);
    return plain;
  }
  const done: LivingBar = [];
  const lineOf = (i: number, asked: number[]): (LivingHit | null)[] => {
    if (done[i]) return done[i];
    // Two lines that wait for each other hear what was there before either reacted.
    if (asked.includes(i)) return plain[i];
    const { how, to } = web[i];
    const own = [...plain[i]];
    const reacts = (step: number, salt: number) => chance(seed, i, step, salt) < rules.grip;
    const part = outside[to - LIVING_LINES.length];
    if (how !== "free" && to !== i && rules.grip > 0 && (part?.length || to < LIVING_LINES.length)) {
      const heard = part
        ? around(part, bar).map((velocity) => (velocity ? hit(velocity, "line") : null))
        : lineOf(to, [...asked, i]);
      const gap = 2 + Math.floor(chance(seed, i, 12) * 3);
      if (how === "answer") {
        for (const step of steps) if (own[step] && !isHeld(beat, i, step) && reacts(step, 13)) own[step] = null;
        for (const step of steps) {
          const cue = heard[step];
          if (cue && cue.velocity >= 75 && reacts(step, 14))
            own[stepAt(step + gap)] ??= hit(cue.velocity * 0.85, "line");
        }
      } else if (how === "avoid") {
        for (const step of steps)
          if (own[step] && heard[step] && !isHeld(beat, i, step) && reacts(step, 15)) own[step] = null;
      } else {
        for (const step of steps)
          if (heard[step] && reacts(step, 16)) own[step] ??= hit(heard[step].velocity * 0.6, "line");
      }
    }
    // A line that would fall silent plays its own hits instead.
    return (done[i] = own.some(Boolean) ? own : plain[i]);
  };
  const lines = plain.map((_, i) => lineOf(i, []));
  // Each line fades out and in over a journey, each at its own time.
  const faded = lines.map((line, i) =>
    line.map((each, step) => {
      if (!each || i === KICK || isHeld(beat, i, step)) return each;
      const at = (bar + step / STEPS) / Math.max(4, stray.length) + i * 0.37;
      const velocity = each.velocity * (1 - rules.breathe * (0.5 + 0.5 * Math.cos(2 * Math.PI * at)));
      return velocity < 18 ? null : { ...each, velocity: Math.round(velocity) };
    }),
  );
  known.set(bar, faded);
  return faded;
}

const ECHO_STEPS = 3;
const MOST_ECHOES = 8;
/** How much Echo each line needs before it is heard again. */
const ECHO_FROM = [2, 0.9, 2, 0.9, 0.4, 0.05];
/** Only hits this loud are heard again. */
const ECHOED = 60;

function withEchoes(beat: LivingBeat, bar: number): LivingBar {
  const { seed, rules } = beat;
  const lines = wovenBar(beat, bar).map((line) => [...line]);
  const keeps = 0.35 + 0.45 * rules.echo;
  for (const [source, from] of ECHO_FROM.entries()) {
    if (rules.echo <= from) continue;
    for (let back = 1; back <= MOST_ECHOES; back++) {
      for (const step of steps) {
        const at = bar * STEPS + step - back * ECHO_STEPS;
        if (at < 0) continue;
        const sound = wovenBar(beat, Math.floor(at / STEPS))[source][at % STEPS];
        if (!sound || sound.velocity < ECHOED) continue;
        const velocity = sound.velocity * keeps ** back;
        if (velocity < 16) continue;
        const hops = chance(seed, source, at, back, 20) < rules.hop;
        const line = hops ? SNARE + ((source + back) % STAB) : source;
        lines[line][step] ??= hit(velocity, "echo");
      }
    }
  }
  return lines;
}

// Time

const FULL_ROLL = [0.08, 0.5, 1, 0.3, 0.9, 0.15];
const MARKED_BEATS = 2;

const finished = new WeakMap<LivingBeat, Map<number, LivingBar>>();
/** Everything one bar plays. */
export function livingBar(beat: LivingBeat, bar: number): LivingBar {
  const known = finished.get(beat) ?? new Map<number, LivingBar>();
  finished.set(beat, known);
  const before = known.get(bar);
  if (before) return before;
  const { seed, rules, taps, arrivals, locks } = beat;
  if (Object.hasOwn(locks, bar)) return locks[bar];
  let lines = withEchoes(beat, bar);
  const again = (each: LivingHit | null, louder = 1): LivingHit | null =>
    each && hit(Math.min(ACCENT, each.velocity * louder), "cut");
  const isLast = arrivals.length ? around(arrivals, bar + 1) : bar % 4 === 3;
  const isCut = !isKeptBar(beat, bar);

  // The bar is cut in four, and some quarters play another one. The first stays.
  const order = [0, 1, 2, 3].map((part) =>
    isCut && part && chance(seed, bar, part, 30) < rules.chop * (isLast ? 0.9 : 0.4)
      ? Math.floor(chance(seed, bar, part, 31) * 4)
      : part,
  );
  lines = lines.map((line) =>
    steps.map((step) => {
      const part = Math.floor(step / 4);
      return order[part] === part ? line[step] : again(line[order[part] * 4 + (step % 4)]);
    }),
  );
  // Then every line sticks on the same few steps until the bar ends.
  if (isCut && chance(seed, bar, 32) < rules.stutter * (isLast ? 1 : bar % 2 ? 0.5 : 0.2)) {
    const size = [2, 3, 3, 1][Math.floor(chance(seed, bar, 33) * 4)];
    const start = [7, 10, 12, 12][Math.floor(chance(seed, bar, 34) * 4)];
    const isEmpty = steps.slice(start, start + size).every((step) => lines.every((line) => !line[step]));
    if (!isEmpty)
      lines = lines.map((line) =>
        line.map((each, step) =>
          step < start + size
            ? each
            : again(line[start + ((step - start) % size)], 0.7 + (0.45 * (step - start)) / (STEPS - start)),
        ),
      );
  }

  lines = lines.map((line, i) =>
    steps.map((step) => {
      const tap = taps[i][step];
      if (tap !== null) return tap ? hit(tap, "tap") : null;
      return line[step];
    }),
  );
  const marked = [0, 4, 8, 12].filter((step) => lines.some((line) => line[step]));
  for (const step of [0, 8, 4, 12]
    .filter((each) => !marked.includes(each))
    .slice(0, Math.max(0, MARKED_BEATS - marked.length)))
    if (taps[HAT][step] === null) lines[HAT][step] = hit(GHOST, "home");

  // Time stretches toward the middle of the bar and catches up by the end.
  const pull = rules.bend * 1.6 * chance(seed, Math.floor(bar / 2), 40);
  lines = lines.map((line, i) =>
    line.map((each, step) => {
      if (!each) return null;
      const lazy = i === SNARE ? 0.22 : i === KICK ? (step ? 0.06 : 0) : step % 2 ? 0.42 : 0.05;
      const late = pull * Math.sin((Math.PI * step) / STEPS) ** 2 + rules.late * lazy;
      const rolls =
        each.why !== "echo" && each.why !== "tap" && chance(seed, bar, i, step, 41) < rules.roll * 0.35 * FULL_ROLL[i];
      if (!rolls) return { ...each, late };
      const isLong = step < STEPS - 1 && !line[step + 1] && chance(seed, bar, i, step, 42) < 0.6;
      const hits = (isLong ? [3, 4, 5, 6] : [2, 2, 3, 3])[Math.floor(chance(seed, bar, i, step, 43) * 4)];
      return {
        ...each,
        late,
        roll: { hits, steps: isLong ? 2 : 1, curve: isLong ? 0.6 + chance(seed, bar, i, step, 44) : 1 },
      };
    }),
  );
  known.set(bar, lines);
  return lines;
}

/** When each hit of a roll plays, in steps from the first, and how loud. */
export const rollHits = ({ velocity, roll }: LivingHit) =>
  !roll
    ? [{ at: 0, velocity }]
    : Array.from({ length: roll.hits }, (_, i) => ({
        at: roll.steps * (i / roll.hits) ** roll.curve,
        velocity: Math.max(1, Math.round(velocity * mix(1, 0.45, i / roll.hits))),
      }));

/** A bar as hits to start from, without its echoes. */
export const hitsOfBar = (bar: LivingBar): Start =>
  bar.map((line) => line.map((each) => (each && each.why !== "echo" ? each.full : 0)));

const MOST_REMEMBERED = 32;
const fromNow = (beat: LivingBeat, bar: number, hits = changedHits(beat, bar)) => ({
  bar,
  hits,
  before: Array.from({ length: Math.min(bar, MOST_REMEMBERED) }, (_, i) =>
    changedHits(beat, Math.max(0, bar - MOST_REMEMBERED) + i),
  ),
});
/** Plays the changes again from the start, as a loop does when it comes around. */
export const rewind = (beat: LivingBeat): LivingBeat =>
  beat.from.bar ? { ...beat, from: { bar: 0, hits: beat.home, before: [] } } : beat;

/** The same beat with something changed at a bar. What the lines have become goes on from there. */
export const changeAt = (beat: LivingBeat, bar: number, change: Partial<LivingBeat>): LivingBeat => ({
  ...beat,
  from: fromNow(beat, bar),
  ...change,
});

/** Keeps a bar as it is while the others change, or lets it change again. */
export function lockBar(beat: LivingBeat, bar: number): LivingBeat {
  const { [bar]: locked, ...others } = beat.locks;
  return { ...beat, locks: locked ? others : { ...others, [bar]: livingBar(beat, bar) } };
}

/** Makes a bar the start, as it was heard, and plays it at `at`. Its echoes come back by themselves. */
export function keepBar(beat: LivingBeat, bar: number, at = bar): LivingBeat {
  const home = hitsOfBar(livingBar(beat, bar));
  return {
    ...beat,
    home,
    from: { bar: at, hits: home, before: [] },
    since: at,
    isKept: true,
    taps: noTaps(),
    locks: {},
  };
}

/** Moves between the ways. Steps that start the same in both stay as they have become. */
export function moveTo(beat: LivingBeat, bar: number, shares: number[]): LivingBeat {
  const isSame = shares.indexOf(Math.max(...shares)) === beat.mix.indexOf(Math.max(...beat.mix));
  const web = isSame ? beat.web : webOf(beat.seed, shares);
  if (beat.isKept) return changeAt(beat, bar, { mix: shares, web });
  const home = startOfWays(beat.seed, shares);
  const now = changedHits(beat, bar);
  const hits = home.map((line, i) =>
    line.map((velocity, step) => (velocity === beat.home[i][step] ? now[i][step] : velocity)),
  );
  return { ...beat, mix: shares, web, home, from: fromNow(beat, bar, hits) };
}

export const noTaps = (): (number | null)[][] => LIVING_LINES.map(() => steps.map(() => null));
export function newLivingBeat(seed: number, shares: number[]): LivingBeat {
  const home = startOfWays(seed, shares);
  return {
    seed,
    mix: shares,
    rules: mixRules(shares),
    stray: [0, 0.35, 0.6, 0.85, 1, 0.75, 0.45, 0.15],
    web: webOf(seed, shares),
    home,
    from: { bar: 0, hits: home, before: [] },
    since: 0,
    isKept: false,
    outside: [],
    arrivals: [],
    locks: {},
    taps: noTaps(),
  };
}

// What other instruments can hear

const alone = new WeakMap<LivingBeat, LivingBeat>();
/** The beat as it plays before it listens to anyone, so two instruments never wait for each other. */
function aloneBeat(beat: LivingBeat): LivingBeat {
  if (!beat.outside.length) return beat;
  const known = alone.get(beat) ?? { ...beat, outside: [] };
  alone.set(beat, known);
  return known;
}
const barOf = (beat: LivingBeat, bar: number) => livingBar(aloneBeat(beat), bar);
/** What a line plays on a step counted from the start, or null. */
export const hitsAt = (beat: LivingBeat, line: number, step: number) =>
  barOf(beat, Math.floor(step / STEPS))[line][step % STEPS];
/** Whether a bar is cut up or sticks. */
export const fillAt = (beat: LivingBeat, bar: number) =>
  barOf(beat, bar).some((line) => line.some((each) => each?.why === "cut"));
const BUSIEST = 40;
/** How busy a bar is, from 0 to 1. Echoes don't count. */
export const busyAt = (beat: LivingBeat, bar: number) =>
  Math.min(
    1,
    barOf(beat, bar)
      .flat()
      .filter((each) => each && each.why !== "echo").length / BUSIEST,
  );
