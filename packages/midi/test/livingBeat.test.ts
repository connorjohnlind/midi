import assert from "node:assert/strict";
import { test } from "node:test";
import {
  changeAt,
  busyAt,
  changedHits,
  distanceOf,
  fillAt,
  hitsAt,
  keepBar,
  type LivingBeat,
  type LivingBar,
  livingBar,
  lockBar,
  moveTo,
  newLivingBeat,
  rewind,
} from "@connorjohnlind/midi";

const WAYS = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const SEEDS = Array.from({ length: 25 }, (_, seed) => seed);
const BARS = Array.from({ length: 48 }, (_, bar) => bar);
const everyBeat = () => WAYS.flatMap((way) => SEEDS.map((seed) => newLivingBeat(seed, way)));
const places = (bar: LivingBar) => bar.map((line) => line.map((hit) => (hit ? 1 : 0)).join("")).join("|");
const marked = (bar: LivingBar) => [0, 4, 8, 12].filter((step) => bar.some((line) => line[step])).length;

test("the same beat always plays the same bars, in any order", () => {
  for (const way of WAYS) {
    const [a, b] = [newLivingBeat(3, way), newLivingBeat(3, way)];
    livingBar(b, 20);
    for (const bar of BARS) assert.deepEqual(livingBar(a, bar), livingBar(b, bar));
  }
});

test("a beat goes on changing, keeps its pulse and never leaves beat 1", () => {
  let changed = 0;
  for (const beat of everyBeat()) {
    const bars = BARS.map((bar) => livingBar(beat, bar));
    bars.forEach((bar, i) => {
      assert.ok(marked(bar) >= 2);
      assert.ok(bar[0][0], "the kick is on beat 1");
      assert.ok(bar.flat().every((hit) => !hit || (hit.velocity > 0 && hit.velocity < 128 && hit.late >= 0)));
      if (i && places(bar) !== places(bars[i - 1])) changed++;
    });
  }
  assert.ok(changed / (WAYS.length * SEEDS.length * (BARS.length - 1)) > 0.9);
});

test("a hit is never so late that it passes the next one", () => {
  for (const beat of everyBeat()) {
    const bent: LivingBeat = { ...beat, rules: { ...beat.rules, bend: 1, late: 1 } };
    for (const line of livingBar(bent, 5)) {
      const times = line.flatMap((hit, step) => (hit ? [step + hit.late] : []));
      times.forEach((time, i) => assert.ok(!i || time > times[i - 1]));
    }
  }
});

test("a journey goes away from the start and comes back", () => {
  for (const beat of everyBeat()) {
    const at = (bar: number) => distanceOf(beat.home, changedHits(beat, bar));
    assert.equal(at(0), 0);
    assert.ok(at(4) > 3);
    assert.ok(at(8) < at(4));
  }
});

test("turning a rule leaves what the lines have become as it is", () => {
  for (const beat of everyBeat()) {
    const next = changeAt(beat, 9, { rules: { ...beat.rules, change: 1 } });
    for (const bar of BARS.slice(0, 10)) assert.deepEqual(changedHits(next, bar), changedHits(beat, bar));
    const again = rewind({ ...next, rules: beat.rules });
    for (const bar of BARS) assert.deepEqual(changedHits(again, bar), changedHits(beat, bar));
  }
});

test("a bar that is kept goes on sounding the same, apart from echoes", () => {
  const dry = (bar: LivingBar) =>
    bar.map((line) => line.map((hit) => (hit && hit.why !== "echo" ? 1 : 0)).join("")).join("|");
  for (const beat of everyBeat()) {
    const plain = { ...beat, rules: { ...beat.rules, echo: 0 } };
    assert.equal(dry(livingBar(keepBar(plain, 7), 7)), dry(livingBar(plain, 7)));
    assert.equal(dry(livingBar(keepBar(plain, 7, 0), 0)), dry(livingBar(plain, 7)));
  }
});

test("a step set by hand stays while everything else moves", () => {
  for (const beat of everyBeat()) {
    const taps = beat.taps.map((line) => [...line]);
    taps[4][5] = 100;
    taps[2][2] = 0;
    const next = changeAt(beat, 2, { taps });
    for (const bar of BARS) {
      assert.equal(livingBar(next, bar)[4][5]?.velocity, 100);
      assert.equal(livingBar(next, bar)[2][2], null);
    }
  }
});

test("a small move between two ways changes a few steps", () => {
  for (const seed of SEEDS) {
    const beat = newLivingBeat(seed, [1, 0, 0]);
    const near = moveTo(beat, 0, [0.9, 0.1, 0]);
    const far = moveTo(beat, 0, [0, 0, 1]);
    assert.ok(distanceOf(beat.home, near.home) < distanceOf(beat.home, far.home));
  }
});

test("a journey of any length is followed, and at 0 the beat stays at its start", () => {
  for (const beat of everyBeat()) {
    const still = { ...beat, stray: [0, 0, 0, 0] };
    for (const bar of BARS) assert.equal(distanceOf(beat.home, changedHits(still, bar)), 0);
  }
});

test("a locked bar stays when the rest changes", () => {
  for (const beat of everyBeat()) {
    const locked = lockBar(beat, 5);
    const next = { ...changeAt(locked, 2, {}), rules: { ...beat.rules, leash: 1, change: 1 } };
    assert.deepEqual(livingBar(next, 5), livingBar(beat, 5));
    assert.deepEqual(livingBar(lockBar(locked, 5), 5), livingBar(beat, 5));
  }
});

test("a line can avoid another instrument, and is heard as it was before", () => {
  for (const beat of everyBeat()) {
    const busy = Array.from({ length: 16 }, () => 100);
    const web = beat.web.map((each, i) => (i === 4 ? { how: "avoid" as const, to: 6 } : each));
    const plain = { ...beat, web, rules: { ...beat.rules, grip: 1, slip: 0 } };
    const next = { ...plain, outside: [[busy.map((velocity, step) => (step < 8 ? velocity : 0))]] };
    for (const bar of BARS) {
      for (let step = 0; step < 16; step++)
        assert.deepEqual(hitsAt(next, 4, bar * 16 + step), livingBar(plain, bar)[4][step]);
      assert.equal(fillAt(next, bar), fillAt(plain, bar));
      assert.ok(busyAt(next, bar) > 0 && busyAt(next, bar) <= 1);
    }
    const own = (at: LivingBeat) =>
      livingBar(at, 0)[4]
        .slice(0, 8)
        .filter((hit) => hit && hit.why !== "echo" && hit.why !== "cut").length;
    assert.ok(own(next) <= own(plain));
  }
});
