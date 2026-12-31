import assert from "node:assert/strict";
import { test } from "node:test";
import { livingBar, STEPS } from "@connorjohnlind/midi";
import { controller } from "../src/controller.ts";
import { changeJourney } from "../src/journey.ts";
import { device, transport } from "../src/services.ts";
import { partsByTab } from "../src/surface.ts";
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
  setMix,
  setRule,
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
  for (const value of [0.5, 0.7, 1]) setRule("chop", value);
  assert.notDeepEqual(round(), before);
  undoLiving();
  assert.deepEqual(round(), before);
  for (const change of [newBeat, () => tapLiving(4, 5), () => growFrom(5), () => setMix([0, 1, 0])]) {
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
  const lineOf = (i: number) => partsByTab().find(({ name }) => name === "drums")!.parts[i].line!;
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

test("a beat is remembered as it is", () => {
  setRule("leash", 1);
  tapLiving(3, 9);
  const { turned, taps, seed } = JSON.parse(JSON.stringify(saved.beat));
  assert.ok(turned.leash > 0);
  assert.equal(taps[3].filter((tap: number | null) => tap !== null).length, 1);
  assert.equal(seed, living.get().beat.seed);
});

test("a controller turns the rules", () => {
  controller.setup.set({ ...controller.setup.get(), mode: "relative-2s", presses: [] });
  setRule("leash", 0.2);
  controller.receive([0xb0, 103, 20]);
  assert.ok(Math.abs(living.get().beat.rules.leash - 0.4) < 0.01, `${living.get().beat.rules.leash}`);
});
