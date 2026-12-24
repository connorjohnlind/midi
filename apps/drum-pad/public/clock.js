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
  #period = null;
  /** The period before the latest start, which the box usually keeps. */
  #before = null;
  #offset = 0;
  #times = [];
  #source = null;

  /** Takes any MIDI message. Returns "tick", "start", "stop" or null. */
  receive(source, [status, low, high], time) {
    if (status === 0xf8) return this.#receiveTick(source, time);
    // The first port to send a clock is followed until it goes quiet, so one box seen on two ports isn't counted twice.
    if (![0xf2, 0xfa, 0xfb, 0xfc].includes(status) || this.#isOtherSource(source, time)) return null;
    this.#source = source;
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
  timeOf(tick) {
    return this.#offset + (tick - this.tick) * (this.#period ?? 0);
  }

  /** The tick position at a time, or null when nothing is playing. */
  positionAt(time) {
    if (!this.running || !this.#period || !this.isAlive(time)) return null;
    return this.tick + (time - this.#offset) / this.#period;
  }

  isAlive(time) {
    return this.#times.length > 0 && time - this.#times.at(-1) < LOST_AFTER_MS;
  }

  /** Whether enough ticks have arrived since a start to trust the tempo on its own. */
  get settled() {
    return this.#times.length === WINDOW;
  }

  /** Whether enough ticks have arrived since a start to predict later ones at all. */
  get predictable() {
    return this.#times.length >= MIN_TICKS;
  }

  get period() {
    return this.#period;
  }

  get bpm() {
    return this.#period ? 60000 / (this.#period * TICKS_PER_BEAT) : null;
  }

  #restart() {
    this.#times = [];
    this.#before = this.#period;
  }

  #isOtherSource(source, time) {
    return this.#source !== null && source !== this.#source && this.isAlive(time);
  }

  #receiveTick(source, time) {
    if (this.#isOtherSource(source, time)) return null;
    this.#source = source;
    if (!this.isAlive(time)) this.#restart();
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
    else if (this.settled || changed) this.#period = measured;
    else this.#period = (covariance + BEFORE_WEIGHT * this.#before) / (variance + BEFORE_WEIGHT);
    this.#offset = mean + middle * (this.#period ?? 0);
  }
}
