import assert from "node:assert/strict";
import { test } from "node:test";
import { type DeepList, deepList, type Family } from "../src/engine/deep.ts";

const add = (by: number) => ({ id: `+${by}`, name: `+${by}`, why: "adds", make: (from: number) => from + by });
const FAMILIES: Family<number>[] = [
  [add(1), add(2), add(3)],
  [add(10), add(20)],
];
const idsOf = (list: DeepList<number>, count: number) => {
  list.find(count);
  return list.found.map(({ id }) => id);
};

test("the plainest way of each family comes first, and the list goes on with rules on top of each other", () => {
  const list = deepList(0, FAMILIES, String);
  assert.deepEqual(idsOf(list, 2), ["+1", "+10"]);
  list.find(200);
  assert.equal(list.found.length, 200);
  assert.ok(list.found.some(({ depth }) => depth === 2) && list.found.some(({ depth }) => depth > 3));
});

test("no two sound the same, and none sounds like the start", () => {
  const list = deepList(0, FAMILIES, (made) => String(made % 7));
  list.find(100);
  assert.ok(list.isDone);
  assert.deepEqual(list.found.map(({ made }) => made % 7).sort(), [1, 2, 3, 4, 5, 6]);
});

test("one that can’t be used is left out, and no rules give nothing", () => {
  const list = deepList(0, FAMILIES, (made) => (made % 2 ? null : String(made)));
  list.find(50);
  assert.ok(list.found.length === 50 && list.found.every(({ made }) => made % 2 === 0));
  const none = deepList(0, [], String);
  none.find(1);
  assert.ok(none.isDone);
});

test("rules from elsewhere only come on top", () => {
  const list = deepList(0, [[add(1)]], String, [[add(100)]]);
  list.find(20);
  assert.equal(list.found[0].id, "+1");
  assert.ok(list.found.every(({ id }) => id.startsWith("+1") && !id.startsWith("+100")));
  assert.ok(list.found.some(({ made }) => made > 100));
});
