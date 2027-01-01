import assert from "node:assert/strict";
import { test } from "node:test";
import {
  amountOf,
  changeAt,
  changedHits,
  drawLine,
  type Figure,
  hitsOfBar,
  homeAt,
  keepBar,
  LINE_START,
  lineRepeats,
  type LineValues,
  type LivingBar,
  type LivingBeat,
  livingBar,
  LIVING_KNOBS,
  livingKnobsAt,
  MOST_DRUM_LINES,
  chainRound,
  newLivingBeat,
  reshape,
  rulesOf,
  WAYS,
  withLine,
  withoutLine,
} from "@connorjohnlind/midi";

const SEEDS = Array.from({ length: 20 }, (_, seed) => seed);
const BARS = Array.from({ length: 24 }, (_, bar) => bar);
/** Kits of any size, from one line to as many as a box has tracks. */
const SIZES = [1, 3, 6, MOST_DRUM_LINES];
const figureOf = (seed: number, size = 6): Figure => Array.from({ length: size }, (_, line) => drawLine(seed, line));
const everyBeat = () =>
  WAYS.flatMap(({ knobs }) =>
    SEEDS.map((seed) => newLivingBeat(figureOf(seed, SIZES[seed % SIZES.length]), { seed, rules: rulesOf(knobs) })),
  );
const stillBeat = (seed: number, size?: number) => newLivingBeat(figureOf(seed, size), { seed });
const valuesOf = (beat: LivingBeat, line: number, values: Partial<LineValues>) =>
  beat.values.map((own, i) => (i === line ? { ...own, ...values } : own));
const places = (bar: LivingBar) => bar.map((line) => line.map((hit) => (hit ? 1 : 0)).join("")).join("|");
const only = (...at: number[]) => Array.from({ length: 16 }, (_, step) => (at.includes(step) ? 100 : 0));
const everywhere = (count: number, of: () => LineValues) => Array.from({ length: count }, of);

test("the same beat always plays the same bars, in any order", () => {
  const [a, b] = [everyBeat(), everyBeat()];
  a.forEach((beat, i) => {
    livingBar(b[i], 20);
    for (const bar of BARS) assert.deepEqual(livingBar(beat, bar), livingBar(b[i], bar));
  });
});

test("a beat of any size goes on changing, and every hit can be played", () => {
  let changed = 0;
  let all = 0;
  for (const beat of everyBeat()) {
    const bars = BARS.map((bar) => livingBar(beat, bar));
    bars.forEach((bar, i) => {
      assert.ok(bar.flat().every((hit) => !hit || (hit.velocity > 0 && hit.velocity < 128 && hit.late >= 0)));
      if (!i || beat.figure.length === 1) return;
      all++;
      if (places(bar) !== places(bars[i - 1])) changed++;
    });
  }
  assert.ok(changed / all > 0.9, String(changed / all));
});

test("a hit is never so late that it passes the next one", () => {
  for (const beat of everyBeat()) {
    const values = everywhere(beat.values.length, () => ({ ...LINE_START, late: 1 }));
    const bent: LivingBeat = { ...beat, values, rules: { ...beat.rules, bend: 1, late: 1 } };
    for (const line of livingBar(bent, 5)) {
      const times = line.flatMap((hit, step) => (hit ? [step + hit.late] : []));
      times.forEach((time, i) => assert.ok(!i || time > times[i - 1]));
    }
  }
});

test("turning a rule leaves what the lines have become as it is", () => {
  for (const beat of everyBeat()) {
    const next = changeAt(beat, 9, { rules: { ...beat.rules, change: 1 } });
    for (const bar of BARS.slice(0, 10)) assert.deepEqual(changedHits(next, bar), changedHits(beat, bar));
  }
});

test("with every knob off, a pattern plays exactly as it is, and taking them off brings it back at once", () => {
  for (const beat of everyBeat()) {
    const off = reshape(beat, 6, { rules: rulesOf(livingKnobsAt(0), 0) });
    for (const bar of [6, 7, 8]) {
      assert.deepEqual(hitsOfBar(livingBar(off, bar)), beat.figure);
      assert.ok(livingBar(off, bar).every((line) => line.every((hit) => !hit || (!hit.late && !hit.roll))));
    }
  }
});

test("every knob is heard on its own", () => {
  for (const name of LIVING_KNOBS) {
    const at = (value: number) => {
      const rules = rulesOf({ ...livingKnobsAt(0), [name]: value });
      return SEEDS.map((seed) => {
        const beat = newLivingBeat(figureOf(seed), { seed, rules });
        return BARS.slice(0, 8).map((bar) => livingBar(beat, bar));
      });
    };
    // Loose only lets Change move the pulse.
    if (name !== "loose") assert.notDeepEqual(at(1), at(0), name);
  }
});

