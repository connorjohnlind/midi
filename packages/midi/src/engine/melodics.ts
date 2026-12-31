import { type Harmony, homeChord } from "./harmony.ts";
import {
  barsPerTick,
  mutate,
  newRow,
  noteAt,
  shiftSteps,
  START,
  transposeAt,
  type Knobs,
  type LineNote,
  type Row,
} from "./lanes.ts";
import type { Notes, SoundingNote } from "./notes.ts";
import {
  isNote,
  looped,
  mutateSlots,
  nextStartOf,
  phraseNoteAt,
  type PhraseNote,
  placeIn,
  type Slot,
  slotNote,
  slotsFrom,
  startsOf,
  stepsIn,
} from "./phrase.ts";
import { STEPS, TICKS_PER_STEP, writtenVelocity } from "./rhythm.ts";
import { TAKE_GAP_TICKS } from "./take.ts";
import type { StepTime } from "./transport.ts";
import { createValue, type Value } from "./value.ts";

const MOST_ROWS = 16;
const RESTART_STEPS = 8 * STEPS;
/** The lengths to copy into your own notes, longest first, for the first whose notes fit. */
const COPY_STEPS = [128, 64, 48, 32, 16];
const COPY_ROW_STEPS = 32;
const SLIDE_REACH = 4;
const SLIDE_OVERLAP = 0.12;

/** `step` counts from 0, and `length` is in steps. */
export type WrittenNote = { step: number; note: number; length: number; velocity: number };
/** A melody with every note written out, one at a time and in order. It repeats after `steps`. */
export type WrittenLine = { steps: number; notes: WrittenNote[] };

export type Line = {
  knobs: Knobs;
  row: Row;
  /** Earlier rows, newest last. */
  past: Row[];
  /** Counts slow ticks, so a rewrite never repeats when the song starts again. */
  ticks: number;
  /** 1-16. */
  channel: number;
  muted: boolean;
  /** Whether the row waits during rests. */
  everyHit: boolean;
  /** Plays instead of the row, when there is one. */
  written?: WrittenLine | null;
  /** The notes you wrote. They play instead of all the rest while `isOn`. */
  phrase?: {
    slots: Slot[];
    past: Slot[][];
    isOn: boolean;
    /** How many of the notes play before they start again. All of them when it is missing. */
    loop?: number | null;
    /** Whether the chords move the notes. Otherwise they stay where they were written, in the key. */
    follows?: boolean;
  };
};
/** What a line plays. */
export type LineSource = "row" | "written" | "phrase";
export type LineId = 0 | 1;
export type MelodicsState = {
  lines: [Line, Line];
  /** Whether line B reads line A's row, or the notes you wrote on A. */
  linked: boolean;
  /** Whether every lane starts again every 8 bars. */
  restart: boolean;
};

const line = (seed: number, channel: number, knobs: Partial<Knobs>, muted: boolean): Line => ({
  knobs: { ...START, ...knobs },
  row: newRow(seed),
  past: [],
  ticks: 0,
  channel,
  muted,
  everyHit: false,
});

export const melodicsStart = (): MelodicsState => ({
  lines: [line(14, 2, {}, false), line(28, 3, { register: 0.75, density: 0.4, slide: 0 }, true)],
  linked: false,
  restart: false,
});

