import {
  barsFor,
  canKeep,
  chordIndexAt,
  chordAt,
  createChord,
  createTake,
  createValue,
  type Follow,
  followedAt,
  fitLoop,
  hasHits,
  type Journey,
  keepHeard,
  keptKnobs,
  LONGEST_CHORD,
  type LoopChord,
  loopSteps,
  MAX_CHORDS,
  mod,
  mutateLoop,
  nameParts,
  Notes,
  paceOf,
  performLoop,
  PLAY_START,
  type PlayKnobId,
  type PlayKnobs,
  pushOf,
  tapHit,
  spanOf,
  startOf,
  strayLoop,
  voice,
  STEPS,
  VOICES,
} from "@connorjohnlind/midi";
import { inHold, inTake, journey, takeLength } from "../../journey.ts";
import { device, harmony, swing, transport } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { everyPart } from "../../surface.ts";
import {
  aheadOf,
  channelOf,
  type ChordOutput,
  createChordPlay,
  createChordTakePlay,
  type Performance,
} from "./player.ts";

const FIRST_CHANNEL = 4;
const HEARD_MS = 900;
const MOST_UNDO = 100;
/** The numbers of bars a loop can be set to. At 0 it is as long as its chords. */
export const LOOP_BARS = Array.from({ length: 17 }, (_, i) => i);
/** The longest pattern of an Elektron box, in steps. */
const LONGEST_PATTERN = 128;
/** The usual length of a pattern. */
const FIRST_BARS = 4;

/** The chords as written, and how long they loop. */
type Written = { loop: LoopChord[]; bars: number };
/** What decides when the chords are struck again after they start. */
export type Following = Follow & {
  /** The line of another part they listen to, or null to be held. */
  to: string | null;
  /** Steps of the bar that are struck, or left out, by hand. */
  hand: Record<number, boolean>;
};
const HAND_VELOCITY = 90;

type Saved = ChordOutput &
  Written & {
    /** Which version of the loop this is, A or B. */
    slot: 0 | 1;
    /** The other version, once there is one. */
    other: Written | null;
    /** The Play knobs. Swing is shared with the other instruments. */
    play: PlayKnobs;
    follow: Following;
    /** Whether the chords are silent. The other instruments still follow them. */
    muted: boolean;
    view: View;
  };
type ChordsState = Saved & {
  /** The chord being edited. */
  selected: number;
  /** The voice being edited, from 0, the bass. */
  voice: number;
  /** The loop with a door, a line or a bridge that is being tried. */
  trying: LoopChord[] | null;
};
export type View = "piano" | "roll";

const START: Saved = {
  ...firstLoop(),
  channel: FIRST_CHANNEL,
  bassChannel: FIRST_CHANNEL,
  split: false,
  strikeAgain: false,
  slot: 0,
  other: null,
  play: PLAY_START,
  follow: { to: null, how: "with", amount: 0.7, hand: {} },
  muted: false,
  view: "piano",
};
const EDITING = { selected: 0, voice: VOICES - 1, trying: null };

export const chords = createValue<ChordsState>({ ...START, ...restore(saved.chords), ...EDITING });
/** Earlier loops, the latest last. `by` names the knob that made the change, and `play` has the knobs that Keep put back. */
type Remembered = Written & { selected: number; slot: 0 | 1; by?: string; play?: Partial<PlayKnobs> };
export const undoable = createValue<Remembered[]>([]);

function change(part: Partial<ChordsState>) {
  const before = chords.get();
  const after = { ...before, ...part };
  stayInPlace(before, after);
  chords.set(after);
}
chords.onChange(({ selected: _selected, voice: _voice, trying: _trying, ...rest }) => save("chords", rest));

/** Every chord as written, with what is being tried in place. */
export const shownLoop = ({ loop, trying }: ChordsState): LoopChord[] => trying ?? loop;

/** The chords as written, with the last one held to the end of the loop. */
export const playedLoop = (state: ChordsState): LoopChord[] => fitLoop(shownLoop(state), state.bars);

/** The Play knobs as they are now. */
export const playKnobs = ({ play }: ChordsState): PlayKnobs => ({ ...play, swing: swing.get() });

