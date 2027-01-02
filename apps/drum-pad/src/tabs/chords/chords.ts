import {
  barsFor,
  canKeep,
  chordIndexAt,
  chordAt,
  createChord,
  createTake,
  createValue,
  createPulse,
  type Pulse,
  fitLoop,
  keepHeard,
  keptKnobs,
  LONGEST_CHORD,
  type LoopChord,
  loopSteps,
  MAX_CHORDS,
  mod,
  Notes,
  performLoop,
  PLAY_START,
  type PlayKnobId,
  type PlayKnobs,
  pushOf,
  voice,
  STEPS,
  VOICES,
  withNotes,
} from "@connorjohnlind/midi";
import { device, harmony, transportOf } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { fromTheTop } from "../../takeBars.ts";
import {
  aheadOf,
  channelOf,
  type ChordOutput,
  createChordPlay,
  createChordTakePlay,
  type Performance,
} from "./player.ts";
import { inOrder, lettered, MAX_SECTIONS, nextLetter, type Section, type Written } from "./sections.ts";

const FIRST_CHANNEL = 4;
const HEARD_MS = 900;
const MOST_UNDO = 100;
/** The numbers of bars a loop can be set to. At 0 it is as long as its chords. */
export const LOOP_BARS = Array.from({ length: 17 }, (_, i) => i);
/** The usual length of a pattern. */
const FIRST_BARS = 4;

type Saved = ChordOutput &
  Written & {
    /** Whether there are chords. Until then, `loop` holds the one that the first change starts from, and nothing plays. */
    isWritten: boolean;
    /** Every section, in order. The open one is behind `loop` and `bars` until you leave it. */
    sections: Section[];
    /** The id of the open one. */
    slot: number;
    /** The Play knobs. */
    play: PlayKnobs;
    pulse: Pulse;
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
  isWritten: false,
  channel: FIRST_CHANNEL,
  bassChannel: FIRST_CHANNEL,
  split: false,
  strikeAgain: false,
  slot: 0,
  sections: [{ ...firstLoop(), id: 0, letter: "A" }],
  play: PLAY_START,
  pulse: { seed: 1, hand: {} },
  muted: false,
  view: "piano",
};
const EDITING = { selected: 0, voice: VOICES - 1, trying: null };

export const chords = createValue<ChordsState>({ ...START, ...restore(saved.chords), ...EDITING });
/**
 * Earlier loops, the latest last. `by` names the knob that made the change, `play` has the knobs that Keep put back,
 * and `deleted` is a section that Undo brings back.
 */
type Remembered = Written & {
  isWritten: boolean;
  selected: number;
  slot: number;
  by?: string;
  play?: Partial<PlayKnobs>;
  deleted?: Section;
};
export const undoable = createValue<Remembered[]>([]);

function change(part: Partial<ChordsState>) {
  const before = chords.get();
  // The first change to the loop writes it.
  const after = { ...before, ...(part.loop && { isWritten: true }), ...part };
  stayInPlace(before, after);
  chords.set(after);
}
chords.onChange(({ selected: _selected, voice: _voice, trying: _trying, ...rest }) => save("chords", rest));

/** Whether nothing was written yet, and nothing is being tried. */
export const isEmpty = ({ isWritten, trying }: ChordsState) => !isWritten && !trying;

/** Every chord as written, with what is being tried in place. */
export const shownLoop = ({ loop, trying }: ChordsState): LoopChord[] => trying ?? loop;

/** The chords as written, with the last one held to the end of the loop. */
export const playedLoop = (state: ChordsState): LoopChord[] => fitLoop(shownLoop(state), state.bars);

/** The Play knobs as they are now. */
export const playKnobs = ({ play }: ChordsState): PlayKnobs => play;

