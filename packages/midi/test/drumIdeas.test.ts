import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deepList,
  DRUM_LANES,
  type DrumLane,
  drumIdeas,
  type DrumLoops,
  figureOf,
  HIT,
  keepBar,
  livingBar,
  LONGEST_LINE,
  type Marks,
  loopsOf,
  newLivingBeat,
  REACTIONS,
  reshape,
  rollHits,
  soundOfLoops,
  STEPS,
} from "../src/index.ts";

const line = (written: string) => Array.from(written, (sign) => (sign === "." ? 0 : HIT));
const FIGURE = [line("x.........x....."), line("....x.......x..."), line("x.x.x.x.x.x.x.x.")];
const loops = (open = [0, 1, 2], figure = FIGURE): DrumLoops => ({
  ...{ open, names: ["A", "B", "C"] },
  loops: loopsOf(
    figure,
    figure.map(() => ({})),
  ),
});
const ideas = (lane: DrumLane, from = loops(), count = 150) => {
  const list = deepList(from, drumIdeas(lane, from), soundOfLoops);
  list.find(count);
  return list.found;
};

test("every lane goes on and on, and every idea can be played", () => {
  for (const lane of DRUM_LANES)
    for (const open of [[2], [0, 1, 2]]) {
      const found = ideas(lane, loops(open));
      assert.equal(found.length, 150, `${lane} ends after ${found.length}`);
      for (const { id, made } of found) {
        made.loops.forEach((loop) => {
          assert.ok(loop.length > 0 && loop.length <= LONGEST_LINE, id);
          for (const stroke of loop) {
            if (!stroke) continue;
            assert.ok(Number.isInteger(stroke.velocity) && stroke.velocity > 0 && stroke.velocity <= 127, id);
            assert.ok((stroke.late ?? 0) >= 0 && (stroke.late ?? 0) < 1, id);
          }
        });
        const beat = newLivingBeat(figureOf(made.loops).figure, { marks: figureOf(made.loops).marks });
        for (let bar = 0; bar < 4; bar++)
          livingBar(beat, bar)
            .flat()
            .forEach((hit) => hit && rollHits(hit));
      }
    }
});

test("only the open tracks change", () => {
  const from = loops([1]);
  for (const lane of DRUM_LANES)
    for (const { made, id } of ideas(lane, from)) {
      assert.equal(made.loops[0], from.loops[0], id);
      assert.equal(made.loops[2], from.loops[2], id);
    }
});

test("a track with nothing on it has no ideas of its own, and drums without hits have none at all", () => {
  const silent = loops(
    [0, 1, 2],
    FIGURE.map((own) => own.map(() => 0)),
  );
  for (const lane of DRUM_LANES) assert.deepEqual(ideas(lane, silent, 5), []);
});

test("a hit with a turn plays one time in so many, and one between two steps plays late", () => {
  const marks: Marks = [
    { 10: { turn: { on: 1, of: 2 } } },
    { 4: { late: 0.5 } },
    { 0: { roll: { hits: 3, steps: 2, curve: 1 } } },
  ];
  const beat = newLivingBeat(FIGURE, { marks });
  const plays = [0, 1, 2, 3].map((bar) => !!livingBar(beat, bar)[0][10]);
  assert.deepEqual(plays, [false, true, false, true]);
  assert.equal(livingBar(beat, 0)[1][4]?.late, 0.5);
  assert.equal(rollHits(livingBar(beat, 0)[2][0]!).length, 3);
  // Shift takes the marks along, other hits drop them, and a kept bar has what was heard.
  const turned = reshape(beat, 0, { values: beat.values.map((own) => ({ ...own, turn: 2 })) });
  assert.equal(livingBar(turned, 0)[1][6]?.late, 0.5);
  const other = reshape(beat, 0, { figure: beat.figure.with(1, line("....x...........")) });
  assert.equal(livingBar(other, 0)[1][4]?.late, 0);
  const kept = keepBar(beat, 1);
  assert.ok(livingBar(kept, 2)[0][10]);
  assert.equal(livingBar(kept, 2)[1][4]?.late, 0.5);
});

test("every reaction changes what the other line plays, and stays inside the bar", () => {
  for (const then of REACTIONS) {
    const beat = newLivingBeat(FIGURE, { chains: [{ line: 1, every: 1, target: 2, then }] });
    const plain = newLivingBeat(FIGURE);
    const bars = (from: typeof beat) => [0, 1, 2].map((bar) => livingBar(from, bar));
    assert.notDeepEqual(
      bars(beat).map(([, , own]) => own),
      bars(plain).map(([, , own]) => own),
      then,
    );
    for (const bar of bars(beat)) assert.ok(bar.every((own) => own.length === STEPS));
  }
});