/** What plays at any step: the loop with the Play knobs on top, some 16ths ahead of the song. */
export function createPerformance(state: ChordsState, home: number): (step: number, moved?: number) => Performance {
  const { channel, bassChannel, split, strikeAgain, muted } = state;
  const knobs = playKnobs(state);
  const loop = performLoop(playedLoop(state), knobs, home);
  const steps = loopSteps(loop);
  const road = { ...journey.get(), distance: journey.get().distance * knobs.leash };
  // The players look back at the round before for a chord that still rings.
  const rounds = new Map<number, LoopChord[]>();
  const loopIn = (round: number) => {
    const mutated = rounds.get(round) ?? strayLoop(mutateLoop(loop, knobs, round), road, round * steps);
    if (rounds.size > 4) rounds.clear();
    rounds.set(round, mutated);
    return mutated;
  };
  return (step, moved = 0) => {
    const loopAt = (at: number) => loopIn(roundAt(at + pushOf(knobs) + moved, steps));
    const followed = struckBy(state.follow);
    return {
      loop: loopAt(step),
      loopAt,
      moved,
      knobs: { ...knobs, followed },
      channel,
      bassChannel,
      split,
      strikeAgain,
      muted,
    };
  };
}
/** The line the chords listen to, as it is now. */
export const heardLine = (to: string | null) => (to ? everyPart().find(({ id }) => id === to)?.line : undefined);
/** When the chords are struck again after they start, and how hard. */
export function struckBy({ hand, to, ...follow }: Following): (step: number) => number {
  const line = heardLine(to);
  return (step) =>
    step < 0
      ? 0
      : (hand[step % STEPS] ?? true)
        ? (line && followedAt(step, line.velocityAt, follow)) || (hand[step % STEPS] ? HAND_VELOCITY : 0)
        : 0;
}
export const setFollow = (part: Partial<Following>) => change({ follow: { ...chords.get().follow, ...part } });
/** Strikes a step of every bar by hand, or leaves it out. Tapping back to what the line does gives the step back to it. */
export function tapStrike(step: number) {
  const { follow } = chords.get();
  const { [step % STEPS]: _before, ...hand } = follow.hand;
  const isOn = struckBy(follow)(step) > 0;
  const isOwn = struckBy({ ...follow, hand })(step) > 0;
  setFollow({ hand: isOwn === !isOn ? hand : { ...hand, [step % STEPS]: !isOn } });
}
/** Which time round the loop a place is in. Late chords at the very start are still in the first. */
const roundAt = (place: number, steps: number) => Math.max(0, Math.floor(place / steps));

// How far the loop is ahead of the song, and the step that counts from. It is 0 until the loop's length changes
// while it plays, and again when the song starts over.
let moved = { from: 0, by: 0 };
let latestStep = -1;
const movedAt = (step: number) => (step >= moved.from ? moved.by : 0);
/** How far behind the last step sent the page can still draw. */
const DRAWN_STEPS = 3;

/** Keeps the loop where it is when a change while it plays gives it other lengths. */
function stayInPlace(before: ChordsState, after: ChordsState) {
  if (latestStep < 0) return;
  const at = latestStep + pushOf(after.play);
  const by = placeAfter(before, after, at + moved.by) - at;
  if (by !== moved.by) moved = { from: Math.max(1, latestStep - DRAWN_STEPS), by };
}

/** The place in a changed loop that carries on from a place in the one before. */
function placeAfter(before: ChordsState, after: ChordsState, place: number): number {
  const isSame = (["loop", "trying", "bars", "slot"] as const).every((key) => before[key] === after[key]);
  if (isSame && paceOf(before.play) === paceOf(after.play)) return place;
  const [was, now] = [timedLoop(before), timedLoop(after)];
  const steps = loopSteps(now);
  const round = Math.floor(place / loopSteps(was)) * steps;
  const { index, start } = chordIndexAt(was, place);
  const inside = Math.floor(((place - start) * paceOf(before.play)) / paceOf(after.play));

  const [wasShown, nowShown] = [shownLoop(before), shownLoop(after)];
  const chord = wasShown[index];
  const isSplit = wasShown.length !== nowShown.length && loopSteps(wasShown) === loopSteps(nowShown);
  const found = nowShown[index] === chord ? index : nowShown.indexOf(chord);
  // The other version carries on from the same time after its top, and so does a bridge, which shares out a chord's time.
  if (before.slot !== after.slot || (isSplit && found < 0)) return round + (mod(place, loopSteps(was)) % steps);

  const next = found < 0 ? index : found;
  // Past the end of the loop now, so it starts from the top.
  if (next >= now.length) return round + steps - 1;
  const from = round + loopSteps(now.slice(0, next));
  // A chord that was deleted makes way for the one after it, from its start.
  if (found < 0 && wasShown.length !== nowShown.length) return from - 1;
  return from + Math.min(inside, now[next].length - 1);
}
/** The played chords with the lengths Pace gives them. */
const timedLoop = (state: ChordsState) => performLoop(playedLoop(state), { ...PLAY_START, pace: state.play.pace }, 0);

