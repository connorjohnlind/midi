import assert from "node:assert/strict";
import { test } from "node:test";
import { Transport, type Play } from "../src/engine/transport.ts";

const TICK = 60000 / 120 / 24;
const STEP = TICK * 6;
const everyStep: Play = (_, { time, stepMs }, notes) =>
  notes.hit({ channel: 1, note: 60, velocity: 100, time }, stepMs / 2);

function setup({ early = 0, play = everyStep } = {}) {
  const sent: { data: number[]; time: number }[] = [];
  let now = 1000;
  let runOwn: (() => void) | null = null;
  const transport = new Transport((data, time) => sent.push({ data, time }), {
    now: () => now,
    every(run) {
      runOwn = run;
      return () => (runOwn = null);
    },
  });
  transport.early = early;
  const player = transport.add(play);
  // A box sends clock even while it is stopped.
  transport.receive("a", [0xf8], now);
  const deliver = (data: number[], at: number) => {
    now = at;
    transport.receive("a", data, at);
  };
  const count = (status: number) => sent.filter(({ data }) => data[0] === status).length;
  return {
    sent,
    transport,
    player,
    deliver,
    count,
    starts: () => sent.filter(({ data }) => data[0] === 0x90).map(({ time }) => time - 1000),
    start: () => deliver([0xfa], now),
    stop: () => deliver([0xfc], now),
    run(ticks: number) {
      for (let i = 0; i < ticks; i++) {
        deliver([0xf8], now);
        now += TICK;
      }
    },
    /** Lets time pass with no box connected. */
    wait(ms: number) {
      for (const end = now + ms; now < end; now += 5) runOwn?.();
    },
  };
}

test("plays every step once, on the box's grid", () => {
  const { player, start, run, starts } = setup();
  start();
  player.start();
  run(192);
  const steps = starts().map((time) => time / STEP);
  assert.ok(steps.length >= 32);
  steps.forEach((step, i) => assert.ok(Math.abs(step - i) < 0.01, `note ${i} is at step ${step}`));
});

test("every note is sent with its end", () => {
  const { player, start, run, count } = setup();
  player.start();
  start();
  run(96);
  assert.ok(count(0x90) > 0);
  assert.equal(count(0x90), count(0x80));
});

test("sends early to make up for a slow connection", () => {
  const { player, start, run, starts } = setup({ early: 20 });
  player.start();
  start();
  run(96);
  assert.ok(Math.abs(starts()[8] - (8 * STEP - 20)) < 0.01);
});

test("joins in time while the box plays, and is silent when off or stopped", () => {
  const { player, start, stop, run, starts } = setup();
  start();
  run(40);
  assert.equal(starts().length, 0);
  player.start();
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
      const { sent, player, deliver } = setup({ early: IN_MS + OUT_MS });
      player.start();
      const send = (data: number[], time: number) =>
        deliver(data, Math.ceil((time + IN_MS - RADIO_MS / 2) / RADIO_MS) * RADIO_MS);
      let time = 1000;
      const play = (tempo: number, ticks: number) => {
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

test("plays on its own tempo without a box, and hands over when one sends clock", () => {
  const { transport, player, deliver, wait, starts, count } = setup();
  wait(2000);
  transport.bpm = 150;
  player.start();
  wait(4000);
  const times = starts();
  assert.ok(times.length >= 39 && times.length <= 41);
  times.slice(1).forEach((time, i) => assert.ok(Math.abs(time - times[i] - 100) < 6, `gap ${time - times[i]}`));
  deliver([0xf8], 7100);
  const before = count(0x90);
  wait(1000);
  assert.equal(count(0x90), before, "waits for the box to play");
  deliver([0xfa], 8200);
  deliver([0xf8], 8200);
  assert.equal(count(0x90), before + 1);
});

test("a long note ends when it is due, and at once on stop", () => {
  const held: Play = (step, { time, tick }, notes) => {
    if (step % 16 === 0) notes.start({ channel: 1, note: 60, velocity: 100, time }, tick + 48);
  };
  const { player, start, stop, run, sent, count } = setup({ play: held });
  player.start();
  start();
  run(40);
  assert.equal(count(0x80), 0);
  run(20);
  assert.equal(count(0x80), 1);
  assert.ok(Math.abs(sent[1].time - sent[0].time - 8 * STEP) < 0.01);
  run(40);
  assert.equal(count(0x90), 2);
  stop();
  assert.equal(count(0x80), 2);
});

test("while the page is hidden, every note is sent with its end", () => {
  const held: Play = (_, { time }, notes) => void notes.start({ channel: 1, note: 60, velocity: 100, time });
  const { transport, player, start, run, count } = setup({ play: held });
  player.start();
  start();
  run(20);
  assert.equal(count(0x90) - count(0x80), 1);
  transport.setBackground(true);
  run(20);
  assert.equal(count(0x90), count(0x80));
});

test("says what the instruments follow", () => {
  const { transport, player, start, stop, run } = setup();
  assert.equal(transport.sync, "stopped");
  assert.equal(transport.heardTransport, false);
  player.start();
  start();
  run(30);
  assert.equal(transport.sync, "playing");
  assert.equal(transport.heardTransport, true);
  stop();
  run(4);
  assert.equal(transport.sync, "stopped");
  player.stop();
  player.start();
  assert.equal(transport.sync, "stopped", "waits for the box");
});

test("says so when a box sends play without a clock, or goes quiet", () => {
  let now = 1000;
  const transport = new Transport(() => true, { now: () => now, every: () => () => {} });
  const player = transport.add(everyStep);
  assert.equal(transport.sync, "own");
  player.start();
  assert.equal(transport.sync, "own");
  transport.receive("a", [0xfa], (now += 1000));
  assert.equal(transport.sync, "noClock");
  transport.receive("a", [0xf8], (now += TICK));
  assert.equal(transport.sync, "playing");
  now += 1000;
  transport.checkClock();
  assert.equal(transport.sync, "lost");
  player.stop();
  player.start();
  assert.equal(transport.sync, "own");
});

test("shows the box's tempo while it plays or is stopped, and none while the page sets its own", () => {
  const { transport, player, start, stop, run, wait } = setup();
  assert.equal(transport.boxBpm, null, "one tick is no tempo");
  run(24);
  assert.equal(transport.boxBpm, 120);
  start();
  assert.equal(transport.boxBpm, 120, "stays while the tempo is measured again");
  run(30);
  stop();
  run(4);
  assert.equal(transport.boxBpm, 120);
  wait(1000);
  assert.equal(transport.boxBpm, null);
  player.start();
  wait(1000);
  assert.equal(transport.boxBpm, null);
});
