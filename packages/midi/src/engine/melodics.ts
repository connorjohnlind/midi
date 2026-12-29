import type { Harmony } from "./harmony.ts";
import { barsPerTick, mutate, newRow, noteAt, START, type Knobs, type LineNote, type Row } from "./lanes.ts";
import type { Notes, SoundingNote } from "./notes.ts";
import { STEPS, TICKS_PER_STEP, writtenVelocity } from "./rhythm.ts";
import { TAKE_GAP_TICKS } from "./take.ts";
import type { StepTime } from "./transport.ts";
import { createValue, type Value } from "./value.ts";

const MOST_ROWS = 16;
const RESTART_STEPS = 8 * STEPS;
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
};
export type LineId = 0 | 1;
export type MelodicsState = {
  lines: [Line, Line];
  /** Whether line B reads line A's row. */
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
  const noteOf = (id: LineId, step: number) => {
    const { knobs, everyHit } = state.get().lines[id];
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
    setKnob: (id: LineId, knob: keyof Knobs, value: number) =>
      change(id, { knobs: { ...state.get().lines[id].knobs, [knob]: value } }),
    /** Steps back through the last rows, including each one Mutate made. */
    back(id: LineId) {
      const owner = ownerOf(id);
      const past = [...state.get().lines[owner].past];
      const row = past.pop();
      if (row) change(owner, { row, past });
    },
    play(step: number, at: StepTime, notes: Notes) {
      for (const id of [0, 1] as const) {
        rewrite(id, step);
        playLine(id, step, at, notes);
      }
    },
  };

  /** Mutate runs on a line's own row, on the same slow clock as Transpose. */
  function rewrite(id: LineId, step: number) {
    if (ownerOf(id) !== id || step === 0) return;
    const { knobs, row, ticks, written } = state.get().lines[id];
    if (written || !knobs.mutate || step % (barsPerTick(knobs) * STEPS)) return;
    const next = mutate(row, knobs, ticks + 1);
    if (next !== row) setRow(id, next);
    change(id, { ticks: ticks + 1 });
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
    if (written) return playWritten(id, written, step, at, notes);
    const now = muted ? null : noteOf(id, step);
    const before = sounding[id];
    if (!now) {
      if (muted && before) notes.end(before, at.tick);
      return;
    }
    const slidHere = last[id]?.slide && last[id].note !== now.note;
    const reach = Array.from({ length: SLIDE_REACH }, (_, i) => noteOf(id, step + i + 1));
    const gap = reach.findIndex(Boolean) + 1;
    const slides = now.slide && gap > 0 && reach[gap - 1]?.note !== now.note;
    const length = slides ? gap + SLIDE_OVERLAP * 2 : lengthOf(knobs.gate);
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