let current: {
  state: ChordsState;
  home: number;
  swing: number;
  road: Journey;
  perform: ReturnType<typeof createPerformance>;
} | null = null;
/** What the loop plays at a step now. */
export function performanceAt(step: number): Performance {
  const state = chords.get();
  const home = harmony.key.get().root;
  if (
    current?.state !== state ||
    current.home !== home ||
    current.swing !== swing.get() ||
    current.road !== journey.get()
  ) {
    current = { state, home, swing: swing.get(), road: journey.get(), perform: createPerformance(state, home) };
  }
  return current.perform(step, movedAt(step));
}

/** The name of the chord that is heard at a step of the song in two parts, for the map. */
export function chordNameAt(step: number) {
  const { loop, ...rest } = performanceAt(step);
  const { root, type, bass } = nameParts(loop[chordIndexAt(loop, step + aheadOf({ loop, ...rest })).index].notes);
  const minor = /^m(?!aj)/.test(type) ? "m" : "";
  return { name: root + minor, rest: type.slice(minor.length) + bass };
}

/** The chord that is due at a step, with Push in it, and how far into it the step is. */
export function dueAt(step: number) {
  const performance = performanceAt(step);
  const at = step + aheadOf(performance);
  const { index, start, end } = chordIndexAt(performance.loop, at);
  return { index, done: (at - start) / (end - start) };
}

/** How many 16ths the loop lasts, however fast it plays. */
export const loopLength = (state: ChordsState) => loopSteps(timedLoop(state));

/** How many 16ths pass until the hits and the chords start together again. */
export function meetSteps(state: ChordsState) {
  const steps = loopLength(state);
  const span = spanOf(state.play);
  let meet = steps;
  while (hasHits(state.play) && meet % span) meet += steps;
  return meet;
}

/** How many 16ths a take lasts: until the hits meet the chords again if a box's pattern can hold that, or the whole loop. */
export function takeSteps(state: ChordsState) {
  const whole = state.bars ? (state.bars * STEPS) / Math.min(1, paceOf(state.play)) : loopLength(state);
  const meet = meetSteps(state);
  return takeLength(meet > whole && meet <= LONGEST_PATTERN ? meet : whole);
}

/** Writes the time round the loop that a bar of the journey is in, so the journey goes on from there. */
export function keepBar(bar: number) {
  const state = chords.get();
  const perform = createPerformance({ ...state, play: PLAY_START }, harmony.key.get().root);
  const { loop } = perform(bar * STEPS);
  changeLoop(state.loop.map((chord, i) => ({ ...chord, notes: loop[i]?.notes ?? chord.notes })));
}

/** Plays the loop once for the box to record. */
export const chordsTake = createTake(transport, {
  length: () => takeSteps(chords.get()),
  begin: () => {
    chordsPlayer.stop();
    const perform = createPerformance({ ...chords.get(), muted: false }, harmony.key.get().root);
    return inTake(
      createChordTakePlay((step) => perform(step)),
      takeSteps(chords.get()),
    );
  },
});
const play = createChordPlay(performanceAt);
export const chordsPlayer = transport.add(
  inHold((step, at, notes) => {
    if (step < latestStep) moved = { from: 0, by: 0 };
    latestStep = step;
    play(step, at, notes);
  }),
);
chordsPlayer.onChange(() => {
  moved = { from: 0, by: 0 };
  latestStep = -1;
});
chordsPlayer.onChange(() => chordsPlayer.on && chordsTake.cancel());
/** Whether the loop is what the box plays now: from here, or from the take it recorded. */
const isHeard = () => chordsPlayer.on || chordsTake.state.get().phase !== "idle";
// The other instruments follow the loop while it plays, from here or from the box, and the key's home chord otherwise.
harmony.setSource((step) => {
  if (!isHeard()) return null;
  const performance = performanceAt(step);
  const ahead = aheadOf(performance);
  const chord = chordAt(performance.loop, step + ahead);
  return { ...chord, changesAt: chord.changesAt === null ? null : chord.changesAt - ahead };
});

