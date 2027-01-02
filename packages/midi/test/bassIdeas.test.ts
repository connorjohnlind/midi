import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type BassAround,
  bassBar,
  BASS_LANES,
  type BassLane,
  type BassLine,
  bassIdeas,
  deepList,
  FIGURE_START,
  groundIndexAt,
  type GroundNote,
  mod,
  STEPS,
} from "../src/index.ts";

const SCALE = [0, 2, 3, 5, 7, 8, 10];
// Cm7, A♭maj7, Fm7 and Gm7.
const TONES = [
  [0, 3, 7, 10],
  [8, 0, 3, 7],
  [5, 8, 0, 3],
  [7, 10, 2, 5],
];
const GROUND: GroundNote[] = [36, 32, 29, 31].map((note) => ({ note, length: STEPS }));
const isKick = (step: number) => mod(step, 4) === 0;
const around = (ground: GroundNote[], hasKick = true, hasChords = true): BassAround => ({
  groundAt(step) {
    const { index, start, end } = groundIndexAt(ground, step);
    const tones = hasChords ? TONES[mod(Math.floor(step / STEPS), TONES.length)] : null;
    return {
      note: ground[index].note,
      next: ground[(index + 1) % ground.length].note,
      start,
      end,
      tones,
      scale: SCALE,
    };
  },
  ...(hasKick && { kickAt: isKick }),
});
const LINE: BassLine = { figure: FIGURE_START, ground: GROUND };
const over = (hasKick = true, hasChords = true) => ({
  aroundOf: ({ ground }: BassLine) => around(ground, hasKick, hasChords),
  rhythms: [{ name: "snare", hits: Array.from({ length: STEPS }, (_, at) => at % 8 === 4) }],
});
const play = ({ figure, ground }: BassLine, bars = 4) =>
  Array.from({ length: bars }, (_, bar) => bassBar(figure, bar, around(ground))).flat();
const soundOf = (line: BassLine) => JSON.stringify(play(line)) || null;
const ideas = (lane: BassLane, line = LINE, count = 150) => {
  const list = deepList(
    line,
    bassIdeas(lane, over(), line),
    soundOf,
    BASS_LANES.flatMap((other) => bassIdeas(other, over(), line)),
  );
  list.find(count);
  return list.found;
};
/** One rule on the line as it is. */
const idea = (lane: BassLane, name: string) => {
  const rule = bassIdeas(lane, over(), LINE)
    .flat()
    .find((each) => each.name === name);
  assert.ok(rule, `no ${name}`);
  return rule.make(LINE)!;
};

test("every lane goes on and on, with basses that play in range and in time", () => {
  for (const lane of BASS_LANES)
    for (const [hits, steps] of [
      [1, 5],
      [6, 16],
      [16, 32],
    ]) {
      const found = ideas(lane, { ...LINE, figure: { ...FIGURE_START, hits, steps } });
      assert.equal(found.length, 150, `${lane} ends after ${found.length}`);
      for (const { id, made } of found) {
        assert.ok(made.ground.length <= 8 && made.ground.every(({ length }) => length > 0), id);
        assert.ok(made.figure.hits <= made.figure.steps, id);
        for (const { note, length } of play(made)) {
          assert.ok(Number.isInteger(note) && note >= made.figure.low && note <= made.figure.low + 24, id);
          assert.ok(length > 0, id);
        }
      }
    }
});

test("only the lane for the ground moves it, and it leaves the figure", () => {
  for (const lane of BASS_LANES)
    for (const { id, made, depth } of ideas(lane))
      if (depth > 1) continue;
      else if (lane === "ground") assert.deepEqual(made.figure, FIGURE_START, id);
      else assert.equal(made.ground, GROUND, id);
});

test("with the kick: between, together and behind", () => {
  assert.ok(play(idea("kick", "Between the kicks")).every(({ step }) => !isKick(step)));
  assert.ok(play(idea("kick", "On the kick")).every(({ step }) => isKick(step)));
  for (const by of ["1 step", "2 steps", "3 steps"])
    assert.ok(play(idea("kick", `${by} behind it`)).every(({ step }) => !isKick(step)));
  assert.deepEqual(bassIdeas("kick", over(false), LINE), []);
});

test("one note for the whole bass still has ideas in every lane", () => {
  const line = { ...LINE, ground: [{ note: 36, length: STEPS }] };
  for (const lane of BASS_LANES) assert.ok(ideas(lane, line, 20).length === 20, lane);
});
