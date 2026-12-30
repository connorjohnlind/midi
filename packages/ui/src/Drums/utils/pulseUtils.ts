import { PULSE_LEAD_MS } from "../CONSTANTS.ts";

/** The cycles a row's steps pulse in: from the first one, up to but not including the last. */
export type PulseWindow = Readonly<{ from: number; until: number }>;

/** The first cycle a mute change is heard in, given when it applies and when cycle 0 is heard. */
export const getMuteCycle = (applyTime: number, cycleStart: number, durationMs: number, loop: boolean): number =>
  loop ? Math.max(0, Math.round((applyTime - cycleStart) / durationMs)) : 0;

/** Muting ends a row's pulses at `cycle`. Unmuting brings them back there, or keeps them if they never ended. */
export const changePulseWindow = (
  current: PulseWindow | undefined,
  muted: boolean,
  cycle: number,
  lastCycle: number,
): PulseWindow | undefined => {
  if (muted) return current && { from: current.from, until: Math.min(current.until, cycle) };
  return { from: current && current.until >= cycle ? current.from : cycle, until: lastCycle };
};

/** When a step's pulse starts, on the clock of `performance.now()`, so that it peaks as the hit is heard. */
export const getPulseStart = (cycleStart: number, hitTime: number, durationMs: number, from: number): number =>
  cycleStart + hitTime * 1000 + from * durationMs - PULSE_LEAD_MS;
