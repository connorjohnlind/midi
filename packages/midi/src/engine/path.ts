import { bitsBack, foldInto, goldenAt, infinitySeries } from "./counting.ts";
import type { PitchSource } from "./melody.ts";
import { random } from "./rhythm.ts";

const SALT = { from: 51, walk: 52, size: 53, drawn: 54, later: 55, slow: 56 };
/** How many random numbers a pink line adds up, each of which changes half as often as the one before. */
const LAYERS = 4;
/** High enough that the logistic map never settles. */
const WILD = 3.93;

/** An order through notes that are numbered from 0, the lowest, to `reach`. With more places than notes they come again. */
export function pathOf({ count, spread, path, seed }: Omit<PitchSource, "pitches">, reach: number): number[] {
  const places = Array.from({ length: count }, (_, i) => i);
  const size = Math.min(count, reach + 1);
  const rising = Array.from({ length: size }, (_, i) => Math.round((i * reach) / Math.max(1, size - 1)));
  const turned = Math.floor(random(seed, SALT.from) * count);
  /** Another seed starts an order somewhere else in it. */
  const startedLater = (order: number[]) => places.map((i) => order[((i + turned) % count) % order.length]);
  const round = Math.min(count, Math.max(1, 2 * reach));
  /** Where in an endless sequence this one begins. */
  const far = Math.floor(random(seed, SALT.later) * 64);
  const onKeys = (value: number) => Math.min(reach, Math.floor(value * (reach + 1)));
  const ways: Record<PitchSource["path"], () => number[]> = {
    rise: () => startedLater(rising),
    fall: () => startedLater([...rising].reverse()),
    turn: () =>
      startedLater(Array.from({ length: round }, (_, i) => Math.round(reach * (1 - Math.abs(1 - (2 * i) / round))))),
    jumps: () => startedLater(rising.map((_, i) => rising[i % 2 ? size - 1 - (i >> 1) : i >> 1])),
    walk() {
      let at = 0;
      return places.map((i) => {
        const now = at;
        const size = 1 + Math.floor(random(seed, SALT.size, i) ** 2 * (1 + spread * 6));
        const next = at + (random(seed, SALT.walk, i) < 0.5 ? -size : size);
        // At an end it turns back.
        at = Math.max(0, Math.min(reach, next < 0 ? size : next > reach ? at - size : next));
        return now;
      });
    },
    dice: () => places.map((i) => Math.floor(random(seed, SALT.drawn, i) * (reach + 1))),
    pairs: () => startedLater(places.map((i) => foldInto((i >> 1) + (i % 2 ? 2 : 0), reach))),
    low: () => startedLater(places.map((i) => (i % 2 ? (rising[1 + ((i >> 1) % Math.max(1, size - 1))] ?? 0) : 0))),
    high: () =>
      startedLater(places.map((i) => (i % 2 ? (rising.at(-2 - ((i >> 1) % Math.max(1, size - 1))) ?? reach) : reach))),
    wider: () => places.map((i) => foldInto(Math.round(reach / 2) + (i % 2 ? 1 : -1) * ((i + 1) >> 1), reach)),
    golden: () => places.map((i) => onKeys(goldenAt(i + far))),
    bits: () => places.map((i) => onKeys(bitsBack(i + far))),
    nested: () => places.map((i) => foldInto(Math.round(reach / 2) + infinitySeries(i + far), reach)),
    pink: () =>
      places.map((i) => {
        const layers = Array.from({ length: LAYERS }, (_, layer) => random(seed, SALT.slow, layer, i >> layer));
        const mean = layers.reduce((sum, each) => sum + each, 0) / LAYERS;
        // Sums of random numbers crowd the middle, so they are drawn apart again.
        return onKeys(Math.max(0, Math.min(0.999, 0.5 + (mean - 0.5) * 1.8)));
      }),
    wild() {
      let at = 0.1 + 0.8 * random(seed, SALT.drawn);
      return places.map(() => {
        const now = at;
        at = WILD * at * (1 - at);
        return onKeys(now);
      });
    },
  };
  return ways[path]();
}
