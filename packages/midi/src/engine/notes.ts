const BACKGROUND_MOST_MS = 1000;
const BEND_CENTER = 8192;

export type SendMidi = (data: number[], time: number) => void;

/** `channel` is 1-16, and `time` is in milliseconds on the `performance.now()` clock. */
export type NoteStart = { channel: number; note: number; velocity: number; time: number };
export type SoundingNote = { readonly channel: number; readonly note: number; readonly time: number; endTick: number };

/**
 * The notes one instrument has sounding. A long note's end is sent when it is
 * due, because the tempo or the music can change first.
 */
export class Notes {
  background = false;
  /** The channels whose tuning is off, and by how much. */
  #bent = new Map<number, number>();
  /** No note lasts past this tick. */
  lastTick = Infinity;
  #send: SendMidi;
  #timeOf: (tick: number) => number;
  #sounding = new Set<SoundingNote>();

  /** `timeOf` gives when to send for a tick position. */
  constructor(send: SendMidi, timeOf: (tick: number) => number) {
    this.#send = send;
    this.#timeOf = timeOf;
  }

  /** A short note, sent together with its end. */
  hit({ channel, note, velocity, time }: NoteStart, ms: number) {
    this.#send([0x90 | (channel - 1), note, velocity], time);
    this.#send([0x80 | (channel - 1), note, 0], time + ms);
  }

  /** Starts a note that ends at the tick `until`, or when you end it. Change `endTick` on the returned note to move its end. */
  start({ channel, note, velocity, time }: NoteStart, until = Infinity): SoundingNote {
    const endTick = Math.min(until, this.lastTick);
    for (const other of this.#sounding) {
      if (other.channel === channel && other.note === note) this.#finish(other, time - 1);
    }
    const started = { channel, note, time, endTick };
    this.#sounding.add(started);
    this.#send([0x90 | (channel - 1), note, velocity], time);
    if (this.background) {
      const latest = time + BACKGROUND_MOST_MS;
      this.#finish(started, endTick === Infinity ? latest : Math.min(latest, this.#timeOf(endTick)));
    }
    return started;
  }

  /** Whether a note is still held. */
  isSounding(started: SoundingNote): boolean {
    return this.#sounding.has(started);
  }

  /** Ends a note at a tick position close to now, unless it ends sooner. */
  end(started: SoundingNote, tick: number) {
    if (this.#sounding.has(started)) this.#finish(started, this.#timeOf(Math.min(tick, started.endTick)));
  }

  /** Detunes a channel, by up to 1 of its pitch bend range either way. `endAll` puts it back. */
  bend(channel: number, amount: number, time: number) {
    const value = Math.max(0, Math.min(16383, Math.round(BEND_CENTER * (1 + amount))));
    if ((this.#bent.get(channel) ?? BEND_CENTER) === value) return;
    if (value === BEND_CENTER) this.#bent.delete(channel);
    else this.#bent.set(channel, value);
    this.#send([0xe0 | (channel - 1), value & 127, value >> 7], time);
  }

  endDue(isDue: (tick: number) => boolean) {
    for (const note of this.#sounding) if (isDue(note.endTick)) this.#finish(note, this.#timeOf(note.endTick));
  }

  endAll() {
    for (const note of this.#sounding) this.#finish(note, 0);
    for (const channel of this.#bent.keys()) this.bend(channel, 0, 0);
  }

  /** Never before the start, which may itself still be waiting to be sent. */
  #finish(note: SoundingNote, time: number) {
    this.#sounding.delete(note);
    this.#send([0x80 | (note.channel - 1), note.note, 0], Math.max(note.time + 1, time));
  }
}
