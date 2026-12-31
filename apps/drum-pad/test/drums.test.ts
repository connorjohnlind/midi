import assert from "node:assert/strict";
import { test } from "node:test";
import { STEPS } from "@connorjohnlind/midi";
import { controller } from "../src/controller.ts";
import "../src/tabs/drums/controls.ts";
import { device, transport } from "../src/services.ts";
import {
  addLine,
  barCount,
  firstWritten,
  writeBar,
  canUndo,
  choose,
  clearHits,
  copyBeat,
  flip,
  levelAt,
  newHits,
  removeLine,
  setLevel,
  setMuted,
  shapeAll,
  tapStep,
  turn,
  turnAll,
  undo,
  valueOf,
} from "../src/tabs/drums/actions.ts";
import {
  changeDrums,
  drums,
  drumsPlayer,
  drumsTake,
  linesNow,
  lineUp,
  originAt,
  noteOf,
  OWN_CHANNELS,
  putBackDrums,
  takeBars,
} from "../src/tabs/drums/drums.ts";
import { readDrums } from "../src/tabs/drums/saved.ts";

const STEP_MS = 125;

test("a take plays what the lines would at that place in the song, then stops", () => {
  const sent: { step: number; hit: string }[] = [];
  const start = performance.now();
  device.connect({
    inputs: () => [],
    outputs: () => [{ id: "a", name: "Digitakt II" }],
    onPortsChanged: () => {},
    onMessage: () => {},
    send(_, [status, note, velocity], time = 0) {
      if (status >> 4 === 9) sent.push({ step: Math.round((time - start) / STEP_MS), hit: `${note}:${velocity}` });
      return true;
    },
  });
  let tick = 0;
  const run = (steps: number) => {
    for (let i = 0; i < steps * 6; i++, tick++) transport.receive("box", [0xf8], start + (tick * STEP_MS) / 6);
  };
  const between = (from: number, to: number) => sent.filter(({ step }) => step >= from && step < to);
  turnAll("density", 1);
  turnAll("loops", 1);
  turnAll("drop", 0.5);
  takeBars.set(2);

  transport.receive("box", [0xf8], start);
  transport.receive("box", [0xfa], start);
  drumsPlayer.start();
  run(8 * STEPS);
  const played = between(4 * STEPS, 6 * STEPS);
  sent.length = 0;

  // The same song again, armed in its fourth bar.
  tick = 0;
  transport.receive("box", [0xfa], start);
  drumsPlayer.stop();
  run(3 * STEPS + 5);
  drumsTake.arm();
  run(5 * STEPS);
  assert(played.length > 20);
  assert.deepEqual(sent, played);
  assert.equal(drumsTake.state.get().phase, "done");
});

test("pads play notes on one channel, or one note on their own channels", () => {
  changeDrums({ channel: 10, firstNote: 0 });
  assert.deepEqual(noteOf(3), { channel: 10, note: 3 });
  changeDrums({ firstNote: OWN_CHANNELS });
  assert.deepEqual(noteOf(3), { channel: 4, note: 60 });
});

const shape = () => linesNow().map(({ cells }) => cells.map(({ hit }) => (hit ? "x" : ".")).join(""));
const fresh = () => {
  putBackDrums();
  drums.set({ ...drums.get(), ...readDrums({}), chosen: 0, forAll: false });
};

test("what you write stays while Density adds and takes away around it", () => {
  fresh();
  clearHits();
  tapStep(4);
  tapStep(11, "accent");
  turn("density", 1);
  assert.equal(shape()[0], "xxxxxxxxxxxxxxxx");
  turn("density", 0);
  assert.equal(shape()[0], "....x......x....");
  assert.deepEqual([levelAt(4), levelAt(11)], ["hit", "accent"]);
  tapStep(4);
  assert.equal(shape()[0], "...........x....");
});

test("silencing a hit Density plays keeps it silent", () => {
  fresh();
  assert.equal(levelAt(0), "hit");
  tapStep(0);
  turn("density", 1);
  assert.equal(shape()[0], ".xxxxxxxxxxxxxxx");
});

test("the knobs shape one line, or all of them", () => {
  fresh();
  const before = shape();
  choose(2);
  turn("density", 1);
  assert.deepEqual(
    shape().map((line, i) => line === before[i]),
    [true, true, false, true],
  );
  undo();
  assert.deepEqual(shape(), before);
  shapeAll(true);
  turn("density", 0);
  assert.equal(shape()[0].split("x").length, 2, "soft hits are written, so only the kick's plain ones go");
  turn("density", 0.5);
  assert.deepEqual(shape(), before);
});

