/**
 * The knobs that move a whole loop of chords while it plays. They lie on top of
 * the loop as written and never change it. Pure functions: the same step always
 * plays the same, so a take records what you heard.
 */
import { type LoopChord, sum, VOICES, withNotes } from "./chords.ts";
import { colors, revoice, shades, spreads, turnTo } from "./chordTools.ts";
import { STEPS } from "./rhythm.ts";

export type PlayKnobId =
  | "hits"
  | "cycle"
  | "even"
  | "shift"
  | "change"
  | "apart"
  | "ring"
  | "echo"
  | "push"
  | "strum"
  | "color"
  | "spread"
  | "linger"
  | "register"
  | "shade"
  | "drift"
  | "voices";
/** Every knob runs from 0 to 1. */
export type PlayKnobs = Record<PlayKnobId, number>;

/** With every knob here the loop plays as written. */
export const PLAY_START: PlayKnobs = {
  hits: 0,
  cycle: 14 / 30,
  even: 0.5,
  shift: 0,
  change: 0,
  apart: 0,
  ring: 1,
  echo: 0,
  push: 0.5,
  strum: 0,
  color: 0.5,
  spread: 0.5,
  linger: 0,
  register: 0.5,
  shade: 0.5,
  drift: 0,
  voices: 1,
};

/** The most Push moves the chords, in 16ths. */
const MOST_PUSH = 8;
const MOST_TURNS = 4;
/** How many 16ths each voice lingers for, bass first, with Linger all the way up. The top voice leads. */
const LINGER = [0, 2, 6, 4, 0];
/** The voices in the order Voices leaves them out. */
const THINNED = [1, 2];
/** Each voice drifts at its own speed, in turns per bar. */
const DRIFT_SPEEDS = [0.11, 0.17, 0.23, 0.13, 0.19];

/** How many 16ths early the chords change, or late when it is below 0. */
export const pushOf = ({ push }: PlayKnobs) => Math.round((push - 0.5) * 2 * MOST_PUSH);

/** How many steps a knob that starts in the middle is turned, down or up. */
export const turnsOf = (value: number) => Math.round((value - 0.5) * 2 * MOST_TURNS);
export const voiceCount = ({ voices }: PlayKnobs) => 2 + Math.round(voices * 2);
/** Whether a voice is left out. */
export const isThinned = (voice: number, knobs: PlayKnobs) =>
  THINNED.slice(0, VOICES - 1 - voiceCount(knobs)).includes(voice);

/** The loop with Shade, Color, Spread, Register and Linger on top. `home` is the note Shade is counted from. */
export function performLoop(loop: LoopChord[], knobs: PlayKnobs, home: number): LoopChord[] {
  const turns = {
    shade: turnsOf(knobs.shade),
    color: turnsOf(knobs.color),
    spread: turnsOf(knobs.spread),
    register: turnsOf(knobs.register),
  };
  return loop.map((written) => {
    let chord = { ...written };
    const put = (notes: number[]) => (chord = withNotes(chord, notes));
    if (turns.shade) put(turnTo(shades(chord, home), chord.notes, turns.shade));
    if (turns.color) put(turnTo(colors(chord), chord.notes, turns.color));
    if (turns.spread) put(turnTo(spreads(chord), chord.notes, turns.spread));
    if (turns.register) put(revoice(chord, turns.register));
    if (knobs.linger) {
      const most = chord.length / 2;
      chord.linger = LINGER.map((late, i) =>
        Math.max(written.linger?.[i] ?? 0, Math.min(most, Math.round(late * knobs.linger))),
      );
    }
    return chord;
  });
}

/** The knobs whose result Keep can write into the loop. The others are about time, and stay as they are. */
const KEPT: PlayKnobId[] = ["shade", "color", "spread", "register"];
/** Whether Keep would change anything. */
export const canKeep = (knobs: PlayKnobs) => KEPT.some((id) => turnsOf(knobs[id]) !== 0);
/** The loop with what is heard written into it, and the knobs that made it, back at their start. */
export const keepHeard = (loop: LoopChord[], knobs: PlayKnobs, home: number) => ({
  loop: performLoop(loop, { ...knobs, linger: 0 }, home),
  knobs: keptKnobs(PLAY_START),
});
/** Only the knobs that Keep puts back. */
export const keptKnobs = (knobs: PlayKnobs): Partial<PlayKnobs> =>
  Object.fromEntries(KEPT.map((id) => [id, knobs[id]]));

/** How far a voice is out of tune at a step, in semitones. */
export function driftAt(voice: number, step: number, { drift }: PlayKnobs): number {
  const turn = (step / STEPS) * DRIFT_SPEEDS[voice % DRIFT_SPEEDS.length] * 2 * Math.PI;
  return drift * 0.35 * (Math.sin(turn + voice * 2) * 0.7 + Math.sin(turn * 2.7 + voice) * 0.3);
}

export const loopSteps = (loop: LoopChord[]) => sum(loop.map(({ length }) => length));
