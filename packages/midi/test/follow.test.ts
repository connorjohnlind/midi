import assert from "node:assert/strict";
import { test } from "node:test";
import { followedAt, STEPS } from "../src/index.ts";

const line = (step: number) => ({ 0: 120, 3: 60, 6: 100, 10: 90 })[step % STEPS] ?? 0;
const bar = (how: "with" | "gaps", amount: number) =>
  Array.from({ length: 4 * STEPS }, (_, step) => followedAt(step, line, { how, amount }));

test("with a line it plays on its hits, the loudest first", () => {
  const hits = (amount: number) => bar("with", amount).flatMap((velocity, step) => (velocity ? [step % STEPS] : []));
  assert.deepEqual([...new Set(hits(1))], [0, 3, 6, 10]);
  assert.deepEqual([...new Set(hits(0.1))], [0]);
  assert.deepEqual(hits(0), []);
});

test("in the gaps it only plays where the line is silent, and more with a higher amount", () => {
  const count = (amount: number) => bar("gaps", amount).filter(Boolean).length;
  bar("gaps", 1).forEach((velocity, step) => assert.ok(!velocity || !line(step)));
  assert.ok(count(1) > 0);
  assert.ok(count(0.4) <= count(1));
});
