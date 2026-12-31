import assert from "node:assert/strict";
import { test } from "node:test";
import { meetsAfter, weave } from "../src/index.ts";

const row = (text: string) => [...text].map((mark) => mark === "x");

test("lines of different lengths meet again after their common multiple", () => {
  assert.equal(meetsAfter([16]), 16);
  assert.equal(meetsAfter([16, 12]), 48);
  assert.equal(meetsAfter([16, 7, 5]), 560);
});

test("lines woven apart fall in each other's gaps, and together land on each other", () => {
  const lines = [row("x...x...x...x..."), row("x...x...x...x..."), row("x.......x.......")];
  const [first, second, third] = weave(lines, "apart");
  assert.equal(first, 0);
  assert.equal(new Set([first, second, third].map((by) => by % 4)).size, 3);
  assert.deepEqual(weave([row("x..x..x."), row(".x..x..x")], "together"), [0, 7]);
});

test("lines of different lengths are fitted over all the bars", () => {
  const [, by] = weave([row("x...x...x...x..."), row("x...........")], "apart");
  assert.notEqual(by % 4, 0);
});