test("Morph goes from one beat to the other and back, and edits only the one you hear", () => {
  fresh();
  const a = shape();
  flip();
  const b = shape();
  assert.notDeepEqual(a, b);
  tapStep(1);
  turn("morph", 0);
  assert.deepEqual(shape(), a);
  turn("morph", 0.4);
  const was = levelAt(3);
  setLevel(3, was === "off" ? "accent" : "off");
  assert.notEqual(levelAt(3), was);
  copyBeat();
  const same = shape();
  for (const at of [0, 0.3, 0.7, 1]) {
    turn("morph", at);
    assert.deepEqual(shape(), same);
  }
});

test("lines can be added and removed, and Undo leaves mutes alone", () => {
  fresh();
  addLine();
  assert.deepEqual([drums.get().parts.length, drums.get().chosen, drums.get().parts[4].pad], [5, 4, 4]);
  tapStep(2);
  setMuted(0, true);
  undo();
  assert.equal(shape()[4], "................");
  assert.equal(drums.get().parts[0].muted, true);
  removeLine();
  assert.deepEqual([shape().length, drums.get().chosen], [4, 3]);
  undo();
  assert.equal(shape().length, 5);
  while (canUndo.get()) undo();
  undo();
  assert.equal(shape().length, 4);
});

test("a turn of a knob is undone at once", () => {
  fresh();
  const start = valueOf("density");
  for (const value of [0.5, 0.6, 0.7]) turn("density", value);
  undo();
  assert.equal(valueOf("density"), start);
});

test("new hits keep Drop and Accent, and the other lines", () => {
  fresh();
  const before = shape();
  turn("drop", 0.4);
  newHits();
  assert.equal(valueOf("drop"), 0.4);
  assert.deepEqual(shape().slice(1), before.slice(1));
});

test("a controller writes the steps of the open line, and shapes all lines", () => {
  fresh();
  clearHits();
  controller.setup.set({ ...controller.setup.get(), mode: "relative-2s", presses: ["note 1", "note 2"] });
  const turnKnob = (channel: number, knob: number, steps: number) =>
    controller.receive([0xb0 | (channel - 1), 102 + knob, steps < 0 ? 128 + steps : steps]);
  controller.receive([0x9a, 2, 100]);
  assert.equal(levelAt(1), "hit");
  controller.receive([0x9a, 2, 100]);
  assert.equal(levelAt(1), "off");
  const heard: string[] = [];
  for (let i = 0; i < 100; i++) {
    turnKnob(11, 5, 1);
    if (heard.at(-1) !== levelAt(5)) heard.push(levelAt(5));
  }
  assert.deepEqual(heard, ["off", "ghost", "hit", "accent"]);
  for (let i = 0; i < 100; i++) turnKnob(11, 5, -1);
  assert.equal(levelAt(5), "off");
  turnKnob(1, 0, 20);
  assert(Math.abs(drums.get().all.density - 0.7) < 1e-9);
});

test("a controller writes a long line one bar at a time", () => {
  fresh();
  clearHits();
  turn("loops", 1);
  assert.equal(barCount(), 4);
  writeBar.set(1);
  controller.receive([0x9a, 2, 100]);
  assert.deepEqual([levelAt(17), levelAt(1)], ["hit", "off"]);
  turn("loops", 0.2);
  assert.equal(firstWritten(), 0);
  writeBar.set(0);
});

test("lining up starts every loop over at the next bar, until the song starts again", () => {
  fresh();
  const start = performance.now();
  let tick = 0;
  const run = (steps: number) => {
    for (let i = 0; i < steps * 6; i++, tick++) transport.receive("box", [0xf8], start + (tick * STEP_MS) / 6);
  };
  transport.receive("box", [0xfa], start);
  drumsPlayer.start();
  run(20);
  lineUp();
  assert.deepEqual([originAt(31), originAt(32), originAt(50)], [0, 32, 32]);
  run(20);
  lineUp();
  assert.deepEqual([originAt(47), originAt(48)], [32, 48]);
  tick = 0;
  transport.receive("box", [0xfa], start);
  run(2);
  assert.equal(originAt(50), 0);
  drumsPlayer.stop();
});
