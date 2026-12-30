// Synthesized players for Drums and Piano, for pages with no sampler of their own.
// Nothing else in the package imports this file, so an app that doesn't ask for it stays silent.
import type { DrumHit, DrumPlayer, Velocity } from "./Drums/index.ts";
import { noteToMidi } from "./notes/intervals.ts";
import type { PianoPlayer } from "./Piano/index.ts";

type Tone = [from: number, to: number, fall: number, decay: number, level: number];
type Noise = [type: BiquadFilterType, frequency: number, decay: number, level: number];
/** `second` adds a tone at that ratio, for the cowbell; `claps` repeats the noise. */
type DrumSound = { tone?: Tone; noise?: Noise; second?: number; claps?: number };

let context: AudioContext | undefined;
const audio = () => (context ??= new AudioContext());

// Half a second of silence, as a WAV file: 8-bit mono at 8 kHz, where 128 is silence.
const silentFile = () => {
  const length = 4000;
  const view = new DataView(new ArrayBuffer(44 + length));
  const text = (offset: number, value: string) =>
    [...value].forEach((letter, i) => view.setUint8(offset + i, letter.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, length, true);
  new Uint8Array(view.buffer, 44).fill(128);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(view.buffer)))}`;
};

let silence: HTMLAudioElement | undefined;
/**
 * Starts the audio clock. Call it inside the press that starts the sound. In an iPhone app, Web Audio
 * can run without being heard until the page has played an audio element, so this plays a silent one.
 */
const wake = () => {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  silence ??= new Audio(silentFile());
  silence.play().catch(() => {});
  return audio().resume();
};

const noiseBuffer = (ctx: AudioContext) => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
};

let noise: AudioBuffer | undefined;
const LEVELS: Record<Velocity, number> = { ghost: 0.25, soft: 0.45, normal: 0.7, accent: 1, overdrive: 1.25 };

// Frequencies in Hz, times in seconds.
const DRUMS: Record<string, DrumSound> = {
  BD: { tone: [150, 48, 0.07, 0.5, 1] },
  SD: { tone: [240, 175, 0.03, 0.13, 0.5], noise: ["highpass", 1500, 0.17, 0.45] },
  RS: { tone: [1700, 1650, 0.01, 0.03, 0.4], noise: ["bandpass", 2400, 0.03, 0.4] },
  CP: { noise: ["bandpass", 1300, 0.2, 0.9], claps: 3 },
  CH: { noise: ["highpass", 8000, 0.05, 0.3] },
  OH: { noise: ["highpass", 7500, 0.32, 0.3] },
  CY: { noise: ["highpass", 6000, 1, 0.25] },
  LT: { tone: [120, 82, 0.08, 0.35, 0.7] },
  MT: { tone: [175, 122, 0.08, 0.3, 0.7] },
  HT: { tone: [240, 168, 0.08, 0.25, 0.7] },
  CB: { tone: [845, 840, 0.01, 0.25, 0.25], second: 0.67 },
  SH: { noise: ["highpass", 6500, 0.07, 0.2] },
};
const ALIASES: Record<string, string> = {
  SN: "SD",
  RD: "CY",
  LC: "LT",
  MC: "MT",
  HC: "HT",
  MA: "SH",
  TB: "SH",
  CA: "SH",
  CL: "RS",
  HCm: "HT",
  AGO: "CB",
};
// A numbered row, such as SD2, plays the drum it is a second copy of.
const drumFor = (instrument: string): DrumSound | undefined => {
  const name = instrument.replace(/\d+$/, "");
  return DRUMS[ALIASES[name] ?? name];
};

const hitDrum = (ctx: AudioContext, out: AudioNode, hit: DrumHit, at: number) => {
  const drum = drumFor(hit.instrument);
  const nodes: AudioScheduledSourceNode[] = [];
  if (!drum) return nodes;
  const ratio = 2 ** ((hit.semitones ?? 0) / 12);
  const level = LEVELS[hit.velocity];
  const decay = (peak: number, start: number, length: number) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak * level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(out);
    return gain;
  };
  if (drum.tone) {
    const [from, to, fall, length, peak] = drum.tone;
    for (const scale of drum.second ? [1, drum.second] : [1]) {
      const osc = ctx.createOscillator();
      osc.type = drum.second ? "square" : "sine";
      osc.frequency.setValueAtTime(from * ratio * scale, at);
      osc.frequency.exponentialRampToValueAtTime(to * ratio * scale, at + fall);
      osc.connect(decay(peak, at, length));
      osc.start(at);
      osc.stop(at + length);
      nodes.push(osc);
    }
  }
  if (drum.noise) {
    const [type, frequency, length, peak] = drum.noise;
    noise ??= noiseBuffer(ctx);
    for (let clap = 0; clap < (drum.claps ?? 1); clap += 1) {
      const start = at + clap * 0.011;
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      source.buffer = noise;
      source.loop = true;
      filter.type = type;
      filter.frequency.value = frequency * ratio;
      source.connect(filter).connect(decay(peak, start, clap < (drum.claps ?? 1) - 1 ? 0.02 : length));
      source.start(start, Math.random() * 0.5);
      source.stop(start + length);
      nodes.push(source);
    }
  }
  return nodes;
};

/** A DrumPlayer: loops a page of hits, scheduled a little ahead on the audio clock. */
export const createDrumPlayer = (): DrumPlayer => {
  let timer: ReturnType<typeof setInterval> | undefined;
  let out: AudioNode | null = null;
  let live = new Set<AudioScheduledSourceNode>();
  let muted = new Set<string>();
  let pendingMutes: { rows: Set<string>; from: number } | null = null;
  let onIdle: (() => void) | null = null;
  let hitFilter: ((hit: DrumHit) => boolean) | null = null;
  let run: { startTime: number; duration: number } | null = null;
  const stop = () => {
    clearInterval(timer);
    for (const node of live) node.stop();
    live = new Set();
    out?.disconnect();
    out = null;
    run = null;
  };
  // The audio clock as performance.now() would read it.
  const toPerformance = (time: number) => performance.now() + (time - audio().currentTime) * 1000;
  // The same, for when that time is heard: later than it is played, by the delay of the speakers.
  const toHeard = (time: number) => {
    const { contextTime = 0, performanceTime = 0 } = audio().getOutputTimestamp();
    return performanceTime > 0 ? performanceTime + (time - contextTime) * 1000 : toPerformance(time);
  };
  return {
    canPlay: (instrument) => Boolean(drumFor(instrument)),
    load: wake,
    play: async (hits, duration, { loop = false, mutedRowKeys = [] } = {}) => {
      stop();
      const ctx = audio();
      const bus = ctx.createDynamicsCompressor();
      bus.connect(ctx.destination);
      out = bus;
      muted = new Set(mutedRowKeys);
      pendingMutes = null;
      const sorted = [...hits].sort((a, b) => a.time - b.time);
      const startTime = ctx.currentTime + 0.06;
      run = { startTime, duration };
      let next = 0;
      let cycle = 0;
      const schedule = () => {
        const until = ctx.currentTime + 0.15;
        while (true) {
          if (next === sorted.length) {
            if (!loop || duration <= 0 || sorted.length === 0) {
              if (ctx.currentTime > startTime + duration) {
                stop();
                onIdle?.();
              }
              return;
            }
            next = 0;
            cycle += 1;
          }
          const hit = sorted[next];
          const at = startTime + cycle * duration + hit.time;
          if (at > until) return;
          next += 1;
          if (pendingMutes && at >= pendingMutes.from - 0.001) {
            muted = pendingMutes.rows;
            pendingMutes = null;
          }
          if ((hit.rowKey && muted.has(hit.rowKey)) || (hitFilter && !hitFilter(hit))) continue;
          for (const node of hitDrum(ctx, bus, hit, at)) {
            live.add(node);
            node.onended = () => live.delete(node);
          }
        }
      };
      schedule();
      timer = setInterval(schedule, 25);
      return { startTime, performanceTime: toPerformance(startTime) };
    },
    getStartTime: () => (run ? toHeard(run.startTime) : null),
    stop,
    setOnIdle: (handler) => {
      onIdle = handler;
    },
    setHitFilter: (handler) => {
      hitFilter = handler;
    },
    setMutedRows: (rowKeys, { alignToNextCycle = false } = {}) => {
      const rows = new Set(rowKeys);
      if (!run || !alignToNextCycle) {
        muted = rows;
        pendingMutes = null;
        return { performanceTime: performance.now() };
      }
      // Hits up to 0.15 s ahead are already scheduled, so the change lands on a cycle after them.
      const from =
        run.startTime + Math.ceil((audio().currentTime + 0.15 - run.startTime) / run.duration) * run.duration;
      pendingMutes = { rows, from };
      return { performanceTime: toPerformance(from) };
    },
  };
};

const toFrequency = (note: string) => 440 * 2 ** ((noteToMidi(note) - 69) / 12);

/** The electric piano behind the players: `strike` also plays at a time on the audio clock. */
const createPiano = () => {
  const ctx = audio();
  const input = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  const filter = ctx.createBiquadFilter();
  const volume = ctx.createGain();
  const mute = ctx.createGain();
  const reverb = ctx.createConvolver();
  const wet = ctx.createGain();
  const tail = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = tail.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  reverb.buffer = tail;
  filter.type = "lowpass";
  input.connect(shaper).connect(filter).connect(volume).connect(mute).connect(ctx.destination);
  volume.connect(reverb).connect(wet).connect(mute);
  let attack = 0.05;
  let decay = 1;
  let ringing: { gate: GainNode; start: number; nodes: OscillatorNode[] }[] = [];
  // Fades out whatever sounds at that time, and leaves alone what starts after it.
  const release = (at: number) => {
    for (const { gate, nodes } of ringing.filter(({ start }) => start <= at)) {
      gate.gain.setTargetAtTime(0, at, 0.03);
      for (const node of nodes) node.stop(at + 0.2);
    }
    ringing = ringing.filter(({ start }) => start > at);
  };
  const strike = (notes: string[], velocity: number, start: number) => {
    const length = 0.4 + decay * 3;
    const gate = ctx.createGain();
    gate.connect(input);
    const nodes = notes.flatMap((note) => {
      const frequency = toFrequency(note);
      const carrier = ctx.createOscillator();
      const modulator = ctx.createOscillator();
      const depth = ctx.createGain();
      const gain = ctx.createGain();
      carrier.frequency.value = frequency;
      modulator.frequency.value = frequency;
      depth.gain.setValueAtTime(frequency * 1.6 * velocity, start);
      depth.gain.exponentialRampToValueAtTime(frequency * 0.05, start + length * 0.5);
      gain.gain.setValueAtTime(0.0001, start);
      const peak = start + 0.004 + attack * 0.4;
      gain.gain.linearRampToValueAtTime((0.5 * velocity) / Math.sqrt(notes.length), peak);
      gain.gain.exponentialRampToValueAtTime(0.0001, peak + length);
      modulator.connect(depth).connect(carrier.frequency);
      carrier.connect(gain).connect(gate);
      for (const node of [carrier, modulator]) {
        node.start(start);
        node.stop(peak + length);
      }
      return [carrier, modulator];
    });
    ringing.push({ gate, start, nodes });
  };
  const stop = () => {
    const now = ctx.currentTime;
    for (const { start, nodes } of ringing) if (start > now) for (const node of nodes) node.stop();
    release(now);
    ringing = [];
  };
  const player: PianoPlayer = {
    load: async () => {},
    resume: () => void wake(),
    play: (notes, velocity = 0.7) => {
      const start = ctx.currentTime + 0.01;
      release(start);
      strike(notes, velocity, start);
    },
    stop,
    dispose: () => {
      stop();
      setTimeout(() => mute.disconnect(), 300);
    },
    setVolume: (value) => {
      volume.gain.value = value;
    },
    setDrive: (value) => {
      const curve = new Float32Array(1025);
      const amount = 1 + value * 12;
      for (let i = 0; i < curve.length; i += 1) curve[i] = Math.tanh((i / 512 - 1) * amount) / Math.tanh(amount);
      shaper.curve = value > 0 ? curve : null;
    },
    setTone: (value) => {
      filter.frequency.value = 400 * 2 ** (value * 5);
    },
    setAttack: (value) => {
      attack = value;
    },
    setDecay: (value) => {
      decay = value;
    },
    setReverb: (value) => {
      wet.gain.value = value * 0.6;
    },
    setMuted: (muted) => {
      mute.gain.value = muted ? 0 : 1;
    },
  };
  return { player, release, strike };
};

/** A PianoPlayer: a two-operator electric piano with the Piano's six knobs. */
export const createPianoPlayer = (): PianoPlayer => createPiano().player;

export type SongChord = {
  notes: string[];
  /** In 16ths: 16, a whole bar, when left out. */
  length?: number;
};

export type SongOptions = {
  bpm: number;
  chords: SongChord[];
  /** Called as each chord starts, and with null when the song stops. */
  onChord?: (index: number | null) => void;
};

/**
 * Players for a Drums and a Piano that sound together: playing the drums also loops the chords,
 * on the same clock. A tapped chord sounds until the song's next one.
 */
export const createSong = ({ bpm, chords, onChord }: SongOptions) => {
  let piano: ReturnType<typeof createPiano> | null = null;
  let drums: DrumPlayer | null = null;
  let onIdle: (() => void) | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let marks = new Set<ReturnType<typeof setTimeout>>();
  let isPlaying = false;

  const stopChords = () => {
    if (!isPlaying) return;
    isPlaying = false;
    clearInterval(timer);
    marks.forEach(clearTimeout);
    marks = new Set();
    piano?.player.stop();
    onChord?.(null);
  };
  const startChords = (startTime: number) => {
    if (!chords.length) return;
    isPlaying = true;
    let index = 0;
    let at = startTime;
    const schedule = () => {
      const now = audio().currentTime;
      while (at < now + 0.15) {
        const current = index;
        piano?.release(at);
        piano?.strike(chords[current].notes, 0.7, at);
        const mark = setTimeout(
          () => {
            marks.delete(mark);
            onChord?.(current);
          },
          Math.max(0, at - now) * 1000,
        );
        marks.add(mark);
        at += ((chords[current].length ?? 16) * 60) / (bpm * 4);
        index = (index + 1) % chords.length;
      }
    };
    schedule();
    timer = setInterval(schedule, 25);
  };

  return {
    createDrumPlayer: (): DrumPlayer => {
      const player = createDrumPlayer();
      drums = player;
      return {
        ...player,
        play: async (hits, duration, options) => {
          stopChords();
          const started = await player.play(hits, duration, options);
          startChords(started.startTime);
          return started;
        },
        stop: () => {
          player.stop();
          stopChords();
        },
        setOnIdle: (handler) => {
          onIdle = handler;
          player.setOnIdle(() => {
            stopChords();
            handler?.();
          });
        },
      };
    },
    createPianoPlayer: (): PianoPlayer => {
      piano = createPiano();
      return piano.player;
    },
    /** Stops both, from outside the drums. */
    stop: () => {
      drums?.stop();
      stopChords();
      onIdle?.();
    },
  };
};
