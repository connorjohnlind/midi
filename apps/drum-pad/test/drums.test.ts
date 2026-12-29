import assert from "node:assert/strict";
import { test } from "node:test";
import { STEPS } from "@connorjohnlind/midi";
import { device, transport } from "../src/services.ts";
import { changeDrums, drums, drumsPlayer, drumsTake, noteOf, OWN_CHANNELS, takeBars } from "../src/tabs/drums/drums.ts";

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
  changeDrums({ macros: { ...drums.get().macros, density: 1, polymeter: 1, drop: 0.5 } });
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
