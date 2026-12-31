import { doors, identify, type LoopChord, mod, sum } from "./chords.ts";
import { basses, colors } from "./chordTools.ts";
import { random, STEPS } from "./rhythm.ts";

/** A box's pattern holds this many bars of 16ths, so a journey is over when a pattern is. */
export const JOURNEY_BARS = 8;

/** How the bars leave home: out and back, away without a return, up and down by turns, or only at the end. */
export type JourneyShape = "return" | "leave" | "wander" | "turn";

export type Journey = {
  shape: JourneyShape;
  /** How far the farthest bar goes, from 0, where every bar is home, to 1. */
  distance: number;
  /** Picks which of the many roads is taken. */
  seed: number;
};

const LAST = JOURNEY_BARS - 1;
/** Keeps the draws for a road apart from the ones other parts make with the same seed. */
const ROAD = 71;
const PLACE = 72;

const SHAPES: Record<JourneyShape, (bar: number, seed: number) => number> = {
  // The peak comes late, so the way home is short.
  return: (bar) => (bar <= 5 ? bar / 5 : (JOURNEY_BARS - bar) / 3),
  leave: (bar) => bar / LAST,
  wander: (bar, seed) => (bar ? 0.2 + 0.8 * random(seed, ROAD, bar) : 0),
  turn: (bar) => (bar === LAST ? 1 : 0),
};

/** How far a bar of the song is from home, from 0 to 1. The first bar is always home. */
export function strayAt({ shape, distance, seed }: Journey, bar: number) {
  return distance * SHAPES[shape](mod(bar, JOURNEY_BARS), seed);
}

/** How far a chord goes before each deeper kind of change. */
const DEEPER = [0.12, 0.4, 0.7];

/**
 * The loop as it is on one time round. A chord that strays a little takes a cloudier color, further on
 * it stands on another bass, and far away another chord takes its place. Pinned notes stay.
 */
export function strayLoop(loop: LoopChord[], journey: Journey, startStep: number): LoopChord[] {
  const strayed: LoopChord[] = [];
  loop.forEach((chord, i) => {
    const bar = Math.floor((startStep + sum(loop.slice(0, i).map(({ length }) => length))) / STEPS);
    const stray = strayAt(journey, bar);
    const depth = DEEPER.filter((least) => stray >= least).length;
    const place = mod(bar, JOURNEY_BARS);
    const draw = random(journey.seed, PLACE, place, i);
    const before = strayed[i - 1] ?? loop[loop.length - 1];
    strayed.push(depth ? { ...chord, notes: change(chord, before, loop[i + 1] ?? null, depth, draw) } : chord);
  });
  return strayed;
}

function change(chord: LoopChord, before: LoopChord, after: LoopChord | null, depth: number, draw: number): number[] {
  const pick = (list: number[][]) => list[Math.floor(draw * list.length)] ?? chord.notes;
  if (depth === 1) {
    const { list, at } = colors(chord);
    // An augmented fifth pulls too hard for a small change.
    const cloudier = list.slice(at + 1).filter((notes) => !identify(notes).type?.id.includes("♯5"));
    return pick(cloudier.slice(0, 2));
  }
  // The root is what the ear expects, so another note of the chord, or the bass of the chord before, takes its place.
  if (depth === 2) {
    return pick(
      basses(chord, before)
        .filter(({ kind }) => kind !== "Root" && kind !== "Step")
        .map(({ notes }) => notes),
    );
  }
  // Out of the chord itself, so the new one still has something to do with it.
  return pick(
    doors(chord, chord, after)
      .filter(({ name }) => name !== "Fifth" && name !== "Flip")
      .map(({ notes }) => notes),
  );
}
