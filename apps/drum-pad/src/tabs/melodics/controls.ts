import { createValue, type KnobId, type LineId, rangeKnob, START } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { KNOB_ROWS, labelOf } from "./knobs.ts";
import { melodics, melodicsPlayer, melodicsTake, WRITTEN_KNOBS } from "./melodics.ts";

const CONTROLLER_CHANNELS = [2, 3];
const LINES: LineId[] = [0, 1];
const LINE_NAMES = ["Line A", "Line B"];
/** Where a frozen Mutate goes back to when it never moved. */
const MUTATE_AGAIN = 0.3;

const valueOf = (line: LineId, id: KnobId) =>
  id === "swing" ? swing.get() : melodics.state.get().lines[line].knobs[id];

export function setKnob(line: LineId, id: KnobId, value: number) {
  if (id === "swing") swing.set(value);
  else if (!melodics.state.get().lines[line].written || WRITTEN_KNOBS.includes(id)) melodics.setKnob(line, id, value);
}

/** The line shown on the page and on an E16. */
export const shownLine = createValue<LineId>(0);

const mutates = LINES.map(() => MUTATE_AGAIN);
/** Locks a line's row, or lets it move again. */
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
/** Pressing these knobs chooses the line, and pressing Mutate locks its row. */
const LINE_KNOBS: KnobId[] = ["swing", "accent"];

registerSurface("melodics", {
  core() {
    const line = shownLine.get();
    return KNOB_IDS.map((id) => {
      const chosen = LINE_KNOBS.indexOf(id);
      return rangeKnob({
        short: SHORT[id] ?? labelOf(id),
        label: labelOf(id),
        get: () => valueOf(line, id),
        set: (value) => setKnob(line, id, value),
        start: START[id],
        ...(id === "mutate" && { tap: () => freeze(line) }),
        ...(chosen >= 0 && {
          tap() {
            shownLine.set(LINES[chosen]);
            return LINE_NAMES[chosen];
          },
        }),
      });
    });
  },
  parts: () =>
    LINES.map((line) => ({
      short: LINE_NAMES[line].replace("ine", "n"),
      label: LINE_NAMES[line],
      muted: melodics.state.get().lines[line].muted,
      setMuted: (muted) => melodics.change(line, { muted }),
    })),
  player: melodicsPlayer,
  take: melodicsTake,
  sources: [melodics.state, swing, shownLine],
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
}
