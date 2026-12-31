import { createValue } from "../engine/value.ts";

export const CONTROLLER_KNOBS = 16;
const FIRST_CC = 102;
const MAX = 127;
/** How close a controller's knob must come before it takes over. */
const PICKUP = 4;
const STEP = 0.01;
const POSITIONS_PER_STEP = 4;
const FEEDBACK_MS = 30;
const NOTE_ON = 0x90;
const CC = 0xb0;

/** How a controller reports a turn: its position, or steps up and down. */
export type TurnMode = "absolute" | "relative-2s" | "relative-64";

/** What one knob of a page controls. */
export type ControllerKnob = {
  /** Pressing the knob. */
  press?: () => void;
} & (
  | {
      /** From 0 to 1. */
      get: () => number;
      set: (value: number) => void;
      turn?: undefined;
    }
  | {
      /** For a knob without a range: called with whole steps up or down. */
      turn: (steps: number) => void;
    }
);

export type ControllerSetup = {
  mode: TurnMode;
  /** The CC of each knob. */
  turns: number[];
  /** The message of each knob's press, such as "cc 20" or "note 36". Empty until learned. */
  presses: string[];
};

export type Learning = { kind: "turns" | "presses"; found: (number | string)[] } | null;

export const CONTROLLER_START: ControllerSetup = {
  mode: "absolute",
  turns: Array.from({ length: CONTROLLER_KNOBS }, (_, i) => FIRST_CC + i),
  presses: [],
};

type Page = {
  knobs: ControllerKnob[];
  /** Where the controller's own knob last was, as far as the page knows. */
  known: (number | null)[];
  /** The last position each knob sent. */
  sent: (number | null)[];
  /** The value each knob set, while nothing else has changed it. */
  holds: (number | null)[];
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const toCc = (value: number) => Math.round(clamp(value) * MAX);

/**
 * A MIDI controller with 16 knobs. The knob's CC picks the knob, and the channel
 * picks the page, so each instrument has its own page. A knob never jumps: steps
 * move a value from where it is, and a position takes over once it reaches it.
 * `send` returns values to the controller, for knobs that can follow.
 */
export function createController(send: (data: number[]) => void, start?: Partial<ControllerSetup>) {
  const setup = createValue<ControllerSetup>({ ...CONTROLLER_START, ...start });
  const learning = createValue<Learning>(null);
  const pages = new Map<number, Page>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  setup.onChange(resend);

  /** Sends the values that differ from what the controller has. */
  function refresh() {
    clearTimeout(timer);
    timer = undefined;
    const { mode, turns } = setup.get();
    if (mode !== "absolute") return;
    for (const [channel, { knobs, known }] of pages) {
      knobs.forEach((knob, i) => {
        if (knob.turn) return;
        const value = toCc(knob.get());
        if (value === known[i] || turns[i] === undefined) return;
        known[i] = value;
        send([CC | (channel - 1), turns[i], value]);
      });
    }
  }

  /** Sends every value, for a controller that was just connected or set up. */
  function resend() {
    for (const page of pages.values()) page.known.fill(null);
    refresh();
  }

  function turn(page: Page, i: number, position: number) {
    const knob = page.knobs[i];
    const { mode } = setup.get();
    const isAbsolute = mode === "absolute";
    const steps = mode === "relative-64" ? position - 64 : position < 64 ? position : position - 128;
    if (knob.turn) {
      // A position only tells how far the knob moved since the last step.
      const before = page.sent[i] ?? position;
      const by = isAbsolute ? Math.trunc((position - before) / POSITIONS_PER_STEP) : steps;
      page.sent[i] = isAbsolute ? before + by * POSITIONS_PER_STEP : position;
      if (by) knob.turn(by);
      return;
    }
    if (!isAbsolute) {
      knob.set(clamp(knob.get() + steps * STEP));
      return;
    }
    const now = toCc(knob.get());
    const before = page.sent[i];
    page.sent[i] = position;
    page.known[i] = position;
    const passed = before !== null && (before - now) * (position - now) <= 0;
    if (page.holds[i] === now || passed || Math.abs(position - now) <= PICKUP) {
      knob.set(position / MAX);
      page.holds[i] = toCc(knob.get());
    } else {
      page.holds[i] = null;
    }
  }

  function learn(kind: "turns" | "presses", message: number | string) {
    const found = learning.get()?.found ?? [];
    if (found.includes(message)) return;
    const next = [...found, message];
    if (next.length < CONTROLLER_KNOBS) {
      learning.set({ kind, found: next });
      return;
    }
    learning.set(null);
    setup.set({ ...setup.get(), [kind]: next });
  }

  return {
    setup,
    /** The knobs learned so far, or null when not learning. */
    learning,
    startLearning: (kind: "turns" | "presses") => learning.set({ kind, found: [] }),
    stopLearning: () => learning.set(null),
    /** Puts knobs on a channel, 1-16, in the controller's order. */
    setPage(channel: number, knobs: ControllerKnob[]) {
      const empty = () => knobs.map(() => null);
      pages.set(channel, { knobs, known: empty(), sent: empty(), holds: empty() });
    },
    /** Call when a value may have changed on the page. */
    changed() {
      timer ??= setTimeout(refresh, FEEDBACK_MS);
    },
    refresh,
    resend,
    /** Returns whether the message was one of its knobs. */
    receive([status, number, value = 0]: ArrayLike<number> & Iterable<number>): boolean {
      const type = status & 0xf0;
      const page = pages.get((status & 0xf) + 1);
      const press = type === CC ? `cc ${number}` : `note ${number}`;
      const isDown = value > 0 && (type === CC || type === NOTE_ON);

      const { kind } = learning.get() ?? {};
      if (kind) {
        const isWanted = kind === "turns" ? type === CC : isDown;
        if (isWanted) learn(kind, kind === "turns" ? number : press);
        return isWanted;
      }
      if (!page || (type !== CC && type !== NOTE_ON)) return false;
      const { turns, presses } = setup.get();
      const pressed = presses.indexOf(press);
      if (pressed >= 0) {
        if (isDown) page.knobs[pressed]?.press?.();
        return Boolean(page.knobs[pressed]);
      }
      const turned = type === CC ? turns.indexOf(number) : -1;
      if (!page.knobs[turned]) return false;
      turn(page, turned, value);
      return true;
    },
  };
}

export type Controller = ReturnType<typeof createController>;
