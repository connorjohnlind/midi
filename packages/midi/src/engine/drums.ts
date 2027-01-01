/** How loud drum hits are, and how strong each step of a bar is. */
import { STEPS } from "./rhythm.ts";

export const HIT = 100;
export const ACCENT = 127;
export const GHOST = 45;

/** How strong a step of the bar is, from an offbeat 16th at 0 to beat 1 at 1. */
export const strengthOf = (step: number) => {
  const at = step % STEPS;
  return at === 0 ? 1 : at === 8 ? 0.8 : at % 4 === 0 ? 0.6 : at % 2 === 0 ? 0.35 : 0;
};
