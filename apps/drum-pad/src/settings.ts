import type { ControllerSetup } from "@connorjohnlind/midi/midi";
import type { Key, Macros, MelodicsState } from "@connorjohnlind/midi/engine";

const SETTINGS_KEY = "drum-pad";

export type DrumVoice = { pad: number; muted: boolean };

/** What the page remembers between visits. */
export type Settings = Partial<{
  tab: string;
  /** The name of the knob controller, or "" for none. */
  controller: string;
  controllerSetup: ControllerSetup;
  output: string;
  trimByDevice: Record<string, number>;
  /** Saved by an earlier version. */
  timingByDevice: Record<string, { delay: number; trim: number }>;
  bpm: number;
  swing: number;
  key: Key;
  channel: string;
  notes: string;
  macros: Macros;
  voices: DrumVoice[];
  seed: number;
  melodics: MelodicsState;
  /** The Chords tab decides its shape. */
  chords: unknown;
}>;

export const saved: Settings = load();

export function save<K extends keyof Settings>(key: K, value: Settings[K]) {
  saved[key] = value;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
  } catch {
    // Storage can be blocked; the page works without it.
  }
}

function load(): Settings {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
