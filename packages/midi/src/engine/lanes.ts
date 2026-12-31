/** The melodics rules: short loops of different lengths read one row of notes. Pure functions, so the same input always gives the same line. */
import type { Chord } from "./harmony.ts";
import { euclid, mix, random, STEPS } from "./rhythm.ts";

/** Lane lengths for each Polymeter position. `touch` is shared by the slide and octave lanes. */
const LENGTHS = [
  { notes: 8, mask: 16, accent: 16, touch: 8 },
  { notes: 12, mask: 16, accent: 16, touch: 8 },
  { notes: 10, mask: 16, accent: 16, touch: 8 },
  { notes: 5, mask: 12, accent: 16, touch: 8 },
  { notes: 7, mask: 12, accent: 16, touch: 8 },
  { notes: 7, mask: 12, accent: 10, touch: 8 },
  { notes: 7, mask: 11, accent: 9, touch: 5 },
];
/** Bars between slow ticks for each Pace position. */
const PACE = [16, 8, 4, 2, 1, 0.5];
const MOST_CELLS = 12;
const MOST_PITCHES = 8;
const FIFTH = 7;
const OCTAVE = 12;

export type KnobId =
  | "density"
  | "shift"
  | "polymeter"
  | "drop"
  | "swing"
  | "accent"
  | "gate"
  | "slide"
  | "notes"
  | "range"
  | "order"
  | "register"
  | "mutate"
  | "transpose"
  | "pace"
  | "chords";
/** Every knob runs from 0 to 1. */
export type Knobs = Record<KnobId, number>;

/** Random numbers from 0 to 1, not notes. The knobs and the chord decide what they mean. */
export type Row = {
  seed: number;
  cells: number[];
  /** Cells that Mutate leaves alone. */
  pins?: number[];
  pitches: number[];
  octaves: number[];
  slides: number[];
  moves: number[];
  hits: number;
};

export type LineNote = {
  step: number;
  cell: number;
  note: number;
  accent: boolean;
  slide: boolean;
  /** Set for notes with a length of their own. In steps: how long it sounds, and how far a slide would reach. */
  own?: { length: number; reach: number };
};

export const START: Knobs = {
  density: 0.5,
  shift: 0,
  polymeter: 0.35,
  drop: 0,
  swing: 0,
  accent: 0.5,
  gate: 0.3,
  slide: 0.15,
  notes: 0.45,
  range: 0.5,
  order: 0,
  register: 0.3,
  mutate: 0,
  transpose: 0,
  pace: 0.4,
  chords: 0.4,
};

export const lengthsOf = (knobs: Knobs) => pick(LENGTHS, knobs.polymeter);
export const barsPerTick = (knobs: Knobs) => pick(PACE, knobs.pace);
export const pitchCount = (knobs: Knobs) => 1 + Math.round(knobs.notes * (MOST_PITCHES - 1));
export const shiftSteps = (knobs: Knobs) => Math.round(knobs.shift * (STEPS - 1));

/** How many bars pass before every lane lines up again. */
export function cycleBars(knobs: Knobs): number {
  return Object.values(lengthsOf(knobs)).reduce((all, length) => (all / gcd(all, length)) * length, STEPS) / STEPS;
}

export function newRow(seed: number): Row {
  const fill = (length: number, salt: number) => Array.from({ length }, (_, i) => random(seed, salt, i));
  return {
    seed,
    cells: fill(MOST_CELLS, 1),
    pitches: [0, ...fill(MOST_PITCHES, 2).slice(1)],
    octaves: fill(8, 3),
    slides: fill(8, 4),
    moves: [
      0,
      ...fill(4, 5)
        .slice(1)
        .map((value) => value * 2 - 1),
    ],
    hits: 5 + Math.floor(random(seed, 6) * 6),
  };
}

/** At a slow tick, may rewrite one cell. `tick` counts up, and the same count always does the same. Returns the same row when nothing changes. */
export function mutate(row: Row, knobs: Knobs, tick: number): Row {
  if (random(row.seed, 7, tick) >= knobs.mutate) return row;
  const free = Array.from({ length: lengthsOf(knobs).notes }, (_, i) => i).filter((i) => !row.pins?.includes(i));
  if (!free.length) return row;
  const cells = [...row.cells];
  cells[free[Math.floor(random(row.seed, 8, tick) * free.length)]] = random(row.seed, 9, tick);
  return { ...row, cells };
}

/** The on and off steps of every lane, for playing and for drawing. */
export function lanesOf(row: Row, knobs: Knobs) {
  const { notes, mask, accent, touch } = lengthsOf(knobs);
  const octaveChance = (knobs.range - 0.5) * 1.2;
  return {
    notes,
    gate: gateOf(row, knobs),
    mask: euclid(mask - Math.round(knobs.drop * 0.75 * mask), mask),
    accent: euclid(3 + Math.round(accent / 5), accent),
    slide: Array.from({ length: touch }, (_, i) => row.slides[i] < knobs.slide),
    octave: Array.from({ length: touch }, (_, i) => row.octaves[i] < octaveChance),
  };
}

/** Adds steps in a fixed order, so a busier setting always contains the sparser one. */
function gateOf(row: Row, knobs: Knobs): boolean[] {
  const { density } = knobs;
  const count = Math.round(density < 0.5 ? mix(1, row.hits, density * 2) : mix(row.hits, STEPS, density * 2 - 1));
  const spread = euclid(row.hits, STEPS);
  const order = spread
    .map((hit, step) => ({ step, rank: step === 0 ? -1 : (hit ? 0 : 1) + random(row.seed, 10, step) }))
    .sort((a, b) => a.rank - b.rank);
  const gate = Array<boolean>(STEPS).fill(false);
  for (const { step } of order.slice(0, count)) gate[(step + shiftSteps(knobs)) % STEPS] = true;
  return gate;
}

