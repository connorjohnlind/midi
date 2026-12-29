import assert from "node:assert/strict";
import { test } from "node:test";
import { CONTROLLER_KNOBS, type ControllerSetup, createController } from "../src/midi/controller.ts";

const FIRST = 102;

function rig(start?: Partial<ControllerSetup>, values = [0.5, 0]) {
  const sent: number[][] = [];
  const pressed: number[] = [];
  const controller = createController((data) => sent.push(data), start);
  controller.setPage(
    2,
    values.map((_, i) => ({
      get: () => values[i],
      set: (value) => (values[i] = value),
      press: () => pressed.push(i),
    })),
  );
  const turn = (position: number, knob = 0, channel = 2) =>
    controller.receive([0xb0 + channel - 1, FIRST + knob, position]);
  return { controller, sent, pressed, values, turn };
}

test("a knob waits until it reaches the value, then takes over", () => {
  const { values, turn } = rig();
  turn(10);
  turn(40);
  assert.equal(values[0], 0.5);
  turn(70);
  assert.equal(values[0], 70 / 127);
  turn(120);
  assert.equal(values[0], 120 / 127);
});

test("a knob lets go when the value changes on the page", () => {
  const { values, turn } = rig();
  turn(64);
  turn(90);
  values[0] = 0.1;
  turn(91);
  assert.equal(values[0], 0.1);
});

test("a controller that follows the page moves on from the new value", () => {
  const { controller, sent, values, turn } = rig();
  controller.refresh();
  assert.deepEqual(sent, [
    [0xb1, FIRST, 64],
    [0xb1, FIRST + 1, 0],
  ]);
  values[0] = 0.1;
  controller.refresh();
  assert.deepEqual(sent.slice(2), [[0xb1, FIRST, 13]]);
  turn(14);
  assert.equal(values[0], 14 / 127);
});

test("turns are not sent back", () => {
  const { controller, sent, turn } = rig();
  controller.refresh();
  sent.length = 0;
  turn(66);
  controller.refresh();
  assert.deepEqual(sent, []);
});

test("steps move the value from where it is, and nothing is sent back", () => {
  for (const [mode, up, down] of [
    ["relative-2s", 1, 126],
    ["relative-64", 65, 62],
  ] as const) {
    const { controller, sent, values, turn } = rig({ mode });
    turn(up);
    assert.equal(values[0].toFixed(2), "0.51");
    turn(down);
    assert.equal(values[0].toFixed(2), "0.49");
    turn(down, 1);
    assert.equal(values[1], 0);
    controller.refresh();
    assert.deepEqual(sent, []);
  }
});

test("a channel without a page does nothing", () => {
  const { values, turn } = rig({ mode: "relative-2s" });
  turn(1, 0, 7);
  assert.equal(values[0], 0.5);
});

test("learned knobs and presses replace the defaults", () => {
  const { controller, pressed, values } = rig();
  controller.startLearning("turns");
  for (let i = 0; i < CONTROLLER_KNOBS; i++) {
    controller.receive([0xb1, i, 5]);
    controller.receive([0xb1, i, 6]);
  }
  assert.equal(controller.learning.get(), null);
  assert.equal(values[0], 0.5);
  controller.startLearning("presses");
  for (let i = 0; i < CONTROLLER_KNOBS; i++) {
    controller.receive([0x91, 36 + i, 100]);
    controller.receive([0x81, 36 + i, 0]);
  }
  controller.receive([0xb1, 0, 64]);
  assert.equal(values[0], 64 / 127);
  controller.receive([0x91, 37, 100]);
  controller.receive([0x91, 37, 0]);
  assert.deepEqual(pressed, [1]);
});

test("a knob without a range is turned in steps, and nothing is sent back to it", () => {
  for (const [mode, messages, steps] of [
    ["relative-2s", [1, 126], [1, -2]],
    ["absolute", [60, 62, 64, 72, 60], [1, 2, -3]],
  ] as const) {
    const turned: number[] = [];
    const sent: number[][] = [];
    const controller = createController((data) => sent.push(data), { mode });
    controller.setPage(5, [{ turn: (by) => turned.push(by) }]);
    for (const value of messages) controller.receive([0xb4, 102, value]);
    controller.refresh();
    assert.deepEqual(turned, steps);
    assert.deepEqual(sent, []);
  }
});