/** What plays at any step: the loop with the Play knobs on top, some 16ths ahead of the song. */
export function createPerformance(state: ChordsState, home: number): (moved?: number) => Performance {
  const { channel, bassChannel, split, strikeAgain } = state;
  const muted = state.muted || isEmpty(state);
  const knobs = playKnobs(state);
  const loop = performLoop(playedLoop(state), knobs, home);
  return (moved = 0) => ({
    loop,
    moved,
    knobs,
    pulse: state.pulse,
    channel,
    bassChannel,
    split,
    strikeAgain,
    muted,
  });
}
export const setPulse = (part: Partial<Pulse>) => change({ pulse: { ...chords.get().pulse, ...part } });
/** Whether the first voice is struck on a step of the song by its rhythm, not because its chord starts. */
export function strikesNow({ play, pulse }: ChordsState) {
  const strike = createPulse(play);
  return (step: number) => strike(step, 0, pulse);
}
/** Strikes a step of every bar by hand, or leaves it out. Tapping back to what the rules do gives the step back to them. */
export function tapStrike(step: number) {
  const state = chords.get();
  const { [step % STEPS]: _before, ...hand } = state.pulse.hand;
  const isOn = strikesNow(state)(step) > 0;
  const isOwn = strikesNow({ ...state, pulse: { ...state.pulse, hand } })(step) > 0;
  setPulse({ hand: isOwn === !isOn ? hand : { ...hand, [step % STEPS]: !isOn } });
}

/** Whether the Bass tab plays the bass, so that the chords leave theirs out. */
export const bassElsewhere = createValue(false);
bassElsewhere.onChange((isOn) => isOn && latestStep >= 0 && keepToSong());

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
  // A bass that plays keeps to the song, so the chords do too.
  if (bassElsewhere.get()) return keepToSong();
  const at = latestStep + pushOf(after.play);
  const by = placeAfter(before, after, at + moved.by) - at;
  if (by !== moved.by) moved = { from: Math.max(1, latestStep - DRAWN_STEPS), by };
}

/** Plays the loop from where the song is. */
const keepToSong = () => void (moved = { from: Math.max(1, latestStep), by: 0 });

/** The place in a changed loop that carries on from a place in the one before. */
function placeAfter(before: ChordsState, after: ChordsState, place: number): number {
  const isSame = (["loop", "trying", "bars", "slot"] as const).every((key) => before[key] === after[key]);
  if (isSame) return place;
  const [was, now] = [playedLoop(before), playedLoop(after)];
  const steps = loopSteps(now);
  const round = Math.floor(place / loopSteps(was)) * steps;
  const { index, start } = chordIndexAt(was, place);
  const inside = Math.floor(place - start);

  const [wasShown, nowShown] = [shownLoop(before), shownLoop(after)];
  const chord = wasShown[index];
  const isSplit = wasShown.length !== nowShown.length && loopSteps(wasShown) === loopSteps(nowShown);
  const found = nowShown[index] === chord ? index : nowShown.indexOf(chord);
  // Another section carries on from the same time after its top, and so does a bridge, which shares out a chord's time.
  if (before.slot !== after.slot || (isSplit && found < 0)) return round + (mod(place, loopSteps(was)) % steps);

  const next = found < 0 ? index : found;
  // Past the end of the loop now, so it starts from the top.
  if (next >= now.length) return round + steps - 1;
  const from = round + loopSteps(now.slice(0, next));
  // A chord that was deleted makes way for the one after it, from its start.
  if (found < 0 && wasShown.length !== nowShown.length) return from - 1;
  return from + Math.min(inside, now[next].length - 1);
}

let current: {
  state: ChordsState;
  home: number;
  perform: ReturnType<typeof createPerformance>;
} | null = null;
/** What the loop plays at a step now. */
export function performanceAt(step: number): Performance {
  const state = chords.get();
  const home = harmony.key.get().root;
  if (current?.state !== state || current.home !== home) {
    current = { state, home, perform: createPerformance(state, home) };
  }
  return current.perform(movedAt(step));
}

/** The chord that is due at a step, with Push in it, and how far into it the step is. */
export function dueAt(step: number) {
  const performance = performanceAt(step);
  const at = step + aheadOf(performance);
  const { index, start, end } = chordIndexAt(performance.loop, at);
  return { index, done: (at - start) / (end - start) };
}

/** How many 16ths the loop lasts. */
export const loopLength = (state: ChordsState) => loopSteps(playedLoop(state));

