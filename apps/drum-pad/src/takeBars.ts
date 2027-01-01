import { createValue, mod, type Play, STEPS } from "@connorjohnlind/midi";
import { save, saved, type Settings } from "./settings.ts";

/** The numbers of bars a take can last, up to the longest pattern of an Elektron box. */
export const TAKE_BARS = [1, 2, 3, 4, 5, 6, 7, 8];

/** How long a take is, saved under `key`. */
export function createTakeBars(key: "drumsTakeBars" | "melodicsTakeBars" | "bassTakeBars") {
  const read = ({ [key]: bars }: Settings) => (bars && TAKE_BARS.includes(bars) ? bars : 4);
  const bars = createValue(read(saved));
  bars.onChange((next) => save(key, next));
  /** Fits `steps` in as few bars as they need. */
  const fit = (steps: number) => bars.set(TAKE_BARS.find((count) => count * STEPS >= steps) ?? TAKE_BARS.at(-1)!);
  return { ...bars, read, fit };
}

/** Plays a take from the first bar, wherever in the song it begins, so it is the same every time. */
export const fromTheTop =
  (play: Play, length: number): Play =>
  (step, at, notes) => {
    const place = mod(step, length);
    play(place, { ...at, tickOf: (other) => at.tickOf(other - place + step) }, notes);
  };
