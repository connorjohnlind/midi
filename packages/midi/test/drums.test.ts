import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALL_START,
  type Beats,
  differenceCount,
  type DrumKnobs,
  type DrumLine,
  drumVelocityAt,
  emptyLine,
  evenLine,
  lineFrom,
  linesAt,
  loopsFor,
  MOST_LOOP_STEPS,
  withLongLoops,
  writeStep,
  writtenLine,
} from "../src/engine/drums.ts";

const withKnobs = (line: DrumLine, knobs: Partial<DrumKnobs>) => ({ ...line, knobs: { ...line.knobs, ...knobs } });
const both = (...lines: DrumLine[]): Beats => [lines, lines];
const shapes = (beats: Beats, all: Partial<DrumKnobs> = {}, morph = 0) =>
  linesAt(beats, { ...ALL_START, ...all }, morph).map(({ cells }) =>
    cells.map(({ hit }) => (hit ? "x" : ".")).join(""),
  );
const hitsIn = (shape: string) => [...shape].flatMap((step, i) => (step === "x" ? [i] : []));

test("Density adds one hit at a time and never moves one", () => {
  for (let seed = 0; seed < 40; seed++) {
    for (const line of [0, 1, 2, 3]) {
      for (const steps of [16, 11, 32, 64]) {
        let before: number[] = [];
        for (let count = 0; count <= steps; count++) {
          const knobs = { density: count / steps, loops: loopsFor(steps, MOST_LOOP_STEPS) };
          const now = hitsIn(shapes(both(withKnobs(evenLine(seed, line), knobs)))[0]);
          assert.equal(now.length, count);
          assert(before.every((step) => now.includes(step)));
          before = now;
        }
      }
    }
  }
});

test("Density for all lines gives back what it changed", () => {
  const beats = both(...[0, 1, 2, 3].map((line) => evenLine(5, line)));
  const start = shapes(beats);
  for (const density of [0, 0.3, 0.8, 1]) {
    shapes(beats, { density }).forEach((shape, i) => {
      const [now, was] = [hitsIn(shape), hitsIn(start[i])];
      assert(density < 0.5 ? now.every((step) => was.includes(step)) : was.every((step) => now.includes(step)));
      assert(now.length > 0);
    });
  }
  assert.deepEqual(shapes(both(emptyLine(1)), { density: 0 }), ["................"]);
});

test("Shift moves the whole line, written steps too", () => {
  const line = writtenLine([100, 0, 0, 45, 0, 0, 0, 0], 1);
  assert.deepEqual(shapes(both(withKnobs(line, { shift: 2 / 15 }))), ["..x..x.."]);
});

test("a step is written where it is shown", () => {
  for (const shift of [0, 5 / 15]) {
    for (const steps of [16, 13, 32, 64]) {
      const beats = both(withKnobs(evenLine(3, 2), { shift, loops: loopsFor(steps, MOST_LOOP_STEPS) }));
      for (let step = 0; step < steps; step++) {
        const [before] = shapes(beats);
        const isHit = before[step] === "x";
        const [after] = shapes(writeStep(beats, ALL_START, 0, 0, step, isHit ? 0 : 127));
        assert.deepEqual(
          [...after].flatMap((now, i) => (now === before[i] ? [] : [i])),
          [step],
        );
      }
    }
  }
});

test("Morph changes one step at a time, the weakest first", () => {
  const beats: Beats = [
    [
      lineFrom(
        [..."x...x...x...x..."].map((s) => s === "x"),
        1,
      ),
      evenLine(1, 2),
    ],
    [
      lineFrom(
        [..."x..x..x...x....x"].map((s) => s === "x"),
        2,
      ),
      evenLine(9, 2),
    ],
  ];
  const count = differenceCount(beats, ALL_START);
  let before = shapes(beats, {}, 0).join("");
  const target = shapes(beats, {}, 1).join("");
  const distance = (shape: string) => [...shape].filter((step, i) => step !== target[i]).length;
  assert.equal(distance(before), count);
  for (let at = 1; at <= count; at++) {
    const now = shapes(beats, {}, at / count).join("");
    assert.equal(distance(now), count - at);
    assert.equal([...now].filter((step, i) => step !== before[i]).length, 1);
    before = now;
  }
});

test("a step written between the beats is in both", () => {
  const beats: Beats = [[emptyLine(1)], [evenLine(1, 2)]];
  for (const morph of [0.2, 0.5, 0.8]) {
    const next = writeStep(beats, ALL_START, morph, 0, 7, 127);
    for (const at of [0, morph, 1]) assert.equal(shapes(next, {}, at)[0][7], "x");
  }
  assert.equal(shapes(writeStep(beats, ALL_START, 0, 0, 7, 127), {}, 1)[0], shapes(beats, {}, 1)[0]);
});

test("every setting plays whole velocities, the same way each time", () => {
  for (const amount of [0, 0.37, 1]) {
    const all = { density: amount, shift: amount, loops: amount, drop: amount, accent: amount };
    const line = withKnobs(evenLine(4, 3), { shift: amount, loops: amount, drop: amount / 2, accent: amount });
    const beats: Beats = [
      [line, writtenLine([1, 0, 127], 2)],
      [writtenLine([100], 3), line],
    ];
    const play = () => {
      const lines = linesAt(beats, all, amount);
      return Array.from({ length: 256 }, (_, i) => drumVelocityAt(beats, lines, i % 2, i));
    };
    assert(play().every((velocity) => Number.isInteger(velocity) && velocity >= 0 && velocity <= 127));
    assert.deepEqual(play(), play());
  }
});

test("a loop can start over in the middle of the song", () => {
  const beats = both(withKnobs(writtenLine([100, 0, 0, 0, 0, 0, 0], 1), { accent: 0.5 }));
  const lines = linesAt(beats, ALL_START, 0);
  const at = (from?: number) => [14, 16, 21, 23].map((step) => drumVelocityAt(beats, lines, 0, step, from) > 0);
  assert.deepEqual(at(), [true, false, true, false]);
  assert.deepEqual(
    [16, 21, 23].map((step) => drumVelocityAt(beats, lines, 0, step, 16) > 0),
    [true, false, true],
  );
});

test("a line saved when loops were shorter keeps its loop, its hits and what the reset gives back", () => {
  for (const steps of [1, 7, 16, 20, 32]) {
    const old = { ...withKnobs(evenLine(3, 1), { loops: loopsFor(steps, 32) }), most: 32 };
    const line = withLongLoops(old);
    assert.equal(line.most, MOST_LOOP_STEPS);
    assert.deepEqual(shapes(both(line)), shapes(both(old)));
    assert.deepEqual(shapes(both(withKnobs(line, line.start))), shapes(both(withKnobs(old, old.start))));
  }
});
