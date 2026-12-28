import type { Notes } from "./notes.ts";
import { TICKS_PER_STEP } from "./rhythm.ts";
import type { Play, StepTime, Transport } from "./transport.ts";
import { createValue } from "./value.ts";

/** A box files a note that arrives just before a step under the step before, so a take is sent a little late. */
export const TAKE_LATE_MS = 10;
/** Every note ends this long before the cycle does, so none spills into the next one. */
export const TAKE_GAP_TICKS = TICKS_PER_STEP / 3;

export type TakeState = {
  phase: "idle" | "armed" | "recording" | "done";
  /** The song step the cycle starts on, once it is recording. */
  start: number;
  /** In steps. */
  length: number;
};

type TakeOptions = {
  /** The cycle's length in steps, read when it starts. */
  length: () => number;
  /** Milliseconds to send late. */
  late?: () => number;
  /** Returns what to play for one cycle, called as it starts. Stop whatever the take replaces here. */
  begin: () => Play;
};

/**
 * Plays one whole cycle for a box to record: silent until the next multiple of its
 * length, then once through without a break, then it stops itself. Add it before the
 * player it takes over from, so both don't play the first step.
 */
export function createTake(transport: Transport, { length, late = () => TAKE_LATE_MS, begin }: TakeOptions) {
  const idle: TakeState = { phase: "idle", start: 0, length: 0 };
  const state = createValue(idle);
  let play: Play | null = null;
  let last = 0;

  const player = transport.add((step: number, at: StepTime, notes: Notes) => {
    const now = state.get();
    if (now.phase === "recording") {
      if (step === now.start + now.length) return finish(notes);
      // The box went back to the start or jumped, or the page was hidden and can't hold notes, so the take is spoiled.
      if (step !== last + 1 || notes.background) {
        notes.endAll();
        state.set({ ...now, phase: "armed" });
      }
    }
    if (state.get().phase === "armed") {
      const steps = length();
      if (step % steps || notes.background) return;
      play = begin();
      notes.late = late();
      notes.lastTick = at.tickOf(step + steps) - TAKE_GAP_TICKS;
      state.set({ phase: "recording", start: step, length: steps });
    }
    last = step;
    play?.(step, at, notes);
  });

  function finish(notes: Notes) {
    notes.endDue(() => true);
    state.set({ ...state.get(), phase: "done" });
    player.stop();
  }

  return {
    state,
    /** Whether it is waiting or playing. */
    isOn: () => player.on,
    arm() {
      state.set({ ...idle, phase: "armed" });
      player.start();
    },
    /** Ends a take, or forgets one that is done. */
    cancel() {
      if (state.get().phase === "idle") return;
      state.set(idle);
      player.stop();
    },
  };
}

export type Take = ReturnType<typeof createTake>;
