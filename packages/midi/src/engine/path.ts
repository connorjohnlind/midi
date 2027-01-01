import type { PitchSource } from "./melody.ts";
import { random } from "./rhythm.ts";

const SALT = { from: 51, walk: 52, size: 53, drawn: 54 };

/** An order through notes that are numbered from 0, the lowest, to `reach`. With more places than notes they come again. */
export function pathOf({ count, spread, path, seed }: Omit<PitchSource, "pitches">, reach: number): number[] {
  const places = Array.from({ length: count }, (_, i) => i);
  const size = Math.min(count, reach + 1);
  const rising = Array.from({ length: size }, (_, i) => Math.round((i * reach) / Math.max(1, size - 1)));
  const turned = Math.floor(random(seed, SALT.from) * count);
  /** Another seed starts an order somewhere else in it. */
  const startedLater = (order: number[]) => places.map((i) => order[((i + turned) % count) % order.length]);
  const round = Math.min(count, Math.max(1, 2 * reach));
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
  };
  return ways[path]();
}
