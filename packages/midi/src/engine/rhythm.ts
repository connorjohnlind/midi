/** Euclidean patterns shaped by macros. Pure functions: the same input always gives the same notes. */
export const STEPS = 16;
export const TICKS_PER_STEP = 6;

export type MacroId = "density" | "shift" | "polymeter" | "drop" | "swing" | "accent";
export type Macros = Record<MacroId, number>;

/** One line of a drum pattern. */
export type DrumLane = { pulses: number; steps: number; rotation: number; hits: boolean[] };

/** Each macro runs from 0 to 1; `start` is its value before anyone touches it. */
export const MACROS: { id: MacroId; label: string; start: number }[] = [
  { id: "density", label: "Density", start: 0.5 },
  { id: "shift", label: "Shift", start: 0 },
  { id: "polymeter", label: "Polymeter", start: 0 },
  { id: "drop", label: "Drop", start: 0 },
  { id: "swing", label: "Swing", start: 0 },
  { id: "accent", label: "Accent", start: 0.5 },
];

/** Each lane's part: how many hits it starts with, how full it can get, and how far the macros move it. */
const LANES = [
  { pulses: [3, 5], most: 9, rotation: [0, 0], shift: 0, shortest: 16, drop: 0.25 },
  { pulses: [1, 3], most: 7, rotation: [4, 4], shift: 4, shortest: 15, drop: 0.5 },
  { pulses: [5, 9], most: 16, rotation: [0, 3], shift: 7, shortest: 13, drop: 0.7 },
  { pulses: [2, 6], most: 11, rotation: [1, 7], shift: 11, shortest: 11, drop: 0.8 },
];
export const LANE_COUNT = LANES.length;

/** Spreads `pulses` hits as evenly as possible over `steps`, starting on a hit, then moves them later by `rotation`. */
export function euclid(pulses: number, steps: number, rotation = 0): boolean[] {
  return Array.from({ length: steps }, (_, step) => {
    const index = (((step - rotation) % steps) + steps) % steps;
    return (index * pulses) % steps < pulses;
  });
}

/** Turns a seed and the macros into one `{ pulses, steps, rotation, hits }` per lane. */
export function buildLanes(seed: number, macros: Macros): DrumLane[] {
  return LANES.map((lane, i) => {
    const between = ([low, high]: number[], salt: number) => low + Math.floor(random(seed, i, salt) * (high - low + 1));
    const base = between(lane.pulses, 0);
    const steps = Math.round(mix(STEPS, lane.shortest, macros.polymeter));
    const full = macros.density < 0.5 ? mix(1, base, macros.density * 2) : mix(base, lane.most, macros.density * 2 - 1);
    const pulses = Math.min(steps, Math.max(1, Math.round(full)));
    const rotation = (between(lane.rotation, 1) + Math.round(macros.shift * lane.shift)) % steps;
    return { pulses, steps, rotation, hits: euclid(pulses, steps, rotation) };
  });
}

/** The velocity a lane plays at a step counted from the start of the song, or 0 for silence. */
export function velocityAt(lanes: DrumLane[], laneIndex: number, step: number, seed: number, macros: Macros): number {
  const { hits, steps } = lanes[laneIndex];
  if (!hits[step % steps]) return 0;
  if (random(seed, laneIndex, step, 2) < macros.drop * LANES[laneIndex].drop) return 0;
  const beat = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.45 : 0.15;
  const weight = beat * 0.7 + random(seed, laneIndex, step, 3) * 0.3;
  return Math.round(mix(100, 40 + weight * 87, macros.accent));
}

/** Where a step falls in clock ticks. Swing delays every second step, up to a triplet feel. */
export function tickOf(step: number, swing: number): number {
  return step * TICKS_PER_STEP + (step % 2 ? swing * 2 : 0);
}

/** A point between two numbers. */
export function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** A repeatable random number from 0 up to 1 for a list of whole numbers. */
export function random(...keys: number[]): number {
  let hash = 0x9e3779b9;
  for (const key of keys) {
    hash = Math.imul(hash ^ key, 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    hash ^= hash >>> 16;
  }
  return (hash >>> 0) / 2 ** 32;
}

const EVEN_VELOCITY = 100;
/** How much less often the loudest notes drop out. */
const LOUD_STAYS = 0.75;

/**
 * The velocity a written note plays with, or 0 when Drop skips it. With Drop at 0
 * and Accent at 0.5 it is the written one. `keys` tell one note from another.
 */
export function writtenVelocity(
  written: number,
  { drop, accent }: Pick<Macros, "drop" | "accent">,
  ...keys: number[]
): number {
  if (!written || random(...keys) < drop * (1 - (written / 127) * LOUD_STAYS)) return 0;
  return Math.max(1, Math.min(127, Math.round(EVEN_VELOCITY + (written - EVEN_VELOCITY) * accent * 2)));
}