/** How many 16ths a take lasts: the bars that are set, or the whole loop. */
export const takeSteps = (state: ChordsState) => (state.bars ? state.bars * STEPS : loopLength(state));

/** Plays the loop once for the box to record. */
export const chordsTake = createTake(transportOf("chords"), {
  length: () => takeSteps(chords.get()),
  begin: () => {
    chordsPlayer.stop();
    const perform = createPerformance({ ...chords.get(), muted: false }, harmony.key.get().root);
    return fromTheTop(
      createChordTakePlay(() => ({ ...perform(), noBass: bassElsewhere.get() })),
      takeSteps(chords.get()),
    );
  },
});
const play = createChordPlay((step) => ({ ...performanceAt(step), noBass: bassElsewhere.get() }));
export const chordsPlayer = transportOf("chords").add((step, at, notes) => {
  if (step < latestStep) moved = { from: 0, by: 0 };
  latestStep = step;
  play(step, at, notes);
});
chordsPlayer.onChange(() => {
  moved = { from: 0, by: 0 };
  latestStep = -1;
});
chordsPlayer.onChange(() => chordsPlayer.on && chordsTake.cancel());
/** Whether the loop is what the box plays now: from here, or from the take it recorded. */
const isHeard = () => chordsPlayer.on || chordsTake.state.get().phase !== "idle";
// The other instruments follow the loop while it plays, from here or from the box, and the key's home chord otherwise.
harmony.setSource((step) => {
  if (!isHeard() || isEmpty(chords.get())) return null;
  const performance = performanceAt(step);
  const ahead = aheadOf(performance);
  const chord = chordAt(performance.loop, step + ahead);
  return { ...chord, changesAt: chord.changesAt === null ? null : chord.changesAt - ahead };
});

/** Where a chord that is shown is in the loop as it is written, or -1 for one that is only being tried. */
function writtenIndex(index: number) {
  const { loop, trying } = chords.get();
  if (!trying || trying.length === loop.length) return index;
  return trying[index] === loop[index] ? index : loop.indexOf(trying[index]);
}
harmony.setPlaces((step) => {
  const performance = performanceAt(step);
  const ahead = aheadOf(performance);
  const { index, start, end } = chordIndexAt(performance.loop, step + ahead);
  const written = writtenIndex(index);
  return written < 0 ? null : { index: written, start: start - ahead, end: end - ahead };
});

// Hearing chords by hand, outside the loop.
const heard = new Notes(device.sendFrom("chords"), () => 0);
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
  const { notes, more = [] } = shownLoop(state)[index];
  [...notes, ...more].forEach((note, voice) =>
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

/** The voice that moves now, which the pianos and the roll show, or null. */
export const moving = createValue<number | null>(null);
/** How long a voice shows after a turn of a knob that nobody is seen to hold. */
const SHOWN_MS = 600;
let isHeld = false;
let fading: ReturnType<typeof setTimeout> | undefined;
/** Shows a voice for as long as a pointer has it. */
export function holdVoice(voice: number | null) {
  clearTimeout(fading);
  isHeld = voice !== null;
  moving.set(voice);
}
/** Shows a voice for a moment. */
export function flashVoice(voice: number) {
  if (isHeld) return;
  clearTimeout(fading);
  moving.set(voice);
  fading = setTimeout(() => moving.set(null), SHOWN_MS);
}

export const setView = (view: View) => change({ view });
export const setPlayKnob = (id: PlayKnobId, value: number) => {
  const { play } = chords.get();
  if (value !== play[id]) change({ play: { ...play, [id]: value } });
};
export const setMuted = (muted: boolean) => change({ muted });

/** Whether the Play knobs change the chords in a way Keep can write down. */
export const isKeepable = ({ play }: ChordsState) => canKeep(play);

/** The loop as its notes are heard, with the knobs on top. */
export const heardLoop = () => performLoop(chords.get().loop, chords.get().play, harmony.key.get().root);
/** Writes what is heard into the loop, so that a change by hand starts from it, and gives the selected chord's notes. */
export function writeHeard() {
  keepPlay();
  const { loop, selected } = chords.get();
  return loop[selected].notes;
}

/** Writes the chords as they sound now into the loop, and puts the knobs that made them back. */
export function keepPlay() {
  const state = chords.get();
  if (!isKeepable(state)) return;
  const { loop, knobs } = keepHeard(state.loop, state.play, harmony.key.get().root);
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
  const { loop, bars, selected, slot, isWritten } = chords.get();
  const last = undoable.get().at(-1);
  if (by && last?.by === by && last.selected === selected && last.slot === slot) return;
  undoable.set([...undoable.get().slice(1 - MOST_UNDO), { loop, bars, selected, slot, isWritten, by }]);
}

export function setBars(bars: number) {
  remember();
  change({ bars });
}

/** The last change to the section shown, or the last one deleted. */
export const lastChange = () => undoable.get().findLast(({ slot, deleted }) => deleted || slot === chords.get().slot);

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
  const { loop, bars, selected, play, deleted, isWritten } = before;
  if (deleted) return bringBack(deleted, selected);
  change({
    loop,
    bars,
    isWritten,
    selected: Math.min(selected, loop.length - 1),
    trying: null,
    play: { ...chords.get().play, ...play },
  });
}

