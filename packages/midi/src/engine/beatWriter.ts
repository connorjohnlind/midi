/**
 * Writes whole beats from rules. Every row behaves in some way towards the others, whatever sound it has, and every
 * knob moves all of them together. A small turn moves a few hits, and the same seed and knobs always write the same beat.
 */
import { ACCENT, GHOST, HIT, strengthOf } from "./drums.ts";
import { mix, random, STEPS } from "./rhythm.ts";

/**
 * How a row moves. `drive` lands where the bar falls, `answer` comes back at it, `flow` runs along, and `color` turns up
 * where little happens. `chase` comes right after the hits of the rows before it, `gaps` plays where they rest, `pulse`
 * keeps a distance of its own across the bar, and `burst` says a lot at once and then nothing. `keep` stays as it is while
 * the others fit around it.
 */
export const BEHAVIORS = [
  ...(["drive", "answer", "flow", "color"] as const),
  ...(["chase", "gaps", "pulse", "burst", "keep"] as const),
] as const;
export type Behavior = (typeof BEHAVIORS)[number];
type Written = Exclude<Behavior, "keep">;
/** What rows do when nobody has said so: the first four differ, and the rest add to them. */
const DEALT: Behavior[] = ["drive", "answer", "flow", "color", "flow", "color", "answer", "color"];
export const behaviorAt = (row: number): Behavior => DEALT[row % DEALT.length];
/** The chaos each behavior starts with, so that something holds while the rest breaks away. */
export const CHAOS_START: Record<Behavior, number> = {
  ...{ drive: 0.5, answer: 0.25, flow: 0.4, color: 0.7 },
  ...{ chase: 0.5, gaps: 0.5, pulse: 0.5, burst: 0.6, keep: 0 },
};

export type WriterRow = {
  way: Behavior;
  /** At 0 it stays on the beat, at a half it goes as far as the beat does, and at 1 it is as broken as it gets. */
  chaos: number;
  /** What it plays when it is kept. */
  kept?: number[];
};

/** Each runs from 0 to 1. */
export const WRITE_KNOBS = [
  "busy",
  "broken",
  "apart",
  "gather",
  "soft",
  "space",
  "one",
  "weight",
  "vary",
  "fill",
  "bars",
  "cell",
] as const;
export type WriteKnob = (typeof WRITE_KNOBS)[number];
export type WriteKnobs = Record<WriteKnob, number>;
export const WRITE_START: WriteKnobs = {
  busy: 0.4,
  broken: 0.45,
  apart: 0.65,
  gather: 0.4,
  soft: 0.25,
  space: 0,
  one: 0.7,
  weight: 0.5,
  vary: 0.35,
  fill: 0.2,
  bars: 0.5,
  cell: 0,
};

const choice = <T>(items: readonly T[], value: number): T =>
  items[Math.min(items.length - 1, Math.floor(value * items.length))];
export const PHRASES = [1, 2, 4] as const;
/** After how many steps the moving rows start over, or 0 to follow the bar. */
export const CELLS = [0, 12, 14, 10, 15, 7, 9, 11, 13, 6, 5, 3] as const;
export const phraseOf = ({ bars }: WriteKnobs) => choice(PHRASES, bars);
export const cellOf = ({ cell }: WriteKnobs) => choice(CELLS, cell);

const HITS: Record<Written, [number, number]> = {
  ...{ drive: [1, 6], answer: [1, 4], flow: [2, 13], color: [0, 5] },
  ...{ chase: [1, 6], gaps: [2, 9], pulse: [2, 6], burst: [2, 9] },
};
/** How many soft hits a bar gets at most. */
const GHOSTS: Record<Written, number> = {
  ...{ drive: 1, answer: 4, flow: 3, color: 2 },
  ...{ chase: 2, gaps: 3, pulse: 1, burst: 3 },
};
/** How much a hit of a row keeps the others away from its step. */
const TAKES: Record<Behavior, number> = {
  ...{ drive: 1, answer: 1, flow: 0.15, color: 0.5 },
  ...{ chase: 0.6, gaps: 0.4, pulse: 0.7, burst: 0.6, keep: 0.8 },
};

/** How far apart the hits of a `pulse` can be. */
const PULSES = [3, 5, 6, 7, 10, 9];
/** How many steps a `burst` lasts. */
const BURST = 5;

/** From here on, the others make room for a hit. */
const LOUD = 70;

