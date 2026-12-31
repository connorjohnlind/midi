import {
  createValue,
  muteKnob,
  type Part,
  type KnobId,
  type LineId,
  type LineSource,
  MOST_SLOT_STEPS,
  rangeKnob,
  SLOTS,
  START,
  stepKnob,
  type SurfaceKnob,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { harmony, swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { KNOB_ROWS, labelOf, PHRASE_KNOBS } from "./knobs.ts";
import { melodics, melodicsPlayer, melodicsTake, startRow, WRITTEN_KNOBS } from "./melodics.ts";
import { goBack, slotNow, togglePin, toggleRest, turnLength, turnNote } from "./phrase.ts";

const CONTROLLER_CHANNELS = [2, 3];
const NOTE_CHANNELS = [7, 8];
const LENGTH_CHANNELS = [9, 10];
/** The knobs that work on each source, where not all do. */
const USABLE: Partial<Record<LineSource, KnobId[]>> = { written: WRITTEN_KNOBS, phrase: PHRASE_KNOBS };
const SLOT_LIST = Array.from({ length: SLOTS }, (_, i) => i);
const LINES: LineId[] = [0, 1];
const LINE_NAMES = ["Line A", "Line B"];
/** Where a frozen Mutate goes back to when it never moved. */
const MUTATE_AGAIN = 0.3;

const valueOf = (line: LineId, id: KnobId) =>
  id === "swing" ? swing.get() : melodics.state.get().lines[line].knobs[id];

export function setKnob(line: LineId, id: KnobId, value: number) {
  if (id === "swing") swing.set(value);
  else if (USABLE[melodics.sourceOf(line)]?.includes(id) ?? true) melodics.setKnob(line, id, value);
}

/** The line shown on the page and on an E16. */
export const shownLine = createValue<LineId>(0);

const mutates = LINES.map(() => MUTATE_AGAIN);
/** Locks a line's notes, or lets them move again. */
function freeze(line: LineId) {
  const now = valueOf(line, "mutate");
  if (now) mutates[line] = now;
  setKnob(line, "mutate", now ? 0 : mutates[line]);
}

const KNOB_IDS = KNOB_ROWS.flatMap(({ knobs }) => knobs);
const SHORT: Partial<Record<KnobId, string>> = {
  polymeter: "Poly",
  density: "Dens",
  shift: "Shft",
  swing: "Swng",
  accent: "Accn",
  slide: "Slid",
  notes: "Note",
  range: "Rang",
  order: "Ordr",
  register: "Rgst",
  mutate: "Muta",
  transpose: "Trns",
  chords: "Chrd",
};
/** Pressing these knobs chooses the line. */
const LINE_KNOBS: KnobId[] = ["swing", "accent"];

const coreKnob = (line: LineId, id: KnobId): SurfaceKnob => {
  const chosen = LINE_KNOBS.indexOf(id);
  const isRow = melodics.sourceOf(line) !== "phrase";
  return rangeKnob({
    short: SHORT[id] ?? labelOf(id),
    label: labelOf(id),
    get: () => valueOf(line, id),
    set: (value) => setKnob(line, id, value),
    start: START[id],
    ...(id === "mutate" && { tap: () => freeze(line) }),
    ...(id === "notes" && {
      tap() {
        startRow(line);
        return "New row";
      },
    }),
    ...(id === "range" && isRow && { tap: () => back(line) }),
    ...(chosen >= 0 && {
      tap() {
        shownLine.set(LINES[chosen]);
        return LINE_NAMES[chosen];
      },
    }),
  });
};
function back(line: LineId) {
  goBack(line);
  return "Back";
}

function loopKnob(line: LineId): SurfaceKnob {
  const { all } = melodics.loopOf(line);
  return stepKnob({
    short: "Loop",
    label: "Loops",
    min: Math.min(1, all),
    max: all,
    start: all,
    get: () => melodics.loopOf(line).count,
    set: (next) => melodics.setLoop(line, next),
    text: (count) => `${count} of ${all}`,
    tap() {
      melodics.lineUp();
      return "Loops lined up";
    },
  });
}

/** What stands in the places of the knobs that only shape a row, while your own notes play. */
const phraseKnobs = (line: LineId): Partial<Record<KnobId, SurfaceKnob>> => ({
  density: muteKnob(partOf(line)),
  polymeter: loopKnob(line),
  // Loops has Polymeter's place, so it moves to one that only a row uses.
  order: coreKnob(line, "polymeter"),
  notes: {
    short: "Row",
    label: "Back to the row",
    read: () => ({ text: "", fill: 0 }),
    turn: () => {},
    tap() {
      melodics.usePhrase(line, false);
      return "Row";
    },
  },
  range: {
    short: "Back",
    label: "Back",
    read: () => ({ text: "", fill: melodics.canGoBack(line) ? 1 : 0 }),
    turn: () => {},
    tap: () => back(line),
  },
});

const plain = (name: string) => name.replace("♭", "b");
function slotKnob(line: LineId, slot: number): SurfaceKnob {
  const now = slotNow(line, slot);
  const name = now.name === "empty" ? "-" : plain(now.name);
  return {
    short: name,
    label: `Note ${slot + 1}`,
    read: () => ({ text: name, fill: now.height }),
    turn: (steps) => turnNote(line, slot, steps),
    tap() {
      toggleRest(line, slot);
      return plain(slotNow(line, slot).name);
    },
    reset: () => togglePin(line, slot),
    second: {
      short: `Ln${slot + 1}`,
      label: `Note ${slot + 1} length`,
      read: () => ({ text: String(now.length), fill: now.length / MOST_SLOT_STEPS }),
      turn: (steps) => turnLength(line, slot, steps),
    },
  };
}

const partOf = (line: LineId): Part => ({
  short: LINE_NAMES[line].replace("ine", "n"),
  label: LINE_NAMES[line],
  muted: melodics.state.get().lines[line].muted,
  setMuted: (muted) => melodics.change(line, { muted }),
});

registerSurface("melodics", {
  core() {
    const line = shownLine.get();
    if (melodics.sourceOf(line) !== "phrase") return KNOB_IDS.map((id) => coreKnob(line, id));
    const own = phraseKnobs(line);
    return KNOB_IDS.map((id) => own[id] ?? (PHRASE_KNOBS.includes(id) ? coreKnob(line, id) : null));
  },
  write: () => SLOT_LIST.map((slot) => slotKnob(shownLine.get(), slot)),
  parts: () => LINES.map(partOf),
  player: melodicsPlayer,
  take: melodicsTake,
  sources: [melodics.state, swing, shownLine, harmony.key],
});

for (const line of LINES) {
  setControllerPage(
    CONTROLLER_CHANNELS[line],
    KNOB_IDS.map((id) => ({
      get: () => valueOf(line, id),
      set: (value) => setKnob(line, id, value),
      press: id === "mutate" ? () => freeze(line) : () => setKnob(line, id, START[id]),
    })),
    [melodics.state, swing],
  );
  for (const [channel, turn] of [
    [NOTE_CHANNELS[line], turnNote],
    [LENGTH_CHANNELS[line], turnLength],
  ] as const) {
    setControllerPage(
      channel,
      SLOT_LIST.map((slot) => ({ turn: (steps) => turn(line, slot, steps), press: () => toggleRest(line, slot) })),
      [],
    );
  }
}