// Hearing chords by hand, outside the loop.
const heard = new Notes(device.send, () => 0);
/** The chord heard by hand now, by its place in the loop. */
export const hearing = createValue<number | null>(null);
let nextHeard: ReturnType<typeof setTimeout> | undefined;
device.onLeave(silence);
chordsPlayer.onChange(silence);
chordsTake.state.onChange(silence);

export function silence() {
  clearTimeout(nextHeard);
  heard.endAll();
  hearing.set(null);
}

/** Plays chords of the loop, by their place in it, one after another. While the loop plays they are heard there instead. */
export function hear([index, ...rest]: number[]) {
  if (chordsPlayer.on || chordsTake.isOn()) return;
  silence();
  const state = chords.get();
  shownLoop(state)[index].notes.forEach((note, voice) =>
    heard.start({ channel: channelOf(voice, state), note, velocity: 100, time: performance.now() }),
  );
  hearing.set(index);
  nextHeard = setTimeout(() => (rest.length ? hear(rest) : silence()), HEARD_MS);
}

/** Plays the chord before the selected one, then the selected one. */
function hearMove() {
  const { selected, loop } = chords.get();
  hear(loop.length > 1 ? [(selected - 1 + loop.length) % loop.length, selected] : [selected]);
}

export const setOutput = (part: Partial<ChordOutput>) => {
  silence();
  change(part);
};
export const selectVoice = (index: number) => change({ voice: index });

export const setView = (view: View) => change({ view });
export const setPlayKnob = (id: PlayKnobId, value: number) => {
  if (id === "swing") return swing.set(value);
  const { play } = chords.get();
  if (value === play[id] && !(id === "hits" && play.taps)) return;
  // Turning Hits goes back to an even row. Start and Span keep the hits that
  // were tapped in, and Span keeps the step the row starts on.
  const { taps, ...rest } = { ...play, [id]: value };
  if (id === "span") rest.start = Math.min(1, startOf(play) / (spanOf(rest) - 1));
  change({ play: id === "hits" || !taps ? rest : { ...rest, taps } });
};
export const setMuted = (muted: boolean) => change({ muted });

/** Puts a hit on a step of the row, or takes it out. */
export const toggleHit = (step: number) => change({ play: tapHit(step, chords.get().play) });

/** Writes a whole bar of hits, or none, so that each chord is struck once as it starts. */
export function setHits(steps: number[]) {
  const { taps, ...play } = chords.get().play;
  const row = { ...play, hits: PLAY_START.hits, start: PLAY_START.start, span: PLAY_START.span };
  change({ play: steps.length ? { ...row, taps: steps } : row });
}

/** Sets whether a chord is also struck as it starts, or waits for the next hit. */
export const setOnChange = (onChange: boolean) => change({ play: { ...chords.get().play, onChange } });

/** Whether the Play knobs change the chords in a way Keep can write down. */
export const isKeepable = ({ play }: ChordsState) => canKeep(play);

/** Writes the chords as they sound now into the loop, and puts the knobs that made them back. */
export function keepPlay() {
  const state = chords.get();
  if (!isKeepable(state)) return;
  const step = (chordsPlayer.on && transport.stepAt(performance.now())) || 0;
  const performed = performanceAt(step);
  const round = roundAt(step + aheadOf(performed), loopSteps(performed.loop));
  const { loop, knobs } = keepHeard(state.loop, state.bars, state.play, harmony.key.get().root, round);
  remember();
  undoable.set(undoable.get().with(-1, { ...undoable.get().at(-1)!, play: keptKnobs(state.play) }));
  change({ loop, play: { ...state.play, ...knobs }, trying: null });
}

