const VELOCITY = 100;

/**
 * Turns presses into note on and off messages. Each press remembers the message
 * it sent, so a note always ends on the output, channel and note it started on.
 */
export class Pads {
  #send;
  #held = new Map();

  /** @param {(outputId: string, data: number[]) => boolean} send */
  constructor(send) {
    this.#send = send;
  }

  /** `press` identifies the finger or key; `channel` is 1-16. Returns false when nothing was sent. */
  press(press, { outputId, channel, note }) {
    this.release(press);
    if (!this.#send(outputId, [0x90 | (channel - 1), note, VELOCITY])) return false;
    this.#held.set(press, { outputId, channel, note });
    return true;
  }

  release(press) {
    const held = this.#held.get(press);
    if (!held) return;
    this.#held.delete(press);
    const { outputId, channel, note } = held;
    // Another finger may still hold the same note.
    const shared = [...this.#held.values()].some(
      (other) => other.outputId === outputId && other.channel === channel && other.note === note,
    );
    if (!shared) this.#send(outputId, [0x80 | (channel - 1), note, 0]);
  }

  releaseAll() {
    for (const press of [...this.#held.keys()]) this.release(press);
  }
}
