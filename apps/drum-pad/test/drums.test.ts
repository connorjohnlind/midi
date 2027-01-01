import assert from "node:assert/strict";
import { test } from "node:test";
import { GENRES, hitsOfBar, livingBar, patternsOf, STEPS, WAYS } from "@connorjohnlind/midi";
import { controller } from "../src/controller.ts";
import { changeJourney } from "../src/journey.ts";
import { device, transport } from "../src/services.ts";
import { everyPart } from "../src/surface.ts";
import "../src/tabs/drums/controls.ts";
import {
  changeDrums,
  drums,
  drumsPlayer,
  drumsTake,
  noteOf,
  OWN_CHANNELS,
  setMuted,
  takeBars,
} from "../src/tabs/drums/drums.ts";
import {
  canUndoLiving,
  growFrom,
  living,
  newBeat,
  keepHeard,
  pick,
  setKnob,
  setWay,
  toggleKnobs,
  tapLiving,
  toggleLoop,
  undoLiving,
} from "../src/tabs/drums/living/state.ts";
import { saved } from "../src/settings.ts";

const STEP_MS = 125;
const barNow = (bar: number) => {
  const { beat, first } = living.get();
  return livingBar(beat, first + bar).map((line) => line.map((hit) => hit?.velocity ?? 0));
};
const round = () => [0, 1, 2, 3, 4, 5, 6, 7].map(barNow);

const sent: { step: number; hit: string }[] = [];
const start = performance.now();
let tick = 0;
device.connect({
  inputs: () => [],
  outputs: () => [{ id: "a", name: "Digitakt II" }],
  onPortsChanged: () => {},
  onMessage: () => {},
  send(_, [status, note, velocity], time = 0) {
    if (status >> 4 === 9) sent.push({ step: Math.floor((time - start) / STEP_MS + 0.01), hit: `${note}:${velocity}` });
    return true;
  },
});
const run = (steps: number) => {
  for (let i = 0; i < steps * 6; i++, tick++) transport.receive("box", [0xf8], start + (tick * STEP_MS) / 6);
};
const between = (from: number, to: number) => sent.filter(({ step }) => step >= from && step < to);

test("a take plays the whole road from its first bar, the same every time", () => {
  takeBars.set(8);
  toggleLoop();
  const takes = [0, 1].map(() => {
    tick = 0;
    sent.length = 0;
    transport.receive("box", [0xfa], start);
    run(3 * STEPS + 5);
    drumsTake.arm();
    run(14 * STEPS);
    assert.equal(drumsTake.state.get().phase, "done");
    return between(0, 17 * STEPS);
  });
  assert.ok(takes[0].length > 80);
  assert.deepEqual(takes[1], takes[0]);
  toggleLoop();
});

test("the beat goes on changing round after round, and repeats when it loops", () => {
  const play = (rounds: number) => {
    tick = 0;
    transport.receive("box", [0xfa], start);
    drumsPlayer.start();
    run(rounds * 8 * STEPS + 1);
    drumsPlayer.stop();
  };
  const first = round();
  play(1);
  assert.notDeepEqual(round(), first);
  toggleLoop();
  const second = round();
  play(2);
  assert.deepEqual(round(), second);
  toggleLoop();
});

test("lines play notes on one channel, or one note on their own channels", () => {
  changeDrums({ channel: 10, firstNote: 0 });
  assert.deepEqual(noteOf(3), { channel: 10, note: 3 });
  changeDrums({ firstNote: OWN_CHANNELS });
  assert.deepEqual(noteOf(3), { channel: 4, note: 60 });
});

test("Undo takes back a turn of a knob at once, a new beat, a step and a kept bar, but not mutes", () => {
  while (canUndoLiving.get()) undoLiving();
  const before = round();
  for (const value of [0.5, 0.7, 1]) setKnob("cut", value);
  assert.notDeepEqual(round(), before);
  undoLiving();
  assert.deepEqual(round(), before);
  for (const change of [
    newBeat,
    () => tapLiving(4, 5),
    () => growFrom(5),
    () => setWay(1),
    () => pick("top", 3, 5),
    toggleKnobs,
    keepHeard,
  ]) {
    change();
    assert.notDeepEqual(round(), before);
    setMuted(2, true);
    undoLiving();
    assert.deepEqual(round(), before);
    assert.equal(drums.get().muted[2], true);
    setMuted(2, false);
  }
  assert.equal(canUndoLiving.get(), false);
});