/** Undoes the last change if this knob made it. */
export const undoKnob = (by: string) => lastChange()?.by === by && undo();

/** Every section, with the open one as it is now. */
export const sectionsNow = ({ sections, slot, loop, bars }: ChordsState): Section[] =>
  sections.map((each) => (each.id === slot ? { ...each, loop, bars } : each));
export const openedSection = (state: ChordsState) => sectionsNow(state).find(({ id }) => id === state.slot)!;

/** Opens one of these sections in place of the one shown. */
function show(sections: Section[], id: number, selected = chords.get().selected) {
  const { loop, bars } = sections.find((each) => each.id === id)!;
  silence();
  change({ sections, slot: id, loop, bars, selected: Math.min(selected, loop.length - 1), trying: null });
}
export function openSection(id: number) {
  if (id !== chords.get().slot) show(sectionsNow(chords.get()), id);
}

/** An id that neither a section nor a change to take back has. */
const newId = (sections: Section[]) => 1 + Math.max(...[...sections, ...undoable.get()].map(idOf));
const idOf = (each: Section | Remembered) => ("slot" in each ? Math.max(each.slot, each.deleted?.id ?? 0) : each.id);

/** Starts the next letter from the selected chord alone. What was written stays in its own section. */
export function newSection() {
  const state = chords.get();
  const sections = sectionsNow(state);
  const letter = nextLetter(sections);
  if (!letter) return;
  const id = newId(sections);
  const loop = [state.loop[state.selected]];
  show(inOrder([...sections, { id, letter, loop, bars: state.bars }]), id, 0);
}

/** Deletes the open section, and opens the one before it. */
export function deleteSection() {
  const state = chords.get();
  const sections = sectionsNow(state);
  if (sections.length === 1) return;
  const at = sections.findIndex(({ id }) => id === state.slot);
  const deleted = sections[at];
  const left = sections.toSpliced(at, 1);
  remember();
  undoable.set(undoable.get().with(-1, { ...undoable.get().at(-1)!, deleted }));
  show(left, left[Math.max(0, at - 1)].id);
}

/** Puts a deleted section back where it was. If its letter was given to another one since, it gets the next. */
function bringBack(deleted: Section, selected: number) {
  const sections = sectionsNow(chords.get());
  const isTaken = sections.some(({ letter }) => letter === deleted.letter);
  const letter = (isTaken && nextLetter(sections)) || deleted.letter;
  show(inOrder([...sections, { ...deleted, letter }]), deleted.id, selected);
}

const edit = (part: Partial<LoopChord>) => {
  const { loop, selected } = chords.get();
  change({ loop: loop.map((chord, i) => (i === selected ? { ...chord, ...part } : chord)), trying: null });
};

/** Moves the voices of the selected chord. */
function place(notes: number[]) {
  const { loop, selected } = chords.get();
  change({ loop: loop.with(selected, withNotes(loop[selected], notes)), trying: null });
}

