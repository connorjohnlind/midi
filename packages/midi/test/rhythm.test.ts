import assert from "node:assert/strict";
import { test } from "node:test";
import { euclid, tickOf } from "../src/engine/rhythm.ts";

const shape = (hits: boolean[]) => hits.map((hit) => (hit ? "x" : ".")).join("");

test("spreads hits evenly", () => {
  assert.equal(shape(euclid(4, 16)), "x...x...x...x...");
  assert.equal(shape(euclid(3, 8)), "x..x..x.");
  assert.equal(shape(euclid(2, 16, 4)), "....x.......x...");
});

test("swing moves only every second step", () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((step) => tickOf(step, 1)),
    [0, 8, 12, 20],
  );
});
