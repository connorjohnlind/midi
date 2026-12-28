import assert from "node:assert/strict";
import { test } from "node:test";
import type { MidiPort } from "@connorjohnlind/midi";
import { createDevice } from "../src/device.ts";
import { saved, type Settings } from "../src/settings.ts";

/** Opens the page in a browser that has these settings, with these boxes connected. */
function open(settings: Settings, ...names: string[]) {
  for (const key of Object.keys(saved)) delete saved[key as keyof Settings];
  Object.assign(saved, settings);
  const device = createDevice();
  const outputs = names.map((name) => ({ id: name, name }));
  device.connect({ outputs: () => outputs, inputs: () => [], onPortsChanged() {} } as unknown as MidiPort);
  return device;
}

test("every device starts at 0, and keeps what you set for it", () => {
  const device = open({}, "WIDI Core", "Digitone II");
  assert.equal(device.early(), 0);
  device.setEarly(22);
  device.choose("Digitone II");
  assert.equal(device.early(), 0);
  device.choose("WIDI Core");
  assert.equal(device.early(), 22);
});

test("a browser used before keeps the timing it had", () => {
  const before = { tab: "chords", trimByDevice: { "WIDI Core": -4, "H4MIDI-WC": 3 } };
  const device = open(before, "WIDI Core", "H4MIDI-WC", "Other");
  assert.equal(device.early(), 18);
  device.choose("H4MIDI-WC");
  assert.equal(device.early(), 3);
  device.choose("Other");
  assert.equal(device.early(), 22);
  assert.equal(open({ timingByDevice: { "WIDI Core": { delay: 20, trim: 5 } } }, "WIDI Core").early(), 25);
  assert.equal(open({ ...before, earlyByDevice: {} }, "WIDI Core").early(), 0, "it is only carried over once");
});
