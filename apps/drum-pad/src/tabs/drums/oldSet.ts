/**
 * Drum sets saved before the knobs for all lines took a pattern apart, read as the lines they had. The rules below are
 * the ones those sets were made for and only serve to read them, so they never change.
 */
import { euclid, mix, random, STEPS, writtenVelocity } from "@connorjohnlind/midi";
import type { Settings } from "../../settings.ts";
import { type DrumPattern, drumFor } from "./pattern.ts";

const FIRST_SEED = 7;
const START_LINES = 4;
/** How far beat B's seed is from beat A's in a new set. */
const NEXT_SEED = 4;

type DrumPart = { name: string | null; pad: number; muted: boolean };
export type OldDrumSet = { parts: DrumPart[]; beats: Beats; all: DrumKnobs; morph: number };
/** What those versions saved. The ones besides `drums` come from the first of them. */
export type OldDrums = Partial<{
  drums: OldDrumSet;
  macros: Record<"density" | "shift" | "polymeter" | "drop" | "swing" | "accent", number>;
  voices: { pad: number; muted: boolean }[];
  seed: number;
  pattern: DrumPattern | null;
  /** Pads chosen for named drums. */
  drumPads: Record<string, number>;
}>;
/** A line of an old set: what it plays on, one loop of it, and how often it drops hits. */
type OldLine = { part: { name: string; pad: number; muted: boolean }; figure: number[]; values: { drop: number } };

/** The lines an earlier version saved, or null if there are none. Of two beats, it is what was heard. */
export function readOldSet(saved: Settings): OldLine[] | null {
  if (!saved.drums && !saved.macros && !saved.voices && !saved.pattern && saved.seed === undefined) return null;
  try {
    return linesOf(readSet(saved), saved.drumPads ?? {});
  } catch {
    // Something else was saved there.
    return null;
  }
}

function linesOf({ parts, beats, all, morph }: OldDrumSet, pads: Record<string, number>): OldLine[] {
  const lines = linesAt(beats, all, morph);
  const full = lines.map((line) => ({ ...line, drop: 0 }));
  return parts.map(({ name, pad, muted }, i) => ({
    part:
      name === null
        ? { name: "", pad, muted }
        : { name: drumFor(name).label, pad: pads[name] ?? drumFor(name).pad, muted },
    figure: full[i].cells.map((_, step) => drumVelocityAt(beats, full, i, step)),
    // Written hits always dropped out as often as they do now. The others had a share of their own.
    values: { drop: lines[i].drop * (lines[i].cells.some(({ written }) => written) ? 1 : roleOf(i).drop) },
  }));
}

function readSet({ drums, seed = FIRST_SEED, macros, voices, pattern }: OldDrums): OldDrumSet {
  if (drums) return { ...drums, beats: drums.beats.map((lines) => lines.map(withLongLoops)) as Beats };
  const { density, shift, polymeter, drop, accent } = { ...ALL_START, polymeter: 0, ...macros };
  const all = { ...ALL_START, drop, accent };
  if (pattern) {
    const lines = pattern.map(({ velocities }) => writtenLine(velocities, FIRST_SEED));
    return { parts: pattern.map(({ name, muted }) => ({ name, pad: 0, muted })), beats: [lines, lines], all, morph: 0 };
  }
  const each = <T>(make: (line: number) => T) => Array.from({ length: START_LINES }, (_, i) => make(i));
  return {
    parts: each((i) => ({ name: null, pad: i, muted: false, ...voices?.[i] })),
    beats: [
      each((i) => evenLine(seed, i, { density, shift, loops: polymeter })),
      each((i) => evenLine(seed + NEXT_SEED, i)),
    ],
    all,
    morph: 0,
  };
}

// The old rules

const MOST_LOOP_STEPS = 64;
const HIT = 100;

type DrumKnobId = "density" | "shift" | "loops" | "drop" | "accent";
/** Every knob runs from 0 to 1. */
export type DrumKnobs = Record<DrumKnobId, number>;

/** One line of one beat. */
export type DrumLine = {
  /** Varies loudness and Drop, the same way every time. */
  seed: number;
  /** The 16 steps of a bar in the order Density fills them. */
  order: number[];
  /** The velocity of each step you wrote, 0 for one you silenced, or null for one Density decides. */
  written: (number | null)[];
  knobs: DrumKnobs;
  /** Where Density and Loops go back to. */
  start: Pick<DrumKnobs, "density" | "loops">;
  /** How many steps Loops can reach. */
  most: number;
};
/** Lines play in the same order in both beats. */
export type Beats = [DrumLine[], DrumLine[]];
type Side = 0 | 1;

