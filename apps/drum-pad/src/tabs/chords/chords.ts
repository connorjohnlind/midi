import {
  barsFor,
  CHORD_LENGTHS,
  chordAt,
  createChord,
  createTake,
  createValue,
  fitLoop,
  type LoopChord,
  loopSteps,
  MAX_CHORDS,
  mutateLoop,
  Notes,
  paceOf,
  performLoop,
  PLAY_START,
  type PlayKnobId,
  type PlayKnobs,
  voice,
  STEPS,
  VOICES,
} from "@connorjohnlind/midi";
import { device, harmony, swing, transport } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { channelOf, type ChordOutput, createChordPlay, createChordTakePlay, type Performance } from "./player.ts";

const FIRST_CHANNEL = 4;
const HEARD_MS = 900;
const MOST_UNDO = 100;
/** The numbers of bars a loop can be set to. */
export const LOOP_BARS = Array.from({ length: 16 }, (_, i) => i + 1);
/** The usual length of a pattern. */
const FIRST_BARS = 4;

/** The chords as written, and how long they loop. */
type Written = { loop: LoopChord[]; bars: number };
type Saved = ChordOutput &
  Written & {
    /** Which version of the loop this is, A or B. */
    slot: 0 | 1;
    /** The other version, once there is one. */
    other: Written | null;
    /** The Play knobs. Swing is shared with the other instruments. */
    play: PlayKnobs;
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
  view: "piano",
};
const EDITING = { selected: 0, voice: VOICES - 1, trying: null };

export const chords = createValue<ChordsState>({ ...START, ...restore(saved.chords), ...EDITING });
/** Earlier loops, the latest last. `by` names the knob that made the change. */
type Remembered = Written & { selected: number; slot: 0 | 1; by?: string };
export const undoable = createValue<Remembered[]>([]);

const change = (part: Partial<ChordsState>) => chords.set({ ...chords.get(), ...part });
chords.onChange(({ selected: _selected, voice: _voice, trying: _trying, ...rest }) => save("chords", rest));

/** Every chord as written, with what is being tried in place. */
export const shownLoop = ({ loop, trying }: ChordsState): LoopChord[] => trying ?? loop;

/** The chords as written, with the last one held to the end of the loop. */
export const playedLoop = (state: ChordsState): LoopChord[] => fitLoop(shownLoop(state), state.bars);

/** The Play knobs as they are now. */
export const playKnobs = ({ play }: ChordsState): PlayKnobs => ({ ...play, swing: swing.get() });

/** What plays at any step: the loop with the Play knobs on top. */
export function createPerformance(state: ChordsState, home: number): (step: number) => Performance {
  const { channel, bassChannel, split, strikeAgain } = state;
  const knobs = playKnobs(state);
  const loop = performLoop(playedLoop(state), knobs, home);
  const steps = loopSteps(loop);
  let round = 0;
  let mutated = mutateLoop(loop, knobs, 0);
  return (step) => {
    const now = Math.floor(step / steps);
    if (now !== round) [round, mutated] = [now, mutateLoop(loop, knobs, now)];
    return { loop: mutated, knobs, channel, bassChannel, split, strikeAgain };
  };
}

let current: { state: ChordsState; home: number; swing: number; perform: (step: number) => Performance } | null = null;
/** What the loop plays at a step now. */
export function performanceAt(step: number): Performance {
  const state = chords.get();
  const home = harmony.key.get().root;
  if (current?.state !== state || current.home !== home || current.swing !== swing.get()) {
    current = { state, home, swing: swing.get(), perform: createPerformance(state, home) };
  }
  return current.perform(step);
}

/** How many 16ths a take lasts: the whole loop, however slowly it plays. */
export const takeSteps = (state: ChordsState) => (state.bars * STEPS) / Math.min(1, paceOf(state.play));

/** Plays the loop once for the box to record. */
export const chordsTake = createTake(transport, {
  length: () => takeSteps(chords.get()),
  begin: () => {
    chordsPlayer.stop();
    return createChordTakePlay(createPerformance(chords.get(), harmony.key.get().root));
  },
});
export const chordsPlayer = transport.add(createChordPlay(performanceAt));
chordsPlayer.onChange(() => chordsPlayer.on && chordsTake.cancel());
/** Whether the loop is what the box plays now: from here, or from the take it recorded. */
const isHeard = () => chordsPlayer.on || chordsTake.state.get().phase !== "idle";
// The other instruments follow the loop while it plays, from here or from the box, and the key's home chord otherwise.
harmony.setSource((step) => (isHeard() ? chordAt(performanceAt(step).loop, step) : null));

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
export const setPlayKnob = (id: PlayKnobId, value: number) =>
  id === "swing" ? swing.set(value) : change({ play: { ...chords.get().play, [id]: value } });
export const resetPlay = () => change({ play: PLAY_START });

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
  const { loop, bars, selected } = before;
  change({ loop, bars, selected: Math.min(selected, loop.length - 1), trying: null });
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
  const next = Math.max(0, Math.min(length / 2, linger[voice] + by));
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

/** Makes the selected chord longer or shorter by a number of lengths. */
export function stepLength(by: number) {
  const { loop, selected } = chords.get();
  const at = CHORD_LENGTHS.indexOf(loop[selected].length);
  const length = CHORD_LENGTHS[Math.max(0, Math.min(CHORD_LENGTHS.length - 1, at + by))];
  if (length === loop[selected].length) return;
  remember("length");
  edit({ length });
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
  change({ loop, bars, play: PLAY_START, selected: 0, trying: null });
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
  return { loop: [createChord(0, "m")], bars: FIRST_BARS };
}

/** What was saved on an earlier visit, if it still makes sense. */
function restore(value: unknown): Partial<Saved> {
  const { loop, bars, other, play, ...rest } = (value ?? {}) as Partial<Saved>;
  const isChord = (chord: LoopChord) =>
    CHORD_LENGTHS.includes(chord?.length) && chord.notes?.length === VOICES && chord.pins?.length === VOICES;
  // Earlier versions could fit the length to the chords, and saved a word for it.
  const written = (loop?: LoopChord[], bars?: number): Written | null =>
    Array.isArray(loop) && loop.length > 0 && loop.length <= MAX_CHORDS && loop.every(isChord)
      ? { loop, bars: LOOP_BARS.includes(bars!) ? bars! : barsFor(loop) }
      : null;
  return {
    ...rest,
    ...written(loop, bars),
    other: written(other?.loop, other?.bars),
    play: { ...PLAY_START, ...play },
  };
}
