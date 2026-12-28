/** The built-in sound for chords: a warm pad on the Web Audio API, in a room made of noise. */
const LEVEL = 0.1;
const DETUNE_CENTS = [-7, 7];
const ATTACK_S = 0.12;
const RELEASE_S = 0.35;
const ROOM_S = 3;
const PAN = [0, -0.35, 0.3, -0.15, 0.25];

interface Voice {
  note: number;
  release(end: number): void;
}

export class ChordSound {
  #audio: BaseAudioContext;
  #out: GainNode;
  /** The sounding note of each voice. */
  #voices: Voice[] = [];

  constructor(audio: BaseAudioContext) {
    this.#audio = audio;
    const limiter = new DynamicsCompressorNode(audio, { threshold: -10, ratio: 8 });
    const room = new ConvolverNode(audio, { buffer: createRoom(audio) });
    this.#out = new GainNode(audio);
    this.#out.connect(limiter);
    this.#out
      .connect(room)
      .connect(new GainNode(audio, { gain: 0.5 }))
      .connect(limiter);
    limiter.connect(audio.destination);
  }

  /**
   * Holds these notes, one per voice from the bass up, from a time in seconds.
   * A voice whose note doesn't change keeps sounding and isn't struck again.
   */
  hold(notes: number[], at = this.#audio.currentTime) {
    const start = Math.max(at, this.#audio.currentTime);
    notes.forEach((note, i) => {
      if (this.#voices[i]?.note === note) return;
      this.#voices[i]?.release(start);
      this.#voices[i] = this.#strike(note, i, start);
    });
  }

  release(at = this.#audio.currentTime) {
    for (const voice of this.#voices) voice.release(Math.max(at, this.#audio.currentTime));
    this.#voices = [];
  }

  #strike(note: number, index: number, start: number): Voice {
    const audio = this.#audio;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const amp = new GainNode(audio, { gain: 0 });
    const filter = new BiquadFilterNode(audio, { type: "lowpass", Q: 0.5, frequency: 300 });
    const brightest = Math.min(6000, 700 + frequency * 5);
    filter.frequency.setValueAtTime(300, start);
    filter.frequency.setTargetAtTime(brightest, start, ATTACK_S);
    filter.frequency.setTargetAtTime(brightest * 0.5, start + ATTACK_S * 4, 1.2);
    amp.gain.setValueAtTime(0, start);
    amp.gain.setTargetAtTime(LEVEL, start, ATTACK_S / 2);
    amp.gain.setTargetAtTime(LEVEL * 0.7, start + ATTACK_S * 4, 1.5);
    const oscillators = DETUNE_CENTS.map((detune) => {
      const oscillator = new OscillatorNode(audio, { type: "sawtooth", frequency, detune });
      oscillator.connect(filter);
      oscillator.start(start);
      return oscillator;
    });
    filter
      .connect(amp)
      .connect(new StereoPannerNode(audio, { pan: PAN[index] }))
      .connect(this.#out);
    return {
      note,
      release(end: number) {
        amp.gain.cancelScheduledValues(end);
        amp.gain.setTargetAtTime(0, end, RELEASE_S / 3);
        for (const oscillator of oscillators) oscillator.stop(end + RELEASE_S * 4);
      },
    };
  }
}

/** A room as decaying noise, darker as it fades. */
function createRoom(audio: BaseAudioContext) {
  const length = Math.round(audio.sampleRate * ROOM_S);
  const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: audio.sampleRate });
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.5 - 0.42 * t);
      data[i] = smooth * Math.exp(-6 * t) * Math.min(1, i / (audio.sampleRate * 0.02));
    }
  }
  return buffer;
}