test("All lines shapes a drum line's length, hits and place, and it keeps its bar's pulse", () => {
  const lineOf = (i: number) => everyPart().filter(({ tab }) => tab === "drums")[i].line!;
  lineOf(4).setCycle(7);
  lineOf(4).setEven(1);
  lineOf(4).setAmount(3 / 7);
  const heard = Array.from({ length: 21 }, (_, step) => lineOf(4).velocityAt(step) > 0);
  assert.deepEqual([lineOf(4).cycle, Math.round(lineOf(4).amount * 7)], [7, 3]);
  assert.deepEqual(heard.slice(0, 7), heard.slice(7, 14));
  lineOf(4).setShift(2);
  assert.equal(lineOf(4).shift, 2);
  assert.deepEqual(
    Array.from({ length: 7 }, (_, step) => lineOf(4).velocityAt(step + 2) > 0),
    heard.slice(0, 7),
  );
  assert.ok(lineOf(0).velocityAt(0) > 0);
  undoLiving();
  assert.equal(canUndoLiving.get(), false);
});

test("a road of another length starts from this round, and the beat stays as it was", () => {
  const before = living.get().beat.home;
  changeJourney({ bars: 16 });
  assert.deepEqual([living.get().beat.stray.length, living.get().first], [16, 0]);
  assert.deepEqual(living.get().beat.home, before);
  changeJourney({ bars: 8 });
});

test("a chosen pattern plays as it is, and the first knob turned starts from there", () => {
  setWay(0);
  pick("bottom", 0, 2);
  pick("top", 3, 7);
  const [bottom, top] = [patternsOf(GENRES[0], "bottom")[2], patternsOf(GENRES[3], "top")[7]];
  for (const bar of round()) assert.deepEqual(bar, [...bottom, ...top]);
  setKnob("rolls", 0.5);
  const { knobs, isPlain, beat } = living.get();
  assert.equal(isPlain, false);
  assert.deepEqual([knobs.rolls, knobs.change, knobs.cut], [0.5, 0, 0]);
  for (const bar of round()) assert.deepEqual(bar, [...bottom, ...top]);
  assert.ok(
    livingBar(beat, 0)
      .concat(livingBar(beat, 1))
      .flat()
      .some((hit) => hit?.roll),
  );
  setWay(0);
  assert.deepEqual(living.get().beat.figure, [...bottom, ...top], "the knobs lie on top");
  toggleKnobs();
  for (const bar of round()) assert.deepEqual(bar, [...bottom, ...top]);
  toggleKnobs();
  assert.equal(living.get().knobs.cut, WAYS[0].knobs.cut);
});

test("Keep writes the bar that is heard into the pattern, and every bar then plays it", () => {
  setWay(0);
  setKnob("echo", 0);
  const { beat, first, shown } = living.get();
  const heard = hitsOfBar(livingBar(beat, first + shown)).map((line) => line.map(Boolean));
  keepHeard();
  assert.equal(living.get().isPlain, true);
  assert.deepEqual(
    barNow(0).map((line) => line.map(Boolean)),
    heard,
  );
});

test("a beat and its knobs are remembered as they are", () => {
  setKnob("change", 1);
  tapLiving(3, 9);
  const { knobs, taps, seed } = JSON.parse(JSON.stringify(saved.beat));
  assert.equal(knobs.change, 1);
  assert.equal(taps[3].filter((tap: number | null) => tap !== null).length, 1);
  assert.equal(seed, living.get().beat.seed);
});

test("a controller turns the knobs", () => {
  controller.setup.set({ ...controller.setup.get(), mode: "relative-2s", presses: [] });
  setKnob("change", 0.2);
  controller.receive([0xb0, 102, 20]);
  assert.ok(Math.abs(living.get().knobs.change - 0.4) < 0.01);
});
