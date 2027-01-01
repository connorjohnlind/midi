/** The pages, gestures and values of a controller that shows what its 16 knobs do. It knows nothing about MIDI. */
import { createValue } from "../engine/value.ts";
import type { WovenLine } from "../engine/weave.ts";

export const SURFACE_KNOBS = 16;
export const HOLD_MS = 800;
export const TAP_MS = 400;
const MAP_MS = 250;
/** How long the title shows a value after a turn. */
const SHOWN_MS = 1500;

export type Reading = {
  text: string;
  /** From 0 to 1, for the ring. */
  fill: number;
};

/** One value a knob turns. */
export type Dial = {
  /** Up to four plain characters, for a small screen. */
  short: string;
  label: string;
  read: () => Reading;
  /** One click is 1. */
  turn: (steps: number) => void;
};

export type SurfaceKnob = Dial & {
  /** Red, green and blue from 0 to 255, or the instrument's color. */
  color?: Rgb;
  /** Returns what to say about it, such as "Kick muted", or nothing to show the value. */
  tap?: () => string | void;
  /** Runs when the knob is held without turning. */
  reset?: () => void;
  /** What turning does while the knob is held. The More page has it as a knob of its own. */
  second?: Dial;
  /** How many clicks it takes from empty to full, for a knob with ends. */
  clicks?: number;
  /** Whether `reset` puts it back at a value of its own. */
  hasStart?: boolean;
} & OnPage;

/** What a page has room to show besides, or to do with a pointer. */
type OnPage = {
  /** A few words under the label. */
  hint?: string;
  /** Only a press does something. */
  isButton?: boolean;
  /** Pressing it does nothing now. */
  isOff?: boolean;
  /** A button that is on. */
  isChosen?: boolean;
  isPinned?: boolean;
  /** It has a value that isn't heard. */
  isSilent?: boolean;
  /** Runs when a pointer takes it, and when it lets go. */
  grab?: (isHeld: boolean) => void;
};
export type Rgb = [red: number, green: number, blue: number];

/** Something that can be muted. */
export type Part = {
  short: string;
  label: string;
  muted: boolean;
  setMuted: (muted: boolean) => void;
  color?: Rgb;
  /** What lets it be shaped together with other lines. */
  line?: WovenLine;
};

export type Instrument = {
  title: string;
  short: string;
  color: Rgb;
  /** Up to 16 knobs, with null for an empty place. Called for every turn and redraw. */
  core: () => (SurfaceKnob | null)[];
  write?: () => (SurfaceKnob | null)[];
  /** Everything it can mute, in order. */
  parts: () => Part[];
  /** Starts it, or stops it when it is on. */
  play?: () => void;
  isOn?: () => boolean;
  /** Plays one take for the box to record, or cancels it. */
  record?: () => void;
};

export type SurfacePage = "core" | "write" | "more" | "mix";
/** What to draw: a title and 16 places. */
export type SurfaceView = { title: string; knobs: ({ short: string; fill: number; color: Rgb } | null)[] };

const WHITE: Rgb = [255, 255, 255];
/** Where the instruments after the first begin on the Mix page. The last place turns every part back on. */
const LAST_PARTS = 15;
const ALL_ON = 15;
/** The instruments on the map, and the places they have when there are fewer. */
const MAP_PLACES = 4;
const LEAST_PLACES = 3;

const clamp = (value: number) => Math.max(0, Math.min(1, value));

type RangeOptions = {
  short: string;
  label: string;
  get: () => number;
  set: (value: number) => void;
  /** Where `reset` puts it. */
  start?: number;
  text?: (value: number) => string;
  /** How many clicks it takes from 0 to 1. */
  clicks?: number;
} & Partial<Pick<SurfaceKnob, "tap" | "reset" | "hasStart" | "second" | "color" | keyof OnPage>>;

/** A knob for a value from 0 to 1. */
export function rangeKnob({ short, label, get, set, start, text, clicks = 100, ...rest }: RangeOptions): SurfaceKnob {
  return {
    short,
    label,
    read: () => ({ text: text ? text(get()) : String(Math.round(get() * 100)), fill: get() }),
    turn: (steps) => set(clamp(Math.round(get() * clicks + steps) / clicks)),
    clicks,
    ...(start !== undefined && { reset: () => set(start), hasStart: true }),
    ...rest,
  };
}

/** A knob for whole numbers from `min` to `max`. */
export function stepKnob({
  short,
  label,
  get,
  set,
  min,
  max,
  start,
  text = String,
  ...rest
}: Omit<RangeOptions, "clicks"> & { min: number; max: number }): SurfaceKnob {
  return {
    short,
    label,
    read: () => ({ text: text(get()), fill: max > min ? clamp((get() - min) / (max - min)) : 0 }),
    turn: (steps) => set(Math.max(min, Math.min(max, get() + steps))),
    clicks: max - min,
    ...(start !== undefined && { reset: () => set(start), hasStart: true }),
    ...rest,
  };
}

