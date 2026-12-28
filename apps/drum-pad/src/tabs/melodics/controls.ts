import { type KnobId, type LineId, START } from "@connorjohnlind/midi/engine";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { KNOB_ROWS } from "./knobs.ts";
import { melodics } from "./melodics.ts";

const CONTROLLER_CHANNELS = [2, 3];
const LINES: LineId[] = [0, 1];
/** Where a frozen Mutate goes back to when it never moved. */
const MUTATE_AGAIN = 0.3;

const valueOf = (line: LineId, id: KnobId) =>
  id === "swing" ? swing.get() : melodics.state.get().lines[line].knobs[id];

export const setKnob = (line: LineId, id: KnobId, value: number) =>
  id === "swing" ? swing.set(value) : melodics.setKnob(line, id, value);

for (const line of LINES) {
  let mutate = MUTATE_AGAIN;
  const freeze = () => {
    const now = valueOf(line, "mutate");
    if (now) mutate = now;
    setKnob(line, "mutate", now ? 0 : mutate);
  };
  setControllerPage(
    CONTROLLER_CHANNELS[line],
    KNOB_ROWS.flatMap(({ knobs }) => knobs).map((id) => ({
      get: () => valueOf(line, id),
      set: (value) => setKnob(line, id, value),
      press: id === "mutate" ? freeze : () => setKnob(line, id, START[id]),
    })),
    [melodics.state, swing],
  );
}
