import assert from "node:assert/strict";
import { test } from "node:test";
import { createTake } from "../src/engine/take.ts";
import { tickOf } from "../src/engine/rhythm.ts";
import { type Play, Transport } from "../src/engine/transport.ts";

const TICK = 60000 / 120 / 24;

/** Holds one note through every four steps, for longer than it should. */
const held: Play = (step, { time, tick }, notes) => {
  if (step % 4 === 0) notes.start({ channel: 4, note: 60, velocity: 100, time }, tick + 1000);
};

function setup() {
  const sent: { on: boolean; step: number }[] = [];
  let now = 1000;
  const transport = new Transport(
    ([status], time) => sent.push({ on: status >> 4 === 9, step: (time - 1000) / TICK / 6 }),
    { now: () => now, every: () => () => {} },
  );
  const take = createTake(transport, { length: () => 16, begin: () => held });
  transport.receive("a", [0xf8], now);
  transport.receive("a", [0xfa], now);
  return {
    take,
    transport,
    run(steps: number) {
      for (let i = 0; i < steps * 6; i++, now += TICK) transport.receive("a", [0xf8], now);
    },
    ons: () => sent.filter(({ on }) => on).map(({ step }) => step),
    offs: () => sent.filter(({ on }) => !on).map(({ step }) => step),
    restart: () => transport.receive("a", [0xfa], now),
  };
}

test("waits for the top of the loop, plays one cycle and stops itself", () => {
  const { take, run, ons, offs } = setup();
  run(5);
  take.arm();
  run(8);
  assert.equal(take.state.get().phase, "armed");
  assert.deepEqual(ons(), []);
  run(10);
  assert.equal(take.state.get().phase, "recording");
  run(40);
  assert.equal(take.state.get().phase, "done");
  assert.equal(take.isOn(), false);
  assert.deepEqual(ons().map(Math.round), [16, 20, 24, 28]);
  assert.ok(
    ons().every((step) => step >= Math.round(step)),
    "never early",
  );
  assert.equal(offs().length, 4);
  assert.ok(Math.max(...offs()) < 32, "nothing spills into the next cycle");
  take.arm();
  run(48);
  assert.equal(ons().length, 8);
});

test("starts over when the box restarts during a take", () => {
  const { take, run, ons, restart } = setup();
  take.arm();
  run(6);
  assert.equal(take.state.get().phase, "recording");
  restart();
  run(20);
  assert.equal(take.state.get().phase, "done");
  assert.equal(ons().length, 2 + 4);
});

test("a take can be called off", () => {
  const { take, run, ons } = setup();
  take.arm();
  run(2);
  take.cancel();
  run(20);
  assert.equal(take.state.get().phase, "idle");
  assert.equal(ons().length, 1);
});

test("doesn't record while the page is hidden", () => {
  const { take, transport, run, ons } = setup();
  transport.setBackground(true);
  take.arm();
  run(20);
  assert.equal(take.state.get().phase, "armed");
  assert.deepEqual(ons(), []);
});

test("takes over from a player at the top of the loop", () => {
  let now = 1000;
  const sent: { on: boolean; channel: number; step: number }[] = [];
  const transport = new Transport(
    ([status], time) =>
      sent.push({ on: status >> 4 === 9, channel: (status & 15) + 1, step: Math.round((time - 1000) / TICK / 6) }),
    { now: () => now, every: () => () => {} },
  );
  const take = createTake(transport, {
    length: () => 16,
    begin: () => {
      player.stop();
      return held;
    },
  });
  const player = transport.add((step, { time, tick }, notes) => {
    if (step % 4 === 0) notes.start({ channel: 5, note: 60, velocity: 100, time }, tick + 24);
  });
  transport.receive("a", [0xf8], now);
  transport.receive("a", [0xfa], now);
  player.start();
  const run = (steps: number) => {
    for (let i = 0; i < steps * 6; i++, now += TICK) transport.receive("a", [0xf8], now);
  };
  run(6);
  take.arm();
  run(40);
  const steps = (channel: number) => sent.filter((each) => each.on && each.channel === channel).map(({ step }) => step);
  assert.deepEqual(steps(5), [0, 4, 8, 12]);
  assert.deepEqual(steps(4), [16, 20, 24, 28]);
  assert.equal(sent.filter(({ on }) => on).length, sent.filter(({ on }) => !on).length);
});

test("a take keeps the swing, and no note leaves before its step", () => {
  // The box's ticks are exact, and each reaches the page 1 to 4 ms later.
  const delays = [3, 1, 4, 2, 1, 3, 2, 4];
  for (const swing of [0, 1]) {
    let now = 0;
    const times: number[] = [];
    const transport = new Transport(([status], time) => status >> 4 === 9 && times.push(Math.max(now, time)), {
      now: () => now,
      every: () => () => {},
    });
    transport.swing = swing;
    const take = createTake(transport, {
      length: () => 16,
      begin: () => (step, at, notes) => {
        notes.start({ channel: 1, note: 60, velocity: 100, time: at.time }, at.tick + 1);
      },
    });
    for (let tick = -24; tick < 200; tick++) {
      now = 1000 + tick * TICK + delays[(tick + 24) % delays.length];
      if (tick === 0) transport.receive("a", [0xfa], now);
      transport.receive("a", [0xf8], now);
      if (tick === -10) take.arm();
    }
    assert.equal(times.length, 16);
    times.forEach((time, step) => {
      const late = time - (1000 + tickOf(step, swing) * TICK);
      assert.ok(late > 0 && late < 5, `step ${step} is ${late} ms late`);
    });
  }
});
