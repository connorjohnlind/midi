import {
  CHORD_LENGTHS,
  chordAt,
  createChord,
  createValue,
  type LoopChord,
  MAX_CHORDS,
  Notes,
  voice,
  VOICES,
} from "@connorjohnlind/midi";
import { device, harmony, transport } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { type ChordOutput, createChordPlay } from "./player.ts";

const FIRST_CHANNEL = 4;
const HEARD_MS = 900;
const MOST_UNDO = 100;

type ChordsState = ChordOutput & {
  loop: LoopChord[];
  /** The chord being edited. */
  selected: number;
  /** The voice being edited, from 0, the bass. */
  voice: number;
  /** A door being tried in the selected chord's place. */
  trying: number[] | null;
};

export const chords = createValue<ChordsState>({
  loop: firstLoop(),
  channel: FIRST_CHANNEL,
  bassChannel: FIRST_CHANNEL,
  strikeAgain: false,
  ...restore(saved.chords),
  selected: 0,
  voice: VOICES - 1,
  trying: null,
});
/** Earlier loops, the latest last. */
export const undoable = createValue<LoopChord[][]>([]);

const change = (part: Partial<ChordsState>) => chords.set({ ...chords.get(), ...part });
chords.onChange(({ loop, channel, bassChannel, strikeAgain }) =>
  save("chords", { loop, channel, bassChannel, strikeAgain }),
);

/** The loop as it sounds, with the door being tried in place. */
export const soundingLoop = ({ loop, selected, trying }: ChordsState): LoopChord[] =>
  trying ? loop.map((chord, i) => (i === selected ? { ...chord, notes: trying } : chord)) : loop;

export const chordsPlayer = transport.add(
  createChordPlay(() => ({ ...chords.get(), loop: soundingLoop(chords.get()) })),
);
// The other instruments follow the loop while it plays, and the key's home chord otherwise.
harmony.setSource((step) => (chordsPlayer.on ? chordAt(soundingLoop(chords.get()), step) : null));

// Hearing chords by hand, outside the loop.
const heard = new Notes(device.send, () => 0);
let nextHeard: ReturnType<typeof setTimeout> | undefined;
device.onLeave(silence);
chordsPlayer.onChange(silence);

export function silence() {
  clearTimeout(nextHeard);
  heard.endAll();
}

/** Plays chords one after another. While the loop plays they are heard there instead. */
function hear([first, ...rest]: number[][]) {
  if (chordsPlayer.on) return;
  silence();
  const { channel, bassChannel } = chords.get();
  first.forEach((note, i) =>
    heard.start({ channel: i ? channel : bassChannel, note, velocity: 100, time: performance.now() }),
  );
  nextHeard = setTimeout(() => (rest.length ? hear(rest) : silence()), HEARD_MS);
}

/** Plays the selected chord between its neighbors. */
function hearInPlace() {
  const { selected } = chords.get();
  const loop = soundingLoop(chords.get()).map(({ notes }) => notes);
  const { length } = loop;
  if (length === 1) return hear(loop);
  hear([loop[(selected - 1 + length) % length], loop[selected], loop[(selected + 1) % length]]);
}

export const setOutput = (part: Partial<ChordOutput>) => {
  silence();
  change(part);
};
export const selectVoice = (index: number) => change({ voice: index });

export function selectChord(index: number) {
  change({ selected: index, trying: null });
  hearInPlace();
}

/** Remembers the loop, so `undo` can bring it back. Call before a change. */
export const remember = () => undoable.set([...undoable.get().slice(1 - MOST_UNDO), chords.get().loop]);

export function undo() {
  const loop = undoable.get().at(-1);
  if (!loop) return;
  undoable.set(undoable.get().slice(0, -1));
  change({ loop, selected: Math.min(chords.get().selected, loop.length - 1), trying: null });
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
  hear([notes]);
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
  hearInPlace();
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
  remember();
  change({ loop: loop.toSpliced(selected, 1), selected: Math.max(0, selected - 1), trying: null });
}

/** Hears a door in place without changing the loop, or goes back when it is null. */
export function tryDoor(notes: number[] | null) {
  change({ trying: notes });
  if (notes) hearInPlace();
  else silence();
}

export function keepDoor() {
  const { trying } = chords.get();
  if (!trying) return;
  remember();
  edit({ notes: trying });
}

/** Shows another loop without playing it. */
export function openLoop(loop: LoopChord[]) {
  silence();
  undoable.set([]);
  change({ loop, selected: 0, trying: null });
}

export const savedLoop = () => restore(latest().chords).loop ?? firstLoop();

/** Saves the loop shown. Undo leads back to the one saved before. */
export function keepLoop() {
  undoable.set([savedLoop(), ...undoable.get()]);
  change({});
}

function firstLoop(): LoopChord[] {
  return [createChord(0, "m")];
}

/** What was saved on an earlier visit, if it still makes sense. */
function restore(value: unknown): Partial<ChordOutput & { loop: LoopChord[] }> {
  const { loop, ...output } = (value ?? {}) as Partial<ChordOutput & { loop: LoopChord[] }>;
  const isChord = (chord: LoopChord) =>
    CHORD_LENGTHS.includes(chord?.length) && chord.notes?.length === VOICES && chord.pins?.length === VOICES;
  const isLoop = Array.isArray(loop) && loop.length > 0 && loop.length <= MAX_CHORDS && loop.every(isChord);
  return isLoop ? { ...output, loop } : output;
}
