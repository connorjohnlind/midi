import { createValue } from "@connorjohnlind/midi/engine";
import { type MidiDevice, type MidiPort, usualDelay } from "@connorjohnlind/midi/midi";
import { save, saved } from "./settings.ts";

export const MAX_TRIM_MS = 40;

/** Whether a device is known to be a knob controller, not a box to play. */
export const isController = (name: string) => name === saved.controller || /oxi|\be16\b/i.test(name);

type DeviceState = {
  inputs: MidiDevice[];
  outputs: MidiDevice[];
  /** The box the page sends to, or null when there is none. */
  output: MidiDevice | null;
  /** Milliseconds earlier than the connection's usual delay. */
  trim: number;
};

/** The box the page sends to, and the timing trim remembered for it. */
export function createDevice() {
  const state = createValue<DeviceState>({ inputs: [], outputs: [], output: null, trim: 0 });
  const leaving = new Set<() => void>();
  let midi: MidiPort | null = null;

  const sendTo = (outputId: string, data: number[], time?: number) => Boolean(midi?.send(outputId, data, time));
  return {
    state,
    sendTo,
    send(data: number[], time?: number) {
      const { output } = state.get();
      return output !== null && sendTo(output.id, data, time);
    },
    /** Milliseconds to send ahead. */
    early: () => {
      const { output, trim } = state.get();
      return output ? usualDelay(output.name) + trim : 0;
    },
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
    setTrim(trim: number) {
      const { output } = state.get();
      if (output) save("trimByDevice", { ...saved.trimByDevice, [output.name]: trim });
      state.set({ ...state.get(), trim });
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
    const trim = output ? (saved.trimByDevice?.[output.name] ?? calibratedTrim(output.name)) : 0;
    state.set({ ...state.get(), output, trim });
  }
}

export type Device = ReturnType<typeof createDevice>;

/** Carries over what an earlier version saved as a delay and a trim, so the timing doesn't move. */
function calibratedTrim(device: string): number {
  const old = saved.timingByDevice?.[device];
  if (!old) return 0;
  const ms = Math.round(old.delay + old.trim - usualDelay(device));
  return Math.max(-MAX_TRIM_MS, Math.min(MAX_TRIM_MS, ms));
}
