import assert from "node:assert/strict";
import { test } from "node:test";
import { Clock } from "../src/engine/clock.ts";

const TICK = 60000 / 120 / 24;

test("counts ticks from the start and reports the tempo", () => {
  const clock = new Clock();
  clock.receive("a", [0xfa], 0);
  for (let i = 0; i < 48; i++) clock.receive("a", [0xf8], i * TICK);
  assert.equal(clock.tick, 47);
  assert.ok(Math.abs(clock.bpm! - 120) < 0.01);
  assert.ok(Math.abs(clock.timeOf(54) - 54 * TICK) < 0.01);
});

test("smooths Bluetooth jitter", () => {
  const clock = new Clock();
  clock.receive("a", [0xfa], 0);
  let worst = 0;
  for (let i = 0; i < 480; i++) {
    clock.receive("a", [0xf8], i * TICK + ((i * 7919) % 11) - 5);
    if (i > 48) worst = Math.max(worst, Math.abs(clock.timeOf(i + 4) - (i + 4) * TICK));
  }
  assert.ok(worst < 3, `prediction was ${worst} ms off with 5 ms of jitter`);
});

test("follows a tempo change within a beat", () => {
  const clock = new Clock();
  clock.receive("a", [0xfa], 0);
  let time = 0;
  for (let i = 0; i < 48; i++) clock.receive("a", [0xf8], (time += TICK));
  for (let i = 0; i < 25; i++) clock.receive("a", [0xf8], (time += TICK / 1.5));
  assert.ok(Math.abs(clock.bpm! - 180) < 0.01);
});

test("keeps the place through stop and continue, and moves to a song position", () => {
  const clock = new Clock();
  clock.receive("a", [0xfa], 0);
  for (let i = 0; i < 10; i++) clock.receive("a", [0xf8], i * TICK);
  assert.equal(clock.receive("a", [0xfc], 200), "stop");
  clock.receive("a", [0xf8], 210);
  assert.equal(clock.tick, 9);
  assert.equal(clock.receive("a", [0xfb], 220), "start");
  clock.receive("a", [0xf8], 230);
  assert.equal(clock.tick, 10);
  clock.receive("a", [0xf2, 16, 0], 240);
  clock.receive("a", [0xf8], 250);
  assert.equal(clock.tick, 96);
});

test("follows one port at a time, and another once the first goes quiet", () => {
  const clock = new Clock();
  clock.receive("a", [0xfa], 0);
  clock.receive("b", [0xfa], 1);
  for (let i = 0; i < 24; i++) {
    clock.receive("a", [0xf8], 2 + i * TICK);
    clock.receive("b", [0xf8], 3 + i * TICK);
  }
  assert.equal(clock.tick, 23);
  assert.equal(clock.receive("b", [0xf8], 5000), "tick");
});

test("a box that plays takes over from one that is stopped and still sends its clock", () => {
  const clock = new Clock();
  for (let i = 0; i < 48; i++) clock.receive("idle", [0xf8], i * TICK);
  const from = 48 * TICK;
  assert.equal(clock.receive("box", [0xfa], from), "start");
  for (let i = 0; i < 48; i++) {
    clock.receive("idle", [0xf8], from + i * TICK);
    clock.receive("box", [0xf8], from + i * TICK * 1.5);
  }
  assert.equal(clock.tick, 47);
  assert.ok(Math.abs(clock.bpm! - 80) < 0.01);
  assert.equal(clock.receive("idle", [0xfa], from + 47 * TICK * 1.5), null, "and is followed until it stops");
});
