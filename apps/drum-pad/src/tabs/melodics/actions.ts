import {
  createValue,
  type LineId,
  type Melody,
  type MelodySound,
  mod,
  Notes,
  putNote,
  removeNote,
  sourceOf,
  STEPS,
  withHits,
  withSeed,
  written,
} from "@connorjohnlind/midi";
import { controllerName } from "../../controller.ts";
import { controls, device, harmony, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";
import { tab } from "../../tab.ts";
import {
  dropIdea,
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
import { chords } from "../chords/chords.ts";
import { arpOf, MOST_IN_ARP, setArp } from "./arps.ts";
import { type Idea, type IdeaGroup, ideasFor } from "./ideas.ts";

export type MelodicsPage = "shape" | "keys" | "ideas";
export const LINE_NAMES = ["Line A", "Line B", "Line C", "Line D"];
export const NEW_LENGTHS = [1, 2, 3, 4, 8, 16];
const MOST_SEED = 2 ** 31;
const HEARD_MS = 400;
const OCTAVE = 12;
/** The OXI E16 sends its presses as notes 0 to 16 on channel 1. */
const HIGHEST_PRESS = 16;

/** How the page is set. The screen and an E16 share it. */
export const tools = createValue({
  page: "shape" as MelodicsPage,
  /** Which ideas are offered. */
  group: "line" as IdeaGroup,
  /** Which version of each idea is offered, from 0, the plainest. */
  take: 0,
  line: 0 as LineId,
  /** Whether a change is for every line that plays. */
  forAll: false,
  /** The step of the song the next key writes. */
  cursor: 0,
  /** How long the next note is. */
  length: 2,
  /** The chord of the loop whose notes are open. */
  chord: 0,
  /** What a key does: it gives the chord its next note, or writes a note where the song is. */
  keys: "feed" as "feed" | "play",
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
    tools.get().take,
  );
export const tryIdea = ({ id, lines }: Idea) => tryLines(id, lines);
/** Other versions of the ideas that are open. */
export function moreIdeas() {
  const { take } = tools.get();
  // What was tried goes, since its version is no longer on the page.
  dropIdea();
  setTools({ take: take + 1 });
}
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
    putNote(without(written(melody), sound), { at: mod(step, melody.steps), length, pitch: note, pinned: true }),
  );
}
export const putAt = (id: LineId, step: number, note: number, length: number, kind = "") =>
  edit(kind, [id], (melody) =>
    putNote(written(melody), { at: mod(step, melody.steps), length, pitch: note, pinned: true }),
  );
/** Takes a note out. One the rules added becomes yours instead, since they would add it again. */
export function tapSound(id: LineId, sound: MelodySound) {
  if (sound.isAdded) return placeSound(id, "", sound);
  edit("", [id], (melody) => without(written(melody), sound));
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

/** Draws other pitches and hits for each chosen line, with the settings it has. A line without any gets a few. */
export const throwDice = (by = 1) =>
  change("dice", (melody) =>
    withSeed(
      melody.notes.length ? melody : withHits(melody, FIRST_HITS),
      mod(sourceOf(melody).seed + by, MOST_SEED),
      harmony.chordAt(0),
    ),
  );
const FIRST_HITS = 5;
export const clearLines = () => change("", (melody) => ({ ...melody, notes: [] }));

/** Plays a note once, unless the line is playing already. */
const heard = new Notes(device.send, () => 0);
export function hear(id: LineId, note: number) {
  const { channel, muted } = melodics.state.get().lines[id];
  if (!muted && (melodicsPlayer.on || melodicsTake.isOn())) return;
  heard.hit({ channel, note, velocity: 100, time: performance.now() }, HEARD_MS);
}

const OTHER_HITS = 7;
/** Another rhythm for the open line, with the same pitches. */
export function otherRhythm() {
  const { line } = tools.get();
  const seed = randomSeed();
  edit("", [line], (melody) => {
    const from = written(melody);
    const { notes } = withHits({ ...from, source: undefined, notes: [], seed }, OTHER_HITS);
    return { ...from, seed, notes: notes.map((note, i) => ({ ...note, pitch: pitchOf(from, i) })) };
  });
}
/** Gives the open line a hit every few steps, the same each round. */
export const steadyRhythm = (every: number) =>
  edit("", [tools.get().line], (melody) => {
    const from = written(melody);
    return {
      ...from,
      ...{ leash: 0, even: 0, density: 0.5, shift: 0 },
      notes: Array.from({ length: Math.ceil(from.steps / every) }, (_, i) => ({
        at: i * every,
        length: Math.min(every, from.steps - i * every),
        pitch: pitchOf(from, i),
      })),
    };
  });
const pitchOf = ({ notes, low }: Melody, i: number) => (notes.length ? notes[i % notes.length].pitch : low + OCTAVE);
/** How many steps lie between the hits of a line, or null when that changes. */
export function steadyOf({ notes, steps, leash, even, density }: Melody): number | null {
  const every = notes[1]?.at;
  if (!every || leash || even || density !== 0.5 || notes.length !== Math.ceil(steps / every)) return null;
  return notes.every(({ at }, i) => at === i * every) ? every : null;
}

/** The chord whose notes are open. It is the last one when there are fewer now. */
export const openChord = () => Math.min(tools.get().chord, chords.get().loop.length - 1);
/** Adds a key to what the open line plays over a chord, or writes it as a note. */
export function pressKey(note: number, chord = openChord()) {
  const { line, keys } = tools.get();
  setTools({ chord });
  if (keys === "play") return writeKey(note);
  const { melody } = melodics.state.get().lines[line];
  if (!melody.notes.length) otherRhythm();
  const arp = arpOf(melody, chord);
  if (arp.length < MOST_IN_ARP) setArp(line, chord, [...arp, note]);
  hear(line, note);
}

/** Writes a key where the song is, or at the cursor while nothing plays, which then moves on. */
export function writeKey(note: number) {
  const { line, cursor, length } = tools.get();
  const now = stepNow();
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
  pressKey(note);
  return true;
});
