import assert from "node:assert/strict";
import { test } from "node:test";
import {
  changeAt,
  busyAt,
  changedHits,
  distanceOf,
  amountOf,
  fillAt,
  homeAt,
  hitsOfBar,
  hitsAt,
  keepBar,
  type LivingBeat,
  type LivingBar,
  livingBar,
  lockBar,
  LIVING_KNOBS,
  livingKnobsAt,
  rulesOf,
  newLivingBeat,
  noRings,
  lineRepeats,
  reshape,
  rewind,
} from "@connorjohnlind/midi";

const WAYS = [0, 1, 2];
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
    const plain = { ...beat, web, rules: { ...beat.rules, grip: 1 } };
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

/** A beat with every knob off. */
const stillBeat = (seed: number, way = 0): LivingBeat => ({
  ...newLivingBeat(seed, way, { rules: rulesOf(livingKnobsAt(0)) }),
  stray: [1],
});

test("with every knob off, a pattern plays exactly as it is, however far the others go", () => {
  for (const seed of SEEDS)
    for (const way of WAYS) {
      const beat = stillBeat(seed, way);
      for (const bar of BARS) {
        assert.deepEqual(hitsOfBar(livingBar(beat, bar)), beat.figure);
        assert.ok(livingBar(beat, bar).every((line) => line.every((hit) => !hit || (!hit.late && !hit.roll))));
      }
    }
});

test("taking the knobs off brings the pattern back at once", () => {
  for (const beat of everyBeat()) {
    const off = reshape(beat, 6, { rules: rulesOf(livingKnobsAt(0)) });
    assert.deepEqual(hitsOfBar(livingBar(off, 6)), beat.figure);
  }
});

test("every knob is heard on its own, and keeps the kick on beat 1", () => {
  for (const name of LIVING_KNOBS)
    for (const way of WAYS) {
      const at = (value: number) => {
        const rules = rulesOf({ ...livingKnobsAt(0), [name]: value });
        return SEEDS.map((seed) => {
          const beat = { ...newLivingBeat(seed, way, { rules }), stray: [1] };
          return BARS.slice(0, 8).map((bar) => livingBar(beat, bar));
        });
      };
      const loud = at(1);
      // Loose only lets Change move the pulse.
      if (name !== "loose") assert.notDeepEqual(loud, at(0), name);
      assert.ok(loud.flat().every((bar) => bar[0][0]));
    }
});

test("lines with their own lengths loop on their own, and say which length a box track needs", () => {
  for (const seed of SEEDS) {
    const rings = noRings();
    rings[4] = { length: 7, amount: 3 / 7, turn: 0, even: 1 };
    rings[2] = { length: 12, amount: 5 / 12, turn: 0, even: 1 };
    const beat = reshape(stillBeat(seed), 0, { rings });
    assert.deepEqual(beat.lengths, [16, 16, 12, 16, 7, 16]);
    assert.equal(lineRepeats(beat, 4, 0, 8), 7);
    assert.equal(lineRepeats(beat, 2, 0, 8), 12);
    const perc = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((bar) => livingBar(beat, bar)[4].map((hit) => (hit ? 1 : 0)));
    assert.deepEqual(perc.slice(0, 14), perc.slice(7, 21));
  }
});

test("Lengths gives more lines a length of their own the further it goes, and the kick keeps its bar", () => {
  for (const seed of SEEDS) {
    const beat = stillBeat(seed);
    const own = (cycle: number) =>
      reshape(beat, 0, { rules: { ...beat.rules, cycle } }).lengths.filter((length) => length !== 16).length;
    assert.deepEqual([0, 0.2, 0.4, 0.6, 0.8, 1].map(own), [0, 1, 2, 3, 4, 5]);
    const even = reshape(beat, 0, { rules: { ...beat.rules, cycle: 1 } });
    assert.equal(even.lengths[0], 16);
    assert.ok(even.home[0][0]);
  }
});

