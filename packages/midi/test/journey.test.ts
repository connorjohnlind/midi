import assert from "node:assert/strict";
import { test } from "node:test";
import { createChord, identify, type Journey, type JourneyShape, ROAD_BARS, strayAt, strayLoop } from "../src/index.ts";

const SHAPES: JourneyShape[] = ["return", "leave", "wander", "turn"];
const loop = [createChord(0, "m9"), createChord(8, "maj7"), createChord(5, "m7"), createChord(1, "maj7")];

test("every road starts at home, stays within its distance and starts over after its bars", () => {
  for (const shape of SHAPES)
    for (const bars of ROAD_BARS) {
      const journey: Journey = { shape, bars, distance: 0.8, seed: 3 };
      const strays = Array.from({ length: bars }, (_, bar) => strayAt(journey, bar));
      assert.equal(strays[0], 0);
      assert.ok(strays.every((stray) => stray >= 0 && stray <= 0.8 + 1e-9));
      assert.ok(Math.max(...strays) > 0.35, `${shape} ${bars}`);
      assert.deepEqual(
        strays,
        strays.map((_, bar) => strayAt(journey, bar + bars)),
      );
    }
});

test("on the way to one place a chord never goes back", () => {
  for (let seed = 0; seed < 20; seed++) {
    const journey: Journey = { shape: "leave", bars: 32, distance: 1, seed };
    const names = Array.from({ length: 8 }, (_, round) => strayLoop(loop, journey, round * 64)[1].notes.join());
    assert.equal(new Set(names).size, names.filter((name, i) => name !== names[i - 1]).length);
  }
});

test("a part that stays is always home", () => {
  const journey: Journey = { shape: "stay", bars: 8, distance: 1, seed: 1 };
  assert.equal(strayAt(journey, 7), 0);
  assert.deepEqual(strayLoop(loop, journey, 64), loop);
});

test("with no distance the loop is as written", () => {
  for (const shape of SHAPES) assert.deepEqual(strayLoop(loop, { shape, bars: 8, distance: 0, seed: 1 }, 64), loop);
});

test("a strayed loop keeps its lengths, has names and is the same every time", () => {
  for (const shape of SHAPES)
    for (let seed = 0; seed < 30; seed++)
      for (const start of [0, 64]) {
        const journey = { shape, bars: 8, distance: 1, seed };
        const strayed = strayLoop(loop, journey, start);
        assert.deepEqual(strayed, strayLoop(loop, journey, start + 8 * 16));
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
    strayLoop(pinned, { shape: "leave", bars: 8, distance: 1, seed }, 64).forEach(({ notes }, i) =>
      assert.equal(notes[4], loop[i].notes[4]),
    );
});
