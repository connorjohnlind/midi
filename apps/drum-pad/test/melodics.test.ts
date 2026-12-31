import assert from "node:assert/strict";
import { test } from "node:test";
import { type KnobId, stepsIn } from "@connorjohnlind/midi";
import { controls } from "../src/services.ts";
import { setKnob } from "../src/tabs/melodics/controls.ts";
import { melodics, startRow } from "../src/tabs/melodics/melodics.ts";
import {
  addNote,
  choose,
  chosen,
  clearNotes,
  goBack,
  hold,
  keyboardChannel,
  openLine,
  removeNote,
  slotNow,
  toggleRest,
  turnLength,
  turnNote,
  writeKey,
} from "../src/tabs/melodics/phrase.ts";

const names = (count: number) => Array.from({ length: count }, (_, i) => slotNow(0, i).name);

test("turning a note knob first copies the row, then changes only that note", () => {
  startRow(0);
  assert.equal(melodics.slotsOf(0), null);
  turnNote(0, 1, 0);
  const copied = names(16);
  assert.equal(melodics.sourceOf(0), "phrase");
  assert.ok(stepsIn(melodics.slotsOf(0)!) >= 16);
  turnNote(0, 2, 1);
  assert.deepEqual(
    names(16).filter((_, i) => i !== 2),
    copied.filter((_, i) => i !== 2),
  );
  assert.equal(chosen.get()[0], 2);
});

test("keys write one note after another, and a held knob takes the key without moving on", () => {
  clearNotes(0);
  for (const note of [48, 51, 55]) writeKey(0, note);
  assert.deepEqual(names(4), ["C3", "E♭3", "G3", "empty"]);
  assert.equal(chosen.get()[0], 3);
  hold(0);
  writeKey(0, 49);
  hold(null);
  assert.deepEqual([names(4), chosen.get()[0]], [["D♭3", "E♭3", "G3", "empty"], 3]);
});

test("one turn of many steps is undone at once, and every other change by itself", () => {
  const before = names(4);
  for (let i = 0; i < 5; i++) turnNote(0, 1, 1);
  turnLength(0, 1, 3);
  assert.equal(slotNow(0, 1).length, 5);
  goBack(0);
  assert.equal(slotNow(0, 1).length, 2);
  goBack(0);
  assert.deepEqual(names(4), before);
  toggleRest(0, 1);
  assert.equal(slotNow(0, 1).name, "rest");
  toggleRest(0, 1);
  assert.deepEqual(names(4), before);
  choose(0, 0);
  addNote(0);
  assert.deepEqual([names(4), chosen.get()[0]], [["D♭3", "D♭3", "E♭3", "G3"], 1]);
  removeNote(0);
  assert.deepEqual(names(4), before);
});

test("only the knobs that work on your notes change, and New row brings the row back", () => {
  const knob = (id: KnobId) => melodics.state.get().lines[0].knobs[id];
  const density = knob("density");
  setKnob(0, "density", 0.9);
  setKnob(0, "gate", 0.9);
  assert.deepEqual([knob("density"), knob("gate")], [density, 0.9]);
  startRow(0);
  assert.equal(melodics.sourceOf(0), "row");
  assert.deepEqual(names(1), ["D♭3"]);
});

test("a MIDI keyboard writes only while the notes are open, on its channel, and never takes an E16's presses", () => {
  const send = (...data: number[]) => controls.some((take) => take("keys", new Uint8Array(data)));
  clearNotes(0);
  melodics.usePhrase(0, true);
  keyboardChannel.set(1);
  openLine.set(null);
  assert.equal(send(0x90, 48, 100), false);
  openLine.set(0);
  assert.equal(send(0x90, 72, 100), true);
  assert.equal(send(0x90, 72, 0), false);
  assert.equal(send(0x91, 50, 100), false);
  assert.equal(send(0x90, 16, 100), false);
  assert.deepEqual(names(2), ["C4", "empty"]);
});