test("Even moves hits by degrees to where they are spread evenly, and leaves a backbeat alone", () => {
  const gapsOf = (hits: number[]) => {
    const at = hits.flatMap((velocity, step) => (velocity ? [step] : []));
    return at.map((step, i) => (at[(i + 1) % at.length] - step + 16) % 16 || 16);
  };
  for (const seed of SEEDS) {
    const beat = stillBeat(seed);
    const at = (even: number) => reshape(beat, 0, { rings: noRings().map((ring) => ({ ...ring, even })) }).home;
    assert.deepEqual(at(0), beat.home);
    at(1).forEach((line, i) => {
      assert.ok(Math.max(...gapsOf(line)) - Math.min(...gapsOf(line)) <= 1);
      for (const half of at(0.5)) assert.ok(half.every((velocity) => velocity >= 0));
      assert.deepEqual([...line].sort(), [...beat.home[i]].sort(), "the same hits, elsewhere");
      assert.deepEqual([...at(0.5)[i]].sort(), [...beat.home[i]].sort());
    });
    const figure = beat.figure.map((line, i) => (i === 1 ? line.map((_, step) => (step % 8 === 4 ? 112 : 0)) : line));
    const drawn = reshape(beat, 0, { figure, rings: noRings().map((ring) => ({ ...ring, even: 1 })) });
    assert.deepEqual(drawn.home[1], figure[1]);
  }
});

test("a line that plays more keeps the hits it had, and one that plays less loses the last to come", () => {
  for (const seed of SEEDS) {
    const beat = stillBeat(seed);
    const hits = (amount: number) =>
      reshape(beat, 0, { rings: noRings().map((ring) => ({ ...ring, amount })) }).home.map((line) =>
        line.flatMap((velocity, step) => (velocity ? [step] : [])),
      );
    for (const [less, more] of [
      [0.2, 0.4],
      [0.4, 0.8],
    ].map(([a, b]) => [hits(a), hits(b)]))
      less.forEach((line, i) => assert.ok(line.every((step) => more[i].includes(step))));
    beat.home.forEach((_, line) => {
      const rings = noRings();
      rings[line].amount = amountOf(beat, line);
      assert.deepEqual(reshape(beat, 0, { rings }).home, beat.home);
    });
  }
});

test("a line can last longer than a bar, up to a whole pattern", () => {
  const rings = noRings();
  rings[4].length = 24;
  const beat = reshape(stillBeat(3), 0, { rings });
  const own = beat.home[4].map((velocity) => velocity > 0);
  const played = [0, 1, 2].flatMap((bar) => livingBar(beat, bar)[4].map(Boolean));
  assert.deepEqual(played, [...own, ...own.slice(0, 8), ...own, ...own.slice(0, 8)]);
  played.forEach((isHit, step) => assert.equal(homeAt(beat, 4, step) > 0, isHit));
});

test("a line reacts each time another one has hit often enough, across bars", () => {
  const still = stillBeat(1);
  const only = (...at: number[]) => Array.from({ length: 16 }, (_, step) => (at.includes(step) ? 100 : 0));
  const figure = still.figure.map((line, i) => (i === 0 ? only(0, 4, 8, 12) : i === 4 ? only(1) : line));
  const beat: LivingBeat = {
    ...reshape(still, 0, { figure, rules: { ...still.rules, grip: 1 } }),
    web: still.web.map(() => ({ how: "free", to: 0 })),
    chains: [{ line: 0, every: 3, target: 4, then: "hit" }],
  };
  // Every third kick is on steps 8, 20, 32 and so on. The hit comes two steps later.
  const at = [0, 1, 2].flatMap((bar) => livingBar(beat, bar)[4].flatMap((hit, i) => (hit ? [bar * 16 + i] : [])));
  assert.deepEqual(at, [1, 10, 17, 22, 33, 34, 46]);
});

test("a kept bar keeps the lengths, and each line goes on from where it was", () => {
  const rings = noRings();
  rings[4] = { length: 7, amount: 3 / 7, turn: 0, even: 1 };
  const beat = reshape(stillBeat(2), 0, { rings });
  const next = keepBar(beat, 3, 0);
  for (const bar of [0, 1, 2]) assert.deepEqual(hitsOfBar(livingBar(next, bar)), hitsOfBar(livingBar(beat, bar + 3)));
});
