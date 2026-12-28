import {
  createHarmony,
  createValue,
  midiPermission,
  type MidiPort,
  openMidi,
  TAKE_LATE_MS,
  Transport,
} from "@connorjohnlind/midi";
import { createDevice } from "./device.ts";
import { latest, save, saved, type Settings } from "./settings.ts";

const CHECK_MS = 250;

/** What every tab shares: one box, one clock, one swing and one harmony. */
export const device = createDevice();
export const transport = new Transport((data, time) => device.send(data, time));
export const harmony = createHarmony(saved.key);
const tempoIn = ({ swing, macros, bpm }: Settings) => ({ swing: swing ?? macros?.swing ?? 0, bpm: bpm ?? 120 });
export const savedTempo = () => tempoIn(latest());
export const swing = createValue(tempoIn(saved).swing);
/** The tempo while no box sends a clock. */
export const bpm = createValue(tempoIn(saved).bpm);
/** `message` replaces the status line until the connection works. */
export const connection = createValue<{ state: "idle" | "opening" | "open" | "unsupported"; message: string }>({
  state: "idle",
  message: "",
});

transport.swing = swing.get();
transport.bpm = bpm.get();
swing.onChange((value) => {
  transport.swing = value;
  save("swing", value);
});
bpm.onChange((value) => {
  transport.bpm = value;
  save("bpm", value);
});
harmony.key.onChange((key) => save("key", key));
device.state.onChange(() => (transport.early = device.early()));
device.onLeave(() => transport.endNotes());
/** The trim is set by ear, for playing. A take leaves it out, so its notes never reach the box early. */
export const takeLate = () => TAKE_LATE_MS + device.state.get().trim;

/** Each may take a message, so the clock never sees it. */
export const controls: ((source: string, data: Uint8Array) => boolean)[] = [];

let wakeLock: WakeLockSentinel | null = null;

export async function connect() {
  connection.set({ state: "opening", message: "" });
  let midi: MidiPort;
  try {
    midi = await openMidi();
  } catch (error) {
    const { name, message } = error as Error;
    connection.set({
      state: "idle",
      message: ["NotAllowedError", "SecurityError"].includes(name)
        ? "Chrome blocked MIDI. Tap the icon beside the address, allow MIDI devices, then connect again."
        : `MIDI didn't open: ${message}`,
    });
    return;
  }
  midi.onMessage((source, data, time) => {
    if (!controls.some((take) => take(source, data))) transport.receive(source, data, time);
  });
  device.connect(midi);
  connection.set({ state: "open", message: "" });
  keepScreenOn();
}

/** Call once when the page opens. */
export async function start() {
  document.addEventListener("visibilitychange", () => {
    transport.setBackground(document.hidden);
    if (!document.hidden && connection.get().state === "open") keepScreenOn();
  });
  window.addEventListener("pagehide", () => transport.endNotes());
  setInterval(() => transport.checkClock(), CHECK_MS);

  const permission = await midiPermission();
  if (permission === "unsupported") {
    connection.set({
      state: "unsupported",
      message: "This browser can't send MIDI. Open the page in Chrome on Android or on a computer.",
    });
  } else if (permission === "granted") {
    connect();
  }
}

async function keepScreenOn() {
  if (wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => (wakeLock = null));
  } catch {
    // Unsupported or refused; the page works without it.
  }
}
