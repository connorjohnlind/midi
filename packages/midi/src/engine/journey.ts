import { doors, identify, type LoopChord, mod, sum } from "./chords.ts";
import { basses, colors } from "./chordTools.ts";
import { random, STEPS } from "./rhythm.ts";

/** How many bars a road can have. A longer one than 8 takes more than one pattern of a box. */
export const ROAD_BARS = [4, 8, 16, 32];

/** The curve of a road: none, from here to there, there and back, up and down by turns, or only at the end. */
export type JourneyShape = "stay" | "leave" | "return" | "wander" | "turn";

export type Journey = {
  shape: JourneyShape;
  /** How many bars it takes. Then it starts over. */
  bars: number;
  /** How different the place it leads to is, from 0, where every bar is home, to 1. */
  distance: number;
  /** Picks which of the many places it leads to. */
  seed: number;
};

/** Keeps the draws for a road apart from the ones other parts make with the same seed. */
const ROAD = 71;
const PLACE = 72;
/** Where on the way back there and back turns. The peak comes late, so the way home is short. */
const TURN = 5 / 8;

/** How far along each curve is at a bar. `done` runs from 0 in the first bar to 1 in the last. */
const SHAPES: Record<JourneyShape, (done: number, bar: number, journey: Journey) => number> = {
  stay: () => 0,
  leave: (done) => done,
  return: (_, bar, { bars }) => (bar / bars <= TURN ? bar / bars / TURN : (1 - bar / bars) / (1 - TURN)),
  wander: (_, bar, { seed }) => (bar ? 0.2 + 0.8 * random(seed, ROAD, bar) : 0),
  turn: (_, bar, { bars }) => (bar >= bars - Math.max(1, bars / 8) ? 1 : 0),
};

/** Whether a road leads anywhere. */
export const isAway = ({ shape, distance }: Journey) => shape !== "stay" && distance > 0;

/** How far a bar of the song is from home, from 0 to 1. The first bar is always home. */
export function strayAt(journey: Journey, bar: number) {
  const at = mod(bar, journey.bars);
  return journey.distance * SHAPES[journey.shape](at / (journey.bars - 1), at, journey);
}

/** How far a chord goes before each deeper kind of change. */
const DEEPER = [0.1, 0.4, 0.8];
/** How much sooner or later than the others a chord changes, so they don't all change at once. */
const APART = 0.2;

/**
 * The loop as it is on one time round. Every chord has one other place it is on its way to, so the loop turns
 * into another loop, one chord at a time. First it takes a cloudier color, then it stands on another bass, and
 * at the far end another chord takes its place. Pinned notes stay.
 */
export function strayLoop(loop: LoopChord[], journey: Journey, startStep: number): LoopChord[] {
  if (!isAway(journey)) return loop;
  return loop.map((chord, i) => {
    const bar = Math.floor((startStep + sum(loop.slice(0, i).map(({ length }) => length))) / STEPS);
    const draw = (kind: number) => random(journey.seed, PLACE, i, kind);
    const early = (draw(0) - 0.5) * APART;
    const stray = strayAt(journey, bar);
    const depth = stray ? DEEPER.filter((least) => stray >= least + early).length : 0;
    if (!depth) return chord;
    const before = loop[(i - 1 + loop.length) % loop.length];
    const pick = (list: number[][], from: LoopChord, kind: number) => ({
      ...from,
      notes: list[Math.floor(draw(kind) * list.length)] ?? from.notes,
    });
    if (depth === 3) return pick(others(chord, loop[(i + 1) % loop.length]), chord, 3);
    const colored = pick(cloudier(chord), chord, 1);
    return depth === 1 ? colored : pick(otherBasses(colored, before), colored, 2);
  });
}

/** The next two colors with more notes. An augmented fifth pulls too hard for a small change. */
function cloudier(chord: LoopChord): number[][] {
  const { list, at } = colors(chord);
  return list
    .slice(at + 1)
    .filter((notes) => !identify(notes).type?.id.includes("♯5"))
    .slice(0, 2);
}

/** The root is what the ear expects, so another note of the chord, or the bass of the chord before, takes its place. */
const otherBasses = (chord: LoopChord, before: LoopChord) =>
  basses(chord, before)
    .filter(({ kind }) => kind !== "Root" && kind !== "Step")
    .map(({ notes }) => notes);

/** Doors out of the chord itself, so the new one still has something to do with it. */
const others = (chord: LoopChord, after: LoopChord) =>
  doors(chord, chord, after)
    .filter(({ name }) => name !== "Fifth" && name !== "Flip")
    .map(({ notes }) => notes);
