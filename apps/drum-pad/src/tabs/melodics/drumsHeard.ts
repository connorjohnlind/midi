/** What the melodies hear of the drums: every hit that sounds, muted lines aside. */
import { hitsAt, STEPS } from "@connorjohnlind/midi";
import { barOf } from "../../journey.ts";
import { drums } from "../drums/drums.ts";
import { living } from "../drums/living/state.ts";

/** Kick and snare, the first two lines. */
const MAIN_LINES = 2;
/** Softer hits are ghosts, which nothing leans on. */
const LEAST_HEARD = 60;
/** The hits of a full bar. */
const BUSIEST = 40;

/** What each line that isn't muted plays on a step of the song, or null. */
function hitsNow(step: number) {
  const { beat, first } = living.get();
  const at = (first + barOf(step)) * STEPS + (step % STEPS);
  return drums.get().muted.map((isMuted, line) => (isMuted ? null : hitsAt(beat, line, at)));
}

/** Whether a kick or a snare lands on a step. */
export const drumHitAt = (step: number) =>
  hitsNow(step)
    .slice(0, MAIN_LINES)
    .some((hit) => (hit?.velocity ?? 0) >= LEAST_HEARD);

/** How full a bar of the drums is, from 0 to 1. */
export const drumsBusyAt = (bar: number) => {
  const hits = Array.from({ length: STEPS }, (_, i) => hitsNow(bar * STEPS + i)).flat();
  return Math.min(1, hits.filter(Boolean).length / BUSIEST);
};
