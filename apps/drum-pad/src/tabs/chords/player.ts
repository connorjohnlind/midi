import {
  chordIndexAt,
  driftAt,
  isThinned,
  type LoopChord,
  loopSteps,
  notesOf,
  type Notes,
  PLAY_START,
  type Play,
  type PlayKnobs,
  type Pulse,
  createPulse,
  echoAt,
  hitsOf,
  pushOf,
  type SoundingNote,
  type StepTime,
  STEPS,
  waits,
  TAKE_GAP_TICKS,
  TICKS_PER_STEP,
  VOICES,
} from "@connorjohnlind/midi";

const MOST_CHANNEL = 16;
const SHORTEST_STEPS = 0.5;
/** How far to look for a strike before or after a step. */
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
  pulse?: Pulse;
  muted?: boolean;
  /** Whether something else plays the bass. */
  noBass?: boolean;
  /** How many 16ths the loop is ahead of the song, once its length has changed while it plays. */
  moved?: number;
};

/** How far the chords are ahead of the song's steps, with Push. */
export const aheadOf = ({ knobs = PLAY_START, moved = 0 }: Performance) => pushOf(knobs) + moved;

export const channelOf = (voice: number, { channel, bassChannel, split }: ChordOutput) =>
  !voice ? bassChannel : split ? ((channel + voice - 2) % MOST_CHANNEL) + 1 : channel;

const START_VELOCITY = 100;
/** The voice whose rhythm the inner notes of a big chord follow. They are numbered on from the voices. */
const INNER = 2;
const timed = (voice: number) => (voice < VOICES ? voice : INNER);
/** Every voice of a loop, with as many inner notes as its biggest chord has. */
const voicesOf = (loop: LoopChord[]) =>
  Array.from({ length: VOICES + Math.max(...loop.map(({ more = [] }) => more.length)) }, (_, voice) => voice);

const pulses = new WeakMap<PlayKnobs, ReturnType<typeof createPulse>>();
const pulseOf = (knobs: PlayKnobs) => {
  const known = pulses.get(knobs) ?? createPulse(knobs);
  pulses.set(knobs, known);
  return known;
};

/** When each voice is struck, and by how much. */
function strikesOf(performance: Performance) {
  const { loop, knobs = PLAY_START, pulse } = performance;
  const ahead = aheadOf(performance);
  /** The chord that is due at a step. */
  const dueAt = (at: number) => {
    const { index, start, end } = chordIndexAt(loop, at + ahead);
    return { index, start: start - ahead, end: end - ahead };
  };
  const own = pulseOf(knobs);
  const first = (at: number, voice: number) => {
    const isStart = dueAt(at).start === at && !waits(voice, knobs) && pulse?.hand[at % STEPS] !== false;
    return isStart ? START_VELOCITY : own(at, voice, pulse);
  };
  const strike = (at: number, voice: number) =>
    first(at, voice) || (pulse?.hand[at % STEPS] === false ? 0 : echoAt(at, (from) => first(from, voice), knobs));
  return { dueAt, strike };
}

/** Everything about the chord at a step that both players need, for each voice that plays. */
function lookAt(step: number, performance: Performance) {
  const { loop, knobs = PLAY_START, pulse, muted, noBass, ...output } = performance;
  const { dueAt, strike } = strikesOf(performance);
  const due = dueAt(step);
  return voicesOf(loop).flatMap((place) => {
    const voice = timed(place);
    if (muted || (noBass && !voice) || isThinned(voice, knobs)) return [];
    // A voice that waits for its own rhythm rings past the end of its chord.
    const isWaiting = waits(voice, knobs);
    const velocity = strike(step, voice);
    let struck = velocity;
    let since = step;
    for (const from = isWaiting ? step - REACH : due.start; !struck && since > from;) struck = strike(--since, voice);
    let next = step + 1;
    for (const last = isWaiting ? step + REACH : due.end; next < last && !strike(next, voice);) next++;
    const { index, start } = dueAt(since);
    const before = loop[(index - 1 + loop.length) % loop.length];
    const { notes, more = [], linger = [], length } = loop[index];
    const note = place < VOICES ? notes[place] : more[place - VOICES];
    if (note === undefined) return [];
    const late = place >= VOICES || before.notes[voice] === note ? 0 : Math.min(linger[voice] ?? 0, length - 1);
    const isLate = step < start + late;
    const isHeld = knobs.ring === 1;
    return [
      {
        voice: place,
        note: isLate ? before.notes[voice] : note,
        channel: channelOf(place, output),
        isLate,
        arrives: late > 0 && step === start + late,
        delay: notesOf(loop[index]).indexOf(note) * knobs.strum * STRUM_STEPS,
        velocity,
        /** The velocity of the last strike, or 0 if it is silent so far. */
        struck,
        /** The steps of the last strike and of the next one, or where the chord ends. */
        since,
        next,
        /** Whether a strike also strikes a note that already rings. */
        strikesAgain: hitsOf(knobs) > 0 || step !== due.start || !isHeld,
        /** Where a note struck now ends, in 16ths. */
        until: isHeld ? (isWaiting ? next : due.end) : step + Math.max(SHORTEST_STEPS, (next - step) * knobs.ring),
      },
    ];
  });
}

