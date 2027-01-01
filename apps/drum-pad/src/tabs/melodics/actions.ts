import {
  createValue,
  type LineId,
  type Melody,
  type MelodySound,
  mod,
  Notes,
  putNote,
  removeNote,
  STEPS,
} from "@connorjohnlind/midi";
import { controllerName } from "../../controller.ts";
import { controls, device, harmony, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";
import { tab } from "../../tab.ts";
import {
  edit,
  keepIdea,
  melodics,
  melodicsPlayer,
  melodicsTake,
  randomSeed,
  soundsIn,
  trying,
  tryLines,
} from "./melodics.ts";
import { type Idea, type IdeaGroup, ideasFor, newTune } from "./ideas.ts";

export type MelodicsPage = "ideas" | "knobs" | "keys" | "lines";
export const LINE_NAMES = ["Line A", "Line B", "Line C", "Line D"];
export const NEW_LENGTHS = [1, 2, 3, 4, 8, 16];
const MOST_SEED = 2 ** 31;
const HEARD_MS = 400;
/** The OXI E16 sends its presses as notes 0 to 16 on channel 1. */
const HIGHEST_PRESS = 16;

/** How the page is set. The screen and an E16 share it. */
export const tools = createValue({
  page: "ideas" as MelodicsPage,
  /** Which ideas are offered. */
  group: "notes" as IdeaGroup,
  /** Which new tunes are offered. */
  seed: randomSeed(),
  line: 0 as LineId,
  /** Whether a change is for every line that plays. */
  forAll: false,
  /** The step of the song the next key writes. */
  cursor: 0,
  /** How long the next note is. */
  length: 2,
  /** Whether keys are written where the song is. */
  live: false,
  /** The bar of the overview that stays open, or null to follow the song. */
  view: null as number | null,
});
export const setTools = (part: Partial<ReturnType<typeof tools.get>>) => tools.set({ ...tools.get(), ...part });

/** The lines a change is for. */
export function chosenLines(): LineId[] {
  const { line, forAll } = tools.get();
  const playing = melodics.state.get().lines.flatMap(({ muted }, id) => (muted ? [] : [id]));
  return forAll && playing.length ? playing : [line];
}
/** Changes every chosen melody. Changes of one `kind` close together are undone as one. */
export const change = (kind: string, make: (melody: Melody) => Melody) =>
  edit(kind && `${kind} ${chosenLines().join()}`, chosenLines(), make);

const stepNow = () => transport.stepAt(performance.now());

/** The ideas of the group that is open, from the lines as they were before one was tried. */
export const ideasNow = (): Idea[] =>
  ideasFor(
    tools.get().group,
    trying.get()?.before ?? melodics.state.get().lines,
    tools.get().line,
    chosenLines(),
    harmony.key.get(),
    tools.get().seed,
  );
export const tryIdea = ({ id, lines }: Idea) => tryLines(id, lines);
export const moreTunes = () => setTools({ seed: randomSeed() });
/** Opens another way to work. What plays now, a tried idea too, goes along as the start. */
export function openPage(part: { page?: MelodicsPage; group?: IdeaGroup }) {
  keepIdea();
  setTools(part);
}

const LEAST_BARS = 4;
/** How many bars the overview has: enough for the longest line. */
export const barsInView = () =>
  Math.max(LEAST_BARS, ...melodics.state.get().lines.map(({ melody }) => Math.ceil(melody.steps / STEPS)));
/** The bar that is shown: the one that was opened, or the one that plays. */
export function shownBar(step: number | null) {
  const { view } = tools.get();
  const bars = barsInView();
  const now = step === null ? 0 : Math.floor(step / STEPS);
  return view === null ? now : now - (now % bars) + (view % bars);
}
/** Keeps a bar of the overview open, or follows the song again. The next key goes there. */
export function openBar(view: number) {
  const { view: before, cursor } = tools.get();
  setTools(view === before ? { view: null } : { view, cursor: view * STEPS + (cursor % STEPS) });
}

/* A note changed by hand is written as it is heard, and stays there from then on. */

/** The melody without the note that gives a sound. One that was added has no note of its own. */
const without = (melody: Melody, { isAdded, index }: MelodySound) =>
  isAdded ? melody : removeNote(melody, melody.notes[index].at);

/** Writes a sound where it is heard, or somewhere else. */
export function placeSound(
  id: LineId,
  kind: string,
  sound: MelodySound,
  to: { step?: number; note?: number; length?: number } = {},
) {
  const { step = sound.step, note = sound.note, length = sound.length } = to;
  edit(kind, [id], (melody) =>
    putNote(without(melody, sound), { at: mod(step, melody.steps), length, pitch: note, pinned: true }),
  );
}
export const putAt = (id: LineId, step: number, note: number, length: number, kind = "") =>
  edit(kind, [id], (melody) => putNote(melody, { at: mod(step, melody.steps), length, pitch: note, pinned: true }));
/** Takes a note out. One the rules added becomes yours instead, since they would add it again. */
export function tapSound(id: LineId, sound: MelodySound) {
  if (sound.isAdded) return placeSound(id, "", sound);
  edit("", [id], (melody) => without(melody, sound));
}
/** Puts a hit on an empty step, on the note before it, or takes a hit out. */
export function tapStep(id: LineId, step: number) {
  const sounds = soundsIn(id, Math.floor(step / STEPS));
  const sound = sounds.find((each) => each.step === step);
  if (sound) return tapSound(id, sound);
  const before = sounds.findLast((each) => each.step < step) ?? sounds[0];
  putAt(id, step, before?.note ?? melodics.state.get().lines[id].melody.low + 12, 1);
}
export const togglePin = (id: LineId, sound: MelodySound) => {
  const isPinned = !sound.isAdded && melodics.state.get().lines[id].melody.notes[sound.index].pinned;
  if (!isPinned) return placeSound(id, "", sound);
  edit("", [id], (melody) => ({
    ...melody,
    notes: melody.notes.map((note, i) => (i === sound.index ? { ...note, pinned: false } : note)),
  }));
};

/** Plays another tune in place of each chosen line. */
export const nextTune = (by = 1) =>
  change("tune", (melody) => newTune(melody, mod(melody.seed + by, MOST_SEED), harmony.chordAt(0)));
export const clearLines = () => change("", (melody) => ({ ...melody, notes: [] }));

/** Plays a note once, unless the line is playing already. */
const heard = new Notes(device.send, () => 0);
export function hear(id: LineId, note: number) {
  const { channel, muted } = melodics.state.get().lines[id];
  if (!muted && (melodicsPlayer.on || melodicsTake.isOn())) return;
  heard.hit({ channel, note, velocity: 100, time: performance.now() }, HEARD_MS);
}

/** Writes a key at the cursor and moves on, or where the song is while Live is on. */
export function writeKey(note: number) {
  const { line, live, cursor, length } = tools.get();
  const now = live ? stepNow() : null;
  if (now !== null) {
    putAt(line, now, note, length, "live");
    return;
  }
  putAt(line, cursor, note, length);
  hear(line, note);
  moveCursor(cursor + length);
}
export const moveCursor = (step: number) => {
  const cursor = mod(step, barsInView() * STEPS);
  setTools({ cursor, view: Math.floor(cursor / STEPS) });
};

/** The channel to take a MIDI keyboard's notes from on any input, or 0 for every channel of an input of its own. */
export const keyboardChannel = createValue(saved.keyboardChannel ?? 0);
keyboardChannel.onChange((channel) => save("keyboardChannel", channel));

controls.push((source, data) => {
  const [status, note, velocity] = data;
  if (tab.get() !== "melodics" || tools.get().page !== "keys" || (status & 0xf0) !== 0x90 || !velocity) return false;
  const channel = (status & 0xf) + 1;
  if (channel === 1 && note <= HIGHEST_PRESS) return false;
  const { inputs, output } = device.state.get();
  const name = inputs.find((input) => input.id === source)?.name;
  const isOwnInput = name !== output?.name && name !== controllerName.get();
  if (keyboardChannel.get() ? channel !== keyboardChannel.get() : !isOwnInput) return false;
  writeKey(note);
  return true;
});
