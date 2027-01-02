import { Clock } from "./clock.ts";
import { Notes, type SendMidi } from "./notes.ts";
import { tickOf, TICKS_PER_STEP } from "./rhythm.ts";

const MIN_AHEAD_MS = 50;
const SETTLING_TICKS_AHEAD = 1.5;
const TICKS_PER_BEAT = 24;
const OWN = "own tempo";
const TIMER_MS = 5;
/** A shown tempo changes only when the measured one is this far from it, so jitter doesn't move it. */
const SAME_BPM = 0.7;

/** When a step is due. `tick` counts from the start of the song, and `time` is on the `performance.now()` clock. */
export type StepTime = { tick: number; time: number; stepMs: number; tickOf: (step: number) => number };
/** Called once for each 16th, a little before it is due. `step` counts from the start of the song. */
export type Play = (step: number, at: StepTime, notes: Notes) => void;
/** Where an instrument sends its notes, and how many milliseconds ahead. Without one, they go where the transport sends. */
export type Route = { send?: SendMidi; early?: () => number };
export type Player = {
  readonly on: boolean;
  start: () => void;
  stop: () => void;
  /** Runs when the player starts or stops. */
  onChange: (handler: () => void) => () => void;
};

/**
 * Where the tempo comes from: the page itself, or a box that is playing or stopped.
 * "noClock" is a box that sent play without a clock, and "lost" an instrument left
 * waiting after a box went quiet.
 */
export type Sync = "own" | "playing" | "stopped" | "noClock" | "lost";

type OwnTimer = { every: (run: () => void) => () => void; now: () => number };
const PAGE_TIMER: OwnTimer = {
  every(run) {
    const timer = setInterval(run, TIMER_MS);
    return () => clearInterval(timer);
  },
  now: () => performance.now(),
};

/**
 * Plays every instrument on one clock: a box's, while one is sending, or its own
 * tempo. Each tick schedules the steps due soon with a timestamp, so a busy page
 * doesn't move notes.
 */
export class Transport {
  readonly clock = new Clock();
  /** The tempo without a box. */
  bpm = 120;
  /** Shared by every instrument, from 0 to 1. */
  swing = 0;
  /** Milliseconds to send ahead, to make up for a slow connection. */
  early = 0;
  #send: SendMidi;
  #timer: OwnTimer;
  #players = new Set<{ on: boolean; play: Play; notes: Notes; early: () => number }>();
  #nextStep = 0;
  #background = false;
  #stopOwn: (() => void) | null = null;
  #heardTransport = false;
  #playedAlone = false;
  #boxBpm: number | null = null;

  constructor(send: SendMidi, timer: OwnTimer = PAGE_TIMER) {
    this.#send = send;
    this.#timer = timer;
  }

