import { createMelodics, createTake, createValue, STEPS } from "@connorjohnlind/midi";
import { harmony, takeLate, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";

export const melodics = createMelodics(harmony, saved.melodics);
melodics.state.onChange((state) => save("melodics", state));

/** The numbers of bars a take can last, up to the longest pattern of an Elektron box. */
export const TAKE_BARS = [1, 2, 4, 8];
export const takeBars = createValue(TAKE_BARS.includes(saved.melodicsTakeBars!) ? saved.melodicsTakeBars! : 4);
takeBars.onChange((bars) => save("melodicsTakeBars", bars));

/** Plays the lines that aren't muted once for the box to record. */
export const melodicsTake = createTake(transport, {
  length: () => takeBars.get() * STEPS,
  late: takeLate,
  begin: () => {
    melodicsPlayer.stop();
    return melodics.play;
  },
});
export const melodicsPlayer = transport.add(melodics.play);
melodicsPlayer.onChange(() => melodicsPlayer.on && melodicsTake.cancel());
