import assert from "node:assert/strict";
import { test } from "node:test";
import { homeChord } from "../src/engine/harmony.ts";
import { createMelodics, type Melodics, melodicsStart } from "../src/engine/melodics.ts";
import { Notes } from "../src/engine/notes.ts";

const HOME = homeChord({ root: 9, mode: "minor" });

/** Plays steps at one tick per millisecond and returns the messages, sorted by time. */
function play(steps = 256, setup = (_: Melodics) => {}) {
  const melodics = createMelodics({ chordAt: () => HOME, strayAt: (bar) => (bar % 8) / 7 }, melodicsStart(HOME));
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
const all = (melodics: Melodics, part: Partial<ReturnType<typeof melodicsStart>["lines"][0]["melody"]>) =>
  melodics.state
    .get()
    .lines.forEach(({ melody }, id) => melodics.change(id, { muted: false, melody: { ...melody, ...part } }));

test("every line plays one note at a time, and none is left hanging", () => {
  for (const part of [{}, { density: 1 }, { listen: "lines", leash: 1 }] as const) {
    const { ordered } = play(256, (melodics) => all(melodics, part));
    const held = new Map<number, number>();
    for (const { data } of ordered) {
      const channel = data[0] & 0xf;
      if (data[0] >> 4 === 9) {
        assert.ok(!held.has(channel));
        held.set(channel, data[1]);
      } else {
        assert.equal(held.get(channel), data[1]);
        held.delete(channel);
      }
    }
    assert.equal(held.size, 0);
  }
});

test("muted lines are silent, and the others don't wait for them", () => {
  const { sent, melodics } = play(64);
  assert.deepEqual([...new Set(sent.map(({ data }) => data[0] & 0xf))].sort(), [1, 2]);
  const { melody } = melodics.state.get().lines[0];
  melodics.change(0, { melody: { ...melody, listen: "lines", leash: 0 } });
  melodics.change(1, { muted: true });
  assert.deepEqual(
    melodics.barOf(0, 0).map(({ step }) => step),
    melody.notes.flatMap(({ at }) => (at < 16 ? [at] : [])),
  );
});

test("lines that leave room for each other never start together", () => {
  const { melodics } = play(0, (each) => all(each, { listen: "lines", leash: 1 }));
  for (let bar = 0; bar < 8; bar++) {
    const own = (id: number) => melodics.barOf(id, bar).map(({ step }) => step);
    const plain = createMelodics(
      { chordAt: () => HOME, strayAt: (at) => (at % 8) / 7 },
      {
        lines: melodics.state.get().lines.map((line) => ({ ...line, melody: { ...line.melody, listen: "free" } })),
      },
    );
    const others = [1, 2, 3].flatMap((id) => plain.barOf(id, bar).map(({ step }) => step));
    assert.ok(own(0).every((step) => !others.includes(step)));
  }
});

test("without accents, notes are as loud as they were written", () => {
  const notes = [
    { at: 0, length: 3, pitch: 24, velocity: 110 },
    { at: 4, length: 8, pitch: 100, velocity: 60 },
  ];
  const { ordered } = play(16, (melodics) => {
    const { melody } = melodics.state.get().lines[0];
    melodics.change(0, { melody: { ...melody, notes, steps: 16, accents: [], harmony: "stay" } });
    melodics.change(1, { muted: true });
  });
  assert.deepEqual(
    ordered.filter(({ data }) => data[0] === 0x91).map(({ data, time }) => [time / 6, data[1], data[2]]),
    [
      [0, 24, 110],
      [4, 100, 60],
    ],
  );
});
