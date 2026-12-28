import assert from "node:assert/strict";
import { test } from "node:test";
import { usualDelay } from "../src/midi/timing.ts";

test("the usual delay puts both measured readings on the grid", () => {
  for (const [reading, bpm] of [
    [1 / 192, 60],
    [1 / 128, 85],
  ]) {
    const barMs = 240000 / bpm;
    // The box shows micro timing in steps of 1/384 of a bar.
    assert.ok(Math.abs(reading * barMs - usualDelay("WIDI Core")) < barMs / 384 / 2);
  }
});

test("a box or an H4MIDI on a cable isn't corrected", () => {
  assert.equal(usualDelay("Elektron Digitakt II"), 0);
  assert.equal(usualDelay("H4MIDI-WC Port 1"), 0);
  assert.ok(usualDelay("Unnamed device") > 0);
});
