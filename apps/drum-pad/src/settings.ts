import type { ControllerSetup, Journey, Key } from "@connorjohnlind/midi";
import type { DrumPattern } from "./tabs/drums/pattern.ts";
import type { DrumSet } from "./tabs/drums/saved.ts";
import type { SavedMelodics } from "./tabs/melodics/saved.ts";

const SETTINGS_KEY = "drum-pad";

/** What the page remembers between visits. */
export type Settings = Partial<{
  tab: string;
  /** Whether the channels under the tabs are open. */
  settingsOpen: boolean;
  /** The name of the knob controller, or "" for none. */
  controller: string;
  controllerSetup: ControllerSetup;
  /** Whether the knobs are shown on an E16's own screen. */
  e16Screen: boolean;
  output: string;
  /** Milliseconds to send ahead, for each device by name. */
  earlyByDevice: Record<string, number>;
  /** Saved by an earlier version. */
  trimByDevice: Record<string, number>;
  /** Saved by an earlier version. */
  timingByDevice: Record<string, { delay: number; trim: number }>;
  bpm: number;
  swing: number;
  key: Key;
  journey: Journey;
  channel: string;
  notes: string;
  drums: DrumSet;
  /** Saved by an earlier version, as are `voices`, `seed` and `pattern`. */
  macros: Record<"density" | "shift" | "polymeter" | "drop" | "swing" | "accent", number>;
  voices: { pad: number; muted: boolean }[];
  seed: number;
  pattern: DrumPattern | null;
  /** The pad each named drum plays. */
  drumPads: Record<string, number>;
  drumsTakeBars: number;
  /** An earlier version saved another shape, which `readMelodics` reads too. */
  melodics: SavedMelodics;
  melodicsTakeBars: number;
  /** The channel of a MIDI keyboard, or 0 for any on an input of its own. */
  keyboardChannel: number;
  /** The Chords tab decides its shape. */
  chords: unknown;
}>;

export const saved: Settings = load();

let held: (keyof Settings)[] = [];
/** Leaves these as they are, whatever is saved, until the next call. */
export const hold = (keys: (keyof Settings)[]) => void (held = keys);

/** Changes one setting, and leaves what another tab of the page saved alone. */
export function save<K extends keyof Settings>(key: K, value: Settings[K]) {
  if (held.includes(key)) return;
  saved[key] = value;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...load(), [key]: value }));
  } catch {
    // Storage can be blocked; the page works without it.
  }
}

/** What is saved now, by any tab of the page. */
export const latest = (): Settings => ({ ...saved, ...load() });

function load(): Settings {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