const soundsAt = (step: number, { since, next, struck }: ReturnType<typeof lookAt>[number], ring: number) =>
  struck > 0 && step < since + Math.max(SHORTEST_STEPS, (next - since) * ring);

/** The notes that sound at a step, bass first, with null for a voice that is silent. */
export function soundingAt(step: number, performance: Performance) {
  const voices = lookAt(step, performance);
  const { ring } = performance.knobs ?? PLAY_START;
  return Array.from({ length: VOICES }, (_, i) => {
    const found = voices.find(({ voice }) => voice === i);
    return found && soundsAt(step, found, ring) ? found.note : null;
  });
}

/** Every strike of the time round the loop that a step is in, by chord and how far into it. */
export function strikesAround(step: number, performance: Performance) {
  const { loop } = performance;
  const ahead = aheadOf(performance);
  const total = loopSteps(loop);
  const round = Math.floor((step + ahead) / total) * total;
  const { strike } = strikesOf(performance);
  return Array.from({ length: total }, (_, i) => {
    const { index, start, end } = chordIndexAt(loop, round + i);
    const at = round + i - ahead;
    const velocity = Math.max(...Array.from({ length: VOICES }, (_, voice) => strike(at, voice)));
    return { index, done: (round + i - start) / (end - start), velocity, isBar: at % STEPS === 0 };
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
    const { knobs = PLAY_START } = performance;
    const voices = lookAt(step, performance);
    const isHeld = knobs.ring === 1;
    const sounds = (voice: number) => held[voice] && notes.isSounding(held[voice]);
    held.forEach((note, voice) => {
      if (sounds(voice) && !voices.some((each) => each.voice === voice && each.struck)) notes.end(note, at.tick);
    });
    for (const { voice, note, channel, arrives, delay, velocity, struck, strikesAgain, until } of voices) {
      notes.bend(channel, performance.split ? driftAt(voice, step, knobs) / BEND_RANGE : 0, at.time);
      if (!struck) continue;
      const isStruck = velocity > 0 && (strikesAgain || performance.strikeAgain);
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
 * Plays a loop for a box to record. Notes struck together end together, before the next strike, because a trig
 * has one length for all its notes. A voice that lingers starts when it arrives. A chord that rings as the take
 * starts is struck there, because the box can't hold a note over the end of its loop.
 */
export function createChordTakePlay(read: (step: number) => Performance): Play {
  let isStart = true;
  return (step, at, notes) => {
    const performance = read(step);
    const { knobs = PLAY_START } = performance;
    const { ring } = knobs;
    for (const look of lookAt(step, performance)) {
      const { voice, note, channel, isLate, arrives, delay, struck, next } = look;
      const velocity = look.velocity || (isStart && soundsAt(step, look, ring) ? struck : 0);
      if (!struck) continue;
      notes.bend(channel, performance.split ? driftAt(voice, step, knobs) / BEND_RANGE : 0, at.time);
      if ((!velocity || isLate) && !arrives) continue;
      const until = tickAt(step + Math.max(SHORTEST_STEPS, (next - step) * ring), at) - TAKE_GAP_TICKS;
      notes.start(
        { channel, note, velocity: velocity || struck, time: at.time + (velocity ? delay * at.stepMs : 0) },
        Math.max(until, at.tick + delay * TICKS_PER_STEP + 1),
      );
    }
    isStart = false;
  };
}
