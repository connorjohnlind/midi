import assert from "node:assert/strict";
import { test } from "node:test";
import { readLink } from "../src/link.ts";
import { keep, opened, openLink, putBack } from "../src/opened.ts";
import { bpm, swing } from "../src/services.ts";
import { chords, chordsPlayer, undo } from "../src/tabs/chords/chords.ts";
import { setMacro } from "../src/tabs/drums/controls.ts";
import { changeDrums, drums, drumsPlayer, padOf } from "../src/tabs/drums/drums.ts";
import { drumFor, rowVelocityAt } from "../src/tabs/drums/pattern.ts";

const PLAIN = { drop: 0, accent: 0.5 };
const DRUM_LINK = "#drums?bpm=122&swing=58&BD=1,5,9,13&CP=5:110,13:1";
const CHORD_LINK = "#chords?bpm=84&chord=C2,G3,C4,Eb4,G4&chord=Ab1,Ab3,C4,F%234,G4:8";

function drumsIn(hash: string) {
  const link = readLink(hash);
  assert(link && "pattern" in link, JSON.stringify(link));
  return link;
}

test("reads a drum pattern exactly", () => {
  const { bpm, swing, pattern } = drumsIn(DRUM_LINK);
  assert.equal(bpm, 122);
  assert(Math.abs(swing - 0.48) < 1e-9);
  assert.deepEqual(pattern[0].velocities, [100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0]);
  assert.deepEqual([pattern[1].velocities[4], pattern[1].velocities[12]], [110, 1]);
  for (let step = 0; step < 32; step++) {
    assert.equal(rowVelocityAt(pattern[1], 1, step, PLAIN), pattern[1].velocities[step % 16]);
  }
});

test("is as long as it says, or as many bars as it needs", () => {
  assert.equal(drumsIn("#drums?BD=1,17").pattern[0].velocities.length, 32);
  assert.equal(drumsIn("#drums?steps=12&BD=1").pattern[0].velocities.length, 12);
});

test("reads a chord loop exactly", () => {
  const link = readLink(CHORD_LINK);
  assert(link && "loop" in link);
  assert.deepEqual(
    link.loop.map(({ notes, length }) => [notes, length]),
    [
      [[36, 55, 60, 63, 67], 16],
      [[32, 56, 60, 66, 67], 8],
    ],
  );
});

test("refuses anything it can't play as written", () => {
  for (const query of [
    "drums?",
    "drums?bpm=122",
    "drums?bpm=20&BD=1",
    "drums?bpm=1e2&BD=1",
    "drums?swing=90&BD=1",
    "drums?BD=",
    "drums?BD=0",
    "drums?BD=65",
    "drums?BD=1,,2",
    "drums?BD=1,1",
    "drums?BD=1:0",
    "drums?BD=1:128",
    "drums?BD=1:9:9",
    "drums?steps=16&BD=17",
    "drums?BD=1&BD=2",
    "drums?<b>=1",
    "drums?tempo=1",
    `drums?${Array.from({ length: 17 }, (_, i) => `${String.fromCharCode(65 + i)}=1`).join("&")}`,
    `drums?BD=${"1,".repeat(9000)}`,
    "chords?",
    "chords?chord=C2,G3,C4,Eb4",
    "chords?chord=C2,G3,C4,Eb4,H4",
    "chords?chord=C2,C4,G3,Eb4,G4",
    "chords?chord=C0,G3,C4,Eb4,G4",
    "chords?chord=C2,G3,C4,Eb4,G4:5",
    "chords?BD=1",
    `chords?${Array(9).fill("chord=C2,G3,C4,Eb4,G4").join("&")}`,
  ]) {
    const link = readLink(`#${query}`);
    assert(link && "problem" in link, query.slice(0, 60));
  }
  assert.equal(readLink(""), null);
  assert.equal(readLink("#else"), null);
});

test("knows a numbered drum, and takes one it doesn't know", () => {
  assert.deepEqual(drumFor("CP2"), { label: "Clap 2", pad: drumFor("CP").pad });
  assert.deepEqual(drumFor("Zap"), { label: "Zap", pad: 0 });
  assert.equal(drumFor("constructor").label, "constructor");
});

test("Accent evens hits out or sets them apart, and Drop skips them", () => {
  const row = { name: "CH", velocities: [120, 40], muted: false };
  const at = (accent: number) => [0, 1].map((step) => rowVelocityAt(row, 0, step, { drop: 0, accent }));
  assert.deepEqual(at(0), [100, 100]);
  assert.deepEqual(at(1), [127, 1]);
  const heard = (from: number) =>
    Array.from({ length: 200 }, (_, i) => rowVelocityAt(row, 0, i * 2 + from, { drop: 0.9, accent: 0.5 })).filter(
      Boolean,
    );
  assert(heard(0).length > heard(1).length && heard(0).length < 200);
});

test("a drum link leaves your pattern alone until you keep it", () => {
  setMacro("density", 0.9);
  bpm.set(100);
  const { seed } = drums.get();

  openLink(DRUM_LINK);
  assert.equal(drumsPlayer.on, false);
  assert.equal(bpm.get(), 122);
  setMacro("density", 0.1);
  setMacro("drop", 0.3);
  changeDrums({ pads: { BD: 3 } });
  putBack();
  assert.equal(opened.get(), null);
  assert.deepEqual([drums.get().pattern, drums.get().seed, drums.get().macros.density], [null, seed, 0.9]);
  assert.deepEqual([drums.get().macros.drop, bpm.get(), swing.get()], [0, 100, 0]);
  assert.equal(padOf("BD"), 3);

  openLink(DRUM_LINK);
  setMacro("drop", 0.3);
  keep();
  openLink("#drums?BD=2");
  putBack();
  assert.deepEqual([drums.get().pattern?.length, drums.get().macros.drop, bpm.get()], [2, 0.3, 122]);
});

test("a chord link leaves your loop alone until you keep it", () => {
  const { loop } = chords.get();
  openLink(CHORD_LINK);
  assert.equal(chordsPlayer.on, false);
  assert.equal(chords.get().loop.length, 2);
  openLink("#chords?chord=C2");
  assert("problem" in opened.get()!);
  assert.deepEqual(chords.get().loop, loop);

  openLink(CHORD_LINK);
  keep();
  assert.equal(chords.get().loop.length, 2);
  undo();
  assert.deepEqual(chords.get().loop, loop);
});
