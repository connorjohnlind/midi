/**
 * The knobs that move a whole loop of chords while it plays. They lie on top of
 * the loop as written and never change it. Pure functions: the same step always
 * plays the same, so a take records what you heard.
 */
import { doors, type LoopChord, mod, sum, VOICES } from "./chords.ts";
import { colors, revoice, shades, spreads, turnTo } from "./chordTools.ts";
import { euclid, mix, random, STEPS } from "./rhythm.ts";

export type PlayKnobId =
  | "density"
  | "shift"
  | "pace"
  | "drop"
  | "swing"
  | "accent"
  | "gate"
  | "strum"
  | "color"
  | "spread"
  | "linger"
  | "register"
  | "mutate"
  | "shade"
  | "drift"
  | "voices";
/** Every knob runs from 0 to 1. */
export type PlayKnobs = Record<PlayKnobId, number>;

/** With every knob here the loop plays as written. */
export const PLAY_START: PlayKnobs = {
  density: 0,
  shift: 0,
  pace: 0.5,
  drop: 0,
  swing: 0,
  accent: 0.5,
  gate: 1,
  strum: 0,
  color: 0.5,
  spread: 0.5,
  linger: 0,
  register: 0.5,
  mutate: 0,
  shade: 0.5,
  drift: 0,
  voices: 1,
};

const PACES = [0.5, 1, 2];
const MOST_TURNS = 4;
/** How many 16ths each voice lingers for, bass first, with Linger all the way up. The top voice leads. */
const LINGER = [0, 2, 6, 4, 0];
/** The voices in the order Voices leaves them out. */
const THINNED = [1, 2];
const WRITTEN_VELOCITY = 100;
/** Each voice drifts at its own speed, in turns per bar. */
const DRIFT_SPEEDS = [0.11, 0.17, 0.23, 0.13, 0.19];

export const paceOf = ({ pace }: PlayKnobs) => PACES[Math.round(pace * (PACES.length - 1))];
export const pulsesOf = ({ density }: PlayKnobs) => Math.round(density * STEPS);
export const pushOf = ({ shift }: PlayKnobs) => Math.round(shift * (STEPS - 1));
/** How many steps a knob that starts in the middle is turned, down or up. */
export const turnsOf = (value: number) => Math.round((value - 0.5) * 2 * MOST_TURNS);
export const voiceCount = ({ voices }: PlayKnobs) => 2 + Math.round(voices * 2);
/** Whether a voice is left out. */
export const isThinned = (voice: number, knobs: PlayKnobs) =>
  THINNED.slice(0, VOICES - 1 - voiceCount(knobs)).includes(voice);

/** The loop with Pace, Shade, Color, Spread, Register and Linger on top. `home` is the note Shade is counted from. */
export function performLoop(loop: LoopChord[], knobs: PlayKnobs, home: number): LoopChord[] {
  const pace = paceOf(knobs);
  const turns = {
    shade: turnsOf(knobs.shade),
    color: turnsOf(knobs.color),
    spread: turnsOf(knobs.spread),
    register: turnsOf(knobs.register),
  };
  return loop.map((written) => {
    const chord = { ...written, length: written.length / pace };
    if (turns.shade) chord.notes = turnTo(shades(chord, home), chord.notes, turns.shade);
    if (turns.color) chord.notes = turnTo(colors(chord), chord.notes, turns.color);
    if (turns.spread) chord.notes = turnTo(spreads(chord), chord.notes, turns.spread);
    if (turns.register) chord.notes = revoice(chord, turns.register);
    if (knobs.linger) {
      const most = chord.length / 2;
      chord.linger = LINGER.map((late, i) =>
        Math.max(written.linger?.[i] ?? 0, Math.min(most, Math.round(late * knobs.linger))),
      );
    }
    return chord;
  });
}

/** Now and then goes through a door instead of playing one of the chords. `round` counts how often the loop has played. */
export function mutateLoop(loop: LoopChord[], { mutate }: PlayKnobs, round: number): LoopChord[] {
  if (loop.length < 2 || random(round, 21) >= mutate) return loop;
  const index = 1 + Math.floor(random(round, 22) * (loop.length - 1));
  const found = doors(loop[index - 1], loop[index], loop[(index + 1) % loop.length]);
  if (!found.length) return loop;
  return loop.with(index, { ...loop[index], notes: found[Math.floor(random(round, 23) * found.length)].notes });
}

/**
 * How hard the chord is struck at a step, from 1 to 127, or 0 when it isn't.
 * `start` is where the chord starts and `round` where the loop does.
 */
export function strikeAt(step: number, start: number, round: number, knobs: PlayKnobs): number {
  const isFirst = step === start;
  const pulses = pulsesOf(knobs);
  if (!isFirst && !(pulses && euclid(pulses, STEPS, pushOf(knobs))[mod(step, STEPS)])) return 0;
  // A chord's own strike drops out less often than the ones between.
  if (random(step - round, 24) < knobs.drop * (isFirst ? 0.5 : 0.9)) return 0;
  if (isFirst) return WRITTEN_VELOCITY;
  const beat = step % 4 === 0 ? 0.7 : step % 2 === 0 ? 0.4 : 0.1;
  return Math.round(mix(WRITTEN_VELOCITY, 30 + beat * 70, knobs.accent));
}

/** How far a voice is out of tune at a step, in semitones. */
export function driftAt(voice: number, step: number, { drift }: PlayKnobs): number {
  const turn = (step / STEPS) * DRIFT_SPEEDS[voice] * 2 * Math.PI;
  return drift * 0.35 * (Math.sin(turn + voice * 2) * 0.7 + Math.sin(turn * 2.7 + voice) * 0.3);
}

export const loopSteps = (loop: LoopChord[]) => sum(loop.map(({ length }) => length));