/** Makes an inner note one of the four voices, in place of the one beside it, so that it can be moved and pinned. */
export function takeVoice(note: number) {
  const { loop, selected } = chords.get();
  const { notes, more = [], pins } = loop[selected];
  const above = notes.findIndex((each) => each > note);
  const voice = [above - 1, above].find((each) => each > 1 && each < VOICES - 1 && !pins[each]);
  if (voice === undefined || !more.includes(note)) return;
  const left = [...more.filter((each) => each !== note), notes[voice]];
  const linger = loop[selected].linger?.with(voice, 0);
  change({
    loop: loop.with(selected, { ...loop[selected], notes: notes.with(voice, note), more: left, linger }),
    voice,
  });
}

/** Changes the selected chord's notes and plays it, without remembering each step of a drag. */
export function setNotes(notes: number[]) {
  const { loop, selected } = chords.get();
  if (notes.every((note, i) => note === loop[selected].notes[i])) return;
  place(notes);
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
export function setChord(root: number, typeId: string, by?: string): boolean {
  const { loop, selected } = chords.get();
  const notes = voice(root, typeId, loop[selected].notes, { pinned: loop[selected] });
  if (!notes) return false;
  remember(by);
  place(notes);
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

function fitsScaled(loop: LoopChord[], by: number) {
  return loop.every(({ length }) => Number.isInteger(length * by) && length * by <= LONGEST_CHORD);
}
/** A loop with every chord this many times as long, or as it is where that doesn't fit. */
function scaled(loop: LoopChord[], bars: number, by: number): Written {
  if (by === 1 || !fitsScaled(loop, by)) return { loop, bars };
  const next = loop.map((chord) => ({
    ...chord,
    length: chord.length * by,
    linger: chord.linger?.map((late) => Math.floor(late * by)),
  }));
  return { loop: next, bars: LOOP_BARS.includes(bars * by) ? bars * by : 0 };
}
export const canScale = (by: number) => fitsScaled(chords.get().loop, by);
/** Makes every chord longer or shorter by as much, and the loop with them. */
export function scaleLoop(by: number) {
  const { loop, bars } = chords.get();
  if (!canScale(by)) return;
  remember();
  change({ ...scaled(loop, bars, by), trying: null });
}

/** Adds a copy of the selected chord after it, and selects the copy. Without any, it writes the first. */
export function addChord() {
  const { loop, selected, isWritten } = chords.get();
  if (loop.length === MAX_CHORDS) return;
  remember();
  if (!isWritten) {
    change({ loop, trying: null });
    return hear([0]);
  }
  change({ loop: loop.toSpliced(selected + 1, 0, { ...loop[selected] }), selected: selected + 1, trying: null });
}

/** Whether the selected chord can go. The last one of a section stays while there are others. */
export const canRemoveChord = ({ loop, sections, isWritten }: ChordsState) =>
  isWritten && (loop.length > 1 || sections.length === 1);
export function removeChord() {
  const { loop, selected } = chords.get();
  if (!canRemoveChord(chords.get())) return;
  silence();
  remember();
  if (loop.length === 1) return change({ loop: firstLoop().loop, isWritten: false, trying: null });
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
  change({ trying: notes && loop.with(selected, withNotes(loop[selected], notes)) });
  if (notes) hearMove();
  else silence();
}

/** Shows a changed loop without keeping it, and plays some of its chords. */
export function tryLoop(loop: LoopChord[] | null, play: number[] = []) {
  change({ trying: loop });
  if (loop && play.length) hear(play);
  else silence();
}

/** Keeps the door, line, bridge or idea being tried, in a loop of as many bars. */
export function keepTrying(bars = chords.get().bars) {
  const { trying } = chords.get();
  if (!trying) return;
  remember();
  change({ loop: trying, bars, trying: null });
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
  change({ loop, bars, play: PLAY_START, pulse: START.pulse, muted: false, selected: 0, trying: null });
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
  const { loop, bars, isWritten } = savedChords();
  undoable.set([{ loop, bars, isWritten, selected: 0, slot: chords.get().slot }, ...undoable.get()]);
  change({});
}

/** Whether there are chords to go with. */
export const isLoopWritten = () => !isEmpty(chords.get());
function firstLoop(): Written {
  return { loop: [createChord(0, "m9")], bars: FIRST_BARS };
}

/** What was saved on an earlier visit, if it still makes sense. */
function restore(value: unknown): Partial<Saved> {
  const { loop, bars, sections, slot, other, play, ...rest } = (value ?? {}) as Partial<Saved> & OldVersions;
  const isLength = (length?: number) => Number.isInteger(length) && length! >= 1 && length! <= LONGEST_CHORD;
  const isChord = (chord: LoopChord) =>
    isLength(chord?.length) &&
    chord.notes?.length === VOICES &&
    chord.pins?.length === VOICES &&
    (chord.more === undefined || (Array.isArray(chord.more) && chord.more.every(Number.isInteger)));
  // Earlier versions could fit the length to the chords, and saved a word for it.
  const written = (loop?: LoopChord[], bars?: number): Written | null =>
    Array.isArray(loop) && loop.length > 0 && loop.length <= MAX_CHORDS && loop.every(isChord)
      ? scaled(loop, LOOP_BARS.includes(bars!) ? bars! : barsFor(loop), oldScale((play ?? {}) as OldPlay))
      : null;
  const open = written(loop, bars);
  const restoreSections = (open: Written): Pick<Saved, "sections" | "slot"> => {
    const isNamed = ({ id, letter }: Section) => Number.isInteger(id) && /^[A-H]$/.test(letter);
    const found = (Array.isArray(sections) ? sections.slice(0, MAX_SECTIONS) : []).flatMap((each) => {
      const own = each && isNamed(each) && written(each.loop, each.bars);
      return own ? [{ id: each.id, letter: each.letter, ...own }] : [];
    });
    if (new Set(found.map(({ id }) => id)).size === found.length && found.some(({ id }) => id === slot)) {
      return { sections: lettered(found), slot: slot! };
    }
    const versions = slot === 1 ? [written(other?.loop, other?.bars), open] : [open, written(other?.loop, other?.bars)];
    const old = versions.flatMap((each, id) => (each ? [{ ...each, id, letter: "AB"[id] }] : []));
    return { sections: old, slot: slot === 1 ? 1 : 0 };
  };
  const own = open && { ...open, ...restoreSections(open) };
  // Earlier versions began with a chord, which isn't yours unless something was changed.
  const isOwn = (own: Written) => JSON.stringify(own.loop) !== JSON.stringify(firstLoop().loop);
  return {
    ...rest,
    ...own,
    isWritten: own !== null && (rest.isWritten ?? (own.sections.length > 1 || isOwn(own))),
    play: restorePlay(play),
    pulse: { ...START.pulse, ...rest.pulse },
  };
}

/** Earlier versions had two loops, and `slot` said which one was open. */
type OldVersions = { other?: Partial<Written> | null };
/** Knobs of earlier versions. Hits were even, in a row of `span` steps that began at `start`, and came with `gate`. */
type OldPlay = { density?: number; start?: number; span?: number; gate?: number; pace?: number };
/** How many times as long every chord lasted with Pace, which is now written into the loop. */
function oldScale({ pace = 0.5 }: OldPlay) {
  return [2, 1, 0.5][Math.round(pace * 2)];
}

/** The Play knobs from an earlier visit, without the ones that are gone. */
function restorePlay(play: Partial<PlayKnobs> & OldPlay = {}): PlayKnobs {
  const { density, start = play.shift ?? 0, span = 14 / 30, gate = 1 } = play;
  const isOld = "gate" in play || "pace" in play || density;
  const own = isOld ? { ...play, hits: density || play.hits, even: 1, cycle: span, shift: start, ring: gate } : play;
  const ids = Object.keys(PLAY_START) as PlayKnobId[];
  return Object.fromEntries(ids.map((id) => [id, own[id] ?? PLAY_START[id]])) as PlayKnobs;
}
