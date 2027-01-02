const TICKS_PER_BEAT = 24;
const WINDOW = 24; // One beat: long enough to smooth Bluetooth jitter, short enough to follow tempo changes.
const MIN_TICKS = 4;
const JITTER_MS = 5;
const BEFORE_WEIGHT = 100; // Counts like about eleven ticks at the earlier tempo.
const LOST_AFTER_MS = 500;

/**
 * Follows a box's MIDI clock. Each tick arrives with a few milliseconds of jitter,
 * so the time of a tick is read from a line fitted through the recent ones, which
 * also predicts ticks that haven't arrived yet. All times are in milliseconds.
 */
export class Clock {
  running = false;
  /** The position of the latest tick, counted from the start of the song. */
  tick = -1;
  #period: number | null = null;
  /** The period before the latest start, which the box usually keeps. */
  #before: number | null = null;
  #offset = 0;
  #times: number[] = [];
  #source: string | null = null;
  #heard: number | null = null;

  /** Takes any MIDI message. Returns "tick", "start", "stop" or null. */
  receive(
    source: string,
    [status, low = 0, high = 0]: ArrayLike<number> & Iterable<number>,
    time: number,
  ): "tick" | "start" | "stop" | null {
    if (status === 0xf8) return this.#receiveTick(source, time);
    if (![0xf2, 0xfa, 0xfb, 0xfc].includes(status)) return null;
    // The port that plays is followed until it stops or goes quiet, so one box seen on two ports isn't counted twice.
    if (this.#isOtherSource(source, time)) {
      // A box that is stopped still sends its clock, so another one that plays takes over from it.
      if (this.running || status === 0xfc) return null;
      this.#period = null;
      this.#restart();
    }
    this.#source = source;
    this.#heard = time;
    if (status === 0xf2) {
      this.tick = (low + high * 128) * 6 - 1;
      return null;
    }
    if (status === 0xfc) {
      this.running = false;
      return "stop";
    }
    if (status === 0xfa) this.tick = -1;
    this.running = true;
    this.#restart();
    return "start";
  }

  /** The predicted time of a tick position, which can lie between ticks. */
  timeOf(tick: number): number {
    return this.#offset + (tick - this.tick) * (this.#period ?? 0);
  }

  /** The tick position at a time, or null when nothing is playing. */
  positionAt(time: number): number | null {
    if (!this.running || !this.#period || !this.#times.length || !this.isAlive(time)) return null;
    return this.tick + (time - this.#offset) / this.#period;
  }

  isAlive(time: number): boolean {
    return this.#heard !== null && time - this.#heard < LOST_AFTER_MS;
  }

  /** Whether enough ticks have arrived since a start to trust the tempo on its own. */
  get settled(): boolean {
    return this.#times.length === WINDOW;
  }

  /** Whether enough ticks have arrived since a start to predict later ones at all. */
  get predictable(): boolean {
    return this.#times.length >= MIN_TICKS;
  }

  get period(): number | null {
    return this.#period;
  }

  get bpm(): number | null {
    return this.#period ? 60000 / (this.#period * TICKS_PER_BEAT) : null;
  }

  /** Forgets the port being followed, so the next one is followed at once. */
  release() {
    this.running = false;
    this.#source = null;
    this.#heard = null;
    this.#restart();
  }

  #restart() {
    this.#times = [];
    this.#before = this.#period;
  }

  #isOtherSource(source: string, time: number) {
    return this.#source !== null && source !== this.#source && this.isAlive(time);
  }

  #receiveTick(source: string, time: number): "tick" | null {
    if (this.#isOtherSource(source, time)) return null;
    this.#source = source;
    if (!this.isAlive(time)) this.#restart();
    this.#heard = time;
    this.#times.push(time);
    if (this.#times.length > WINDOW) this.#times.shift();
    if (this.running) this.tick++;
    this.#fit();
    return "tick";
  }

  #fit() {
    const count = this.#times.length;
    const middle = (count - 1) / 2;
    const mean = this.#times.reduce((sum, time) => sum + time, 0) / count;
    let covariance = 0;
    let variance = 0;
    this.#times.forEach((time, i) => {
      covariance += (i - middle) * (time - mean);
      variance += (i - middle) ** 2;
    });
    // A few jittery ticks can't measure a tempo well, so they are blended with the tempo from before,
    // unless they are too far from it to be jitter: the tempo was changed while the box was stopped.
    const measured = covariance / variance;
    const changed = this.#before === null || Math.abs(measured - this.#before) > (3 * JITTER_MS) / Math.sqrt(variance);
    if (count === 1) this.#period = this.#before;
    else if (this.settled || changed || this.#before === null) this.#period = measured;
    else this.#period = (covariance + BEFORE_WEIGHT * this.#before) / (variance + BEFORE_WEIGHT);
    this.#offset = mean + middle * (this.#period ?? 0);
  }
}