const GROUPS = [3, 3, 3, 3, 5, 5, 2, 4, 6, 7];
/** Cuts a bar, or two, into groups of uneven length. Gives the place of every step in its group. */
function groupsOf(seed: number) {
  const size = random(seed, 1) < 0.35 ? 2 * STEPS : STEPS;
  const places: { at: number; of: number }[] = [];
  for (let i = 0; places.length < size; i++) {
    const left = size - places.length;
    const drawn = GROUPS[Math.floor(random(seed, 2, i) * GROUPS.length)];
    // One step is too short to be a group.
    const of = left - drawn < 2 ? left : drawn;
    for (let at = 0; at < of; at++) places.push({ at, of });
  }
  return places;
}

const TRIES = 8;
/** The groups that begin on the most hits of a row that is already there. */
function groupsNear(seed: number, row: number[]) {
  const shared = (groups: ReturnType<typeof groupsOf>) =>
    groups.filter(({ at }, step) => !at && row[step % row.length] >= LOUD).length / groups.length;
  return Array.from({ length: TRIES }, (_, i) => groupsOf(seed + i)).reduce((best, next) =>
    shared(next) > shared(best) ? next : best,
  );
}

/** What one seed decides before any knob does. */
const plan = (seed: number, anchor?: number[]) => ({
  groups: anchor ? groupsNear(seed, anchor) : groupsOf(seed),
  /** Whether the beat goes for all four beats, or for the two strongest and the steps before them. */
  isFloor: random(seed, 4) < 0.4,
  /** Whether the answer comes once a bar. */
  isHalf: random(seed, 5) < 0.25,
  isOffbeat: random(seed, 6) < 0.5,
});
type Plan = ReturnType<typeof plan>;

/** The ways that listen to the other rows or to nobody, and not to the bar. */
type Loose = "chase" | "gaps" | "pulse" | "burst";
const LOOSE: Behavior[] = ["chase", "gaps", "pulse", "burst"];
const isLoose = (way: Written): way is Loose => LOOSE.includes(way);
/** How much a step belongs to a row that moves in one of these ways. `taken` has what the rows before it play. */
function looseAt(way: Loose, step: number, taken: number[], ...keys: number[]) {
  const before = (by: number) => taken[(step + taken.length - by) % taken.length];
  if (way === "chase") return Math.max(before(1), 0.8 * before(2), 0.5 * before(3)) - 0.8 * taken[step];
  if (way === "gaps") return 0.9 - 1.2 * taken[step] + 0.2 * strengthOf(step);
  const at = Math.floor(random(...keys, 17) * 4);
  if (way === "pulse") return (step + at) % PULSES[Math.floor(random(...keys, 18) * PULSES.length)] ? 0 : 1.2;
  const since = (step + STEPS - 2 * Math.floor(random(...keys, 19) * 8)) % STEPS;
  return since < BURST ? 1.2 - 0.05 * since : 0;
}

/** How much a step belongs to a row while the beat is straight. */
function straightAt(way: Exclude<Written, Loose>, step: number, { isFloor, isHalf, isOffbeat }: Plan) {
  const at = step % STEPS;
  if (way === "drive") {
    if (at % 8 === 0) return at ? 0.85 : 1;
    if (at % 4 === 0) return isFloor ? 0.75 : 0.1;
    return at === 10 || at === 7 ? 0.5 : at === 14 || at === 3 ? 0.35 : 0.15;
  }
  if (way === "answer") {
    if (at === 8) return isHalf ? 1.2 : 0;
    if (at % 8 === 4) return 1;
    return at % 2 ? 0.3 : 0.15;
  }
  if (way === "flow") return at % 2 ? 0.2 : at % 4 === 2 ? (isOffbeat ? 1 : 0.7) : 0.85;
  return 0.6 - 0.5 * strengthOf(at);
}
/** How much a step belongs to a row once the bar falls into uneven groups. */
function brokenAt(way: Exclude<Written, Loose>, step: number, { groups }: Plan) {
  const { at, of } = groups[step % groups.length];
  if (way === "drive") return at === 0 ? 0.95 : 0.25;
  if (way === "answer") return at === 0 ? 0.7 : at === of - 1 ? 0.55 : 0.3;
  if (way === "flow") return at % 2 ? 0.25 : at ? 0.75 : 0.9;
  return at === of - 1 ? 0.7 : 0.35;
}

/** Later bars go A B A C: the third is nearest to the first. */
const DRIFT = [0, 0.8, 0.35, 1];

