/**
 * The knobs that move a whole loop of chords while it plays. They lie on top of
 * the loop as written and never change it. Pure functions: the same step always
 * plays the same, so a take records what you heard.
 */
import { doors, fitLoop, type LoopChord, mod, sum, VOICES } from "./chords.ts";
import { colors, revoice, shades, spreads, turnTo } from "./chordTools.ts";
import { mix, random, STEPS } from "./rhythm.ts";

export type PlayKnobId =
  | "hits"
  | "start"
  | "span"
  | "push"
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
  | "voices"
  | "leash";
/** Every knob runs from 0 to 1. */
export type PlayKnobs = Record<PlayKnobId, number> & {
  /** The hits put in or taken out by hand, as steps counted from Start. */
  taps?: number[];
  /** Whether a chord is also struck as it starts, between the hits. */
  onChange?: boolean;
  /** How hard to strike on a step of the song because of the line the chords follow, or 0. */
  followed?: (step: number) => number;
};

/** With every knob here the loop plays as written. */
export const PLAY_START: PlayKnobs = {
  hits: 0,
  start: 0,
  span: 14 / 30,
  push: 0.5,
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
  leash: 1,
};

const PACES = [0.5, 1, 2];
const SPANS = [2, 32];
export const MOST_HITS = 16;
/** The most Push moves the chords, in 16ths. */
const MOST_PUSH = 8;
const MOST_TURNS = 4;
/** How many 16ths each voice lingers for, bass first, with Linger all the way up. The top voice leads. */
const LINGER = [0, 2, 6, 4, 0];
/** The voices in the order Voices leaves them out. */
const THINNED = [1, 2];
const WRITTEN_VELOCITY = 100;
/** Each voice drifts at its own speed, in turns per bar. */
const DRIFT_SPEEDS = [0.11, 0.17, 0.23, 0.13, 0.19];

export const paceOf = ({ pace }: PlayKnobs) => PACES[Math.round(pace * (PACES.length - 1))];
/** How many steps the row of hits has before it starts over. */
export const spanOf = ({ span }: PlayKnobs) => Math.round(mix(SPANS[0], SPANS[1], span));
/** The step the row starts on. */
export const startOf = (knobs: PlayKnobs) => Math.round(knobs.start * (spanOf(knobs) - 1));
/** How many 16ths early the chords change, or late when it is below 0. */
export const pushOf = ({ push }: PlayKnobs) => Math.round((push - 0.5) * 2 * MOST_PUSH);

/**
 * Whether the row has a hit at a step of the song. Hits are spread as evenly as
 * they fit, then moved later by Start. A tapped step is the other way round.
 */
export function isHit(step: number, knobs: PlayKnobs): boolean {
  const span = spanOf(knobs);
  const place = mod(step - startOf(knobs), span);
  const pulses = Math.min(span, Math.round(knobs.hits * MOST_HITS));
  return (place * pulses) % span < pulses !== Boolean(knobs.taps?.includes(place));
}
/** The steps of the row that have a hit. */
export const hitSteps = (knobs: PlayKnobs) =>
  Array.from({ length: spanOf(knobs) }, (_, step) => step).filter((step) => isHit(step, knobs));
/** Whether the row has any hits. Without them, each chord is struck once, as it starts. */
export const hasHits = (knobs: PlayKnobs) => (knobs.hits > 0 || !!knobs.taps?.length) && hitSteps(knobs).length > 0;
/** Whether a chord that is due waits for the next hit. */
export const waitsForHit = (knobs: PlayKnobs) => !knobs.onChange && hasHits(knobs);
/** The steps from each hit to the next, such as 3, 3, 4, 3, 3. */
export function hitGaps(knobs: PlayKnobs): number[] {
  const steps = hitSteps(knobs);
  return steps.map((step, i) => (steps[i + 1] ?? steps[0] + spanOf(knobs)) - step);
}
/** Puts a hit on a step of the row, or takes it out. */
export function tapHit(step: number, knobs: PlayKnobs): PlayKnobs {
  const place = mod(step - startOf(knobs), spanOf(knobs));
  const taps = knobs.taps ?? [];
  return { ...knobs, taps: taps.includes(place) ? taps.filter((each) => each !== place) : [...taps, place] };
}
/** How many steps a knob that starts in the middle is turned, down or up. */
export const turnsOf = (value: number) => Math.round((value - 0.5) * 2 * MOST_TURNS);
export const voiceCount = ({ voices }: PlayKnobs) => 2 + Math.round(voices * 2);
/** Whether a voice is left out. */
export const isThinned = (voice: number, knobs: PlayKnobs) =>
  THINNED.slice(0, VOICES - 1 - voiceCount(knobs)).includes(voice);

/** The loop with Pace, Shade, Color, Spread, Register and Linger on top. `home` is the note Shade is counted from. */
export function performLoop(loop: LoopChord[], knobs: PlayKnobs, home: number): LoopChord[] {
  const pace = paceOf(knobs);
  let end = 0;
  const turns = {
    shade: turnsOf(knobs.shade),
    color: turnsOf(knobs.color),
    spread: turnsOf(knobs.spread),
    register: turnsOf(knobs.register),
  };
  return loop.map((written) => {
    // Rounded where it starts and ends, so an odd length at double speed doesn't add up to a drift.
    const start = end;
    end += written.length / pace;
    const chord = { ...written, length: Math.round(end) - Math.round(start) };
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

/** The knobs whose result Keep can write into the loop. The others are about time, and stay as they are. */
const KEPT: PlayKnobId[] = ["shade", "color", "spread", "register", "mutate"];
/** Whether Keep would change anything. */
export const canKeep = (knobs: PlayKnobs) =>
  KEPT.some((id) => (id === "mutate" ? knobs.mutate > 0 : turnsOf(knobs[id]) !== 0));
/** The loop with what is heard in a round written into it, and the knobs that made it, back at their start. */
export function keepHeard(loop: LoopChord[], bars: number, knobs: PlayKnobs, home: number, round: number) {
  const whole = performLoop(loop, { ...knobs, pace: PLAY_START.pace, linger: 0 }, home);
  const played = mutateLoop(fitLoop(whole, bars), knobs, round);
  return {
    loop: whole.map((chord, i) => ({ ...chord, notes: played[i]?.notes ?? chord.notes })),
    knobs: keptKnobs(PLAY_START),
  };
}
/** Only the knobs that Keep puts back. */
export const keptKnobs = (knobs: PlayKnobs): Partial<PlayKnobs> =>
  Object.fromEntries(KEPT.map((id) => [id, knobs[id]]));

/**
 * How hard the chord is struck at a step, from 1 to 127, or 0 when it isn't.
 * `start` is where the chord starts and `round` where the loop does. Hits in the
 * row strike whichever chord is due.
 */
export function strikeAt(step: number, start: number, round: number, knobs: PlayKnobs): number {
  const isFirst = step === start;
  const isStruck = (isFirst && !waitsForHit(knobs)) || (hasHits(knobs) && isHit(step, knobs));
  const followed = isFirst ? 0 : (knobs.followed?.(step) ?? 0);
  if (!isStruck) return followed;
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
