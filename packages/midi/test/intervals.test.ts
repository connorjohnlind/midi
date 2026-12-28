import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDegreeByPitchClass,
  getChordRootPitchClass,
  noteToMidi,
  parseNotePitchClass,
} from "../src/engine/intervals.ts";

test("names of notes become MIDI numbers", () => {
  assert.deepEqual(["C4", "C#4", "Db4", "B3", "Cb4", "A0", "C-1"].map(noteToMidi), [60, 61, 61, 59, 59, 21, 0]);
});

test("a chord's root comes from its name, then its lowest note", () => {
  assert.equal(getChordRootPitchClass({ label: "F#m7", notes: ["A2"] }), 6);
  assert.equal(getChordRootPitchClass({ label: "?", notes: ["A2"] }), 9);
  assert.equal(parseNotePitchClass("B♭"), 10);
});

test("a second reads as a ninth once the chord has a third", () => {
  assert.equal(buildDegreeByPitchClass(0, false, false, true)[2], "9");
  assert.equal(buildDegreeByPitchClass(0, false, false, false)[2], "2");
});
