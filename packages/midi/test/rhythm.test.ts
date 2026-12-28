import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLanes, euclid, MACROS, type Macros, tickOf, velocityAt } from "../src/engine/rhythm.ts";

const starting = Object.fromEntries(MACROS.map(({ id, start }) => [id, start])) as Macros;
const shape = (hits: boolean[]) => hits.map((hit) => (hit ? "x" : ".")).join("");

test("spreads hits evenly", () => {
  assert.equal(shape(euclid(4, 16)), "x...x...x...x...");
  assert.equal(shape(euclid(3, 8)), "x..x..x.");
  assert.equal(shape(euclid(2, 16, 4)), "....x.......x...");
});

test("every macro setting gives a playable pattern", () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const density of [0, 0.5, 1]) {
      for (const amount of [0, 0.5, 1]) {
        const macros = { density, shift: amount, polymeter: amount, drop: amount, swing: amount, accent: amount };
        const lanes = buildLanes(seed, macros);
        lanes.forEach((lane, i) => {
          assert.equal(lane.hits.length, lane.steps);
          assert.equal(lane.hits.filter(Boolean).length, lane.pulses);
          assert.ok(lane.pulses >= 1);
          for (let step = 0; step < 64; step++) {
            const velocity = velocityAt(lanes, i, step, seed, macros);
            assert.ok(velocity >= 0 && velocity <= 127);
          }
        });
      }
    }
  }
});

test("the same seed always plays the same notes", () => {
  const macros = { ...starting, drop: 1 };
  const play = () => {
    const lanes = buildLanes(9, macros);
    return Array.from({ length: 256 }, (_, step) => velocityAt(lanes, 2, step, 9, macros));
  };
  assert.deepEqual(play(), play());
});

test("swing moves only every second step", () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((step) => tickOf(step, 1)),
    [0, 8, 12, 20],
  );
});