/** How much of the chaos of a row reaches the ones that follow it. */
const PULL = 0.7;
const brokenOf = (beat: number, chaos: number) => (chaos < 0.5 ? beat * 2 * chaos : mix(beat, 1, 2 * chaos - 1));

export type WriteBeat = {
  seed: number;
  knobs: WriteKnobs;
  rows: WriterRow[];
  /** The rows by who comes first. The first is the anchor, and each fits around the ones before it. */
  order?: number[];
};
/** One loop of every row, as velocities. Rows that are kept come back as they are. */
export function writeBeat({ seed, knobs, rows, order = [...rows.keys()] }: WriteBeat): number[][] {
  const size = phraseOf(knobs) * STEPS;
  const first = rows[order[0]];
  const made = plan(seed, first?.way === "keep" && first.kept?.some(Boolean) ? first.kept : undefined);
  const lines = rows.map(({ kept = [] }) => kept);
  /** How much each step is taken by the rows before. */
  const taken = Array<number>(size).fill(0);
  let pull = 0;
  for (const [place, row] of order.entries()) {
    const { way, chaos } = rows[row];
    if (way !== "keep") {
      const broken = smooth(brokenOf(Math.max(knobs.broken, pull), chaos));
      const isFirst = !order.slice(0, place).some((other) => rows[other].way === way);
      lines[row] = writeRow({ seed, knobs, made, way, row, isFirst, broken, chaos, taken });
      if (!place) pull = PULL * brokenOf(knobs.broken, chaos);
    }
    const line = lines[row];
    if (line.length)
      for (let step = 0; step < size; step++)
        if (line[step % line.length] >= LOUD) taken[step] = Math.max(taken[step], TAKES[way]);
  }
  return lines;
}

/** How far apart the same row can be in two beats, in doublings of its hits. */
const SPREAD = 1.8;