test("a line with its Chaos down plays as written while the others move", () => {
  for (const seed of SEEDS) {
    const figure = figureOf(seed);
    const values = figure.map((_, i) => ({ ...LINE_START, chaos: i === 3 ? 0 : 1 }));
    const beat = newLivingBeat(figure, { seed, values, rules: rulesOf(livingKnobsAt(1)) });
    for (const bar of BARS) {
      const line = livingBar(beat, bar)[3];
      assert.deepEqual(
        line.map((hit) => hit?.velocity ?? 0),
        figure[3],
      );
      assert.ok(line.every((hit) => !hit || (!hit.late && !hit.roll)));
    }
  }
});

test("an empty line stays silent, whatever the others do", () => {
  for (const seed of SEEDS) {
    const figure = figureOf(seed).map((line, i) => (i === 2 ? line.map(() => 0) : line));
    const beat = newLivingBeat(figure, { seed, rules: rulesOf(livingKnobsAt(1)) });
    for (const bar of BARS) assert.ok(livingBar(beat, bar)[2].every((hit) => !hit));
  }
});

test("new hits move the way the old ones did, and fill a line as long as it was", () => {
  const four = only(0, 4, 8, 12);
  const back = only(4, 12);
  for (const seed of SEEDS) {
    for (const step of [0, 4, 8, 12]) assert.ok(drawLine(seed, 5, four)[step]);
    for (const step of [4, 12]) assert.ok(drawLine(seed, 0, back)[step]);
    assert.equal(drawLine(seed, 1, [...four, ...four]).length, 32);
    assert.ok(drawLine(seed, 11).some(Boolean));
  }
});

test("lines come and go without moving what the others play", () => {
  for (const beat of everyBeat().filter(({ figure }) => figure.length > 1 && figure.length < MOST_DRUM_LINES)) {
    const more = withLine(beat, 4, only(3));
    const size = beat.figure.length;
    assert.deepEqual(changedHits(more, 4), [...changedHits(beat, 4), only(3)]);
    const less = withoutLine(more, 4, size);
    for (const bar of BARS) assert.deepEqual(livingBar(less, bar), livingBar(beat, bar));
  }
  const chains = [
    { line: 0, every: 2, target: 3, then: "roll" as const },
    { line: 1, every: 2, target: 2, then: "roll" as const },
  ];
  const beat = { ...stillBeat(1), chains };
  assert.deepEqual(withoutLine(beat, 0, 1).chains, [{ ...chains[0], target: 2 }]);
});

test("a step set by hand stays while everything else moves, at its place in the loop", () => {
  for (const seed of SEEDS) {
    const beat = newLivingBeat(figureOf(seed), { seed, rules: rulesOf(livingKnobsAt(1)) });
    const next = { ...reshape(beat, 0, { values: valuesOf(beat, 4, { length: 7 }) }), taps: beat.taps.map(() => ({})) };
    next.taps[4] = { 5: 100 };
    next.taps[2] = { 0: 0 };
    for (const bar of BARS)
      for (let step = 0; step < 16; step++)
        if ((bar * 16 + step) % 7 === 5) assert.equal(livingBar(next, bar)[4][step]?.velocity, 100);
  }
});

test("lines with their own lengths loop on their own, and say which length a box track needs", () => {
  for (const seed of SEEDS) {
    const still = stillBeat(seed);
    const values = valuesOf({ ...still, values: valuesOf(still, 4, { length: 7, amount: 3 / 7, even: 1 }) }, 2, {
      length: 12,
      amount: 5 / 12,
      even: 1,
    });
    const beat = reshape(still, 0, { values });
    assert.deepEqual(beat.lengths, [16, 16, 12, 16, 7, 16]);
    assert.equal(lineRepeats(beat, 4, 0, 8), 7);
    assert.equal(lineRepeats(beat, 2, 0, 8), 12);
  }
});

test("Lengths gives more lines a length of their own the further it goes, and the first keeps its bar", () => {
  for (const seed of SEEDS) {
    const beat = stillBeat(seed);
    const own = (cycle: number) =>
      reshape(beat, 0, { rules: { ...beat.rules, cycle } }).lengths.filter((length) => length !== 16).length;
    const counts = [0, 0.2, 0.4, 0.6, 0.8, 1].map(own);
    assert.deepEqual(
      counts,
      [...counts].sort((a, b) => a - b),
    );
    assert.equal(counts[0], 0);
    assert.ok(counts[5] >= 3);
    const all = reshape(beat, 0, { rules: { ...beat.rules, cycle: 1 } });
    assert.ok(
      all.home.every((line) => line.some(Boolean)),
      "none falls silent",
    );
    assert.equal(reshape(beat, 0, { rules: { ...beat.rules, cycle: 1 } }).lengths[0], 16);
  }
});