/** A knob that only does something when it is pressed. `press` returns what to say about it. */
export const buttonKnob = ({
  short,
  label,
  press,
  ...rest
}: Pick<SurfaceKnob, "short" | "label" | "hint" | "isOff" | "isChosen"> & {
  press: () => string | void;
}): SurfaceKnob => ({
  short,
  label,
  read: () => ({ text: "", fill: 0 }),
  turn: () => {},
  tap: press,
  isButton: true,
  ...rest,
});

/** A mute as a knob: a tap switches it, left mutes and right brings it back, so either works alone. */
export const muteKnob = ({ short, label, muted, setMuted, color }: Part): SurfaceKnob => ({
  short,
  label,
  color,
  isButton: true,
  isChosen: !muted,
  read: () => ({ text: muted ? "muted" : "on", fill: muted ? 0 : 1 }),
  turn: (steps) => steps && setMuted(steps < 0),
  tap() {
    setMuted(!muted);
    return `${label} ${muted ? "on" : "muted"}`;
  },
});

/**
 * The parts of every instrument, in places that stay put: the first instrument fills the
 * page from the start, the others end it, and the last place turns everything back on.
 */
export function mixKnobs(instruments: Instrument[]): (SurfaceKnob | null)[] {
  const [first = [], ...others] = instruments.map(({ parts, color }) => parts().map((part) => ({ color, ...part })));
  const rest = others.flat();
  const free = LAST_PARTS - rest.length;
  const knobs = Array.from({ length: SURFACE_KNOBS }, (_, i) => {
    const part = i < free ? first[i] : rest[i - free];
    return part ? muteKnob(part) : null;
  });
  const every = [...first, ...rest];
  const allOn = () => every.forEach((_, i) => unmute(i));
  const unmute = (i: number) => {
    // Read again each time, since a change can replace the list.
    const part = instruments.flatMap(({ parts }) => parts())[i];
    if (part?.muted) part.setMuted(false);
  };
  knobs[ALL_ON] = {
    short: "All",
    label: "All on",
    read: () => ({ text: "", fill: every.length ? every.filter(({ muted }) => !muted).length / every.length : 0 }),
    turn: (steps) => steps > 0 && allOn(),
    tap: allOn,
    isButton: true,
    isOff: every.every(({ muted }) => !muted),
  };
  return knobs;
}

/** Every second value, as a knob of its own. */
const secondsOf = ({ core, write }: Instrument): SurfaceKnob[] =>
  [...core(), ...(write?.() ?? [])]
    .flatMap((knob) => (knob?.second ? [{ color: knob.color, ...knob.second }] : []))
    .slice(0, SURFACE_KNOBS);

type SurfaceState<Name extends string> = { instrument: Name; page: SurfacePage; map: boolean };
type Shown = { until: number; text: string } | null;

/**
 * Turns, presses and Shift become pages and gestures here. A tap acts on release. Holding a knob
 * resets it, and turning a held knob moves its second value. A tap of Shift goes between playing and
 * writing, and Shift held shows the map, where any knob goes somewhere.
 */