/** How a line behaves when it is generated and when the knobs for all lines turn. */
type Role = { pulses: number[]; most: number; rotation: number[]; shift: number; shortest: number; drop: number };
const ROLES: Role[] = [
  { pulses: [3, 5], most: 9, rotation: [0, 0], shift: 0, shortest: 16, drop: 0.25 },
  { pulses: [1, 3], most: 7, rotation: [4, 4], shift: 4, shortest: 15, drop: 0.5 },
  { pulses: [5, 9], most: 16, rotation: [0, 3], shift: 7, shortest: 13, drop: 0.7 },
  { pulses: [2, 6], most: 11, rotation: [1, 7], shift: 11, shortest: 11, drop: 0.8 },
];
const roleOf = (line: number) => ROLES[line % ROLES.length];

const LINE_START: DrumKnobs = { density: 0, shift: 0, loops: 0, drop: 0, accent: 0.5 };
/** The knobs for all lines. At these values each line plays as its own knobs say. */
const ALL_START: DrumKnobs = { density: 0.5, shift: 0, loops: 0, drop: 0, accent: 0.5 };

const mod = (value: number, size: number) => ((value % size) + size) % size;
/** How strong a step of the bar is, from an offbeat 16th at 0 to beat 1 at 1. */
const strengthOf = (step: number) => {
  const at = step % STEPS;
  return at === 0 ? 1 : at === 8 ? 0.8 : at % 4 === 0 ? 0.6 : at % 2 === 0 ? 0.35 : 0;
};

/** Where the Loops knob stands for a number of steps. */
const loopsFor = (steps: number, most: number) => (steps - 1) / (most - 1);
/** How many steps a line lasts by its own Loops knob. */
const loopOf = ({ knobs, most }: DrumLine) => 1 + Math.round(knobs.loops * (most - 1));

/** The same line with a Loops knob that reaches as far as it does now. A saved line may have reached less. */
function withLongLoops(line: DrumLine): DrumLine {
  if (line.most >= MOST_LOOP_STEPS) return line;
  const loops = (value: number) => loopsFor(1 + Math.round(value * (line.most - 1)), MOST_LOOP_STEPS);
  return {
    ...line,
    knobs: { ...line.knobs, loops: loops(line.knobs.loops) },
    start: { ...line.start, loops: loops(line.start.loops) },
    most: MOST_LOOP_STEPS,
  };
}

/** The order Density follows: the given hits from strong to weak, then the step before each one, then the rest. */
function orderFrom(hits: number[]): number[] {
  const strongFirst = (steps: number[]) => steps.sort((a, b) => strengthOf(b) - strengthOf(a) || a - b);
  const others = Array.from({ length: STEPS }, (_, step) => step).filter((step) => !hits.includes(step));
  const isPickup = (step: number) => hits.includes((step + 1) % STEPS);
  return [
    ...strongFirst([...hits]),
    ...strongFirst(others.filter(isPickup)),
    ...strongFirst(others.filter((step) => !isPickup(step))),
  ];
}

/** A line that starts with these hits, all of which Density can add to or take away. */
function lineFrom(hits: boolean[], seed: number): DrumLine {
  const steps = hits.flatMap((hit, step) => (hit ? [step] : []));
  const start = { density: steps.length / hits.length, loops: loopsFor(hits.length, MOST_LOOP_STEPS) };
  return {
    seed,
    order: orderFrom(steps),
    written: [],
    knobs: { ...LINE_START, ...start },
    start,
    most: MOST_LOOP_STEPS,
  };
}

const emptyLine = (seed: number): DrumLine => lineFrom(Array<boolean>(STEPS).fill(false), seed);

/** A new line whose hits are spread as evenly as possible. The knobs, if any, become part of the line. */
function evenLine(
  seed: number,
  index: number,
  { density, shift, loops }: Omit<DrumKnobs, "drop" | "accent"> = ALL_START,
): DrumLine {
  const role = roleOf(index);
  const between = ([low, high]: number[], salt: number) =>
    low + Math.floor(random(seed, index, salt) * (high - low + 1));
  const base = between(role.pulses, 0);
  const steps = Math.round(mix(STEPS, role.shortest, loops));
  const full = density < 0.5 ? mix(1, base, density * 2) : mix(base, role.most, density * 2 - 1);
  const pulses = Math.min(steps, Math.max(1, Math.round(full)));
  const rotation = (between(role.rotation, 1) + Math.round(shift * role.shift)) % steps;
  return lineFrom(euclid(pulses, steps, rotation), seed);
}

/** A line with every hit written out. Density can add to it, and never takes from it. */
function writtenLine(velocities: number[], seed: number): DrumLine {
  const line = emptyLine(seed);
  const most = Math.max(MOST_LOOP_STEPS, velocities.length);
  const start = { density: 0, loops: loopsFor(velocities.length, most) };
  return {
    ...line,
    order: orderFrom([...new Set(velocities.flatMap((velocity, step) => (velocity ? [step % STEPS] : [])))]),
    written: velocities.map((velocity) => velocity || null),
    knobs: { ...LINE_START, ...start },
    start,
    most,
  };
}