  /** Adds an instrument, which starts off. */
  add(play: Play, { send = this.#send, early = () => this.early }: Route = {}): Player {
    const notes = new Notes(send, (tick) => this.clock.timeOf(tick) - early());
    notes.background = this.#background;
    const handlers = new Set<() => void>();
    const player = { on: false, play, notes, early };
    this.#players.add(player);
    const turn = (on: boolean) => {
      player.on = on;
      this.#playedAlone = false;
      if (!on) notes.endAll();
      this.#chooseClock();
      for (const handler of handlers) handler();
    };
    return {
      get on() {
        return player.on;
      },
      start: () => turn(true),
      stop: () => turn(false),
      onChange(handler) {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
    };
  }

  get sync(): Sync {
    if (this.#playedAlone) return "noClock";
    if (this.#stopOwn) return "own";
    if (this.clock.isAlive(this.#timer.now())) return this.clock.running ? "playing" : "stopped";
    return [...this.#players].some(({ on }) => on) ? "lost" : "own";
  }

  /** The tempo of the box that sends a clock, to show, or null. It keeps the last one until a new one is measured. */
  get boxBpm(): number | null {
    const { bpm, settled } = this.clock;
    if (this.#stopOwn || !this.clock.isAlive(this.#timer.now())) this.#boxBpm = null;
    else if (settled && bpm && Math.abs(bpm - (this.#boxBpm ?? 0)) > SAME_BPM) this.#boxBpm = Math.round(bpm);
    return this.#boxBpm;
  }

  /** Whether a box has ever sent play, continue or stop. */
  get heardTransport(): boolean {
    return this.#heardTransport;
  }

  /** Takes any MIDI message. A box's clock always wins over the page's own tempo. */
  receive(source: string, data: ArrayLike<number> & Iterable<number>, time: number) {
    const [status] = data;
    if (this.#stopOwn && [0xf8, 0xfa, 0xfb].includes(status)) {
      this.#stopOwn();
      this.#stopOwn = null;
      this.endNotes();
      this.clock.release();
    }
    if ([0xfa, 0xfb, 0xfc].includes(status)) this.#heardTransport = true;
    // A box that keeps a clock sends it while stopped too, or right after play.
    if (status === 0xfa || status === 0xfb) this.#playedAlone = !this.clock.isAlive(time);
    else if (status === 0xf8) this.#playedAlone = false;
    this.#receive(source, data, time);
  }

  /** Ends every sounding note, for a stop, a device change or a lost clock. */
  endNotes() {
    for (const { notes } of this.#players) notes.endAll();
  }

  /** Call now and then: ends notes when the box goes quiet without a stop. */
  checkClock() {
    if (this.#stopOwn || !this.clock.running || this.clock.isAlive(this.#timer.now())) return;
    this.endNotes();
    this.clock.release();
  }

  /** While the page is hidden it may be frozen at any time, so every note is sent with its end. */
  setBackground(background: boolean) {
    this.#background = background;
    if (background) this.endNotes();
    for (const { notes } of this.#players) notes.background = background;
  }

  /** The step sounding at a time, or null when nothing is playing. */
  stepAt(time: number): number | null {
    const position = this.clock.positionAt(time);
    if (position === null || position < 0) return null;
    const step = Math.floor(position / TICKS_PER_STEP);
    return position < tickOf(step, this.swing) ? step - 1 : step;
  }

  /** Starts the page's own tempo with the first player, and stops it with the last. */
  #chooseClock() {
    const wanted = [...this.#players].some(({ on }) => on);
    if (!wanted && this.#stopOwn) {
      this.#stopOwn();
      this.#stopOwn = null;
      this.clock.release();
    } else if (wanted && !this.#stopOwn && !this.clock.isAlive(this.#timer.now())) {
      this.clock.release();
      let next = this.#timer.now();
      this.#receive(OWN, [0xfa], next);
      const run = () => {
        for (; next <= this.#timer.now(); next += 60000 / this.bpm / TICKS_PER_BEAT) this.#receive(OWN, [0xf8], next);
      };
      this.#stopOwn = this.#timer.every(run);
      run();
    }
  }

  #receive(source: string, data: ArrayLike<number> & Iterable<number>, time: number) {
    const event = this.clock.receive(source, data, time);
    if (event === "start" || event === "stop") this.endNotes();
    if (event === "start") this.#nextStep = Math.ceil(Math.max(0, this.clock.tick) / TICKS_PER_STEP);
    if (event === "tick" && this.clock.running) this.#schedule(this.#timer.now());
  }

  #schedule(now: number) {
    const { period, settled, predictable, tick: latest } = this.clock;
    // Right after a start the tempo is still being learned, so notes are sent as late as is safe.
    const horizon = now + (settled ? Math.max(MIN_AHEAD_MS, (period ?? 0) * 2) : (period ?? 0) * SETTLING_TICKS_AHEAD);
    // The one that sends the earliest says when a step is due, and each sends at its own time.
    const earliest = Math.max(this.early, ...[...this.#players].filter(({ on }) => on).map(({ early }) => early()));
    const isDue = (tick: number) => tick <= latest || (predictable && this.clock.timeOf(tick) - earliest <= horizon);
    const tickAt = (step: number) => tickOf(step, this.swing);
    for (; isDue(tickAt(this.#nextStep)); this.#nextStep++) {
      const step = this.#nextStep;
      const tick = tickAt(step);
      const stepMs = (period ?? 20) * TICKS_PER_STEP;
      for (const { on, play, notes, early } of this.#players) {
        if (!on) continue;
        play(step, { tick, time: Math.max(now, this.clock.timeOf(tick) - early()), stepMs, tickOf: tickAt }, notes);
      }
    }
    for (const { notes } of this.#players) notes.endDue(isDue);
  }
}
