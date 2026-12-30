import assert from "node:assert/strict";
import { test } from "node:test";
import { PULSE_LEAD_MS } from "../src/Drums/CONSTANTS.ts";
import { changePulseWindow, getMuteCycle, getPulseStart } from "../src/Drums/utils/pulseUtils.ts";

const loop = { from: 0, until: Infinity };

test("a mute lands on the cycle it is heard in, however late the clocks run", () => {
  assert.equal(getMuteCycle(5010, 1000, 2000, true), 2);
  assert.equal(getMuteCycle(4960, 1000, 2000, true), 2);
  assert.equal(getMuteCycle(4960, 1000, 2000, false), 0);
});

test("a muted row pulses to the end of its cycle, and comes back in a later one", () => {
  const muted = changePulseWindow(loop, true, 3, Infinity);
  assert.deepEqual(muted, { from: 0, until: 3 });
  assert.deepEqual(changePulseWindow(muted, false, 6, Infinity), { from: 6, until: Infinity });
});

test("a mute taken back before it lands changes nothing", () => {
  assert.deepEqual(changePulseWindow(changePulseWindow(loop, true, 3, Infinity), false, 3, Infinity), loop);
});

test("a row muted from the start has no pulses until it is unmuted", () => {
  assert.equal(changePulseWindow(undefined, true, 1, Infinity), undefined);
  assert.deepEqual(changePulseWindow(undefined, false, 2, Infinity), { from: 2, until: Infinity });
});

test("steps share one clock, whichever cycle their row starts in", () => {
  assert.equal(getPulseStart(1000, 0.5, 2000, 0), 1500 - PULSE_LEAD_MS);
  assert.equal(getPulseStart(1000, 0.5, 2000, 3) - getPulseStart(1000, 0, 2000, 0), 6500);
});
