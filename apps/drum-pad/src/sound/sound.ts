import { createValue } from "@connorjohnlind/midi";
import type { MidiDevice } from "@connorjohnlind/midi";
import type { TabName } from "../tab.ts";

/** The page's own sounds, as one more device to choose. */
export const SOUND: MidiDevice = { id: "sound", name: "Sound in this page" };

/** The sounds of the TR-808, in the order tracks 1 to 16 play them. */
export const KIT = [
  ...["BD", "SD", "CH", "OH", "HC", "CP", "RS", "CB"],
  ...["MA", "CL", "LT", "MT", "HT", "LC", "MC", "CY"],
] as const;
export type KitSound = (typeof KIT)[number];
/** The notes of the Rhodes that are recorded. The others are the nearest one, faster or slower. */
const RHODES = [29, 35, 40, 45, 50, 55, 59, 62, 65, 71, 76, 81, 86, 91, 96];

const LEVELS: Record<TabName, number> = { drums: 0.8, bass: 0.6, chords: 0.3, melodics: 0.8 };
/** As on most synths, in semitones. */
const BEND_RANGE = 2;
const RELEASE_S = 0.07;
const TAIL_S = 0.6;
const DOWNLOADS_AT_ONCE = 4;
const FIRST_RETRY_MS = 500;
const LONGEST_RETRY_MS = 10_000;
/** The page's clock and the sound's are apart by more than this only after the sound was paused. */
const PAUSED_S = 0.1;
/** More than the two clocks ever drift apart, in seconds each second. */
const DRIFT = 0.0005;

type Voice = { source: AudioBufferSourceNode; release: GainNode; rate: number };
type Message = { tab: TabName; data: number[]; time: number };
type Mix = { context: AudioContext; buses: Record<TabName, GainNode> };

/** The recorded note to play a note with, and how fast. */
export function rhodesFor(note: number): { recorded: number; rate: number } {
  const recorded = RHODES.reduce((best, each) => (Math.abs(each - note) < Math.abs(best - note) ? each : best));
  return { recorded, rate: 2 ** ((note - recorded) / 12) };
}

