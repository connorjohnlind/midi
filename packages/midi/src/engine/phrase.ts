/** Notes you write yourself: up to 16, one after another, as scale steps from the chord's home note. Pure functions, like the rules of a row. */
import type { Chord } from "./harmony.ts";
import {
  homeNote,
  type Knobs,
  lanesOf,
  type LineNote,
  mod,
  moveBy,
  registerNote,
  type Row,
  shiftSteps,
  transposeAt,
} from "./lanes.ts";
import { mix, random } from "./rhythm.ts";

export const SLOTS = 16;
export const MOST_SLOT_STEPS = 16;
export const MOST_PHRASE_STEPS = 128;
/** The length a new note starts with. */
export const NEW_SLOT_STEPS = 2;
const MOST_DEGREE = 14;
const OCTAVE = 12;
/** The keys above the lowest one of a 25-key keyboard. */
export const KEYS_ABOVE = 24;
/** The Gate setting where every note lasts its whole length. */
const FULL_GATE = 0.6;
const LEAST_GATE = 0.25;
const MUTATE_MOVES = [-2, -1, 1, 2];

export type Slot = {
  /** Scale steps above or below the home note. */
  degree: number;
  /** Semitones added to that, for a note outside the scale. */
  alter: number;
  /** A note, or a rest. */
  on: boolean;
  /** In steps. At 0 the slot is empty and the next one follows at once. */
  length: number;
  /** Mutate leaves it alone. */
  pinned?: boolean;
};

/** What a note is measured against: the home note and scale of a chord, and the lowest of the line's 25 keys. */
export type Place = { home: number; scale: number[]; low: number };

export const emptySlot = (): Slot => ({ degree: 0, alter: 0, on: true, length: 0 });
export const stepsIn = (slots: Slot[]) => slots.reduce((sum, { length }) => sum + length, 0);
export const isNote = ({ on, length }: Slot) => on && length > 0;
/** The slots that play when only the first `loop` notes do, with the rests after them. The others are empty, so every slot keeps its place. */
export function looped(slots: Slot[], loop: number | null | undefined): Slot[] {
  if (loop == null) return slots;
  let notes = 0;
  return slots.map((slot) => {
    if (isNote(slot)) notes++;
    return notes > loop ? { ...slot, length: 0 } : slot;
  });
}
/** The step each slot starts on. */
export const startsOf = (slots: Slot[]) => slots.map((_, i) => stepsIn(slots.slice(0, i)));

/** The C under a line's register. The line stays on the 25 keys from there up. */
export const lowestKey = (knobs: Knobs) => Math.floor((registerNote(knobs) - 5) / OCTAVE) * OCTAVE;

export const placeIn = (knobs: Knobs, chord: Pick<Chord, "root" | "scale">): Place => ({
  home: homeNote(knobs, chord),
  scale: chord.scale,
  low: lowestKey(knobs),
});

/** Moves a note by octaves until it is on the 25 keys. */
export function onKeys(note: number, low: number): number {
  while (note < low) note += OCTAVE;
  while (note > low + KEYS_ABOVE) note -= OCTAVE;
  return note;
}

/** The MIDI note a slot plays. `moved` is what Transpose adds, in scale steps. */
export const slotNote = ({ degree, alter }: Slot, { home, scale, low }: Place, moved = 0) =>
  onKeys(moveBy(home, degree + moved, scale) + alter, low);

/** The scale step and semitones of a MIDI note: the opposite of `slotNote`. */
export function degreeOf(note: number, { home, scale }: Place): Pick<Slot, "degree" | "alter"> {
  let degree = 0;
  while (moveBy(home, degree + 1, scale) <= note) degree++;
  while (moveBy(home, degree, scale) > note) degree--;
  return { degree, alter: note - moveBy(home, degree, scale) };
}

/** Moves a slot along the scale, and stops at the ends of the 25 keys. A rest or an empty slot becomes a note first. */
export function turnSlot(slot: Slot, steps: number, place: Place): Slot {
  const { low, scale } = place;
  let note = slotNote(slot, place);
  for (let left = Math.abs(steps); left > 0; left--) {
    const next = moveBy(note, Math.sign(steps), scale);
    if (next < low || next > low + KEYS_ABOVE) break;
    note = next;
  }
  return { ...wake(slot), ...degreeOf(note, place) };
}

/** The slot as a note, with a length if it had none. */
export const wake = (slot: Slot): Slot => ({ ...slot, on: true, length: slot.length || NEW_SLOT_STEPS });

/** Changes slot `i`, and keeps the whole phrase within its longest length. */
export function withSlot(slots: Slot[], i: number, slot: Slot): Slot[] {
  const room = MOST_PHRASE_STEPS - stepsIn(slots) + slots[i].length;
  const length = Math.max(0, Math.min(MOST_SLOT_STEPS, room, slot.length));
  return slots.with(i, { ...slot, length });
}

/** Adds a copy of a slot after it, in the place of the next empty one. Returns the same slots when all are taken. */
export function addAfter(slots: Slot[], i: number): Slot[] {
  const free = slots.findIndex(({ length }, at) => at > i && !length);
  const at = free < 0 ? slots.findIndex(({ length }) => !length) : free;
  if (at < 0 || stepsIn(slots) + slots[i].length > MOST_PHRASE_STEPS) return slots;
  const copy = { ...slots[i], pinned: false };
  return at > i ? slots.toSpliced(at, 1).toSpliced(i + 1, 0, copy) : slots.toSpliced(i + 1, 0, copy).toSpliced(at, 1);
}

