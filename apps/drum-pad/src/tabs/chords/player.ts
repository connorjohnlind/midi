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
  pushOf,
  type SoundingNote,
  type StepTime,
  strikeAt,
  STEPS,
  waitsForHit,
  TAKE_GAP_TICKS,
  TICKS_PER_STEP,
  VOICES,
} from "@connorjohnlind/midi";

const MOST_CHANNEL = 16;
const SHORTEST_STEPS = 0.5;
/** How far to look for the hit before or after a step. */
const REACH = 128;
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
export type Performance = ChordOutput & {
  loop: LoopChord[];
  knobs?: PlayKnobs;
  muted?: boolean;
  /** How many 16ths the loop is ahead of the song, once its length has changed while it plays. */
  moved?: number;
  /** The loop as it was at an earlier step, when Mutate can change it each time round. */
  loopAt?: (step: number) => LoopChord[];
};

/** How far the chords are ahead of the song's steps, with Push. */
export const aheadOf = ({ knobs = PLAY_START, moved = 0 }: Performance) => pushOf(knobs) + moved;

export const channelOf = (voice: number, { channel, bassChannel, split }: ChordOutput) =>
  !voice ? bassChannel : split ? ((channel + voice - 2) % MOST_CHANNEL) + 1 : channel;

/** Everything about the chord at a step that both players need. */
function lookAt(step: number, performance: Performance) {
  const { loop, knobs = PLAY_START, muted, loopAt, ...output } = performance;
  const ahead = aheadOf(performance);
  const total = loopSteps(loop);
  /** The chord that is due at a step. */
  const dueAt = (at: number) => {
    const { index, start, end } = chordIndexAt(loop, at + ahead);
    return { index, start: start - ahead, end: end - ahead };
  };
  const strike = (at: number) => {
    const round = Math.floor((at + ahead) / total) * total - ahead;
    return strikeAt(at, dueAt(at).start, round, knobs);
  };
  const waits = waitsForHit(knobs);
  const due = dueAt(step);
  const velocity = strike(step);
  let struck = velocity;
  let since = step;
  // When chords wait for a hit, the one before rings past its own end until then.
  for (const first = waits ? step - REACH : due.start; !struck && since > first;) struck = strike(--since);
  let next = step + 1;
  for (const last = waits ? step + REACH : due.end; next < last && !strike(next);) next++;
  const { index, start } = dueAt(since);
  // A chord that rings on from the time round before keeps the notes it had there.
  const from = (since < step && loopAt?.(since)) || loop;
  const before = from[(index - 1 + from.length) % from.length];
  const { notes, linger = [], length } = from[index];
  return {
    knobs,
    /** Whether a strike also strikes the notes that already ring. */
    strikesAll: waits || step !== due.start || knobs.gate < 1,
    velocity,
    /** The velocity of the last strike, or 0 if it is silent so far. */
    struck,
    /** The steps of the last strike and of the next one, or where the chord ends. */
    since,
    next,
    voices: notes.flatMap((note, voice) => {
      if (muted || isThinned(voice, knobs)) return [];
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
    until: knobs.gate === 1 ? (waits ? next : due.end) : step + Math.max(SHORTEST_STEPS, (next - step) * knobs.gate),
  };
}

/** The notes that sound at a step, bass first, with null for a voice that is silent. */
export function soundingAt(step: number, performance: Performance) {
  const { voices, struck, since, next, knobs } = lookAt(step, performance);
  const isOn = struck > 0 && step < since + Math.max(SHORTEST_STEPS, (next - since) * knobs.gate);
  return Array.from({ length: VOICES }, (_, i) =>
    isOn ? (voices.find(({ voice }) => voice === i)?.note ?? null) : null,
  );
}

/** Every strike of the time round the loop that a step is in, by chord and how far into it. */
export function strikesAround(step: number, performance: Performance) {
  const { loop, knobs = PLAY_START } = performance;
  const ahead = aheadOf(performance);
  const total = loopSteps(loop);
  const round = Math.floor((step + ahead) / total) * total;
  return Array.from({ length: total }, (_, i) => {
    const { index, start, end } = chordIndexAt(loop, round + i);
    const velocity = strikeAt(round + i - ahead, start - ahead, round - ahead, knobs);
    return { index, done: (round + i - start) / (end - start), velocity, isBar: (round + i - ahead) % STEPS === 0 };
  });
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
    const { knobs, strikesAll, velocity, struck, voices, until } = lookAt(step, performance);
    const isHeld = knobs.gate === 1;
    const sounds = (voice: number) => held[voice] && notes.isSounding(held[voice]);
    held.forEach((note, voice) => {
      if (sounds(voice) && (!struck || !voices.some((each) => each.voice === voice))) notes.end(note, at.tick);
    });
    for (const { voice, note, channel, arrives, delay } of voices) {
      notes.bend(channel, performance.split ? driftAt(voice, step, knobs) / BEND_RANGE : 0, at.time);
      if (!struck) continue;
      const isStruck = velocity > 0 && (strikesAll || performance.strikeAgain);
      const ringing = sounds(voice) ? held[voice] : null;
      const isSame = ringing?.note === note && ringing.channel === channel;
      if (ringing && isSame && !isStruck) {
        if (isHeld) ringing.endTick = at.tickOf(until);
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
 * notes. A voice that lingers starts when it arrives. A chord that rings as the take
 * starts is struck there, because the box can't hold a note over the end of its loop.
 */
export function createChordTakePlay(read: (step: number) => Performance): Play {
  let isStart = true;
  return (step, at, notes) => {
    const performance = read(step);
    const { velocity: strike, struck, voices, since, next, knobs } = lookAt(step, performance);
    const velocity = strike || (isStart && step < since + (next - since) * knobs.gate ? struck : 0);
    isStart = false;
    if (!struck) return;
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
}
