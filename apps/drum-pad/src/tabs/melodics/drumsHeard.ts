/** What the melodies hear of the drums: their own pattern, muted lines aside. */
import { drumVelocityAt, STEPS } from "@connorjohnlind/midi";
import { drums, linesNow, originAt } from "../drums/drums.ts";
import { roleFor } from "../drums/pattern.ts";

/** Kick and backbeat, the first two of `roleFor`. */
const LAST_MAIN = 1;
/** Softer hits are ghosts, which nothing leans on. */
const LEAST_HEARD = 60;
/** The hits of a full bar. */
const BUSIEST = 40;

/** How hard each line that isn't muted plays at a step. */
const velocitiesAt = (step: number) => {
  const { parts, beats } = drums.get();
  const lines = linesNow();
  return parts.flatMap(({ name, muted }, i) =>
    muted
      ? []
      : [{ isMain: roleFor(name, i) <= LAST_MAIN, velocity: drumVelocityAt(beats, lines, i, step, originAt(step)) }],
  );
};

/** Whether a kick or a snare lands on a step. */
export const drumHitAt = (step: number) =>
  velocitiesAt(step).some(({ isMain, velocity }) => isMain && velocity >= LEAST_HEARD);

/** How full a bar of the drums is, from 0 to 1. */
export const drumsBusyAt = (bar: number) =>
  Math.min(
    1,
    Array.from(
      { length: STEPS },
      (_, i) => velocitiesAt(bar * STEPS + i).filter(({ velocity }) => velocity).length,
    ).reduce((sum, count) => sum + count, 0) / BUSIEST,
  );