export function selectChord(index: number) {
  const { loop, trying } = chords.get();
  // The chords of a bridge aren't in the loop yet, so they can only be heard.
  if (!trying || trying.length === loop.length) change({ selected: index, trying: null });
  hear([index]);
}

/** Remembers the loop, so `undo` can bring it back. Call before a change. A knob, named by `by`, is remembered once for a whole turn. */
export function remember(by?: string) {
  const { loop, bars, selected, slot } = chords.get();
  const last = undoable.get().at(-1);
  if (by && last?.by === by && last.selected === selected && last.slot === slot) return;
  undoable.set([...undoable.get().slice(1 - MOST_UNDO), { loop, bars, selected, slot, by }]);
}

export function setBars(bars: number) {
  remember();
  change({ bars });
}

/** The last change to the version shown. */
export const lastChange = () => undoable.get().findLast(({ slot }) => slot === chords.get().slot);

export function undo() {
  const before = lastChange();
  if (!before) return;
  // The next turn of a knob counts as a new change.
  undoable.set(
    undoable
      .get()
      .filter((each) => each !== before)
      .map((each) => ({ ...each, by: undefined })),
  );
  silence();
  const { loop, bars, selected, play } = before;
  change({
    loop,
    bars,
    selected: Math.min(selected, loop.length - 1),
    trying: null,
    play: { ...chords.get().play, ...play },
  });
}

/** Undoes the last change if this knob made it. */
export const undoKnob = (by: string) => lastChange()?.by === by && undo();

/** Swaps to the other version of the loop. The first time, it starts as a copy. */
export function swapVersion() {
  const { loop, bars, other, slot, selected } = chords.get();
  const next = other ?? { loop, bars };
  silence();
  change({
    ...next,
    other: { loop, bars },
    slot: slot ? 0 : 1,
    selected: Math.min(selected, next.loop.length - 1),
    trying: null,
  });
}

const edit = (part: Partial<LoopChord>) => {
  const { loop, selected } = chords.get();
  change({ loop: loop.map((chord, i) => (i === selected ? { ...chord, ...part } : chord)), trying: null });
};

/** Changes the selected chord's notes and plays it, without remembering each step of a drag. */
export function setNotes(notes: number[]) {
  const { loop, selected } = chords.get();
  if (notes.every((note, i) => note === loop[selected].notes[i])) return;
  edit({ notes });
  hear([selected]);
}

/** Changes the selected chord's notes as one step of Undo. */
export function changeNotes(notes: number[], by?: string) {
  const { loop, selected } = chords.get();
  if (notes.every((note, i) => note === loop[selected].notes[i])) return;
  remember(by);
  setNotes(notes);
}

export function togglePin(index: number) {
  remember();
  const { loop, selected } = chords.get();
  edit({ pins: loop[selected].pins.map((pin, i) => (i === index ? !pin : pin)) });
}

/** Makes a voice stay on the chord before for longer or shorter. */
export function stepLinger(voice: number, by: number) {
  const { loop, selected } = chords.get();
  const { linger = Array<number>(VOICES).fill(0), length } = loop[selected];
  const next = Math.max(0, Math.min(Math.floor(length / 2), linger[voice] + by));
  if (next === linger[voice]) return;
  remember("linger");
  edit({ linger: linger.with(voice, next) });
}

/** Returns false when a pinned note isn't in the chord. */
export function setChord(root: number, typeId: string): boolean {
  const { loop, selected } = chords.get();
  const notes = voice(root, typeId, loop[selected].notes, { pinned: loop[selected] });
  if (!notes) return false;
  remember();
  edit({ notes });
  hear([selected]);
  return true;
}

/** Makes the selected chord longer or shorter by a number of 16ths. */
export const stepLength = (by: number) => setLength(chords.get().loop[chords.get().selected].length + by);

/** Sets the selected chord's length, in 16ths. */
export function setLength(steps: number) {
  const { loop, selected } = chords.get();
  const { length: before, linger } = loop[selected];
  const length = Math.max(1, Math.min(LONGEST_CHORD, Math.round(steps)));
  if (length === before) return;
  remember("length");
  edit({ length, ...(linger && { linger: linger.map((late) => Math.min(late, Math.floor(length / 2))) }) });
}

