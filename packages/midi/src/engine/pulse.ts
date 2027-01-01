/**
 * A rhythm for the voices of a chord, made by rules. The voices can play it together or each in a loop of its
 * own, so that a chord turns into a moving cloud. The same settings always give the same bars.
 */
import { VOICES } from "./chords.ts";
import type { PlayKnobs } from "./chordMotion.ts";
import { followedAt, type Follow } from "./follow.ts";
import { mix, random, STEPS } from "./rhythm.ts";

/** Everything about the rhythm that isn't a knob. */
export type Pulse = {
  /** Picks which of the many rhythms plays. */
  seed: number;
  /** Steps of the bar that are always struck, or never, whatever else is set. */
  hand: Record<number, boolean>;
  how: Follow["how"];
  /** How loud the line it listens to plays at a step. Without one the rhythm is its own. */
  heard?: (step: number) => number;
};

const CYCLES = [2, 32];
export const MOST_HITS = 16;
/** How many steps shorter each voice's loop is than the bass, with Apart all the way up. */
const SHORTER = [0, 3, 1, 4, 2];
const LOUD = 100;
const HAND = 90;
/** Echoes come three steps apart, which leans against the beat. */
const ECHO_STEPS = 3;
const MOST_ECHOES = 5;
const ECHO_KEEPS = 0.62;
/** Every fourth time round nothing is changed, so the ear finds the rhythm again. */
const HOME_ROUNDS = 4;
/** Above this, a voice only takes its new note when its own rhythm strikes it. */
const WAITS_FROM = 0.5;
const [PLACE, CHANGE, LEVEL, OWN, SHARE] = [91, 92, 93, 94, 95];

/** How many steps pass before the rhythm starts over. */
export const cycleOf = ({ cycle }: PlayKnobs) => Math.round(mix(CYCLES[0], CYCLES[1], cycle));
/** The knob's place for a number of steps. */
export const cycleKnob = (steps: number) => Math.max(0, Math.min(1, (steps - CYCLES[0]) / (CYCLES[1] - CYCLES[0])));
/** How many steps later the rhythm starts. */
export const shiftOf = (knobs: PlayKnobs) => Math.round(knobs.shift * (cycleOf(knobs) - 1));
export const hitsOf = ({ hits }: PlayKnobs) => Math.round(hits * MOST_HITS);

/** Whether a voice keeps its old note, after the chord has changed, until its own rhythm strikes it. */
export const waits = (voice: number, knobs: PlayKnobs, pulse?: Pulse) =>
  voice > 0 && hitsOf(knobs) > 0 && knobs.apart >= WAITS_FROM && !pulse?.heard;

/** How hard each step of one time round is struck. */
function patternOf(voice: number, round: number, knobs: PlayKnobs, seed: number): number[] {
  const whole = cycleOf(knobs);
  const steps = Math.max(2, whole - Math.round(knobs.apart * SHORTER[voice]));
  const full = Math.min(steps, Math.round((hitsOf(knobs) * steps) / whole));
  const count = Math.max(1, Math.round(voice ? full * (1 - knobs.apart / 2) : full));
  // The voices leave the shared rhythm one by one.
  const who = random(seed, OWN, voice) < knobs.apart ? voice : 0;
  const pattern = Array<number>(steps).fill(0);
  const gap = steps / count;
  for (let i = 0; i < count; i++) {
    const loose = i ? (random(seed, PLACE, who, i) - 0.5) * 2 * (1 - knobs.even) * gap * 0.9 : 0;
    let at = Math.max(0, Math.min(steps - 1, Math.floor(i * gap) + Math.round(loose)));
    const velocity = i ? 50 + Math.round(random(seed, LEVEL, who, i) * 60) : LOUD;
    if (i && round % HOME_ROUNDS && random(seed, CHANGE, voice, round, i) < knobs.change) {
      const kind = random(seed, CHANGE, voice, round, i, 1);
      // It is left out, moves by a step or two, or comes twice.
      if (kind < 0.3) continue;
      if (kind < 0.75)
        at = (at + [1, -1, 2, -2][Math.floor(random(seed, CHANGE, voice, round, i, 2) * 4)] + steps) % steps;
      else pattern[(at + 1) % steps] ||= Math.round(velocity * 0.6);
    }
    pattern[at] = Math.max(pattern[at], velocity);
  }
  return pattern;
}

/** How hard a voice is struck at a step of the song, from 0 to 127, apart from where its chord starts. */
export function createPulse(knobs: PlayKnobs): (step: number, voice: number, pulse?: Pulse) => number {
  const patterns = new Map<string, number[]>();
  const shift = shiftOf(knobs);
  return (step, voice, pulse) => {
    if (step < 0) return 0;
    const byHand = pulse?.hand[step % STEPS];
    if (byHand !== undefined) return byHand ? HAND : 0;
    if (!hitsOf(knobs)) return 0;
    const seed = pulse?.seed ?? 1;
    if (pulse?.heard) {
      const velocity = followedAt(step, pulse.heard, { how: pulse.how, amount: knobs.hits });
      return voice && random(seed, SHARE, step % STEPS, voice) < knobs.apart * 0.7 ? 0 : velocity;
    }
    const at = step - shift;
    if (at < 0) return 0;
    const steps = Math.max(2, cycleOf(knobs) - Math.round(knobs.apart * SHORTER[voice]));
    const round = Math.floor(at / steps);
    const name = `${seed} ${voice} ${round}`;
    const known = patterns.get(name) ?? patternOf(voice, round, knobs, seed);
    if (patterns.size > 40 * VOICES) patterns.clear();
    patterns.set(name, known);
    return known[at % steps];
  };
}

/** How hard an echo of what was struck before sounds at a step, or 0. */
export function echoAt(step: number, struckAt: (step: number) => number, { echo }: PlayKnobs): number {
  let loudest = 0;
  for (let i = 1; i <= Math.round(echo * MOST_ECHOES); i++)
    loudest = Math.max(loudest, Math.round(struckAt(step - i * ECHO_STEPS) * ECHO_KEEPS ** i));
  return loudest >= 12 ? loudest : 0;
}