/** How far the row is read ahead each step. Only jumps that reach every cell are offered. */
export function strideOf(knobs: Knobs): number {
  const { notes } = lengthsOf(knobs);
  return pick(
    Array.from({ length: notes - 1 }, (_, i) => i + 1).filter((jump) => gcd(jump, notes) === 1),
    knobs.order,
  );
}

/** Which of the row's pitches a cell plays. The first is the most common, the second half as common, and so on. */
export function pitchOf(cell: number, count: number): number {
  const weights = weightsOf(count);
  let left = cell * weights.reduce((sum, weight) => sum + weight, 0);
  let index = 0;
  while (index < count - 1 && left >= weights[index]) left -= weights[index++];
  return index;
}

/** A cell value that plays one of the row's pitches: the opposite of `pitchOf`. */
export function cellFor(index: number, count: number): number {
  const weights = weightsOf(count);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return (weights.slice(0, index).reduce((sum, weight) => sum + weight, 0) + weights[index] / 2) / total;
}

function weightsOf(count: number): number[] {
  return Array.from({ length: count }, (_, i) => 1 / (i + 1));
}

/** Which cell is read after `position` moves of the row. */
export function cellAt(position: number, knobs: Knobs): number {
  const { notes } = lengthsOf(knobs);
  return ((position % notes) * strideOf(knobs)) % notes;
}

/** The pitch classes left at a Chords setting, from the chord's whole scale down to its root. */
export function allowedNotes(
  { root, tones, scale }: Pick<Chord, "root" | "tones" | "scale">,
  chords: number,
): number[] {
  const above = (note: number) => mod(note - root, OCTAVE);
  const rank = (note: number) => {
    if (note === root) return 0;
    if (tones.includes(note)) return above(note) === FIFTH ? 1 : 2;
    return tones.some((tone) => mod(note - tone, OCTAVE) === 1) ? 4 : 3;
  };
  return [...scale]
    .sort((a, b) => rank(a) - rank(b) || above(a) - above(b))
    .slice(0, Math.max(1, Math.round(mix(scale.length, 1, chords))));
}

/**
 * What a line plays at a step counted from the start of the song, or null for silence.
 *
 * @param everyHit Whether the row waits during rests instead of moving on every step.
 */
export function noteAt(
  row: Row,
  knobs: Knobs,
  step: number,
  chord: Pick<Chord, "root" | "tones" | "scale">,
  everyHit = false,
): LineNote | null {
  const lanes = lanesOf(row, knobs);
  const plays = (at: number) => lanes.gate[at % STEPS] && lanes.mask[at % lanes.mask.length];
  if (!plays(step)) return null;

  const position = everyHit
    ? hitsBefore(step, (STEPS * lanes.mask.length) / gcd(STEPS, lanes.mask.length), plays)
    : step;
  const cell = cellAt(position, knobs);
  const pitch = row.pitches[pitchOf(row.cells[cell], pitchCount(knobs))];

  const home = homeNote(knobs, chord);
  const inScale = nearest(chord.scale, home + pitch * Math.min(1, knobs.range * 2) * OCTAVE);
  const moved = moveBy(inScale, transposeAt(row, knobs, step), chord.scale);
  const note = nearest(allowedNotes(chord, knobs.chords), moved);

  const touch = step % lanes.slide.length;
  return {
    step,
    cell,
    note: note + (lanes.octave[touch] ? OCTAVE : 0),
    accent: lanes.accent[step % lanes.accent.length],
    slide: lanes.slide[touch],
  };
}

/** Where Register puts a line, before the chord decides its home note. */
export const registerNote = (knobs: Knobs) => Math.round(mix(28, 72, knobs.register));
/** The chord's root closest to the line's register. */
export const homeNote = (knobs: Knobs, chord: Pick<Chord, "root">) => nearest([chord.root], registerNote(knobs));

/** How many scale steps Transpose moves the line by. */
export function transposeAt(row: Row, knobs: Knobs, step: number): number {
  const move = row.moves[Math.floor(step / STEPS / barsPerTick(knobs)) % row.moves.length];
  return Math.round(move * knobs.transpose * 5);
}

/** How many steps play before `step`, when the pattern repeats every `period` steps. */
function hitsBefore(step: number, period: number, plays: (step: number) => boolean): number {
  const count = (length: number) => Array.from({ length }, (_, at) => plays(at)).filter(Boolean).length;
  return Math.floor(step / period) * count(period) + count(step % period);
}

/** Moves a note up or down by steps of a scale. */
export function moveBy(note: number, degrees: number, scale: number[]): number {
  for (let left = Math.abs(degrees); left > 0;) {
    note += Math.sign(degrees);
    if (scale.includes(mod(note, OCTAVE))) left--;
  }
  return note;
}

function nearest(pitchClasses: number[], target: number): number {
  let best: number | null = null;
  for (let note = Math.floor(target) - OCTAVE; note <= target + OCTAVE; note++) {
    if (!pitchClasses.includes(mod(note, OCTAVE))) continue;
    if (best === null || Math.abs(note - target) < Math.abs(best - target)) best = note;
  }
  return best ?? Math.round(target);
}

function pick<T>(list: T[], amount: number): T {
  return list[Math.round(amount * (list.length - 1))];
}

export function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}
