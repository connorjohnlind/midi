import { tickOf, TICKS_PER_STEP, velocityAt } from "./engine.js";

const MIN_AHEAD_MS = 50;
const SETTLING_TICKS_AHEAD = 1.5;

/**
 * Sends the pattern in time with the box. Every arriving tick schedules the steps
 * due soon with a timestamp, so a busy page doesn't move notes. A note's end is
 * sent together with its start, so nothing hangs if the page closes.
 */
export class Sequencer {
  on = false;
  #clock;
  #send;
  #nextStep = 0;

  /**
   * @param {import("./clock.js").Clock} clock
   * @param {(data: number[], time: number) => void} send
   */
  constructor(clock, send) {
    this.#clock = clock;
    this.#send = send;
  }

  /** Call when the box starts, or to join while it plays. */
  resync() {
    this.#nextStep = Math.ceil(Math.max(0, this.#clock.tick) / TICKS_PER_STEP);
  }

  /**
   * @param {object} state
   * @param {number} state.early Milliseconds to send ahead, to make up for a slow connection.
   * @param {{ channel: number, note: number, muted: boolean }[]} state.voices One per lane; `channel` is 1-16.
   */
  schedule(now, { lanes, seed, macros, voices, early }) {
    const { period, running, settled, predictable } = this.#clock;
    if (!this.on || !running) return;
    // Right after a start the tempo is still being learned, so notes are sent as late as is safe.
    const horizon = now + (settled ? Math.max(MIN_AHEAD_MS, period * 2) : period * SETTLING_TICKS_AHEAD);
    for (;;) {
      const tick = tickOf(this.#nextStep, macros.swing);
      const time = this.#clock.timeOf(tick) - early;
      if (tick > this.#clock.tick && (!predictable || time > horizon)) return;
      const length = (period ?? 20) * (TICKS_PER_STEP / 2);
      lanes.forEach((_, i) => {
        const { channel, note, muted } = voices[i];
        const velocity = muted ? 0 : velocityAt(lanes, i, this.#nextStep, seed, macros);
        if (!velocity) return;
        const start = Math.max(now, time);
        this.#send([0x90 | (channel - 1), note, velocity], start);
        this.#send([0x80 | (channel - 1), note, 0], start + length);
      });
      this.#nextStep++;
    }
  }
}
