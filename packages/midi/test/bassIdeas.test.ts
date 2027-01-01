import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type BassAround,
  bassBar,
  type BassIdea,
  bassIdeas,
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
const from = (take = 0, figure = FIGURE_START) => bassIdeas(figure, GROUND, around(GROUND), take);
const idea = (id: string, take = 0) => from(take).find((each) => each.id === id)!;
const play = ({ figure, ground }: BassIdea, bars = 4) =>
  Array.from({ length: bars }, (_, bar) => bassBar(figure, bar, around(ground))).flat();

test("every idea, in every take, is a bass that plays in range and in time", () => {
  for (const hits of [0, 1, 6, 16])
    for (const steps of [5, 16, 32])
      for (let take = 0; take < 6; take++)
        for (const each of from(take, { ...FIGURE_START, hits: Math.min(hits, steps), steps })) {
          const total = each.ground.reduce((sum, { length }) => sum + length, 0);
          assert.equal(total, 4 * STEPS, each.id);
          assert.ok(each.ground.length <= 8 && each.ground.every(({ length }) => length > 0), each.id);
          assert.ok(each.figure.hits <= each.figure.steps, each.id);
          const sounds = play(each);
          assert.ok(sounds.length, `${each.id} is silent`);
          for (const { note } of sounds) assert.ok(note >= each.figure.low && note <= each.figure.low + 24, each.id);
        }
});

test("an idea leaves what it isn’t about", () => {
  for (const { group, figure, ground } of from()) {
    if (group === "ground") assert.deepEqual(figure, FIGURE_START);
    else assert.equal(ground, GROUND);
    assert.equal(figure.low, FIGURE_START.low);
  }
});

test("with the kick: between, together and behind", () => {
  assert.ok(play(idea("between")).every(({ step }) => !isKick(step)));
  assert.ok(play(idea("together")).every(({ step }) => isKick(step)));
  for (const take of [0, 1, 2]) assert.ok(play(idea("behind", take)).every(({ step }) => !isKick(step)));
  assert.ok(!bassIdeas(FIGURE_START, GROUND, around(GROUND, false)).some(({ group }) => group === "kick"));
});

test("the one is left empty, and off the beat never falls on one", () => {
  for (const take of [0, 1, 2]) {
    assert.ok(play(idea("late", take)).every(({ step }) => step % STEPS > 1));
    assert.ok(play(idea("off", take)).every(({ step }) => step % 4 !== 0));
  }
});

test("in small steps, each note is in its chord and near the one before", () => {
  const notes = idea("steps").ground.map(({ note }) => note);
  notes.slice(1).forEach((note, i) => {
    assert.ok(TONES[i + 1].includes(mod(note, 12)));
    assert.ok(Math.abs(note - notes[i]) <= 4);
  });
  assert.ok(idea("pedal").ground.every(({ note }) => note === GROUND[0].note));
  assert.ok(
    idea("member")
      .ground.slice(1)
      .every(({ note }, i) => mod(note, 12) === TONES[i + 1][1]),
  );
});

test("moving early brings each change forward, and home stays on the one", () => {
  const { ground } = idea("early");
  assert.deepEqual(
    ground.map(({ length }) => length),
    [14, 16, 16, 18],
  );
});

test("one note for the whole bass has nowhere to move, and its figure still has ideas", () => {
  const one = [{ note: 36, length: STEPS }];
  const ids = bassIdeas(FIGURE_START, one, around(one, true, false)).map(({ id }) => id);
  assert.ok(!ids.includes("pedal") && ids.includes("twice") && ids.includes("octaves"));
});
