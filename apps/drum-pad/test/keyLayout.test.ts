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

test("every half step is equally wide, and its middle lies over its own key, black or white", () => {
  for (let note = LOW; note < LOW + 25; note++) {
    assert.equal(keyAt(LOW, middleOf(LOW, note), 0.1), note);
    assert.ok(Math.abs(middleOf(LOW, note + 1) - middleOf(LOW, note) - 7 / 12 / 15) < 1e-9);
  }
});
