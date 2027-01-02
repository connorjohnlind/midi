/** What the tracks play as they are written, for the other parts to take their rhythm from. */
import { labelOf } from "./drums.ts";
import { kit } from "./state.ts";

export const rhythmsNow = () => {
  const { beat, parts } = kit.get();
  return beat.home.flatMap((line, i) =>
    line.some(Boolean) && !parts[i].muted ? [{ name: labelOf(parts[i]), hits: line.map(Boolean) }] : [],
  );
};
