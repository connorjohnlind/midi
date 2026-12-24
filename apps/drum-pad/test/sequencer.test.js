import assert from "node:assert/strict";
import { test } from "node:test";
import { Clock } from "../public/clock.js";
import { buildLanes, MACROS } from "../public/engine.js";
import { Sequencer } from "../public/sequencer.js";

const TICK = 60000 / 120 / 24;
const STEP = TICK * 6;

function setup(settings = {}) {
  const macros = { ...Object.fromEntries(MACROS.map(({ id, start }) => [id, start])), density: 1 };
  const lanes = buildLanes(4, macros);
  const sent = [];
  const clock = new Clock();
  const sequencer = new Sequencer(clock, (data, time) => sent.push({ data, time }));
  const voices = lanes.map((_, i) => ({ channel: 1, note: i, muted: i !== 2 }));
  const state = { lanes, seed: 4, macros, voices, early: 0, ...settings };
  let time = 1000;
  return {
    sent,
    sequencer,
    starts: () => sent.filter(({ data }) => data[0] === 0x90).map(({ time: at }) => at - 1000),
    start: () => clock.receive("a", [0xfa], time) && sequencer.resync(),
    deliver(data, at) {
      const event = clock.receive("a", data, at);
      if (event === "start") sequencer.resync();
      if (event === "tick") sequencer.schedule(at, state);
    },
    stop: () => clock.receive("a", [0xfc], time),
    run(ticks) {
      for (let i = 0; i < ticks; i++) {
        clock.receive("a", [0xf8], time);
        sequencer.schedule(time, state);
        time += TICK;
      }
    },
  };
}

test("plays every step once, on the box's grid", () => {
  const { sequencer, start, run, starts } = setup();
  sequencer.on = true;
  start();
  run(192);
  const steps = starts().map((time) => time / STEP);
  assert.ok(steps.length >= 32);
  steps.forEach((step, i) => assert.ok(Math.abs(step - i) < 0.01, `note ${i} is at step ${step}`));
});

test("every note is sent with its end", () => {
  const { sequencer, start, run, sent } = setup();
  sequencer.on = true;
  start();
  run(96);
  const count = (status) => sent.filter(({ data }) => data[0] === status).length;
  assert.ok(count(0x90) > 0);
  assert.equal(count(0x90), count(0x80));
});

test("sends early to make up for a slow connection", () => {
  const { sequencer, start, run, starts } = setup({ early: 20 });
  sequencer.on = true;
  start();
  run(96);
  assert.ok(Math.abs(starts()[8] - (8 * STEP - 20)) < 0.01);
});

test("joins in time while the box plays, and is silent when off or stopped", () => {
  const { sequencer, start, stop, run, starts } = setup();
  start();
  run(40);
  assert.equal(starts().length, 0);
  sequencer.on = true;
  sequencer.resync();
  run(24);
  assert.ok(Math.abs(starts()[0] - 7 * STEP) < 0.01);
  stop();
  const before = starts().length;
  run(48);
  assert.equal(starts().length, before);
});

test("is on the grid from the second step, whatever the tempo was before the box stopped", () => {
  const IN_MS = 11;
  const OUT_MS = 11;
  const RADIO_MS = 15; // Bluetooth delivers messages only at these intervals.
  for (const before of [null, 60, 120, 240]) {
    for (const bpm of [85, 120, 174]) {
      const { sent, sequencer, deliver } = setup({ early: IN_MS + OUT_MS });
      sequencer.on = true;
      const send = (data, time) => deliver(data, Math.ceil((time + IN_MS - RADIO_MS / 2) / RADIO_MS) * RADIO_MS);
      let time = 1000;
      const play = (tempo, ticks) => {
        const from = time;
        send([0xfa], time);
        for (let i = 0; i < ticks; i++) send([0xf8], (time = from + (i * 60000) / tempo / 24));
        send([0xfc], time);
        return from;
      };
      if (before) play(before, 96);
      sent.length = 0;
      time += 3000;
      const from = play(bpm, 96);
      const step = 60000 / bpm / 4;
      const heard = sent.filter(({ data }) => data[0] === 0x90).map(({ time: at }) => at + OUT_MS - from);
      heard.slice(1).forEach((at, i) => {
        const off = at - (i + 1) * step;
        // The second step is sent after only a few ticks, so a new tempo is still rough by then.
        const allowed = i === 0 ? 25 : 15;
        assert.ok(Math.abs(off) < allowed, `step ${i + 2} is ${off} ms off at ${bpm} BPM after ${before}`);
      });
    }
  }
});
