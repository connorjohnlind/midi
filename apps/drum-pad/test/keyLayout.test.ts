import assert from "node:assert/strict";
import { test } from "node:test";
import { keyAt, keyLayout, middleOf } from "../src/keyLayout.ts";

const LOW = 60;

test("25 keys fill the width, and each is found at its own middle", () => {
  const keys = keyLayout(LOW);
  const whites = keys.filter(({ isBlack }) => !isBlack);
  assert.deepEqual([keys.length, whites.length], [25, 15]);
  assert.equal(whites[0].x, 0);
  assert.ok(Math.abs(whites[14].x + whites[14].width - 1) < 1e-9);
  assert.equal(whites[14].note, LOW + 24);
  for (const { note, x, width, height } of keys) assert.equal(keyAt(LOW, x + width / 2, height - 0.01), note);
});

test("a black key covers the white ones only at the top, and a point outside finds the closest key", () => {
  const black = keyLayout(LOW).find(({ note }) => note === LOW + 1)!;
  const x = black.x + 0.001;
  assert.deepEqual([keyAt(LOW, x, 0.1), keyAt(LOW, x, 0.9)], [LOW + 1, LOW]);
  assert.deepEqual([keyAt(LOW, -1, 0.9), keyAt(LOW, 2, 0.9), keyAt(LOW, 2, 5)], [LOW, LOW + 24, LOW + 24]);
});

test("the part of every key beside the black ones is equally wide, with its middle in the center", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  const keys = keyLayout(LOW);
  for (const { note, x, width, isBlack } of keys) {
    const beside = (by: number) => keys.find((key) => key.note === note + by && key.isBlack && !isBlack);
    const [below, above] = [beside(-1), beside(1)];
    const left = below ? below.x + below.width : x;
    const right = above ? above.x : x + width;
    near(right - left, 1 / 25);
    near((left + right) / 2, middleOf(LOW, note));
  }
});
