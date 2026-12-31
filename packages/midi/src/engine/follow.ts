/** Lets one part play with a line of another part, or in the gaps it leaves. */
import { random } from "./rhythm.ts";

export type Follow = {
  /** Together with the line's hits, or shortly after them where the line is silent. */
  how: "with" | "gaps";
  /** How many of them it takes up, from 0 to 1. */
  amount: number;
};

const LOUDEST = 127;
/** How many steps after a hit an answer comes. */
const ANSWERS = [2, 3, 5];
const DRAW = 83;

/** How hard the part plays on a step because of the line it follows, or 0. The same hits always get the same answer. */
export function followedAt(step: number, velocityAt: (step: number) => number, { how, amount }: Follow): number {
  if (step < 0 || !amount) return 0;
  const own = velocityAt(step);
  // The line's loudest hits are taken up first.
  if (how === "with") return own && own >= (1 - amount) * LOUDEST ? own : 0;
  if (own) return 0;
  for (const after of ANSWERS) {
    const cue = step >= after ? velocityAt(step - after) : 0;
    // A line that has played again since then has already been answered later.
    if (!cue || ANSWERS.some((sooner) => sooner < after && velocityAt(step - sooner))) continue;
    const place = random(DRAW, (step - after) % 16);
    if (place < amount && ANSWERS[Math.floor(random(DRAW, (step - after) % 16, 1) * ANSWERS.length)] === after)
      return Math.round(cue * 0.8);
  }
  return 0;
}
