import assert from "node:assert/strict";
import { test } from "node:test";
import { Pads } from "../src/tabs/drums/pads.ts";

function setup(accept = true) {
  const sent: (string | number)[][] = [];
  const pads = new Pads((outputId, data) => {
    sent.push([outputId, ...data]);
    return accept;
  });
  return { pads, sent };
}
const pad = (note: number, channel = 1, outputId = "a") => ({ outputId, channel, note });

test("sends note on and off on the chosen channel", () => {
  const { pads, sent } = setup();
  pads.press("1", pad(3, 16));
  pads.release("1");
  assert.deepEqual(sent, [
    ["a", 0x9f, 3, 100],
    ["a", 0x8f, 3, 0],
  ]);
});

test("a note held by two fingers ends with the last one", () => {
  const { pads, sent } = setup();
  pads.press("1", pad(3));
  pads.press("2", pad(3));
  pads.release("1");
  assert.equal(sent.length, 2);
  pads.release("2");
  assert.deepEqual(sent.at(-1), ["a", 0x80, 3, 0]);
});

test("releaseAll ends every note where it started", () => {
  const { pads, sent } = setup();
  pads.press("1", pad(3, 1));
  pads.press("2", pad(4, 2, "b"));
  pads.releaseAll();
  assert.deepEqual(sent.slice(2), [
    ["a", 0x80, 3, 0],
    ["b", 0x81, 4, 0],
  ]);
});

test("a press that couldn't be sent holds nothing", () => {
  const { pads, sent } = setup(false);
  assert.equal(pads.press("1", pad(3)), false);
  pads.release("1");
  assert.equal(sent.length, 1);
});
