import type { ControllerSetup, Key } from "@connorjohnlind/midi";
import type { TabName } from "./tab.ts";
import type { SavedBeat } from "./tabs/drums/state.ts";
import type { OldDrums } from "./tabs/drums/oldSet.ts";
import type { SavedBass } from "./tabs/bass/bass.ts";
import type { SavedMelodics } from "./tabs/melodics/saved.ts";

const SETTINGS_KEY = "drum-pad";

/** What the page remembers between visits. */
export type Settings = OldDrums &
  Partial<{
    tab: string;
    /** Whether the channels under the tabs are open. */
    settingsOpen: boolean;
    /** The name of the knob controller, or "" for none. */
    controller: string;
    controllerSetup: ControllerSetup;
    /** Whether the knobs are shown on an E16's own screen. */
    e16Screen: boolean;
    /** The box each tab sends to, by name. */
    outputs: Partial<Record<TabName, string>>;
    /** The tabs that play the active track of their box. */
    autoTabs: Partial<Record<TabName, boolean>>;
    /** The Auto Channel set for each tab, by the device it was set for. */
    autoChannels: Partial<Record<TabName, Record<string, number>>>;
    /** Saved by an earlier version, for every tab. */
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
    /** Saved by an earlier version. */
    macros: { swing: number };
    channel: string;
    notes: string;
    beat: SavedBeat;
    drumsTakeBars: number;
    /** An earlier version saved another shape, which `readMelodics` reads too. */
    melodics: SavedMelodics;
    melodicsTakeBars: number;
    bass: SavedBass;
    bassTakeBars: number;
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
