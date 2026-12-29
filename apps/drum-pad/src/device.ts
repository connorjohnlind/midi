import { createValue, type MidiDevice, type MidiPort } from "@connorjohnlind/midi";
import { save, saved } from "./settings.ts";

/** How far a device's notes can be sent early or late. */
export const MOST_EARLY_MS = 80;
export const MOST_LATE_MS = 40;

/** Whether a device is known to be a knob controller, not a box to play. */
export const isController = (name: string) => name === saved.controller || /oxi|\be16\b/i.test(name);

type DeviceState = {
  inputs: MidiDevice[];
  outputs: MidiDevice[];
  /** The box the page sends to, or null when there is none. */
  output: MidiDevice | null;
  /** Milliseconds to send ahead, as set for this device. Below 0 is later. */
  early: number;
};

/** The box the page sends to, and the timing set for it. */
export function createDevice() {
  const state = createValue<DeviceState>({ inputs: [], outputs: [], output: null, early: 0 });
  const leaving = new Set<() => void>();
  let midi: MidiPort | null = null;
  // A browser that used an earlier version keeps the timing it had. A new one starts every device at 0.
  const carries = !saved.earlyByDevice && Object.keys(saved).length > 0;
  if (!saved.earlyByDevice && !carries) save("earlyByDevice", {});

  const sendTo = (outputId: string, data: number[], time?: number) => Boolean(midi?.send(outputId, data, time));
  return {
    state,
    sendTo,
    send(data: number[], time?: number) {
      const { output } = state.get();
      return output !== null && sendTo(output.id, data, time);
    },
    /** Milliseconds to send ahead. */
    early: () => state.get().early,
    /** Runs before the page switches to another device, to end notes on this one. */
    onLeave: (handler: () => void) => void leaving.add(handler),
    connect(port: MidiPort) {
      midi = port;
      midi.onPortsChanged(list);
      list();
    },
    choose(id: string) {
      const output = state.get().outputs.find((each) => each.id === id) ?? null;
      if (output) save("output", output.name);
      choose(output);
    },
    setEarly(early: number) {
      const { output } = state.get();
      if (output) save("earlyByDevice", { ...saved.earlyByDevice, [output.name]: early });
      state.set({ ...state.get(), early });
    },
  };

  function list() {
    const outputs = midi?.outputs() ?? [];
    const inputs = midi?.inputs() ?? [];
    const current = state.get().output;
    // Ids can change when a device comes back, so the choice is remembered by name.
    const pick =
      outputs.find(({ name }) => name === saved.output) ??
      outputs.find(({ id }) => id === current?.id) ??
      outputs.find(({ name }) => /digitakt|digitone|elektron|widi/i.test(name)) ??
      outputs.find(({ name }) => !isController(name)) ??
      null;
    state.set({ ...state.get(), inputs, outputs });
    choose(pick);
  }

  function choose(output: MidiDevice | null) {
    if (output?.id !== state.get().output?.id) for (const handler of leaving) handler();
    if (output && carries) carryOver(output.name);
    state.set({ ...state.get(), output, early: (output && saved.earlyByDevice?.[output.name]) ?? 0 });
  }
}

export type Device = ReturnType<typeof createDevice>;

/** Saves the timing an earlier version used for a device, and for every other one it remembers. */
function carryOver(device: string) {
  const known = [device, ...Object.keys(saved.trimByDevice ?? {}), ...Object.keys(saved.timingByDevice ?? {})];
  const carried = Object.fromEntries(known.map((name) => [name, earlierTiming(name)]));
  save("earlyByDevice", { ...carried, ...saved.earlyByDevice });
}

/** Earlier versions sent 22 ms early to anything that didn't look plugged in, and added a trim. */
function earlierTiming(device: string): number {
  const trim = saved.trimByDevice?.[device];
  const older = saved.timingByDevice?.[device];
  const builtIn = /digitakt|digitone|h4midi/i.test(device) ? 0 : 22;
  const ms = trim === undefined && older ? older.delay + older.trim : builtIn + (trim ?? 0);
  return Math.max(-MOST_LATE_MS, Math.min(MOST_EARLY_MS, Math.round(ms)));
}
