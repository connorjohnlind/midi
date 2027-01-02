import { createHarmony, createValue, midiPermission, type MidiPort, openMidi, Transport } from "@connorjohnlind/midi";
import { createDevice } from "./device.ts";
import { TAB_OPTIONS, type TabName } from "./tab.ts";
import { latest, save, saved, type Settings } from "./settings.ts";
import { createSound } from "./sound/sound.ts";

const CHECK_MS = 250;

/** What every tab shares: one clock, one swing and one harmony. */
/** What plays when no box does. */
export const sound = createSound();
export const device = createDevice(sound.play);
export const transport = new Transport(() => {});
/** The transport, for what a tab plays on its own box. */
export const transportOf = (name: TabName): Pick<Transport, "add"> => ({
  add: (play) => transport.add(play, { send: device.sendFrom(name), early: () => device.early(name) }),
});
export const harmony = createHarmony(saved.key);
const tempoIn = ({ swing, macros, bpm }: Settings) => ({ swing: swing ?? macros?.swing ?? 0, bpm: bpm ?? 120 });
export const savedTempo = () => tempoIn(latest());
export const swing = createValue(tempoIn(saved).swing);
/** The tempo while no box sends a clock. */
export const bpm = createValue(tempoIn(saved).bpm);
/** `message` says what to do until the connection works. */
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
device.onLeave(() => transport.endNotes());

/** Each may take a message, so the clock never sees it. */
export const controls: ((source: string, data: Uint8Array) => boolean)[] = [];

let wakeLock: WakeLockSentinel | null = null;
let port: MidiPort | null = null;

export async function connect() {
  connection.set({ state: "opening", message: "" });
  let midi: MidiPort;
  try {
    midi = await openMidi({ sysex: saved.e16Screen });
  } catch (error) {
    const { name, message } = error as Error;
    connection.set({
      state: "idle",
      message: ["NotAllowedError", "SecurityError"].includes(name)
        ? "The browser blocked MIDI. Press the icon beside the address, allow MIDI devices, then connect again."
        : `MIDI didn't open: ${message}`,
    });
    return;
  }
  listen(midi);
  connection.set({ state: "open", message: "" });
  keepScreenOn();
}

/** Finds a box that was connected after the page opened. Firefox only lists new ones when a page opens. */
export const lookAgain = () => location.reload();

/** Opens MIDI again with other permissions. Returns false, and leaves it as it was, when they are refused. */
export async function reopen(options: { sysex: boolean }): Promise<boolean> {
  try {
    listen(await openMidi(options));
    return true;
  } catch {
    return false;
  }
}

function listen(midi: MidiPort) {
  port?.close();
  port = midi;
  midi.onMessage((source, data, time) => {
    if (!controls.some((take) => take(source, data))) transport.receive(source, data, time);
  });
  device.connect(midi);
}

/** Call once when the page opens. */
export async function start() {
  document.addEventListener("visibilitychange", () => {
    transport.setBackground(document.hidden);
    if (!document.hidden && (connection.get().state === "open" || isSoundUsed())) keepScreenOn();
  });
  // A finger allows sound when it lifts, and a mouse or a key when it goes down.
  for (const press of ["pointerdown", "pointerup", "keydown"]) document.addEventListener(press, wakeSound, true);
  window.addEventListener("pagehide", () => transport.endNotes());
  setInterval(() => transport.checkClock(), CHECK_MS);

  const permission = await midiPermission({ sysex: saved.e16Screen });
  if (permission === "unsupported") {
    connection.set({
      state: "unsupported",
      message:
        "This browser can't send MIDI, so the page plays its own sounds. For a box, use Chrome on Android or a computer.",
    });
  } else if (permission === "granted") {
    await connect();
  }
  // Only now is it known whether a box plays instead.
  loadSound();
  device.state.onChange(loadSound);
}

const isSoundUsed = () => TAB_OPTIONS.some(({ value }) => device.isOnSound(value));
function loadSound() {
  if (!isSoundUsed()) return;
  sound.load();
  // Chosen from the menu, or in place of a box that left: nothing may be pressed after that.
  if (navigator.userActivation?.hasBeenActive) wakeSound();
}
function wakeSound() {
  if (!isSoundUsed()) return;
  sound.wake();
  keepScreenOn();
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
