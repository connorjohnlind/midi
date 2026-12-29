import {
  chordIndexAt,
  driftAt,
  isThinned,
  type LoopChord,
  loopSteps,
  type Notes,
  PLAY_START,
  type Play,
  type PlayKnobs,
  type SoundingNote,
  type StepTime,
  strikeAt,
  TAKE_GAP_TICKS,
  TICKS_PER_STEP,
} from "@connorjohnlind/midi";

const MOST_CHANNEL = 16;
const SHORTEST_STEPS = 0.5;
/** How much later each voice starts than the one below, with Strum all the way up, in 16ths. */
const STRUM_STEPS = 0.5;
/** The pitch bend range most synths start with, in semitones. */
const BEND_RANGE = 2;

export type ChordOutput = {
  /** 1-16, for voices 1 to 4. */
  channel: number;
  bassChannel: number;
  /** Whether each voice has a channel of its own, counted up from `channel`. */
  split: boolean;
  /** Whether a note that stays from one chord to the next is struck again. */
  strikeAgain: boolean;
};

/** What to play at a step. */
export type Performance = ChordOutput & { loop: LoopChord[]; knobs?: PlayKnobs };

export const channelOf = (voice: number, { channel, bassChannel, split }: ChordOutput) =>
  !voice ? bassChannel : split ? ((channel + voice - 2) % MOST_CHANNEL) + 1 : channel;

/** Everything about the chord at a step that both players need. */
function lookAt(step: number, { loop, knobs = PLAY_START, ...output }: Performance) {
  const { index, start, end } = chordIndexAt(loop, step);
  const total = loopSteps(loop);
  const round = step - (((step % total) + total) % total);
  const strike = (at: number) => strikeAt(at, start, round, knobs);
  const before = loop[(index - 1 + loop.length) % loop.length];
  const { notes, linger = [], length } = loop[index];
  const velocity = strike(step);
  let struck = velocity;
  for (let at = step - 1; !struck && at >= start; at--) struck = strike(at);
  let next = step + 1;
  while (next < end && !strike(next)) next++;
  return {
    start,
    end,
    knobs,
    velocity,
    /** The velocity of the last strike, or 0 if the chord is silent so far. */
    struck,
    voices: notes.flatMap((note, voice) => {
      if (isThinned(voice, knobs)) return [];
      const late = before.notes[voice] === note ? 0 : Math.min(linger[voice] ?? 0, length - 1);
      return [
        {
          voice,
          note: step < start + late ? before.notes[voice] : note,
          channel: channelOf(voice, output),
          isLate: step < start + late,
          arrives: late > 0 && step === start + late,
          delay: voice * knobs.strum * STRUM_STEPS,
        },
      ];
    }),
    /** Where a note struck now ends, in 16ths. */
    until: knobs.gate === 1 ? end : step + Math.max(SHORTEST_STEPS, (next - step) * knobs.gate),
  };
}

/** A position between steps, in ticks. */
const tickAt = (step: number, at: StepTime) => {
  const whole = Math.floor(step);
  return at.tickOf(whole) + (step - whole) * (at.tickOf(whole + 1) - at.tickOf(whole));
};

/**
 * Plays a loop of chords as held notes. It checks every 16th, so a change to the
 * chord that is sounding is heard at once.
 */
export function createChordPlay(read: (step: number) => Performance): Play {
  const held: SoundingNote[] = [];
  return (step, at, notes: Notes) => {
    const performance = read(step);
    const now = lookAt(step, performance);
    const { start, end, knobs, velocity, struck, voices, until } = now;
    const isHeld = knobs.gate === 1;
    const isFirst = step === start;
    const sounds = (voice: number) => held[voice] && notes.isSounding(held[voice]);
    held.forEach((note, voice) => {
      if (sounds(voice) && (!struck || !voices.some((each) => each.voice === voice))) notes.end(note, at.tick);
    });
    for (const { voice, note, channel, arrives, delay } of voices) {
      notes.bend(channel, performance.split ? driftAt(voice, step, knobs) / BEND_RANGE : 0, at.time);
      if (!struck) continue;
      const isStruck = velocity > 0 && (!isFirst || !isHeld || performance.strikeAgain);
      const ringing = sounds(voice) ? held[voice] : null;
      const isSame = ringing?.note === note && ringing.channel === channel;
      if (ringing && isSame && !isStruck) {
        if (isHeld) ringing.endTick = at.tickOf(end);
        continue;
      }
      // While the page is hidden a note can't ring until its end is due, so each chord is only struck once.
      if (!velocity && !arrives && (notes.background || (!isHeld && !ringing))) continue;
      const late = velocity > 0 ? delay : 0;
      if (ringing) notes.end(ringing, at.tick + late * TICKS_PER_STEP);
      held[voice] = notes.start(
        { channel, note, velocity: velocity || struck, time: at.time + late * at.stepMs },
        Math.max(tickAt(until, at), at.tick + late * TICKS_PER_STEP + 1),
      );
    }
  };
}

/**
 * Plays a loop for a box to record. Every strike sounds all its notes together and
 * ends them together before the next, because a trig has one length for all its
 * notes. A voice that lingers starts when it arrives.
 */
export const createChordTakePlay =
  (read: (step: number) => Performance): Play =>
  (step, at, notes) => {
    const performance = read(step);
    const { velocity, struck, voices, end, knobs } = lookAt(step, performance);
    if (!struck) return;
    let next = step + 1;
    while (next < end && !lookAt(next, performance).velocity) next++;
    const length = (next - step) * knobs.gate;
    for (const { voice, note, channel, isLate, arrives, delay } of voices) {
      notes.bend(channel, performance.split ? driftAt(voice, step, knobs) / BEND_RANGE : 0, at.time);
      if ((!velocity || isLate) && !arrives) continue;
      const until = tickAt(step + Math.max(SHORTEST_STEPS, length), at) - TAKE_GAP_TICKS;
      notes.start(
        { channel, note, velocity: velocity || struck, time: at.time + (velocity ? delay * at.stepMs : 0) },
        Math.max(until, at.tick + delay * TICKS_PER_STEP + 1),
      );
    }
  };
