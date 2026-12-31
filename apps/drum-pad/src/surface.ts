import {
  createE16,
  createSurface,
  createValue,
  type Instrument,
  mixKnobs,
  type Player,
  type Rgb,
  SURFACE_KNOBS,
  type SurfacePage,
  type Take,
} from "@connorjohnlind/midi";
import { controller, controllerName, sendToController, setControllerPage, takeFirst } from "./controller.ts";
import { reopen } from "./services.ts";
import { save, saved } from "./settings.ts";
import { chooseTab, tab, TAB_OPTIONS, type TabName } from "./tab.ts";

/** The controller channel whose knobs mute, in a plain scene too. */
const MIX_CHANNEL = 6;
const PLACES: Record<TabName, { short: string; color: Rgb }> = {
  drums: { short: "Drum", color: [255, 140, 40] },
  melodics: { short: "Melo", color: [40, 210, 190] },
  chords: { short: "Chrd", color: [140, 110, 255] },
};

const empty = (name: TabName): Instrument => ({
  title: TAB_OPTIONS.find(({ value }) => value === name)!.label,
  ...PLACES[name],
  core: () => [],
  parts: () => [],
});
const instruments: Record<TabName, Instrument> = {
  drums: empty("drums"),
  melodics: empty("melodics"),
  chords: empty("chords"),
};

const surface = createSurface(instruments, tab.get());
const e16 = createE16(surface, (data) => sendToController(data));
export const e16Link = e16.link;
/** The page of knobs shown, on the screen and on an E16. */
export const knobPage = surface.state;
export const knobsNow = surface.knobs;
export const knobsChanged = surface.redraw;
export const hasPage = surface.has;
export const goToPage = (page: SurfacePage) => surface.goTo(page);
/** Whether the page shows its knobs on the E16's own screen. */
export const e16Screen = createValue(saved.e16Screen ?? false);
/** Why the screen can't be used, or nothing. */
export const e16Problem = createValue("");

type Registered = Partial<Instrument> &
  Pick<Instrument, "core" | "parts"> & {
    player: Player;
    take: Take;
    /** Values that change what the knobs show. */
    sources: { onChange: (handler: () => void) => void }[];
  };

/** Describes an instrument's knobs once, for the E16's screen and the Mix page. Call it again to replace them. */
export function registerSurface(name: TabName, { player, take, sources, ...instrument }: Registered) {
  instruments[name] = {
    ...empty(name),
    play: () => (player.on ? player.stop() : player.start()),
    isOn: () => player.on,
    record: () => (take.isOn() ? take.cancel() : take.arm()),
    ...instrument,
  };
  for (const source of [...sources, player, take.state]) source.onChange(surface.changed);
  surface.changed();
}

// The page and the E16 always show the same instrument.
tab.onChange((instrument) => {
  const { page } = surface.state.get();
  if (surface.state.get().instrument !== instrument) surface.goTo(page === "mix" ? "core" : page, instrument);
});
surface.state.onChange(({ instrument }) => chooseTab(instrument));

/** Whether any part plays. */
export const isPlaying = () => Object.values(instruments).some(({ isOn }) => isOn?.());
/** Starts every part together, or stops them all. */
export function playAll() {
  const wasOn = isPlaying();
  for (const { play, isOn } of Object.values(instruments)) if (!!isOn?.() === wasOn) play?.();
}

/** Every part of every tab with its id, read again each time because a change can replace them. */
export const everyPart = () =>
  TAB_OPTIONS.flatMap(({ value }) =>
    instruments[value].parts().map((part, i) => ({ ...part, tab: value, id: `${value} ${i}` })),
  );

const mix = () => mixKnobs(TAB_OPTIONS.map(({ value }) => instruments[value]));
setControllerPage(
  MIX_CHANNEL,
  Array.from({ length: SURFACE_KNOBS }, (_, i) => ({
    turn: (steps: number) => mix()[i]?.turn(steps),
    press: () => void mix()[i]?.tap?.(),
  })),
  [],
);

takeFirst((data) => e16.receive(data));
const update = () => {
  if (e16Screen.get() && controllerName.get()) e16.start();
  else e16.stop();
};
controllerName.onChange(update);
/** Call once when the page opens. Leaving the page gives the E16 its own scene back. */
export function startSurface() {
  window.addEventListener("pagehide", () => e16.stop());
  window.addEventListener("pageshow", update);
}

/** Chrome asks once more here, because drawing on a screen needs its own permission. */
export async function showOnE16(isOn: boolean) {
  e16Problem.set("");
  if (isOn && !(await reopen({ sysex: true }))) {
    e16Problem.set("Chrome didn’t allow it. Tap the icon beside the address, allow MIDI devices, then try again.");
    return;
  }
  save("e16Screen", isOn);
  e16Screen.set(isOn);
  controller.stopLearning();
  update();
}