/** Takes a slot out, and closes the gap. */
export const without = (slots: Slot[], i: number): Slot[] => [...slots.toSpliced(i, 1), emptySlot()];

/** Which slot starts at a place in the phrase, or -1. */
const slotAt = (slots: Slot[], position: number) => {
  const starts = startsOf(slots);
  return slots.findIndex((slot, i) => starts[i] === position && isNote(slot));
};

/** Which slot a line is in, `step` steps after the phrase first started, or -1 when there are none. */
export function slotDuring(slots: Slot[], knobs: Knobs, step: number): number {
  const position = mod(step - shiftSteps(knobs), stepsIn(slots) || 1);
  return startsOf(slots).findLastIndex((start, i) => slots[i].length > 0 && start <= position);
}

/** The step where a slot starts now, or starts next, counted in the same way. */
export function nextStartOf(slots: Slot[], i: number, knobs: Knobs, step: number): number {
  const total = stepsIn(slots) || 1;
  const wait = mod(startsOf(slots)[i] + shiftSteps(knobs) - step, total);
  const isNow = wait > 0 && total - wait < slots[i].length;
  return Math.max(0, step + wait - (isNow ? total : 0));
}

/** What the phrase starts at a step, or null. `since` is the steps since the phrase first started. Drop and Accent use the lanes of a row, which count from the start of the song. */
export function phraseNoteAt(
  slots: Slot[],
  row: Row,
  knobs: Knobs,
  step: number,
  chord: Pick<Chord, "root" | "scale">,
  since = step,
): LineNote | null {
  const total = stepsIn(slots);
  if (!total) return null;
  const cell = slotAt(slots, mod(since - shiftSteps(knobs), total));
  const lanes = lanesOf(row, knobs);
  if (cell < 0 || !lanes.mask[step % lanes.mask.length]) return null;
  const { length } = slots[cell];
  const gap = gapAfter(slots, cell);
  return {
    step,
    cell,
    note: slotNote(slots[cell], placeIn(knobs, chord), transposeAt(row, knobs, step)),
    accent: lanes.accent[step % lanes.accent.length],
    slide: lanes.slide[step % lanes.slide.length],
    own: { length: soundingSteps(length, gap, knobs.gate), reach: gap === length ? gap : 0 },
  };
}

/** Steps from one note to the next one, over any rests. */
function gapAfter(slots: Slot[], i: number): number {
  let gap = slots[i].length;
  for (let by = 1; by <= slots.length; by++) {
    const next = slots[(i + by) % slots.length];
    if (isNote(next)) break;
    gap += next.length;
  }
  return gap;
}

/** Gate shortens a note at first, then lets it ring over the rests after it, up to the next note. */
function soundingSteps(length: number, gap: number, gate: number): number {
  if (gate >= FULL_GATE) return mix(length, gap, (gate - FULL_GATE) / (1 - FULL_GATE));
  return length * mix(LEAST_GATE, 1, gate / FULL_GATE);
}

/** At a slow tick, may move one of the notes that play a step or two. Returns the same slots when nothing changes. */
export function mutateSlots(slots: Slot[], seed: number, knobs: Knobs, tick: number, loop?: number | null): Slot[] {
  if (random(seed, 7, tick) >= knobs.mutate) return slots;
  const free = looped(slots, loop).flatMap((slot, i) => (isNote(slot) && !slot.pinned ? [i] : []));
  if (!free.length) return slots;
  const i = free[Math.floor(random(seed, 8, tick) * free.length)];
  const by = MUTATE_MOVES[Math.floor(random(seed, 9, tick) * MUTATE_MOVES.length)];
  const moved = slots[i].degree + by;
  return slots.with(i, { ...slots[i], degree: Math.abs(moved) > MOST_DEGREE ? slots[i].degree - by : moved });
}

/** A note to copy: when it starts in the phrase, and how long it lasts. */
export type PhraseNote = { at: number; note: number; length: number; place: Place };

/** Writes notes into slots, with rests between them where there is room for both. Returns null when even the notes don't fit. */
export function slotsFrom(notes: PhraseNote[], steps: number): Slot[] | null {
  const fill = (withRests: boolean) => {
    const slots: Slot[] = [];
    const rest = (left: number) => {
      for (; left > 0; left -= MOST_SLOT_STEPS)
        slots.push({ ...emptySlot(), on: false, length: Math.min(left, MOST_SLOT_STEPS) });
    };
    rest(notes[0]?.at ?? steps);
    notes.forEach(({ at, note, length, place }, i) => {
      const gap = (notes[i + 1]?.at ?? steps) - at;
      const held = Math.min(gap, MOST_SLOT_STEPS, withRests ? Math.max(1, length) : gap);
      slots.push({ ...degreeOf(onKeys(note, place.low), place), on: true, length: held });
      rest(gap - held);
    });
    return slots;
  };
  const slots = [true, false].map(fill).find(({ length }) => length <= SLOTS);
  return slots ? [...slots, ...Array.from({ length: SLOTS - slots.length }, emptySlot)] : null;
}
