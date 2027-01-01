import assert from "node:assert/strict";
import { test } from "node:test";
import {
  behaviorAt,
  CELLS,
  CHAOS_START,
  MOST_DRUM_LINES,
  STEPS,
  WRITE_KNOBS,
  WRITE_START,
  writeBeat,
  type WriteKnobs,
  type WriterRow,
} from "@connorjohnlind/midi";

const SEEDS = Array.from({ length: 30 }, (_, seed) => seed * 13 + 1);
const kitOf = (size: number): WriterRow[] =>
  Array.from({ length: size }, (_, row) => ({ way: behaviorAt(row), chaos: CHAOS_START[behaviorAt(row)] }));
const beatOf = (seed: number, knobs: Partial<WriteKnobs> = {}, rows = kitOf(4), order?: number[]) =>
  writeBeat({ seed, knobs: { ...WRITE_START, ...knobs }, rows, order });
const hitsIn = (line: number[]) => line.filter(Boolean).length;
/** How many hits come or go between two beats, for each bar. */
function apartBy(a: number[][], b: number[][]) {
  const size = 4 * STEPS;
  let count = 0;
  a.forEach((line, row) => {
    for (let step = 0; step < size; step++) if (!line[step % line.length] !== !b[row][step % b[row].length]) count++;
  });
  return count / 4;
}
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

test("the same seed and knobs write the same beat, for a kit of any size", () => {
  for (const size of [1, 3, 6, MOST_DRUM_LINES]) {
    const beat = beatOf(5, {}, kitOf(size));
    assert.equal(beat.length, size);
    assert.deepEqual(beat, beatOf(5, {}, kitOf(size)));
    for (const line of beat)
      for (const velocity of line) assert.ok(Number.isInteger(velocity) && velocity >= 0 && velocity <= 127);
  }
});

test("every knob is heard from end to end, and a small turn moves few hits", () => {
  for (const id of WRITE_KNOBS) {
    const ends = SEEDS.map((seed) => apartBy(beatOf(seed, { [id]: 0 }), beatOf(seed, { [id]: 1 })));
    assert.ok(mean(ends) > 2, `${id} moves ${mean(ends)} hits a bar`);
    if (id === "cell" || id === "bars") continue;
    const turns = SEEDS.flatMap((seed) =>
      Array.from({ length: 32 }, (_, i) =>
        apartBy(beatOf(seed, { [id]: i / 32 }), beatOf(seed, { [id]: (i + 1) / 32 })),
      ),
    );
    assert.ok(mean(turns) < 1.5, `${id} moves ${mean(turns)} hits a bar at a time`);
  }
});

test("a busier beat has more hits, and the anchor is never silent", () => {
  for (const seed of SEEDS) {
    const counts = [0, 0.25, 0.5, 0.75, 1].map((busy) => mean(beatOf(seed, { busy, space: 0 }).map(hitsIn)));
    for (let i = 1; i < counts.length; i++) assert.ok(counts[i] >= counts[i - 1], `seed ${seed}: ${counts}`);
    assert.ok(hitsIn(beatOf(seed, { busy: 0 })[0]) > 0);
  }
});

test("a row without chaos stays on the beat however broken the rest is, and any row can be the wild one", () => {
  const onBeat = (line: number[]) =>
    line.filter((velocity, step) => velocity >= 70 && step % 4 === 0).length /
    line.filter((velocity) => velocity >= 70).length;
  const calm: number[] = [];
  const wild: number[] = [];
  for (const seed of SEEDS) {
    const rows = kitOf(4);
    rows[0] = { way: "drive", chaos: 1 };
    rows[1] = { way: "answer", chaos: 0 };
    const beat = beatOf(seed, { broken: 1, fill: 0, busy: 0.3 }, rows);
    wild.push(onBeat(beat[0]));
    calm.push(onBeat(beat[1]));
  }
  assert.ok(mean(calm) > 0.9, `calm ${mean(calm)}`);
  assert.ok(mean(wild) < 0.7, `wild ${mean(wild)}`);
});

test("the anchor is written first, so changing a row after it never moves it", () => {
  for (const seed of SEEDS) {
    const order = [2, 0, 1, 3];
    const rows = kitOf(4);
    const other = rows.map((row, i) => (i === 2 ? row : { ...row, chaos: 1 - row.chaos }));
    assert.deepEqual(beatOf(seed, {}, rows, order)[2], beatOf(seed, {}, other, order)[2]);
  }
});

test("rows make room for the ones before them when they are apart", () => {
  const shared = (apart: number) =>
    mean(
      SEEDS.map((seed) => {
        const [first, second] = beatOf(seed, { apart, broken: 0.9 }, [
          { way: "drive", chaos: 1 },
          { way: "answer", chaos: 1 },
        ]);
        return first.filter((velocity, step) => velocity >= 70 && second[step] >= 70).length;
      }),
    );
  assert.ok(shared(1) < shared(0) / 2, `${shared(1)} against ${shared(0)}`);
});

test("a row that is kept comes back as it is, and the others hear it", () => {
  const kept = Array.from({ length: STEPS }, (_, step) => (step % 3 ? 0 : 100));
  const rows = kitOf(4);
  rows[0] = { way: "keep", chaos: 0, kept };
  let moved = 0;
  for (const seed of SEEDS) {
    const beat = beatOf(seed, { broken: 0.8 }, rows);
    assert.equal(beat[0], kept);
    rows[0] = { ...rows[0], kept: kept.map(() => 0) };
    moved += apartBy(beat.slice(1), beatOf(seed, { broken: 0.8 }, rows).slice(1));
    rows[0] = { ...rows[0], kept };
  }
  assert.ok(moved > 0);
});

test("with a cell, the rows that move start over after it and the calm ones follow the bar", () => {
  const rows = kitOf(4);
  rows[1] = { way: "answer", chaos: 0 };
  CELLS.forEach((cell, i) => {
    const lengths = beatOf(9, { cell: (i + 0.5) / CELLS.length, bars: 0 }, rows).map(({ length }) => length);
    const size = cell || STEPS;
    assert.deepEqual(lengths, [size, STEPS, size, size]);
  });
});
