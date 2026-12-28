import type { MidiPort } from "@connorjohnlind/midi/midi";

const MOST_SECONDS = 8;

/** A pretend box with a simple sound for each channel, for trying the page without hardware. */
export async function openMidi(): Promise<MidiPort> {
  const audio = new AudioContext();
  const out = new DynamicsCompressorNode(audio);
  out.connect(audio.destination);
  const sounding = new Map<string, (at: number) => void>();
  document.addEventListener("pointerdown", () => audio.resume(), { capture: true });

  return {
    outputs: () => [{ id: "demo", name: "Digitone II (simulated)" }],
    inputs: () => [],
    send(_outputId, [status, note, velocity], time = performance.now()) {
      const at = audio.currentTime + Math.max(0, time - performance.now()) / 1000;
      const channel = (status & 0xf) + 1;
      const key = `${channel}:${note}`;
      if ((status & 0xf0) === 0x90) {
        sounding.get(key)?.(at);
        sounding.set(key, note < 16 ? hit(note, velocity / 127, at) : tone(note, velocity / 127, at));
      } else {
        sounding.get(key)?.(at);
        sounding.delete(key);
      }
      return true;
    },
    onMessage() {},
    onPortsChanged() {},
  };

  /** A short drum, for the notes that play a box's tracks. */
  function hit(track: number, level: number, at: number) {
    const oscillator = new OscillatorNode(audio, { type: "triangle", frequency: 110 * 2 ** (track / 5) });
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(0.4 * level ** 2, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + 0.16);
    return () => {};
  }

  /** A held note through a filter that opens with velocity. */
  function tone(note: number, level: number, at: number) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const oscillator = new OscillatorNode(audio, { type: "sawtooth", frequency });
    const filter = new BiquadFilterNode(audio, { type: "lowpass", Q: 6, frequency: frequency * 2 });
    const gain = new GainNode(audio, { gain: 0 });
    filter.frequency.setValueAtTime(Math.min(9000, frequency * (2 + 12 * level ** 2)), at);
    filter.frequency.setTargetAtTime(frequency * 1.6, at, 0.12);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.22 * level, at + 0.004);
    gain.gain.setTargetAtTime(0.1 * level, at + 0.01, 0.2);
    oscillator.connect(filter).connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + MOST_SECONDS);
    return (end: number) => {
      const from = Math.max(at + 0.01, end);
      gain.gain.cancelScheduledValues(from);
      gain.gain.setTargetAtTime(0, from, 0.03);
      oscillator.stop(from + 0.3);
    };
  }
}

export const midiPermission = async () => "granted" as const;
export { usualDelay } from "../../../packages/midi/src/midi/timing.ts";
