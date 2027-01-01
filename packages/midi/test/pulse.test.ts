import assert from "node:assert/strict";
import { test } from "node:test";
import { createPulse, cycleKnob, PLAY_START, type PlayKnobs, VOICES } from "../src/index.ts";

const rhythm = (part: Partial<PlayKnobs>, voice = 0, seed = 1, steps = 128) => {
  const strike = createPulse({ ...PLAY_START, ...part });
  return Array.from({ length: steps }, (_, step) => strike(step, voice, { seed, hand: {}, how: "with" }));
};
const hits = (velocities: number[]) => velocities.flatMap((velocity, step) => (velocity ? [step] : []));

test("even hits are spread over the loop, whatever its length", () => {
  assert.deepEqual(hits(rhythm({ hits: 0.25, even: 1 }, 0, 1, 16)), [0, 4, 8, 12]);
  assert.deepEqual(hits(rhythm({ hits: 0.25, even: 1, cycle: cycleKnob(12) }, 0, 1, 24)), [0, 3, 6, 9, 12, 15, 18, 21]);
});

test("the same settings give the same rhythm, and another seed another one", () => {
  const part = { hits: 0.4, even: 0.2, change: 0.6 };
  assert.deepEqual(rhythm(part), rhythm(part));
  assert.notDeepEqual(rhythm(part), rhythm(part, 0, 2));
});

test("Change moves the rhythm from round to round and comes back every fourth", () => {
  const all = rhythm({ hits: 0.4, change: 1 });
  const round = (i: number) => all.slice(i * 16, (i + 1) * 16);
  assert.notDeepEqual(round(1), round(0));
  assert.deepEqual(round(4), round(0));
  const still = rhythm({ hits: 0.4 });
  assert.deepEqual(still.slice(16, 32), still.slice(0, 16));
});

test("together the voices share one rhythm, and apart each has its own", () => {
  const voices = (apart: number) =>
    Array.from({ length: VOICES }, (_, voice) => hits(rhythm({ hits: 0.4, apart }, voice)).join());
  assert.equal(new Set(voices(0)).size, 1);
  assert.equal(new Set(voices(1)).size, VOICES);
});