export function createSurface<Name extends string>(instruments: Record<Name, Instrument>, first: NoInfer<Name>) {
  /** Read each time, so an instrument can be added later. */
  const names = () => Object.keys(instruments) as Name[];
  const state = createValue<SurfaceState<Name>>({ instrument: first, page: "core", map: false });
  /** Runs when something it draws may have changed. */
  const redraw = createValue(0);
  const held = new Map<number, { at: number; used: boolean; timer: ReturnType<typeof setTimeout> }>();
  let shift: { at: number; used: boolean; timer: ReturnType<typeof setTimeout> } | null = null;
  let shown: Shown = null;
  let shownTimer: ReturnType<typeof setTimeout> | undefined;

  const draw = () => redraw.set(redraw.get() + 1);
  const change = (part: Partial<SurfaceState<Name>>) => {
    shown = null;
    state.set({ ...state.get(), ...part });
    draw();
  };
  const current = () => instruments[state.get().instrument];

  const textOf = ({ label, read }: Dial) => `${label} ${read().text}`.trim();
  function show(text: string) {
    shown = { until: Date.now() + SHOWN_MS, text };
    clearTimeout(shownTimer);
    shownTimer = setTimeout(draw, SHOWN_MS);
    draw();
  }

  /** Whether an instrument has something on a page. */
  function has(page: SurfacePage, instrument = state.get().instrument) {
    const { write } = instruments[instrument];
    return page === "write" ? Boolean(write) : page !== "more" || secondsOf(instruments[instrument]).length > 0;
  }
  function goTo(page: SurfacePage, instrument = state.get().instrument) {
    change({ instrument, page: has(page, instrument) ? page : "core" });
  }

  const goKnob = (short: string, label: string, go: () => void, isHere: boolean, color = WHITE): SurfaceKnob => ({
    short,
    label,
    color,
    read: () => ({ text: "", fill: isHere ? 1 : 0 }),
    turn: () => {},
    tap: go,
  });

  function mapKnobs(): (SurfaceKnob | null)[] {
    const { instrument, page } = state.get();
    const { play, isOn, record, write } = current();
    const places = names()
      .slice(0, MAP_PLACES)
      .map((name) =>
        goKnob(
          instruments[name].short,
          instruments[name].title,
          () => goTo(page === "mix" ? "core" : page, name),
          name === instrument && page !== "mix",
          instruments[name].color,
        ),
      );
    return [
      ...places,
      ...Array.from({ length: Math.max(0, LEAST_PLACES - places.length) }, () => null),
      goKnob("Mix", "Mix", () => goTo("mix"), page === "mix"),
      goKnob("Core", "Core", () => goTo("core"), page === "core"),
      write ? goKnob("Writ", "Write", () => goTo("write"), page === "write") : null,
      has("more") ? goKnob("More", "More", () => goTo("more"), page === "more") : null,
      // The second row stays a row with a place more in the first.
      ...(places.length > LEAST_PLACES ? [] : [null]),
      play ? goKnob("Play", "Play", play, Boolean(isOn?.())) : null,
      record ? goKnob("Rec", "Record", record, false) : null,
      goKnob(
        "All",
        "Play all",
        playAll,
        names().every((name) => instruments[name].isOn?.() ?? true),
      ),
    ];
  }

  /** Starts every instrument, or stops them when all of them play. */
  function playAll() {
    const all = names()
      .map((name) => instruments[name])
      .filter(({ play }) => play);
    const waiting = all.filter(({ isOn }) => !isOn?.());
    for (const { play } of waiting.length ? waiting : all) play?.();
  }

  function knobs(): (SurfaceKnob | null)[] {
    const { page, map } = state.get();
    if (map) return mapKnobs();
    const { core, write } = current();
    if (page === "mix") return mixKnobs(names().map((name) => instruments[name]));
    if (page === "write") return write?.() ?? core();
    if (page === "core") return core();
    return secondsOf(current());
  }

  function release(i: number) {
    const press = held.get(i);
    if (!press) return;
    clearTimeout(press.timer);
    held.delete(i);
    if (press.used || Date.now() - press.at > TAP_MS) return;
    const knob = knobs()[i];
    if (!knob?.tap) return;
    const said = knob.tap();
    const after = knobs()[i];
    if (said || after) show(said || textOf(after!));
  }

  return {
    state,
    redraw,
    has,
    goTo,
    /** Call when a value it shows may have changed. */
    changed: draw,
    /** Call for a knob's turn, in clicks. */
    turn(i: number, steps: number) {
      const knob = knobs()[i];
      if (!knob || !steps || state.get().map) return;
      const press = held.get(i);
      if (press) {
        press.used = true;
        clearTimeout(press.timer);
      }
      const isSecond = Boolean(press && knob.second);
      (isSecond ? knob.second! : knob).turn(steps);
      const after = knobs()[i];
      if (after) show(textOf((isSecond && after.second) || after));
    },
    press(i: number, isDown: boolean) {
      if (!isDown) return release(i);
      clearTimeout(held.get(i)?.timer);
      held.delete(i);
      if (shift || state.get().map) {
        // Shift and a knob goes there at once, before the map has to appear.
        if (shift) {
          shift.used = true;
          clearTimeout(shift.timer);
        }
        const wasOpen = state.get().map;
        if (!wasOpen) state.set({ ...state.get(), map: true });
        knobs()[i]?.tap?.();
        if (!wasOpen) state.set({ ...state.get(), map: false });
        return draw();
      }
      const press = {
        at: Date.now(),
        used: false,
        timer: setTimeout(() => {
          press.used = true;
          const knob = knobs()[i];
          if (!knob?.reset) return;
          knob.reset();
          const after = knobs()[i];
          if (after) show(textOf(after));
        }, HOLD_MS),
      };
      held.set(i, press);
    },
    shift(isDown: boolean) {
      if (isDown) {
        clearTimeout(shift?.timer);
        shift = { at: Date.now(), used: false, timer: setTimeout(() => change({ map: true }), MAP_MS) };
        return;
      }
      if (!shift) return;
      clearTimeout(shift.timer);
      const { used } = shift;
      const wasOpen = state.get().map;
      shift = null;
      if (wasOpen) change({ map: false });
      else if (!used) goTo(state.get().page === "core" ? "write" : "core");
    },
    /** Forgets anything held, for a controller that went away. */
    letGo() {
      for (const { timer } of held.values()) clearTimeout(timer);
      held.clear();
      clearTimeout(shift?.timer);
      shift = null;
      if (state.get().map) change({ map: false });
    },
    knobs,
    view(): SurfaceView {
      const { page, map } = state.get();
      const { title, color } = current();
      const pageTitle = { core: title, write: `${title} write`, more: `${title} more`, mix: "Mix" }[page];
      const places = knobs();
      const isShown = shown && Date.now() < shown.until;
      return {
        title: map ? "Go to" : isShown ? shown!.text : pageTitle,
        knobs: Array.from({ length: SURFACE_KNOBS }, (_, i) => {
          const knob = places[i];
          return knob ? { short: knob.short, fill: clamp(knob.read().fill), color: knob.color ?? color } : null;
        }),
      };
    },
  };
}

export type Surface<Name extends string = string> = ReturnType<typeof createSurface<Name>>;