/** What a step of a line holds: `written` is null when Density decides it. */
type Cell = { hit: boolean; written: number | null; side: Side };
type LineCells = { cells: Cell[]; drop: number; accent: number };

const stepsOf = (line: DrumLine, index: number, all: DrumKnobs) =>
  Math.max(1, loopOf(line) - Math.round(all.loops * (STEPS - roleOf(index).shortest)));
const shiftOf = (line: DrumLine, index: number, all: DrumKnobs) =>
  Math.round(line.knobs.shift * (STEPS - 1)) + Math.round(all.shift * roleOf(index).shift);

/** How many hits Density gives a line. */
function countOf({ knobs }: DrumLine, index: number, all: DrumKnobs, steps: number): number {
  const own = Math.round(knobs.density * steps);
  const { most } = roleOf(index);
  const busiest = Math.max(own, Math.round((most * steps) / STEPS));
  const count =
    all.density < 0.5 ? mix(Math.min(1, own), own, all.density * 2) : mix(own, busiest, all.density * 2 - 1);
  return Math.round(count);
}

function cellsOf(line: DrumLine, index: number, all: DrumKnobs, side: Side): Cell[] {
  const steps = stepsOf(line, index, all);
  const shift = shiftOf(line, index, all);
  const bars = Array.from({ length: Math.ceil(steps / STEPS) }, (_, bar) => bar * STEPS);
  const order = line.order.flatMap((step) => bars.map((bar) => bar + step)).filter((step) => step < steps);
  const filled = new Set(order.slice(0, countOf(line, index, all, steps)));
  return Array.from({ length: steps }, (_, step) => {
    const at = mod(step - shift, steps);
    const written = line.written[at] ?? null;
    return { hit: written === null ? filled.has(at) : written > 0, written, side };
  });
}

const loudness = ({ hit, written }: Cell) => (hit ? (written ?? HIT) : 0);
/** The beat you hear most of, which is the one the knobs change. */
const sideAt = (morph: number): Side => (morph < 0.5 ? 0 : 1);

/**
 * Every line as it plays. Morph turns beat A into beat B one step at a time, from
 * the weakest steps to the strongest, over all the lines together.
 */
function linesAt([a, b]: Beats, all: DrumKnobs, morph: number): LineCells[] {
  const near = sideAt(morph);
  const both = a.map((line, i) => [cellsOf(line, i, all, 0), cellsOf(b[i], i, all, 1)]);
  const lines = both.map((sides, i) => ({
    cells: [...sides[near]],
    drop: either(all.drop, mix(a[i].knobs.drop, b[i].knobs.drop, morph)),
    accent: clamp(all.accent + mix(a[i].knobs.accent, b[i].knobs.accent, morph) - 0.5),
  }));
  if (morph === 0 || morph === 1) return lines;
  const changes = differencesOf(both, near);
  const count = Math.round(morph * changes.length);
  // On the way from A the changed steps come from B, and past halfway the unchanged ones still come from A.
  for (const { line, step } of near ? changes.slice(count) : changes.slice(0, count)) {
    const far = both[line][1 - near];
    lines[line].cells[step] = far[step % far.length];
  }
  return lines;
}

function differencesOf(both: Cell[][][], near: Side) {
  return both
    .flatMap((sides, line) => {
      const far = sides[1 - near];
      return sides[near].flatMap((cell, step) =>
        loudness(cell) === loudness(far[step % far.length]) ? [] : [{ line, step }],
      );
    })
    .sort((x, y) => strengthOf(x.step) - strengthOf(y.step) || x.step - y.step || x.line - y.line);
}

/**
 * The velocity a line plays at a step counted from the start of the song, or 0 for
 * silence. `from` is the step its loop last started over on.
 */
function drumVelocityAt(beats: Beats, lines: LineCells[], line: number, step: number, from = 0): number {
  const { cells, drop, accent } = lines[line];
  const { hit, written, side } = cells[(step - from) % cells.length];
  if (!hit) return 0;
  if (written !== null) return writtenVelocity(written, { drop, accent }, line, step, 2);
  const { seed } = beats[side][line];
  if (random(seed, line, step, 2) < drop * roleOf(line).drop) return 0;
  const beat = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.45 : 0.15;
  return Math.round(mix(HIT, 40 + (beat * 0.7 + random(seed, line, step, 3) * 0.3) * 87, accent));
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** Two chances of the same thing together. */
const either = (a: number, b: number) => 1 - (1 - a) * (1 - b);
