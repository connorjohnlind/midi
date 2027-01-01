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
  const sent: string[] = [];
  const outputs = names.map((name) => ({ id: name, name }));
  device.connect({
    outputs: () => outputs,
    inputs: () => [],
    onPortsChanged() {},
    send: (id: string, data: number[]) => sent.push(`${id} ${data}`),
  } as unknown as MidiPort);
  return Object.assign(device, { sent });
}

test("every device starts at 0, and keeps what you set for it", () => {
  const device = open({}, "WIDI Core", "Digitone II");
  assert.equal(device.early("drums"), 0);
  device.setEarly("drums", 22);
  device.choose("drums", "Digitone II");
  assert.equal(device.early("drums"), 0);
  device.choose("drums", "WIDI Core");
  assert.equal(device.early("drums"), 22);
});

test("a browser used before keeps the timing it had", () => {
  const before = { tab: "chords", trimByDevice: { "WIDI Core": -4, "H4MIDI-WC": 3 } };
  const device = open(before, "WIDI Core", "H4MIDI-WC", "Other");
  assert.equal(device.early("drums"), 18);
  device.choose("drums", "H4MIDI-WC");
  assert.equal(device.early("drums"), 3);
  device.choose("drums", "Other");
  assert.equal(device.early("drums"), 22);
  assert.equal(open({ timingByDevice: { "WIDI Core": { delay: 20, trim: 5 } } }, "WIDI Core").early("drums"), 25);
  assert.equal(open({ ...before, earlyByDevice: {} }, "WIDI Core").early("drums"), 0, "it is only carried over once");
});

test("each tab sends to its own box, and a browser used before keeps the one it had", () => {
  const device = open({ output: "Digitakt II", earlyByDevice: {} }, "Digitakt II", "Digitone II");
  device.choose("bass", "Digitone II");
  device.sendFrom("drums")([0x90, 0, 100]);
  device.sendFrom("bass")([0x9a, 36, 100]);
  assert.deepEqual(device.sent, ["Digitakt II 144,0,100", "Digitone II 154,36,100"]);
  device.setEarly("bass", 12);
  assert.equal(device.early("bass"), 12);
  assert.equal(device.early("drums"), 0);
});

test("with Auto on, a tab plays everything on the Auto Channel of its box", () => {
  const device = open({ earlyByDevice: {} }, "Digitone II");
  let ended = 0;
  device.onLeave(() => ended++);
  device.setAuto("bass", true);
  assert.equal(ended, 1, "what rings on the old channel ends first");
  device.setAutoOf("bass", 5);
  device.sendFrom("bass")([0x9a, 36, 100]);
  device.sendFrom("chords")([0x93, 60, 100]);
  assert.deepEqual(device.sent, ["Digitone II 148,36,100", "Digitone II 147,60,100"]);
});
