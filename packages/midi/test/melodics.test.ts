import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarmony } from "../src/engine/harmony.ts";
import type { Knobs } from "../src/engine/lanes.ts";
import { createMelodics } from "../src/engine/melodics.ts";
import { Notes } from "../src/engine/notes.ts";

/** Plays steps at one tick per millisecond and returns the messages, sorted by time. */
function play(knobs: Partial<Knobs>, steps = 256, setup = (_: ReturnType<typeof createMelodics>) => {}) {
  const melodics = createMelodics(createHarmony({ root: 9, mode: "minor" }));
  for (const [id, value] of Object.entries(knobs)) melodics.setKnob(0, id as keyof Knobs, value);
  setup(melodics);
  const sent: { data: number[]; time: number }[] = [];
  const notes = new Notes(
    (data, time) => sent.push({ data, time }),
    (tick) => tick,
  );
  for (let step = 0; step < steps; step++) {
    const tick = step * 6;
    notes.endDue((end) => end <= tick);
    melodics.play(step, { tick, time: tick, stepMs: 6, tickOf: (s) => s * 6 }, notes);
  }
  notes.endAll();
  return { melodics, sent, ordered: sent.map((m, i) => ({ ...m, i })).sort((a, b) => a.time - b.time || a.i - b.i) };
}

test("no setting leaves a note hanging, or holds more than two at once", () => {
  for (const gate of [0, 0.3, 0.5, 0.9, 1]) {
    for (const slide of [0, 0.5, 1]) {
      for (const density of [0, 0.5, 1]) {
        const { ordered } = play({ gate, slide, density, transpose: 0.7 });
        const held = new Set<number>();
        for (const { data } of ordered) {
          if (data[0] === 0x91) {
            assert.ok(!held.has(data[1]), "a note starts again only after it ends");
            held.add(data[1]);
            assert.ok(held.size <= 2);
          } else held.delete(data[1]);
          assert.ok(data[2] >= 0 && data[2] <= 127);
        }
        assert.equal(held.size, 0);
      }
    }
  }
});

test("slides overlap the next note, and other notes don't", () => {
  const overlaps = (slide: number) => {
    let held = 0;
    let count = 0;
    for (const { data } of play({ slide, gate: 1, density: 1 }).ordered) {
      if (data[0] === 0x91 && held++) count++;
      if (data[0] === 0x81) held--;
    }
    return count;
  };
  assert.equal(overlaps(0), 0);
  assert.ok(overlaps(1) > 20);
});

test("Mutate at 0 keeps the row, and Back undoes each rewrite", () => {
  assert.equal(play({ mutate: 0, pace: 1 }).melodics.state.get().lines[0].past.length, 0);
  const { melodics } = play({ mutate: 1, pace: 1 }, 40);
  const line = () => melodics.state.get().lines[0];
  assert.equal(line().past.length, 4);
  const first = line().past[0];
  for (let i = 0; i < 6; i++) melodics.back(0);
  assert.deepEqual(line().row, first);
});

test("a linked line B reads line A's row, and muted lines are silent", () => {
  const { melodics, sent } = play({}, 64, (m) => m.state.set({ ...m.state.get(), linked: true }));
  assert.equal(melodics.rowOf(1), melodics.rowOf(0));
  assert.ok(sent.every(({ data }) => (data[0] & 0xf) === 1));
  const both = play({}, 64, (m) => m.change(1, { muted: false })).sent;
  assert.ok(both.some(({ data }) => data[0] === 0x92));
});

test("a written line plays its notes as written, and loops", () => {
  const written = {
    steps: 16,
    notes: [
      { step: 0, note: 33, length: 3, velocity: 110 },
      { step: 4, note: 33, length: 8, velocity: 60 },
      { step: 8, note: 40, length: 12, velocity: 100 },
    ],
  };
  const { ordered } = play({ mutate: 1, pace: 1 }, 32, (m) => m.change(0, { written }));
  const at = (status: number) => ordered.filter(({ data }) => data[0] === status);
  assert.deepEqual(
    at(0x91).map(({ data, time }) => [time / 6, data[1], data[2]]),
    [0, 16].flatMap((from) => written.notes.map(({ step, note, velocity }) => [from + step, note, velocity])),
  );
  assert.deepEqual(
    at(0x81)
      .slice(0, 5)
      .map(({ time }) => (time + 2) / 6),
    [3, 8, 16, 19, 24],
  );
});