type WriteRow = Pick<WriteBeat, "seed" | "knobs"> & {
  made: Plan;
  way: Written;
  row: number;
  /** Whether no row before it moves the same way. */
  isFirst: boolean;
  broken: number;
  chaos: number;
  taken: number[];
};
function writeRow({ seed, knobs, made, way, row, isFirst, broken, chaos, taken }: WriteRow): number[] {
  const size = taken.length;
  const holds = !chaos;
  const cell = cellOf(knobs);
  const loop = cell && !holds ? cell : size;
  const line = Array<number>(loop).fill(0);
  const wild = holds ? 0.03 : (way === "color" ? 0.5 : 0.08) + 0.45 * broken;
  // The rows after the first of a kind play less, and find their own steps.
  const usual = isFirst ? 1 : 0.6;
  // Every beat favors other rows, so that two beats with the same knobs are not two orders of the same hits.
  const share = usual * 2 ** ((random(seed, row, 16) - 0.5) * SPREAD);
  const lean = way === "drive" || way === "answer" ? 1.5 - knobs.weight : 0.5 + knobs.weight;
  const apart = (knobs.apart - 0.5) * 2;
  const gather = way === "pulse" ? 0 : (knobs.gather - 0.5) * (way === "flow" ? 0.4 : 0.9);
  const one = (knobs.one - 0.5) * 2;
  const driftOf = (bar: number) => Math.min(1, knobs.vary * 2 * chaos) * DRIFT[bar % DRIFT.length];

  const baseOf = (step: number) => {
    const at = step % STEPS;
    const bar = Math.floor(step / STEPS);
    const drift = driftOf(bar);
    const noise = mix(random(seed, row, at, 8), random(seed, row, at, bar, 9), drift);
    const own = isLoose(way)
      ? looseAt(way, step % size, taken, seed, row)
      : mix(straightAt(way, step, made), brokenAt(way, step, made), broken);
    const near = taken[(step + size - 1) % size] || taken[(step + size - 2) % size];
    const room = holds ? 0 : 0.25 + 0.75 * Math.max(broken, way === "color" ? 1 : 0);
    // The loose ways have listened already.
    const others = isLoose(way) ? 0 : apart * room * ((near ? 0.2 : 0) - 0.7 * taken[step]);
    const first = at ? 0 : way === "drive" ? one * 0.8 : Math.min(0, one) * 1.5;
    return own + (noise - 0.5) * 2 * wild + others + first;
  };

  for (let from = 0; from < loop; from += STEPS) {
    const steps = Array.from({ length: Math.min(STEPS, loop - from) }, (_, i) => from + i);
    const part = steps.length / STEPS;
    const bar = from / STEPS;
    const [least, most] = HITS[way];
    const wobble = driftOf(bar) * (random(seed, row, bar, 10) - 0.5) * 1.5;
    const full = mix(least, most, knobs.busy) * share * lean * part + wobble;
    const floor = way === "color" || !isFirst ? 0 : 1;
    const count = Math.min(steps.length, Math.max(floor, Math.round(full)));
    const base = new Map(steps.map((step) => [step, baseOf(step)]));
    const chosen: number[] = [];
    const scoreOf = (step: number) => {
      const beside = Number(line[step - 1] > 0) + Number(line[step + 1] > 0);
      const close = Number(line[step - 2] > 0) + Number(line[step + 2] > 0);
      return base.get(step)! + (holds ? 0 : gather * (beside + (gather < 0 ? 0.5 * close : 0.2 * close)));
    };
    const best = (open: number[], score: (step: number) => number) =>
      open.reduce((top, step) => (score(step) > score(top) ? step : top));
    while (chosen.length < count) {
      const open = steps.filter((step) => !line[step]);
      if (!open.length) break;
      const step = best(open, scoreOf);
      chosen.push(step);
      line[step] = loudness(way, step, made, broken, seed, row);
      // On the beat, the second and fourth come together.
      const pair = step % 8 === 4 && broken < 0.4 ? (step % STEPS === 4 ? step + 8 : step - 8) : -1;
      if (pair >= 0 && pair < loop && !line[pair] && way !== "color" && !isLoose(way)) {
        chosen.push(pair);
        line[pair] = loudness(way, pair, made, broken, seed, row);
      }
    }
    // The end of the phrase fills up.
    if (knobs.fill && !holds && from + STEPS >= loop && loop === size) {
      const extra = Math.round(knobs.fill * (way === "flow" ? 2 : way === "color" ? 2 : 3) * share);
      const last = steps.slice(-Math.round(mix(4, 8, knobs.fill)));
      const order = last
        .filter((step) => !line[step])
        .sort((a, b) => random(seed, row, b, 11) + b * 0.03 - random(seed, row, a, 11) - a * 0.03);
      for (const step of order.slice(0, extra)) line[step] = Math.round(mix(70, 110, (step % STEPS) / STEPS));
    }
    const quiet = Math.round(knobs.soft * GHOSTS[way] * share * part);
    const open = steps.filter((step) => !line[step]);
    const ghostly = (step: number) =>
      (step % 2 ? 0.4 : 0) +
      (line[(step + 1) % loop] >= LOUD ? 0.3 : 0) +
      (line[(step + loop - 1) % loop] >= LOUD ? 0.25 : 0) +
      0.5 * random(seed, row, step % STEPS, 12) -
      0.5 * taken[step];
    open
      .sort((a, b) => ghostly(b) - ghostly(a))
      .slice(0, quiet)
      .forEach((step) => (line[step] = GHOST - 8 + Math.round(16 * random(seed, row, step, 13))));
  }
  if (knobs.space && !holds && loop === size) {
    // One hole at the same place for every row, in the second half of the phrase.
    const length = Math.round(knobs.space * 8);
    const start = size - STEPS + 2 * (1 + Math.floor(random(seed, 14) * 4));
    for (let step = start; step < Math.min(size, start + length); step++) line[step] = 0;
  }
  return line;
}

const smooth = (value: number) => {
  const at = Math.max(0, Math.min(1, value));
  return at * at * (3 - 2 * at);
};

function loudness(way: Written, step: number, made: Plan, broken: number, seed: number, row: number) {
  const at = step % STEPS;
  const group = made.groups[step % made.groups.length];
  const strong = mix(strengthOf(at), group.at ? 0.25 : 0.9, broken);
  const jitter = (random(seed, row, at, 15) - 0.5) * 14;
  if (way === "drive") return at ? Math.round(Math.min(ACCENT, HIT - 8 + 24 * strong + jitter)) : ACCENT;
  if (way === "answer") return at % 8 === 4 && broken < 0.5 ? 118 : Math.round(HIT - 14 + 26 * strong + jitter);
  if (way === "flow") return Math.round(mix(at % 2 ? 58 : 76, 112, strong * 0.8) + jitter);
  return Math.round(80 + 20 * strong + jitter);
}
