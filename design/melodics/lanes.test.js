import assert from "node:assert/strict";
import { test } from "node:test";
import { random, STEPS } from "../../apps/drum-pad/public/engine.js";
import { allowedNotes, cycleBars, lengthsOf, mutate, newRow, noteAt, START } from "./lanes.js";

const AM7 = { root: 9, tones: [9, 0, 4, 7], scale: [9, 11, 0, 2, 4, 5, 7] };
const DIM = { root: 2, tones: [2, 5, 8], scale: [2, 4, 5, 7, 8, 11, 0] };
const am7 = () => AM7;
const changing = (step) => (Math.floor(step / 32) % 2 ? DIM : AM7);
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

const line = (row, knobs, steps, chordAt = am7, everyHit = false, from = 0) =>
  Array.from({ length: steps }, (_, i) => noteAt(row, { ...START, ...knobs }, from + i, chordAt, everyHit));

test("the pattern repeats after the number of bars shown", () => {
  for (const polymeter of [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6]) {
    const knobs = { polymeter, drop: 0.3, slide: 0.4, range: 0.8 };
    const steps = cycleBars({ ...START, ...knobs }) * STEPS;
    const sound = (notes) => notes.map((note) => note && [note.note, note.accent, note.slide]);
    for (const seed of SEEDS.slice(0, 5)) {
      const row = newRow(seed);
      assert.deepEqual(sound(line(row, knobs, steps, am7, false, steps)), sound(line(row, knobs, steps)));
    }
  }
});

test("a denser line keeps every note of the sparser one", () => {
  for (const seed of SEEDS) {
    const row = newRow(seed);
    const levels = [0, 0.3, 0.5, 0.7, 1].map((density) => line(row, { density }, 128));
    levels.slice(1).forEach((denser, i) => {
      levels[i].forEach((note, step) => note && assert.equal(denser[step]?.note, note.note));
    });
  }
});

test("Drop never silences a line", () => {
  for (const seed of SEEDS) assert.ok(line(newRow(seed), { drop: 1 }, 192).some(Boolean));
});

test("notes stay in the chord's scale at any knob setting", () => {
  for (const seed of SEEDS) {
    const knobs = Object.fromEntries(Object.keys(START).map((id, i) => [id, random(seed, 99, i)]));
    for (const everyHit of [false, true]) {
      line(newRow(seed), knobs, 128, changing, everyHit).forEach((note, step) => {
        if (note) assert.ok(changing(step).scale.includes(note.note % 12));
      });
    }
  }
});

test("Mutate rewrites at most one cell, and none at 0", () => {
  for (const seed of SEEDS) {
    const row = newRow(seed);
    const rewritten = mutate(row, { ...START, mutate: 1 }, 3).cells.filter((cell, i) => cell !== row.cells[i]);
    assert.equal(rewritten.length, 1);
    assert.equal(mutate(row, { ...START, mutate: 0 }, 3), row);
  }
});

test("every Order plays every cell once", () => {
  for (const polymeter of [0, 0.5, 1]) {
    for (const order of [0, 0.3, 0.6, 1]) {
      const { notes } = lengthsOf({ polymeter });
      const cells = line(newRow(1), { density: 1, order, polymeter }, notes).map(({ cell }) => cell);
      assert.equal(new Set(cells).size, notes);
    }
  }
});

test("Chords narrows the scale to the root", () => {
  assert.equal(allowedNotes(AM7, 0).length, 7);
  assert.deepEqual(allowedNotes(AM7, 0.8), [9, 4]);
  assert.deepEqual(allowedNotes(AM7, 1), [9]);
});
