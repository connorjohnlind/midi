import { createValue, type MidiDevice, type MidiPort } from "@connorjohnlind/midi";
import { save, saved } from "./settings.ts";
import { SOUND } from "./sound/sound.ts";
import { TAB_OPTIONS, type TabName } from "./tab.ts";

/** In place of the note track 1 plays: middle C on channel 1 for track 1, on channel 2 for track 2, and so on. */
export const OWN_CHANNELS = -1;
/** How far a device's notes can be sent early or late. */
export const MOST_EARLY_MS = 80;
export const MOST_LATE_MS = 40;

/** Whether a device is known to be a knob controller, not a box to play. */
export const isController = (name: string) => name === saved.controller || /oxi|\be16\b/i.test(name);
/** Whether a device may be a box to play. Windows always lists a synth of its own, which doesn't count. */
export const isBoxName = (name: string) => !isController(name) && !/microsoft gs wavetable/i.test(name);

/** The channel that reaches a box's active track until another is set. Sources differ, so the box's own menu decides. */
const autoFor = (name: string) => (/digitone/i.test(name) ? 10 : 14);

/** Whether an earlier visit gave each part of a tab a channel of its own, which one Auto Channel would undo. */
const hasOwnChannels = (name: TabName) =>
  (name === "drums" && Number(saved.notes) === OWN_CHANNELS) ||
  (name === "chords" && Boolean((saved.chords as { split?: boolean } | undefined)?.split));

type Picks = Record<TabName, MidiDevice>;
type DeviceState = {
  inputs: MidiDevice[];
  outputs: MidiDevice[];
  /** What plays each tab: a box, or the page's own sounds. */
  picks: Picks;
};
const picksOf = (pick: (name: TabName) => MidiDevice) =>
  Object.fromEntries(TAB_OPTIONS.map(({ value }) => [value, pick(value)])) as Picks;

const isSound = ({ id }: MidiDevice) => id === SOUND.id;
type PlaySound = (tab: TabName, data: number[], time?: number) => boolean;

/** The box each tab sends to, and the timing set for it. `playSound` plays the tabs that have none. */
export function createDevice(playSound: PlaySound = () => false) {
  const state = createValue<DeviceState>({ inputs: [], outputs: [], picks: picksOf(() => SOUND) });
  const leaving = new Set<() => void>();
  let midi: MidiPort | null = null;
  // A browser that used an earlier version keeps the timing it had. A new one starts every device at 0.
  const carries = !saved.earlyByDevice && Object.keys(saved).length > 0;
  if (!saved.earlyByDevice && !carries) save("earlyByDevice", {});

  const sendTo = (outputId: string, data: number[], time?: number) => Boolean(midi?.send(outputId, data, time));
  const outputOf = (name: TabName) => state.get().picks[name];
  const isAuto = (name: TabName) => saved.autoTabs?.[name] ?? !hasOwnChannels(name);
  const autoOf = (name: TabName) => {
    const box = outputOf(name).name;
    return saved.autoChannels?.[name]?.[box] ?? autoFor(box);
  };
  return {
    state,
    sendTo,
    /** Whether a tab plays the page's own sounds, and not a box. */
    isOnSound: (name: TabName) => isSound(outputOf(name)),
    /** Whether a box is connected, whatever plays the tabs. */
    hasBox: () => state.get().outputs.some(({ name }) => isBoxName(name)),
    /** Sends to what plays a tab. Returns false when it is gone. */
    sendFrom:
      (name: TabName) =>
      ([status, ...rest]: number[], time?: number) => {
        const output = outputOf(name);
        if (isSound(output)) return playSound(name, [status, ...rest], time);
        const toActive = (status & 0xf0) | (autoOf(name) - 1);
        return sendTo(output.id, [isAuto(name) ? toActive : status, ...rest], time);
      },
    /** Whether a tab plays the box's active track, on its Auto Channel, whatever channels it has. It starts that way. */
    isAuto,
    setAuto(name: TabName, on: boolean) {
      if (on === isAuto(name)) return;
      for (const handler of leaving) handler();
      save("autoTabs", { ...saved.autoTabs, [name]: on });
      state.set({ ...state.get() });
    },
    /** The Auto Channel a tab uses, which is the one in its box's own menu. */
    autoOf,
    setAutoOf(name: TabName, channel: number) {
      const output = outputOf(name);
      for (const handler of leaving) handler();
      const own = { ...saved.autoChannels?.[name], [output.name]: channel };
      save("autoChannels", { ...saved.autoChannels, [name]: own });
      state.set({ ...state.get() });
    },
    /** Whether any tab sends to a device of this name. */
    isBox: (name: string | null | undefined) =>
      Object.values(state.get().picks).some((each) => !isSound(each) && each.name === name),
    /** Milliseconds to send ahead for a tab, as set for its device. Below 0 is later. */
    early: (name: TabName) => saved.earlyByDevice?.[outputOf(name).name] ?? 0,
    /** Runs before a tab switches to another device or channel, to end notes on the one it leaves. */
    onLeave: (handler: () => void) => void leaving.add(handler),
    connect(port: MidiPort) {
      midi = port;
      midi.onPortsChanged(list);
      list();
    },
    choose(name: TabName, id: string) {
      const output = [SOUND, ...state.get().outputs].find((each) => each.id === id);
      if (!output) return;
      save("outputs", { ...saved.outputs, [name]: output.name });
      pick({ ...state.get().picks, [name]: output });
    },
    setEarly(name: TabName, early: number) {
      const output = outputOf(name);
      save("earlyByDevice", { ...saved.earlyByDevice, [output.name]: early });
      state.set({ ...state.get() });
    },
  };

  function list() {
    const outputs = midi?.outputs() ?? [];
    const inputs = midi?.inputs() ?? [];
    const before = state.get().picks;
    state.set({ ...state.get(), inputs, outputs });
    // Ids can change when a device comes back, so the choice is remembered by name. An earlier version had one for every tab.
    pick(
      picksOf(
        (name) =>
          [SOUND, ...outputs].find((each) => each.name === (saved.outputs?.[name] ?? saved.output)) ??
          outputs.find(({ id }) => id === before[name].id) ??
          outputs.find((each) => /digitakt|digitone|elektron|widi/i.test(each.name)) ??
          outputs.find((each) => isBoxName(each.name)) ??
          SOUND,
      ),
    );
  }

  function pick(picks: Picks) {
    const before = state.get().picks;
    const isLeft = TAB_OPTIONS.some(({ value }) => before[value].id !== picks[value].id);
    if (isLeft) for (const handler of leaving) handler();
    for (const output of Object.values(picks)) if (carries && !isSound(output)) carryOver(output.name);
    state.set({ ...state.get(), picks });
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
