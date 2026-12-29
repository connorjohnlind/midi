import {
  barsFor,
  CHORD_LENGTHS,
  chordAt,
  createChord,
  createTake,
  createValue,
  fitLoop,
  type LoopChord,
  MAX_CHORDS,
  Notes,
  voice,
  STEPS,
  VOICES,
} from "@connorjohnlind/midi";
import { device, harmony, transport } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { type ChordOutput, createChordPlay, createChordTakePlay } from "./player.ts";

const FIRST_CHANNEL = 4;
const HEARD_MS = 900;
const MOST_UNDO = 100;
/** The numbers of bars a loop can be set to. */
export const LOOP_BARS = Array.from({ length: 16 }, (_, i) => i + 1);
/** The usual length of a pattern. */
const FIRST_BARS = 4;

/** The chords as written, and how long they loop. */
type Written = { loop: LoopChord[]; bars: number };
type ChordsState = ChordOutput &
  Written & {
    /** The chord being edited. */
    selected: number;
    /** The voice being edited, from 0, the bass. */
    voice: number;
    /** A door being tried in the selected chord's place. */
    trying: number[] | null;
  };

export const chords = createValue<ChordsState>({
  ...firstLoop(),
  channel: FIRST_CHANNEL,
  bassChannel: FIRST_CHANNEL,
  strikeAgain: false,
  ...restore(saved.chords),
  selected: 0,
  voice: VOICES - 1,
  trying: null,
});
/** Earlier loops, the latest last. */
export const undoable = createValue<(Written & { selected?: number })[]>([]);

const change = (part: Partial<ChordsState>) => chords.set({ ...chords.get(), ...part });
chords.onChange(({ loop, bars, channel, bassChannel, strikeAgain }) =>
  save("chords", { loop, bars, channel, bassChannel, strikeAgain }),
);

/** Every chord as written, with the door being tried in place. */
export const shownLoop = ({ loop, selected, trying }: ChordsState): LoopChord[] =>
  trying ? loop.map((chord, i) => (i === selected ? { ...chord, notes: trying } : chord)) : loop;

/** The chords that play, with the last one held to the end of the loop. */
export const playedLoop = (state: ChordsState): LoopChord[] => fitLoop(shownLoop(state), state.bars);

/** Plays the loop once for the box to record. */
export const chordsTake = createTake(transport, {
  length: () => chords.get().bars * STEPS,
  begin: () => {
    chordsPlayer.stop();
    return createChordTakePlay({ ...chords.get(), loop: playedLoop(chords.get()) });
  },
});
export const chordsPlayer = transport.add(createChordPlay(() => ({ ...chords.get(), loop: playedLoop(chords.get()) })));
chordsPlayer.onChange(() => chordsPlayer.on && chordsTake.cancel());
/** Whether the loop is what the box plays now: from here, or from the take it recorded. */
const isHeard = () => chordsPlayer.on || chordsTake.state.get().phase !== "idle";
// The other instruments follow the loop while it plays, from here or from the box, and the key's home chord otherwise.
harmony.setSource((step) => (isHeard() ? chordAt(playedLoop(chords.get()), step) : null));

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
function hear([index, ...rest]: number[]) {
  if (chordsPlayer.on || chordsTake.isOn()) return;
  silence();
  const { channel, bassChannel } = chords.get();
  shownLoop(chords.get())[index].notes.forEach((note, i) =>
    heard.start({ channel: i ? channel : bassChannel, note, velocity: 100, time: performance.now() }),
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

export function selectChord(index: number) {
  change({ selected: index, trying: null });
  hear([index]);
}

/** Remembers the loop, so `undo` can bring it back. Call before a change. */
export const remember = () =>
  undoable.set([...undoable.get().slice(1 - MOST_UNDO), { ...written(), selected: chords.get().selected }]);

const written = (): Written => ({ loop: chords.get().loop, bars: chords.get().bars });

export function setBars(bars: number) {
  remember();
  change({ bars });
}

export function undo() {
  const before = undoable.get().at(-1);
  if (!before) return;
  undoable.set(undoable.get().slice(0, -1));
  silence();
  const { selected = chords.get().selected } = before;
  change({ ...before, selected: Math.min(selected, before.loop.length - 1), trying: null });
}

const edit = (part: Partial<LoopChord>) => {
  const { loop, selected } = chords.get();
  change({ loop: loop.map((chord, i) => (i === selected ? { ...chord, ...part } : chord)), trying: null });
};

/** Moves notes without remembering each step, for a drag. */
export function setNotes(notes: number[]) {
  const { loop, selected } = chords.get();
  if (notes.every((note, i) => note === loop[selected].notes[i])) return;
  edit({ notes });
  hear([selected]);
}

export function togglePin(index: number) {
  remember();
  const { loop, selected } = chords.get();
  edit({ pins: loop[selected].pins.map((pin, i) => (i === index ? !pin : pin)) });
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

/** Makes the selected chord one length longer or shorter. */
export function stepLength(by: 1 | -1) {
  const { loop, selected } = chords.get();
  const length = CHORD_LENGTHS[CHORD_LENGTHS.indexOf(loop[selected].length) + by];
  if (!length) return;
  remember();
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
  change({ trying: notes });
  if (notes) hearMove();
  else silence();
}

export function keepDoor() {
  const { trying } = chords.get();
  if (!trying) return;
  remember();
  edit({ notes: trying });
}

/** Shows another loop without playing it. */
export function openLoop(loop: LoopChord[], bars = barsFor(loop)) {
  silence();
  undoable.set([]);
  change({ loop, bars, selected: 0, trying: null });
}

export const savedLoop = (): Written => ({ ...firstLoop(), ...restore(latest().chords) });

/** Saves the loop shown. Undo leads back to the one saved before. */
export function keepLoop() {
  undoable.set([savedLoop(), ...undoable.get()]);
  change({});
}

function firstLoop(): Written {
  return { loop: [createChord(0, "m")], bars: FIRST_BARS };
}

/** What was saved on an earlier visit, if it still makes sense. */
function restore(value: unknown): Partial<ChordOutput & Written> {
  const { loop, bars, ...output } = (value ?? {}) as Partial<ChordOutput & Written>;
  const isChord = (chord: LoopChord) =>
    CHORD_LENGTHS.includes(chord?.length) && chord.notes?.length === VOICES && chord.pins?.length === VOICES;
  const isLoop = Array.isArray(loop) && loop.length > 0 && loop.length <= MAX_CHORDS && loop.every(isChord);
  // Earlier versions could fit the length to the chords, and saved a word for it.
  return isLoop ? { ...output, loop, bars: LOOP_BARS.includes(bars!) ? bars! : barsFor(loop) } : output;
}
