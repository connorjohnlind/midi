import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChord,
  identify,
  type Journey,
  JOURNEY_BARS,
  type JourneyShape,
  strayAt,
  strayLoop,
} from "../src/index.ts";

const SHAPES: JourneyShape[] = ["return", "leave", "wander", "turn"];
const loop = [createChord(0, "m9"), createChord(8, "maj7"), createChord(5, "m7"), createChord(1, "maj7")];
const bars = [...Array(JOURNEY_BARS).keys()];

test("every journey starts at home, stays within its distance and repeats after 8 bars", () => {
  for (const shape of SHAPES) {
    const journey: Journey = { shape, distance: 0.8, seed: 3 };
    assert.equal(strayAt(journey, 0), 0);
    for (const bar of bars) {
      const stray = strayAt(journey, bar);
      assert.ok(stray >= 0 && stray <= 0.8 + 1e-9);
      assert.equal(stray, strayAt(journey, bar + JOURNEY_BARS));
    }
    assert.ok(Math.max(...bars.map((bar) => strayAt(journey, bar))) > 0.4, shape);
  }
});

test("with no distance the loop is as written", () => {
  for (const shape of SHAPES) assert.deepEqual(strayLoop(loop, { shape, distance: 0, seed: 1 }, 64), loop);
});

test("a strayed loop keeps its lengths, has names and is the same every time", () => {
  for (const shape of SHAPES)
    for (let seed = 0; seed < 30; seed++)
      for (const start of [0, 64]) {
        const journey = { shape, distance: 1, seed };
        const strayed = strayLoop(loop, journey, start);
        assert.deepEqual(strayed, strayLoop(loop, journey, start + JOURNEY_BARS * 16));
        strayed.forEach(({ length, notes }, i) => {
          assert.equal(length, loop[i].length);
          assert.ok(identify(notes).type);
          assert.ok(notes.every((note, v) => !v || note > notes[v - 1]));
        });
      }
});

test("pinned notes stay on every road", () => {
  const pinned = loop.map((chord) => ({ ...chord, pins: chord.pins.map((_, i) => i === 4) }));
  for (let seed = 0; seed < 30; seed++)
    strayLoop(pinned, { shape: "leave", distance: 1, seed }, 64).forEach(({ notes }, i) =>
      assert.equal(notes[4], loop[i].notes[4]),
    );
});
