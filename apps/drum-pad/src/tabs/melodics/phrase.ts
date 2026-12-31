import {
  addAfter,
  createValue,
  degreeOf,
  emptySlot,
  KEYS_ABOVE,
  type LineId,
  Notes,
  onKeys,
  type Slot,
  slotDuring,
  slotNote,
  SLOTS,
  turnSlot,
  wake,
  withSlot,
  without,
} from "@connorjohnlind/midi";
import { controllerName } from "../../controller.ts";
import { fullName } from "../../keyLayout.ts";
import { controls, device, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";
import { melodics, melodicsPlayer, melodicsTake } from "./melodics.ts";

const HEARD_MS = 400;
/** Changes of one kind to one note, this close together, are undone as one. */
const SAME_CHANGE_MS = 1000;
/** The OXI E16 sends its presses as notes 0 to 16 on channel 1. */
const HIGHEST_PRESS = 16;

/** The slot the next key writes, on each line. */
export const chosen = createValue<[number, number]>([0, 0]);
/** The line whose notes are on the screen, or null. A MIDI keyboard writes to it. */
export const openLine = createValue<LineId | null>(null);
/** The channel to take a MIDI keyboard's notes from on any input, or 0 for every channel of an input of its own. */
export const keyboardChannel = createValue(saved.keyboardChannel ?? 0);
keyboardChannel.onChange((channel) => save("keyboardChannel", channel));

export const songStepNow = () => transport.stepAt(performance.now()) ?? 0;

export function choose(id: LineId, slot: number) {
  const next: [number, number] = [...chosen.get()];
  next[id] = slot;
  chosen.set(next);
}

/** The slot whose knob is held. A key writes that one, and the next key is still for the chosen one. */
let held: number | null = null;
export const hold = (slot: number | null) => void (held = slot);

/** What a line's own notes look like at a step, or null while it has none. */
export function readPhrase(id: LineId, step: number | null) {
  const slots = melodics.slotsOf(id);
  if (!slots) return null;
  const { knobs, muted } = melodics.state.get().lines[id];
  const at = step ?? 0;
  const played = melodics.playedOf(id);
  const since = melodics.phraseStep(at);
  const noteOf = (slot: Slot, i: number) => slotNote(slot, melodics.placeOf(id, i, at));
  const during = step === null || muted ? -1 : slotDuring(played, knobs, since);
  const start = during < 0 ? null : melodics.startOf(id, during, at);
  // Drop can silence it, and Transpose can move it.
  const sounding = start === null || start > at ? null : melodics.noteOf(id, start);
  return { slots, played, knobs, muted, since, noteOf, now: sounding ? during : -1, sounding: sounding?.note ?? null };
}

let last = { key: "", time: -Infinity };
function change(id: LineId, key: string, next: (slots: Slot[]) => Slot[]) {
  melodics.usePhrase(id, true, songStepNow());
  const slots = melodics.slotsOf(id)!;
  const changed = next(slots);
  if (changed === slots) return;
  const now = performance.now();
  melodics.setSlots(id, changed, key !== last.key || now - last.time > SAME_CHANGE_MS);
  last = { key, time: now };
}
/** The next change is undone by itself. */
const separate = () => void (last = { key: "", time: -Infinity });

const placeOf = (id: LineId, slot: number) => melodics.placeOf(id, slot, songStepNow());

/** What a slot is now: its note name, "rest" or "empty", and how high on the keys, from 0 to 1. */
export function slotNow(id: LineId, slot: number) {
  const now = melodics.slotsOf(id)?.[slot];
  if (!now?.length) return { name: "empty", height: 0, length: 0 };
  if (!now.on) return { name: "rest", height: 0, length: now.length };
  const place = placeOf(id, slot);
  const note = slotNote(now, place);
  return { name: fullName(note), height: (note - place.low) / KEYS_ABOVE, length: now.length };
}

/** Plays a note once, unless the line is playing already. */
const heard = new Notes(device.send, () => 0);
function hear(id: LineId, note: number) {
  const { channel, muted } = melodics.state.get().lines[id];
  if (!muted && (melodicsPlayer.on || melodicsTake.isOn())) return;
  heard.hit({ channel, note, velocity: 100, time: performance.now() }, HEARD_MS);
}

export function turnNote(id: LineId, slot: number, steps: number) {
  choose(id, slot);
  change(id, `${id} note ${slot}`, (slots) => withSlot(slots, slot, turnSlot(slots[slot], steps, placeOf(id, slot))));
  hear(id, slotNote(melodics.slotsOf(id)![slot], placeOf(id, slot)));
}

export function turnLength(id: LineId, slot: number, steps: number) {
  choose(id, slot);
  change(id, `${id} length ${slot}`, (slots) =>
    withSlot(slots, slot, { ...slots[slot], length: slots[slot].length + steps }),
  );
}

/** Makes a slot a note or a rest. An empty one becomes a note. */
export function toggleRest(id: LineId, slot: number) {
  separate();
  choose(id, slot);
  change(id, "rest", (slots) => {
    const now = slots[slot];
    return withSlot(slots, slot, now.length ? { ...now, on: !now.on } : wake(now));
  });
}

export function togglePin(id: LineId, slot: number) {
  separate();
  choose(id, slot);
  change(id, "pin", (slots) => slots.with(slot, { ...slots[slot], pinned: !slots[slot].pinned }));
}

/** Writes a key into the held slot, or into the chosen one and moves on to the next. */
export function writeKey(id: LineId, note: number) {
  separate();
  const slot = held ?? chosen.get()[id];
  change(id, "key", (slots) => withSlot(slots, slot, { ...wake(slots[slot]), ...degreeOf(note, placeOf(id, slot)) }));
  hear(id, note);
  if (held === null) choose(id, (slot + 1) % SLOTS);
}

export function addNote(id: LineId) {
  separate();
  const slot = chosen.get()[id];
  const before = melodics.slotsOf(id);
  change(id, "add", (slots) => addAfter(slots, slot));
  if (melodics.slotsOf(id) !== before) choose(id, Math.min(slot + 1, SLOTS - 1));
}

export function removeNote(id: LineId) {
  separate();
  change(id, "remove", (slots) => without(slots, chosen.get()[id]));
}

export function clearNotes(id: LineId) {
  separate();
  change(id, "clear", () => Array.from({ length: SLOTS }, emptySlot));
  melodics.setLoop(id, SLOTS);
  choose(id, 0);
}

export function copyLine(id: LineId) {
  separate();
  melodics.copyInto(id, songStepNow());
  choose(id, 0);
}

export function goBack(id: LineId) {
  separate();
  melodics.back(id);
}

controls.push((source, data) => {
  const id = openLine.get();
  const [status, note, velocity] = data;
  if (id === null || (status & 0xf0) !== 0x90 || !velocity) return false;
  const channel = (status & 0xf) + 1;
  if (channel === 1 && note <= HIGHEST_PRESS) return false;
  const { inputs, output } = device.state.get();
  const name = inputs.find((input) => input.id === source)?.name;
  const isOwnInput = name !== output?.name && name !== controllerName.get();
  if (keyboardChannel.get() ? channel !== keyboardChannel.get() : !isOwnInput) return false;
  writeKey(id, onKeys(note, placeOf(id, chosen.get()[id]).low));
  return true;
});
