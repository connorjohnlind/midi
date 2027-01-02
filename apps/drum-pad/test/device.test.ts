import assert from "node:assert/strict";
import { test } from "node:test";
import type { MidiDevice, MidiPort } from "@connorjohnlind/midi";
import { createDevice } from "../src/device.ts";
import { saved, type Settings } from "../src/settings.ts";
import { SOUND } from "../src/sound/sound.ts";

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
  device.setAuto("drums", false);
  device.setAuto("bass", false);
  device.sendFrom("drums")([0x90, 0, 100]);
  device.sendFrom("bass")([0x9a, 36, 100]);
  assert.deepEqual(device.sent, ["Digitakt II 144,0,100", "Digitone II 154,36,100"]);
  device.setEarly("bass", 12);
  assert.equal(device.early("bass"), 12);
  assert.equal(device.early("drums"), 0);
});

test("every tab starts on the Auto Channel that is set for it, and can have channels of its own", () => {
  const device = open({ earlyByDevice: {} }, "Digitone II");
  for (const name of ["drums", "bass", "chords", "melodics"] as const) assert.ok(device.isAuto(name));
  let ended = 0;
  device.onLeave(() => ended++);
  device.setAutoOf("bass", 5);
  assert.equal(ended, 1, "what rings on the old channel ends first");
  device.setAutoOf("drums", 7);
  device.setAuto("chords", false);
  device.sendFrom("bass")([0x9a, 36, 100]);
  device.sendFrom("drums")([0x90, 3, 100]);
  device.sendFrom("chords")([0x93, 60, 100]);
  assert.deepEqual(device.sent, ["Digitone II 148,36,100", "Digitone II 150,3,100", "Digitone II 147,60,100"]);
});

test("a browser that gave each track or voice a channel keeps them", () => {
  const device = open({ notes: "-1", chords: { split: true } } as unknown as Settings, "Digitone II");
  assert.deepEqual([device.isAuto("drums"), device.isAuto("chords"), device.isAuto("bass")], [false, false, true]);
});

test("the page's own sounds play while no box is connected, and a box takes over unless you chose them", () => {
  const played: string[] = [];
  const boxes: MidiDevice[] = [{ id: "e16", name: "OXI E16" }];
  let onPortsChanged = () => {};
  const openPage = (settings: Settings) => {
    for (const key of Object.keys(saved)) delete saved[key as keyof Settings];
    Object.assign(saved, settings);
    return createDevice((tab, data) => Boolean(played.push(`${tab} ${data}`)));
  };
  const port = {
    outputs: () => [...boxes],
    inputs: () => [],
    onPortsChanged: (handler: () => void) => (onPortsChanged = handler),
    send: () => true,
  } as unknown as MidiPort;

  const device = openPage({ trimByDevice: { "WIDI Core": 3 } });
  assert.ok(device.isOnSound("drums"), "before MIDI is open");
  device.connect(port);
  assert.ok(device.isOnSound("drums"), "a controller is not a box");
  device.sendFrom("bass")([0x92, 36, 100]);
  assert.deepEqual(played, ["bass 146,36,100"], "on its own channel, whatever Auto says");
  assert.equal(device.early("bass"), 0);

  device.choose("bass", SOUND.id);
  boxes.push({ id: "dt", name: "Digitakt II" });
  onPortsChanged();
  assert.deepEqual([device.isOnSound("drums"), device.isOnSound("bass")], [false, true]);
  const again = openPage({ ...saved });
  again.connect(port);
  assert.deepEqual([again.isOnSound("drums"), again.isOnSound("bass")], [false, true], "it is remembered");
  boxes.pop();
  onPortsChanged();
  assert.ok(again.isOnSound("drums"), "the box is gone");
});

test("the synth that Windows always lists is not a box, but you can choose it", () => {
  const windows = "Microsoft GS Wavetable Synth";
  assert.ok(open({}, windows, "OXI E16").isOnSound("drums"));
  assert.equal(open({}, windows, "H4MIDI-WC").state.get().picks.drums.name, "H4MIDI-WC");
  const device = open({}, windows);
  device.choose("drums", windows);
  assert.equal(device.isOnSound("drums"), false);
});
