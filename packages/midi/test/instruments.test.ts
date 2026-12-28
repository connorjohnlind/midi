import assert from "node:assert/strict";
import { test } from "node:test";
import type { DrumPage, DrumRow } from "../src/ui/Drums/types.ts";
import { buildPagePlayback } from "../src/ui/Drums/utils/index.ts";
import { getMidiFrame } from "../src/ui/Piano/midiFrame.ts";
import type { MidiNote } from "../src/ui/types.ts";

const row = (instrument: string, steps: DrumRow["steps"]): DrumRow => ({
  rowKey: instrument,
  instrument,
  steps,
  variationIndex: 0,
  variationCount: 1,
});
const page: DrumPage = { steps: {} };

test("a drum page becomes timed hits", () => {
  const rows = [row("BD", [{ step: 1 }, { step: 5, velocity: "accent" }]), row("SD", [{ step: 5, flam: true }])];
  const { hits, duration } = buildPagePlayback(page, rows, 0, 120, () => false);
  assert.equal(duration, 2);
  assert.deepEqual(
    hits.map(({ instrument, time, velocity }) => [instrument, time, velocity]),
    [
      ["BD", 0, "normal"],
      ["BD", 0.5, "accent"],
      ["SD", 0.5, "normal"],
      ["SD", 0.525, "soft"],
    ],
  );
});

test("hits the player can't play are not audible", () => {
  const { hits } = buildPagePlayback(
    page,
    [row("BD", [{ step: 1 }]), row("FX", [{ step: 1 }])],
    0,
    120,
    () => false,
    (name) => name === "BD",
  );
  assert.deepEqual(
    hits.map(({ audible }) => audible),
    [true, false],
  );
});

test("the keys show the notes sounding now, and accent a melody note the chord also has", () => {
  const note = (pitch: string, role: MidiNote["role"]): MidiNote => ({ pitch, role, time: 1, duration: 1 });
  const notes = [note("C3", "bass"), note("E4", "chord"), note("E4", "melody")];
  const at = (time: number) =>
    getMidiFrame({ notes, time, playing: true, hasPills: true, shownParts: ["chord", "melody"] });
  assert.deepEqual([...at(1.5).active], ["E4"]);
  assert.deepEqual([...at(1.5).accent], ["E4"]);
  assert.deepEqual([...at(1.5).sounding], ["C3", "E4"]);
  assert.equal(at(2).active.size, 0);
});