/** Two evolving lines. `state` changes on every edit and rewrite; `play` goes to a `Transport`. */
export function createMelodics(harmony: Harmony, first: MelodicsState = melodicsStart()) {
  const state: Value<MelodicsState> = createValue(first);
  const last: [LineNote | null, LineNote | null] = [null, null];
  const sounding: [SoundingNote | null, SoundingNote | null] = [null, null];

  // Where the notes you wrote last started over, and where they will next. A song that starts again does it by itself.
  let origin = { from: 0, next: 0 };
  let latestStep = -1;

  const change = (id: LineId, part: Partial<Line>) => {
    const lines: [Line, Line] = [...state.get().lines];
    lines[id] = { ...lines[id], ...part };
    state.set({ ...state.get(), lines });
  };
  /** The line whose row a line reads. */
  const ownerOf = (id: LineId): LineId => (state.get().linked ? 0 : id);
  const rowOf = (id: LineId) => state.get().lines[ownerOf(id)].row;
  const writtenAt = (id: LineId, step: number) => {
    const { written } = state.get().lines[id];
    return written?.notes.find((note) => note.step === step % written.steps) ?? null;
  };
  /** Back returns to the row before, unless `remember` is false. */
  const setRow = (id: LineId, row: Row, remember = true) => {
    const owner = ownerOf(id);
    if (!remember) return change(owner, { row });
    const { row: before, past } = state.get().lines[owner];
    change(owner, { row, past: [...past, before].slice(-MOST_ROWS) });
  };
  const laneStep = (step: number) => (state.get().restart ? step % RESTART_STEPS : step);
  const sourceOf = (id: LineId): LineSource => {
    const { lines } = state.get();
    if (lines[ownerOf(id)].phrase?.isOn) return "phrase";
    return lines[id].written ? "written" : "row";
  };
  /** The notes you wrote on the line it reads, or null before there are any. */
  const slotsOf = (id: LineId) => state.get().lines[ownerOf(id)].phrase?.slots ?? null;
  /** The ones that play. */
  const playedOf = (id: LineId) => looped(slotsOf(id)!, state.get().lines[ownerOf(id)].phrase!.loop);
  const changePhrase = (id: LineId, part: Partial<NonNullable<Line["phrase"]>>) => {
    const owner = ownerOf(id);
    const { phrase } = state.get().lines[owner];
    if (phrase) change(owner, { phrase: { ...phrase, ...part } });
  };
  const originAt = (step: number) => {
    const from = step >= origin.next ? origin.next : origin.from;
    return Math.max(from, step - laneStep(step));
  };
  /** Steps since the notes you wrote last started over. */
  const phraseStep = (step: number) => step - originAt(step);
  /** The chord your own notes are measured against. */
  const phraseChord = (id: LineId, step: number) =>
    state.get().lines[ownerOf(id)].phrase?.follows ? harmony.chordAt(step) : homeChord(harmony.key.get());
  /** Back returns to the notes before, unless `remember` is false. */
  const setSlots = (id: LineId, slots: Slot[], remember = true) => {
    const { phrase } = state.get().lines[ownerOf(id)];
    if (!phrase) return;
    changePhrase(id, { slots, past: remember ? [...phrase.past, phrase.slots].slice(-MOST_ROWS) : phrase.past });
  };
  const placeAt = (id: LineId, step: number) => placeIn(state.get().lines[id].knobs, phraseChord(id, step));
  /** The home note, scale and keys that slot `i` has where it plays now, or next. */
  const placeOf = (id: LineId, i: number, step: number) => placeAt(id, startOf(id, i, step));
  /** The song step where slot `i` starts now, or next. One past the end of the loop is placed as if they all played. */
  const startOf = (id: LineId, i: number, step: number) => {
    const played = playedOf(id);
    const slots = played[i].length ? played : slotsOf(id)!;
    return originAt(step) + nextStartOf(slots, i, state.get().lines[id].knobs, phraseStep(step));
  };
  const noteOf = (id: LineId, step: number) => {
    const { knobs, everyHit } = state.get().lines[id];
    if (sourceOf(id) === "phrase")
      return phraseNoteAt(playedOf(id), rowOf(id), knobs, laneStep(step), phraseChord(id, step), phraseStep(step));
    return rowNoteOf(id, step, knobs, everyHit);
  };
  const rowNoteOf = (id: LineId, step: number, knobs: Knobs, everyHit: boolean) => {
    return noteAt(rowOf(id), knobs, laneStep(step), harmony.chordAt(step), everyHit);
  };

  return {
    state,
    change,
    rowOf,
    setRow,
    laneStep,
    noteOf,
    writtenAt,
    sourceOf,
    slotsOf,
    setSlots,
    playedOf,
    placeOf,
    startOf,
    phraseStep,
    /** How many of the notes you wrote play before they start again, and how many there are. */
    loopOf(id: LineId) {
      const all = slotsOf(id)?.filter(isNote).length ?? 0;
      return { count: Math.min(all, state.get().lines[ownerOf(id)].phrase?.loop ?? all), all };
    },
    /** With all of them, notes you add later play too. */
    setLoop(id: LineId, count: number) {
      const all = slotsOf(id)?.filter(isNote).length ?? 0;
      changePhrase(id, { loop: count >= all ? null : Math.max(1, count) });
    },
    followsChords: (id: LineId) => state.get().lines[ownerOf(id)].phrase?.follows ?? false,
    setFollows: (id: LineId, follows: boolean) => changePhrase(id, { follows }),
    /** Starts the notes you wrote over at the next bar, on both lines. */
    lineUp() {
      if (latestStep < 0) return;
      const from = latestStep >= origin.next ? origin.next : origin.from;
      origin = { from, next: (Math.floor(latestStep / STEPS) + 1) * STEPS };
    },
    /** The notes you wrote with the pitches they have now, Transpose included, or null before there are any. */
    phraseLine(id: LineId, step: number): WrittenLine | null {
      const slots = slotsOf(id);
      if (!slots) return null;
      const starts = startsOf(slots);
      const notes = slots.flatMap((slot, i) =>
        slot.on && slot.length
          ? [
              {
                step: starts[i],
                note: slotNote(slot, placeOf(id, i, step), movedAt(id, startOf(id, i, step))),
                length: slot.length,
                velocity: 100,
              },
            ]
          : [],
      );
      return { steps: stepsIn(slots), notes };
    },
    /** Switches between the notes you wrote and the rest. The first time, they start as a copy of what the line plays at `step`. */
    usePhrase(id: LineId, isOn: boolean, step = 0) {
      const owner = ownerOf(id);
      const { phrase } = state.get().lines[owner];
      if (phrase) change(owner, { phrase: { ...phrase, isOn } });
      else if (isOn) change(owner, { phrase: { slots: copyOf(owner, step), past: [], isOn } });
    },
    /** Writes what the row or the written line plays over your own notes. */
    copyInto(id: LineId, step = 0) {
      setSlots(id, copyOf(ownerOf(id), step));
      changePhrase(id, { loop: null });
    },
    setKnob: (id: LineId, knob: keyof Knobs, value: number) =>
      change(id, { knobs: { ...state.get().lines[id].knobs, [knob]: value } }),
    canGoBack(id: LineId) {
      const { past, phrase } = state.get().lines[ownerOf(id)];
      return (phrase?.isOn ? phrase.past : past).length > 0;
    },
    /** Steps back through the last rows, or the last notes you wrote, including each change Mutate made. */
    back(id: LineId) {
      const owner = ownerOf(id);
      const { phrase } = state.get().lines[owner];
      if (phrase?.isOn) {
        const slots = phrase.past.at(-1);
        if (slots) change(owner, { phrase: { ...phrase, slots, past: phrase.past.slice(0, -1) } });
        return;
      }
      const past = [...state.get().lines[owner].past];
      const row = past.pop();
      if (row) change(owner, { row, past });
    },
    play(step: number, at: StepTime, notes: Notes) {
      if (step < latestStep) origin = { from: 0, next: 0 };
      latestStep = step;
      for (const id of [0, 1] as const) {
        rewrite(id, step);
        playLine(id, step, at, notes);
      }
    },
  };

  /** The scale steps Transpose adds at a step. */
  function movedAt(id: LineId, step: number) {
    return transposeAt(rowOf(id), state.get().lines[id].knobs, laneStep(step));
  }

  /** Mutate runs on a line's own row, on the same slow clock as Transpose. */
  function rewrite(id: LineId, step: number) {
    if (ownerOf(id) !== id || step === 0) return;
    const { knobs, row, ticks, phrase } = state.get().lines[id];
    const source = sourceOf(id);
    if (source === "written" || !knobs.mutate || step % (barsPerTick(knobs) * STEPS)) return;
    if (source === "phrase") {
      const next = mutateSlots(phrase!.slots, row.seed, knobs, ticks + 1, phrase!.loop);
      if (next !== phrase!.slots) setSlots(id, next);
    } else {
      const next = mutate(row, knobs, ticks + 1);
      if (next !== row) setRow(id, next);
    }
    change(id, { ticks: ticks + 1 });
  }

  /** The row or the written line around a step, as slots. Shift, Drop and Transpose are left out, because they work on your own notes too. */
  function copyOf(id: LineId, step: number): Slot[] {
    const { knobs, everyHit, written } = state.get().lines[id];
    const shift = shiftSteps(knobs);
    const plain = { ...knobs, drop: 0, transpose: 0 };
    const read = (steps: number) => {
      const from = originAt(step) + Math.max(0, Math.floor((phraseStep(step) - shift) / steps) * steps) + shift;
      const notes: PhraseNote[] = [];
      for (let at = 0; at < steps; at++) {
        const place = placeAt(id, from + at);
        const found = written ? writtenAt(id, from + at) : rowNoteOf(id, from + at, plain, everyHit);
        if (found)
          notes.push({ at, note: found.note, length: written ? writtenAt(id, from + at)!.length : steps, place });
      }
      return slotsFrom(notes, steps);
    };
    const whole = written?.steps ?? COPY_ROW_STEPS;
    for (const steps of [whole, ...COPY_STEPS.filter((each) => each < whole)]) {
      const slots = read(steps);
      if (slots) return slots;
    }
    return read(STEPS)!;
  }

  function playWritten(id: LineId, { steps, notes: all }: WrittenLine, step: number, at: StepTime, notes: Notes) {
    const { knobs, channel, muted } = state.get().lines[id];
    const before = sounding[id];
    const now = writtenAt(id, step);
    if (before && (muted || now)) notes.end(before, at.tick - TAKE_GAP_TICKS);
    if (!now || muted) return;
    last[id] = null;
    const velocity = writtenVelocity(now.velocity, knobs, id, step, 11);
    if (!velocity) return;
    const next = all[all.indexOf(now) + 1]?.step ?? all[0].step + steps;
    sounding[id] = notes.start(
      { channel, note: now.note, velocity, time: at.time },
      at.tickOf(step + Math.min(now.length, next - now.step)) - TAKE_GAP_TICKS,
    );
  }

  function playLine(id: LineId, step: number, at: StepTime, notes: Notes) {
    const { knobs, channel, muted, written } = state.get().lines[id];
    if (written && sourceOf(id) === "written") return playWritten(id, written, step, at, notes);
    const now = muted ? null : noteOf(id, step);
    const before = sounding[id];
    if (!now) {
      if (muted && before) notes.end(before, at.tick);
      return;
    }
    const slidHere = last[id]?.slide && last[id].note !== now.note;
    const gap =
      now.own?.reach ?? Array.from({ length: SLIDE_REACH }, (_, i) => noteOf(id, step + i + 1)).findIndex(Boolean) + 1;
    const next = now.slide && gap > 0 ? noteOf(id, step + gap) : null;
    const slides = next !== null && next.note !== now.note;
    const length = slides ? gap + SLIDE_OVERLAP * 2 : (now.own?.length ?? lengthOf(knobs.gate));
    if (before) notes.end(before, slidHere ? at.tick + SLIDE_OVERLAP * TICKS_PER_STEP : at.tick - 0.3);
    last[id] = now;
    sounding[id] = notes.start(
      { channel, note: now.note, velocity: velocityOf(now, knobs.accent), time: at.time },
      at.tick + length * TICKS_PER_STEP,
    );
  }
}

export type Melodics = ReturnType<typeof createMelodics>;

/** In steps: very short, through two steps halfway, to held until the next note. */
function lengthOf(gate: number): number {
  if (gate === 1) return Infinity;
  return gate < 0.5 ? 0.25 + 3.3 * gate : 2 + (gate - 0.5) * 8;
}

function velocityOf({ step, accent }: LineNote, amount: number): number {
  const uneven = ((step * 7919) % 17) / 17 - 0.5;
  const level = 0.45 + (accent ? 0.55 : -0.2) * amount + uneven * 0.12 * amount;
  return Math.max(1, Math.min(127, Math.round(level * 127)));
}