test("Even moves hits to where they are spread evenly, and Hits adds to a line before it takes away", () => {
  const gapsOf = (hits: number[]) => {
    const at = hits.flatMap((velocity, step) => (velocity ? [step] : []));
    return at.map((step, i) => (at[(i + 1) % at.length] - step + 16) % 16 || 16);
  };
  for (const seed of SEEDS) {
    const beat = stillBeat(seed);
    const at = (values: Partial<LineValues>) =>
      reshape(beat, 0, { values: everywhere(6, () => ({ ...LINE_START, ...values })) }).home;
    at({ even: 1 }).forEach((line, i) => {
      assert.ok(Math.max(...gapsOf(line)) - Math.min(...gapsOf(line)) <= 1);
      assert.deepEqual([...line].sort(), [...beat.home[i]].sort(), "the same hits, elsewhere");
    });
    const [few, many] = [at({ amount: 0.25 }), at({ amount: 0.5 })];
    few.forEach((line, i) => assert.ok(line.every((velocity, step) => !velocity || many[i][step])));
    beat.home.forEach((_, line) =>
      assert.deepEqual(
        reshape(beat, 0, { values: valuesOf(beat, line, { amount: amountOf(beat, line) }) }).home,
        beat.home,
      ),
    );
  }
});

test("Hits alone makes a rhythm on an empty line, and with Even an even one", () => {
  const empty = newLivingBeat([only()]);
  const values = [{ ...LINE_START, amount: 3 / 8, length: 8, even: 1 }];
  const { home } = reshape(empty, 0, { values });
  assert.ok(["x..x..x.", "x..x.x..", "x.x..x.."].includes(home[0].map((velocity) => (velocity ? "x" : ".")).join("")));
});

test("Drop leaves hits out, the same ones every time, and Accent tells strong steps from weak ones", () => {
  const beat = newLivingBeat([only(...Array.from({ length: 16 }, (_, step) => step))]);
  const played = (values: Partial<LineValues>, bar = 0) =>
    livingBar(reshape(beat, 0, { values: [{ ...LINE_START, ...values }] }), bar)[0].map((hit) => hit?.velocity ?? 0);
  const dropped = played({ drop: 1 }).filter((velocity) => !velocity).length;
  assert.ok(dropped > 2 && dropped < 16);
  assert.deepEqual(played({ drop: 1 }), played({ drop: 1 }));
  assert.notDeepEqual(played({ drop: 1 }, 1), played({ drop: 1 }, 2));
  assert.ok(played({ accent: 1 })[0] > played({ accent: 1 })[1]);
  assert.ok(new Set(played({})).size === 1);
});

test("a line can last longer than a bar", () => {
  const still = stillBeat(3);
  const beat = reshape(still, 0, { values: valuesOf(still, 4, { length: 24 }) });
  const own = still.home[4].map((velocity) => velocity > 0);
  const played = [0, 1, 2].flatMap((bar) => livingBar(beat, bar)[4].map(Boolean));
  assert.deepEqual(played, [...own, ...own.slice(0, 8), ...own, ...own.slice(0, 8)]);
  played.forEach((isHit, step) => assert.equal(homeAt(beat, 4, step) > 0, isHit));
});

test("a line reacts each time another one has hit often enough, across bars", () => {
  const beat = newLivingBeat([only(0, 4, 8, 12), only(1)], { chains: [{ line: 0, every: 3, target: 1, then: "hit" }] });
  // Every third hit is on steps 8, 20, 32 and so on. The answer comes two steps later.
  const at = [0, 1, 2].flatMap((bar) => livingBar(beat, bar)[1].flatMap((hit, i) => (hit ? [bar * 16 + i] : [])));
  assert.deepEqual(at, [1, 10, 17, 22, 33, 34, 46]);
});

test("a kept bar goes on sounding the same, with each line where it was in its loop", () => {
  const dry = (bar: LivingBar) =>
    bar.map((line) => line.map((hit) => (hit && hit.why !== "echo" ? 1 : 0)).join("")).join("|");
  const off = rulesOf(livingKnobsAt(0), 0);
  for (const beat of everyBeat())
    assert.equal(dry(livingBar(reshape(keepBar(beat, 7, 0), 0, { rules: off }), 0)), dry(livingBar(beat, 7)));
  const still = stillBeat(2);
  const beat = reshape(still, 0, { values: valuesOf(still, 4, { length: 7, amount: 3 / 7, even: 1 }) });
  const next = keepBar(beat, 3, 0);
  for (const bar of [0, 1, 2]) assert.deepEqual(hitsOfBar(livingBar(next, bar)), hitsOfBar(livingBar(beat, bar + 3)));
});

test("a reaction comes round within the 8 bars its count lasts, and says how many to record", () => {
  const only = (...at: number[]) => Array.from({ length: 16 }, (_, step) => (at.includes(step) ? 100 : 0));
  const roundOf = (every: number) => {
    const chain = { line: 0, every, target: 1, then: "hit" as const };
    return chainRound(newLivingBeat([only(0, 4, 8, 12), only(1)], { chains: [chain] }), chain, 0);
  };
  assert.deepEqual([roundOf(4).cues.slice(0, 2), roundOf(4).bars], [[12, 28], 1]);
  assert.equal(roundOf(8).bars, 2);
  // Every third hit would need 3 bars, which don't fit into 8, so the whole round counts.
  assert.deepEqual([roundOf(3).cues.length, roundOf(3).hits.length, roundOf(3).bars], [10, 32, 8]);
  assert.equal(roundOf(33).cues.length, 0);
});
