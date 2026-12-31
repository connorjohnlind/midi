/** Remote Mode of the OXI E16's own firmware: the page draws its screen and rings, and hears every turn, press and Shift. */
import { createValue } from "../engine/value.ts";
import { type Rgb, type Surface, SURFACE_KNOBS, type SurfaceView } from "./surface.ts";

const HEADER = [0xf0, 0x00, 0x21, 0x5b, 0x02, 0x01];
const REMOTE = 0x06;
const EXIT = 0x00;
const LABELS = 0x03;
const RINGS = 0x04;
const ACK = 0x53;
const ENTER = 0x55;
const END = 0xf7;

const TITLE_LENGTH = 16;
/** The last character of the title isn't shown. */
const TITLE_SHOWN = 15;
const LABEL_LENGTH = 4;
const MOST_RING = 16383;
/** The firmware's own colors stay near this out of 255, and green looks about twice as bright. */
const BRIGHTEST = 20;
const GREEN = 0.5;

const SHIFT = 16;
const DRAW_MS = 100;
/** How often it asks for Remote Mode until the E16 answers, and then to notice that it went away. */
const CALL_MS = 1000;
const KEEP_MS = 5000;
const ANSWER_MS = 1500;

/** Packs bytes into MIDI's seven bits: each group of seven follows a byte with their top bits. */
export function pack(bytes: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i += 7) {
    const group = bytes.slice(i, i + 7);
    out.push(
      group.reduce((tops, byte, at) => tops | ((byte >> 7) << at), 0),
      ...group.map((byte) => byte & 0x7f),
    );
  }
  return out;
}

const message = (command: number, payload: number[] = []) => [...HEADER, REMOTE, command, ...pack(payload), END];

const PLAIN: Record<string, string> = {
  "♭": "b",
  "♯": "#",
  "−": "-",
  "–": "-",
  "½": ".5",
  "¼": ".25",
  "¾": ".75",
  "×": "x",
};
/** Text for a screen that only has plain characters. */
const plain = (text: string, length: number) =>
  [...text.replace(/[^\x20-\x7e]/g, (each) => PLAIN[each] ?? "?")].slice(0, length).map((each) => each.charCodeAt(0));
const padded = (text: string, length: number, shown = length) => {
  const codes = plain(text, shown);
  return [...codes, ...Array<number>(length - codes.length).fill(0x20)];
};

export const labelsMessage = ({ title, knobs }: SurfaceView) =>
  message(LABELS, [
    ...padded(title, TITLE_LENGTH, TITLE_SHOWN),
    ...knobs.flatMap((knob) => padded(knob?.short ?? "", LABEL_LENGTH)),
  ]);

const dimmed = ([red, green, blue]: Rgb) => {
  const by = BRIGHTEST / Math.max(red, green, blue, 1);
  return [Math.round(red * by), Math.round(green * by * GREEN), Math.round(blue * by)];
};

/** Sets some rings. Each is redrawn whole. */
export const ringsMessage = (rings: { i: number; fill: number; color: Rgb }[]) =>
  message(
    RINGS,
    rings.flatMap(({ i, fill, color }) => {
      const amount = Math.round(fill * MOST_RING);
      return [i, ...dimmed(color), amount >> 7, amount & 0x7f, 0];
    }),
  );

const isOurs = (data: ArrayLike<number>) => HEADER.every((byte, i) => data[i] === byte);

type Shown = Pick<Surface, "redraw" | "view" | "turn" | "press" | "shift" | "letGo">;

/**
 * Shows a surface on an E16 and plays it from there. Until the E16 answers, nothing is drawn and
 * `receive` leaves its messages alone, so a plain scene goes on working. `send` returns false when the port is gone.
 */
export function createE16(surface: Shown, send: (data: number[]) => boolean) {
  /** "calling" while it hasn't answered. */
  const link = createValue<"off" | "calling" | "on">("off");
  let calls: ReturnType<typeof setTimeout> | undefined;
  let answer: ReturnType<typeof setTimeout> | undefined;
  let drawing: ReturnType<typeof setTimeout> | undefined;
  let sentLabels = "";
  let sentRings: string[] = [];

  surface.redraw.onChange(() => {
    if (link.get() === "on") drawing ??= setTimeout(draw, DRAW_MS);
  });

  function draw() {
    clearTimeout(drawing);
    drawing = undefined;
    if (link.get() !== "on") return;
    const view = surface.view();
    const labels = JSON.stringify([view.title, view.knobs.map((knob) => knob?.short)]);
    if (labels !== sentLabels && send(labelsMessage(view))) sentLabels = labels;
    const rings = view.knobs.map((knob, i) => ({ i, fill: knob?.fill ?? 0, color: knob?.color ?? ([0, 0, 0] as Rgb) }));
    const changed = rings.filter((ring, i) => JSON.stringify(ring) !== sentRings[i]);
    if (changed.length && send(ringsMessage(changed)))
      for (const ring of changed) sentRings[ring.i] = JSON.stringify(ring);
  }

  function forget() {
    sentLabels = "";
    sentRings = [];
  }

  function call() {
    clearTimeout(calls);
    clearTimeout(answer);
    send(message(ENTER));
    if (link.get() === "on") {
      answer = setTimeout(() => {
        surface.letGo();
        link.set("calling");
        call();
      }, ANSWER_MS);
    } else calls = setTimeout(call, CALL_MS);
  }

  function answered() {
    clearTimeout(answer);
    clearTimeout(calls);
    calls = setTimeout(call, KEEP_MS);
    // It may have restarted since, so everything is drawn again.
    forget();
    if (link.get() !== "on") link.set("on");
    draw();
  }

  return {
    link,
    start() {
      if (link.get() !== "off") return;
      link.set("calling");
      call();
    },
    /** Gives the E16 its own scene back. */
    stop() {
      if (link.get() === "off") return;
      clearTimeout(calls);
      clearTimeout(answer);
      clearTimeout(drawing);
      drawing = undefined;
      surface.letGo();
      send(message(EXIT));
      link.set("off");
      forget();
    },
    /** Takes a message from the E16. Returns false for one that isn't its own. */
    receive(data: ArrayLike<number>): boolean {
      if (link.get() === "off") return false;
      if (data[0] === HEADER[0]) {
        if (!isOurs(data)) return false;
        // The category byte is there or not, depending on the firmware. A reply to a drawing has more bytes.
        const at = HEADER.length + (data[HEADER.length] === REMOTE ? 1 : 0);
        if (data[at] === ACK && data[at + 1] === END) answered();
        return true;
      }
      if (link.get() !== "on") return false;
      const [status, number, value] = [data[0], data[1], data[2]];
      if (status === 0xb0 && number >= 1 && number <= SURFACE_KNOBS) {
        surface.turn(number - 1, value < 64 ? value : value - 128);
        return true;
      }
      if ((status === 0x90 || status === 0x80) && number <= SHIFT) {
        const isDown = status === 0x90 && value > 0;
        if (number === SHIFT) surface.shift(isDown);
        else surface.press(number, isDown);
        return true;
      }
      return false;
    },
  };
}

export type E16 = ReturnType<typeof createE16>;