/** An 808 for the drums and a Rhodes for the other tabs, which play the MIDI messages a box would get. */
export function createSound() {
  /** Whether the samples are here. They are only downloaded once something needs them. */
  const isReady = createValue(false);
  const samples = new Map<string, AudioBuffer>();
  const voices = new Map<string, Voice>();
  const bends = new Map<string, number>();
  let mix: Mix | null = null;
  let waiting: Message[] = [];
  let loading: Promise<void> | null = null;
  let drumAt: (channel: number, note: number) => KitSound | null = () => null;
  let clock = { offset: -Infinity, at: 0 };

  return {
    isReady,
    /** Says which sound a note of the Drums tab is. */
    readDrums: (read: typeof drumAt) => void (drumAt = read),
    load: () => (loading ??= loadAll(samples).then(() => isReady.set(true))),
    /** Lets the page be heard. Browsers only allow it inside a press. */
    wake() {
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      // Without this, an iPhone on silent mutes the page.
      if (session) session.type = "playback";
      mix ??= createMix();
      if (mix.context.state !== "running") mix.context.resume().then(flush, () => {});
    },
    /** Plays a message now, or at a `performance.now()` time. */
    play(tab: TabName, data: number[], time = performance.now()) {
      if (mix?.context.state === "running") playNow(mix, { tab, data, time });
      else if (mix) waiting.push({ tab, data, time });
      return true;
    },
  };

  /** Plays what was sent while the sound was starting. */
  function flush() {
    const messages = waiting;
    waiting = [];
    if (mix) for (const message of messages) playNow(mix, message);
  }

  /**
   * A `performance.now()` time on the sound's clock. That clock moves in jumps, so it reads up to one jump behind. The
   * furthest reading is the right one, and it is let go slowly because the two clocks drift.
   */
  function toContextTime(context: AudioContext, time: number) {
    const now = performance.now() / 1000;
    const read = context.currentTime - now;
    const kept = clock.offset - (now - clock.at) * DRIFT;
    clock = { offset: Math.abs(kept - read) > PAUSED_S ? read : Math.max(kept, read), at: now };
    return Math.max(context.currentTime, time / 1000 + clock.offset);
  }

  function playNow({ context, buses }: Mix, { tab, data, time }: Message) {
    const [status, first, second] = data;
    const kind = status & 0xf0;
    const channel = (status & 0x0f) + 1;
    const at = toContextTime(context, time);
    const line = `${tab} ${channel}`;
    if (kind === 0xe0) {
      const semitones = ((first + second * 128) / 8192 - 1) * BEND_RANGE;
      bends.set(line, 2 ** (semitones / 12));
      for (const [key, { source, rate }] of voices) {
        if (key.startsWith(`${line} `)) source.playbackRate.setValueAtTime(rate * bends.get(line)!, at);
      }
      return;
    }
    if (kind !== 0x90 && kind !== 0x80) return;
    const isStart = kind === 0x90 && second > 0;
    if (tab === "drums") {
      // A drum rings for as long as it does, whenever its note ends.
      const sound = drumAt(channel, first);
      if (isStart && sound) start({ context, bus: buses.drums, sample: sound, rate: 1, velocity: second, at });
      return;
    }
    const key = `${line} ${first}`;
    const held = voices.get(key);
    if (held) {
      voices.delete(key);
      held.release.gain.setTargetAtTime(0, at, RELEASE_S);
      held.source.stop(at + TAIL_S);
    }
    if (!isStart) return;
    const { recorded, rate } = rhodesFor(first);
    const bent = rate * (bends.get(line) ?? 1);
    const voice = start({ context, bus: buses[tab], sample: String(recorded), rate: bent, velocity: second, at });
    if (voice) voices.set(key, { ...voice, rate });
  }

  type Start = { context: AudioContext; bus: GainNode; sample: string; rate: number; velocity: number; at: number };
  function start({ context, bus, sample, rate, velocity, at }: Start): Omit<Voice, "rate"> | null {
    const buffer = samples.get(sample);
    if (!buffer) return null;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    const release = new GainNode(context, { gain: (velocity / 127) ** 1.5 });
    source.connect(release).connect(bus);
    source.onended = () => release.disconnect();
    source.start(at);
    return { source, release };
  }
}

function createMix(): Mix {
  const context = new AudioContext({ latencyHint: "interactive" });
  // Keeps many notes at once from distorting.
  const limiter = new DynamicsCompressorNode(context, {
    threshold: -8,
    knee: 6,
    ratio: 12,
    attack: 0.003,
    release: 0.2,
  });
  limiter.connect(context.destination);
  const busAt = (gain: number) => {
    const bus = new GainNode(context, { gain });
    bus.connect(limiter);
    return bus;
  };
  const { drums, bass, chords, melodics } = LEVELS;
  return {
    context,
    buses: { drums: busAt(drums), bass: busAt(bass), chords: busAt(chords), melodics: busAt(melodics) },
  };
}

async function loadAll(samples: Map<string, AudioBuffer>) {
  const queue = [
    ...KIT.map((name) => ({ name, url: new URL(`./samples/808/${name}.flac`, import.meta.url) })),
    ...RHODES.map((note) => ({ name: `${note}`, url: new URL(`./samples/rhodes/${note}.flac`, import.meta.url) })),
  ];
  const download = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) samples.set(next.name, await loadSample(next.url.href));
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, download));
}

/** Tries again until it works, as a phone can lose its connection. */
async function loadSample(url: string): Promise<AudioBuffer> {
  for (let retryMs = FIRST_RETRY_MS; ; retryMs = Math.min(retryMs * 2, LONGEST_RETRY_MS)) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      // Decodes before the first press, which a context that plays can't do everywhere.
      return await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await response.arrayBuffer());
    } catch {
      await new Promise((resolve) => setTimeout(resolve, retryMs));
    }
  }
}
