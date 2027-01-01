import { type Around, type Melody, melodyBar, type MelodySound, newMelody, ownHitsIn } from "./melody.ts";
import type { Chord } from "./harmony.ts";
import type { Notes, SoundingNote } from "./notes.ts";
import { STEPS } from "./rhythm.ts";
import { TAKE_GAP_TICKS } from "./take.ts";
import type { StepTime } from "./transport.ts";
import { createValue, type Value } from "./value.ts";

/** A melody with every note written out, as a link brings it. `step` counts from 0, and `length` is in steps. */
export type WrittenLine = { steps: number; notes: { step: number; note: number; length: number; velocity: number }[] };

export type Line = {
  melody: Melody;
  /** 1-16. */
  channel: number;
  muted: boolean;
};
export type MelodicsState = { lines: Line[] };
/** A line's place in the list, from 0. */
export type LineId = number;
export const MOST_LINES = 4;

/** What the lines can hear besides each other. */
export type MelodicsAround = Pick<Around, "chordAt" | "strayAt" | "hitAt" | "busyAt">;

const LOWS = [48, 36, 60, 48];
const FIRST_SEEDS = [14, 28, 41, 57];
const FIRST_CHANNEL = 2;
/** Free when each voice of the chords has a channel of its own, from 4 to 8. */
const PAST_CHORDS = 9;

/** Four new lines over a chord: a melody, a bass that follows the chords, and two that wait. */
export const melodicsStart = (chord: Pick<Chord, "root" | "scale">, seeds = FIRST_SEEDS): MelodicsState => ({
  lines: LOWS.map((low, i) => ({
    melody: {
      ...newMelody(seeds[i], chord, low, i === 1 ? STEPS : 2 * STEPS),
      ...(i === 1 && { harmony: "follow" as const }),
    },
    channel: i < 2 ? FIRST_CHANNEL + i : PAST_CHORDS + i - 2,
    muted: i > 1,
  })),
});

/** Evolving lines that hear each other. `state` changes on every edit; `play` goes to a `Transport`. */
export function createMelodics(around: MelodicsAround, first: MelodicsState) {
  const state: Value<MelodicsState> = createValue(first);
  const sounding: (SoundingNote | null)[] = [];

  const change = (id: LineId, part: Partial<Line>) => {
    state.set({ lines: state.get().lines.with(id, { ...state.get().lines[id], ...part }) });
  };
  /** What a line hears, among `lines` that may not be the ones that play. */
  const aroundOf = (id: LineId, lines = state.get().lines): Around => {
    const others = lines.filter(({ muted }, i) => i !== id && !muted);
    const heard = new Map<number, Set<number>>();
    const hitsOf = (bar: number) => {
      const known = heard.get(bar) ?? new Set(others.flatMap(({ melody }) => ownHitsIn(melody, bar, around.strayAt)));
      heard.set(bar, known);
      return known;
    };
    return { ...around, lineAt: (step) => hitsOf(Math.floor(step / STEPS)).has(step) };
  };
  const barOf = (id: LineId, bar: number, lines = state.get().lines): MelodySound[] =>
    melodyBar(lines[id].melody, bar, aroundOf(id, lines));

  return {
    state,
    change,
    aroundOf,
    /** Everything a line starts in a bar of the song, muted or not. */
    barOf,
    /** How loud a line's own pattern is on a step, before it listens to anything. */
    ownVelocityAt(id: LineId, step: number): number {
      const { melody } = state.get().lines[id];
      const alone: Around = { chordAt: around.chordAt, strayAt: around.strayAt };
      const bar = melodyBar({ ...melody, listen: "free" }, Math.floor(step / STEPS), alone);
      return bar.find((sound) => sound.step === step)?.velocity ?? 0;
    },
    play(step: number, at: StepTime, notes: Notes) {
      state.get().lines.forEach(({ channel, muted }, id) => {
        const before = sounding[id];
        const now = muted ? null : barOf(id, Math.floor(step / STEPS)).find((sound) => sound.step === step);
        if (before && (muted || now)) notes.end(before, at.tick - (now ? TAKE_GAP_TICKS : 0));
        if (!now) return;
        const { note, velocity, length } = now;
        sounding[id] = notes.start(
          { channel, note, velocity, time: at.time },
          at.tickOf(step + length) - TAKE_GAP_TICKS,
        );
      });
    },
  };
}

export type Melodics = ReturnType<typeof createMelodics>;