/** Adds a copy of the selected chord after it, and selects the copy. */
export function addChord() {
  const { loop, selected } = chords.get();
  if (loop.length === MAX_CHORDS) return;
  remember();
  change({ loop: loop.toSpliced(selected + 1, 0, { ...loop[selected] }), selected: selected + 1, trying: null });
}

export function removeChord() {
  const { loop, selected } = chords.get();
  if (loop.length === 1) return;
  silence();
  remember();
  change({ loop: loop.toSpliced(selected, 1), selected: Math.max(0, selected - 1), trying: null });
}

/** Swaps the selected chord with the one beside it. It stays selected. */
export function moveChord(by: 1 | -1) {
  const { loop, selected } = chords.get();
  const beside = loop[selected + by];
  if (!beside) return;
  silence();
  remember();
  change({
    loop: loop.with(selected, beside).with(selected + by, loop[selected]),
    selected: selected + by,
    trying: null,
  });
}

/** Hears the move through a door without changing the loop, or goes back when it is null. */
export function tryDoor(notes: number[] | null) {
  const { loop, selected } = chords.get();
  change({ trying: notes && loop.with(selected, { ...loop[selected], notes }) });
  if (notes) hearMove();
  else silence();
}

/** Shows a changed loop without keeping it, and plays some of its chords. */
export function tryLoop(loop: LoopChord[] | null, play: number[] = []) {
  change({ trying: loop });
  if (loop && play.length) hear(play);
  else silence();
}

/** Keeps the door, line or bridge being tried. */
export function keepTrying() {
  const { trying } = chords.get();
  if (!trying) return;
  remember();
  change({ loop: trying, trying: null });
}

/** Puts a whole loop in place of the one shown, as one step of Undo. */
export function changeLoop(loop: LoopChord[]) {
  remember();
  change({ loop, trying: null });
}

/** Shows another loop as it was written, without playing it. */
export function openLoop(loop: LoopChord[], bars = barsFor(loop)) {
  silence();
  undoable.set([]);
  change({ loop, bars, play: PLAY_START, muted: false, selected: 0, trying: null });
}

const savedChords = (): Saved => ({ ...START, ...restore(latest().chords) });

/** Goes back to what is saved, after a link. */
export function putBackLoop() {
  silence();
  undoable.set([]);
  change({ ...savedChords(), ...EDITING });
}

/** Saves the loop shown. Undo leads back to the one saved before. */
export function keepLoop() {
  const { loop, bars } = savedChords();
  undoable.set([{ loop, bars, selected: 0, slot: chords.get().slot }, ...undoable.get()]);
  change({});
}

function firstLoop(): Written {
  return { loop: [createChord(0, "m9")], bars: FIRST_BARS };
}

/** What was saved on an earlier visit, if it still makes sense. */
function restore(value: unknown): Partial<Saved> {
  const { loop, bars, other, play, ...rest } = (value ?? {}) as Partial<Saved>;
  const isLength = (length?: number) => Number.isInteger(length) && length! >= 1 && length! <= LONGEST_CHORD;
  const isChord = (chord: LoopChord) =>
    isLength(chord?.length) && chord.notes?.length === VOICES && chord.pins?.length === VOICES;
  // Earlier versions could fit the length to the chords, and saved a word for it.
  const written = (loop?: LoopChord[], bars?: number): Written | null =>
    Array.isArray(loop) && loop.length > 0 && loop.length <= MAX_CHORDS && loop.every(isChord)
      ? { loop, bars: LOOP_BARS.includes(bars!) ? bars! : barsFor(loop) }
      : null;
  return {
    ...rest,
    ...written(loop, bars),
    other: written(other?.loop, other?.bars),
    play: restorePlay(play),
    follow: { ...START.follow, ...rest.follow },
  };
}

/** The Play knobs from an earlier visit. Density came before Hits, and struck every chord as it started too. */
function restorePlay(play: Partial<PlayKnobs> & { density?: number; shift?: number } = {}): PlayKnobs {
  const { density, shift = 0, ...rest } = play;
  const knobs = { ...PLAY_START, ...rest };
  return density ? { ...knobs, hits: density, start: shift, onChange: true } : knobs;
}
