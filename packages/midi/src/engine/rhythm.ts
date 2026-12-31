/** The rhythm math every instrument shares. Pure functions: the same input always gives the same notes. */
export const STEPS = 16;
export const TICKS_PER_STEP = 6;

/** Spreads `pulses` hits as evenly as possible over `steps`, starting on a hit, then moves them later by `rotation`. */
export function euclid(pulses: number, steps: number, rotation = 0): boolean[] {
  return Array.from({ length: steps }, (_, step) => {
    const index = (((step - rotation) % steps) + steps) % steps;
    return (index * pulses) % steps < pulses;
  });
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
  { drop, accent }: { drop: number; accent: number },
  ...keys: number[]
): number {
  if (!written || random(...keys) < drop * (1 - (written / 127) * LOUD_STAYS)) return 0;
  return Math.max(1, Math.min(127, Math.round(EVEN_VELOCITY + (written - EVEN_VELOCITY) * accent * 2)));
}
