import assert from "node:assert/strict";
import { test } from "node:test";
import { readLink } from "../src/link.ts";
import { keep, opened, openLink, putBack } from "../src/opened.ts";
import { bpm, swing } from "../src/services.ts";
import { chords, chordsPlayer, undo } from "../src/tabs/chords/chords.ts";
import { setMacro } from "../src/tabs/drums/controls.ts";
import { melodics, startRow, takeBars } from "../src/tabs/melodics/melodics.ts";
import { setKnob } from "../src/tabs/melodics/controls.ts";
import { changeDrums, drums, drumsPlayer, padOf } from "../src/tabs/drums/drums.ts";
import { drumFor, rowVelocityAt } from "../src/tabs/drums/pattern.ts";

const PLAIN = { drop: 0, accent: 0.5 };
const DRUM_LINK = "#drums?bpm=122&swing=58&BD=1,5,9,13&CP=5:110,13:1";
const CHORD_LINK = "#chords?bpm=84&chord=C2,G3,C4,Eb4,G4&chord=Ab1,Ab3,C4,F%234,G4:8";

function drumsIn(hash: string) {
  const link = readLink(hash);
  assert(link && "drums" in link && link.drums, JSON.stringify(link));
  return { ...link, pattern: link.drums };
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
  assert(link && "chords" in link && link.chords);
  assert.deepEqual(
    link.chords.map(({ notes, length }) => [notes, length]),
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
    "drums?chord=C2,G3,C4,Eb4,G4",
    "drums?lineA=1:C2",
    "chords?chord=C2,G3,C4,Eb4,G4&lineA=1:C2",
    "song?",
    "song?bpm=88",
    "song?section=verse&BD=1",
    "song?steps=16&lineA=1:C2",
    "song?lineSteps=16&BD=1",
    "song?lineA=",
    "song?lineA=1",
    "song?lineA=1:H2",
    "song?lineA=1:G#9",
    "song?lineA=129:C2",
    "song?lineA=1:C2:0",
    "song?lineA=1:C2:1:128",
    "song?lineA=1:C2:1:1:1",
    "song?lineA=1:C2,1:E2",
    "song?lineSteps=8&lineA=9:C2",
    "song?lineA=1:C2&lineA=2:C2",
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

const SONG_LINK =
  "#song?bpm=88&swing=58&steps=32&BD=1,17&chord=A2,A3,C4,E4,G4&chord=F2,F3,A3,C4,E4&lineA=7:E2,1:A1:3:110,33:G2";

test("reads every part of a song", () => {
  const link = readLink(SONG_LINK);
  assert(link && !("problem" in link));
  assert.deepEqual([link.bpm, link.drums?.length, link.chords?.length], [88, 1, 2]);
  assert.deepEqual(link.melodics, [
    {
      steps: 64,
      notes: [
        { step: 0, note: 33, length: 3, velocity: 110 },
        { step: 6, note: 40, length: 1, velocity: 100 },
        { step: 32, note: 43, length: 1, velocity: 100 },
      ],
    },
    null,
  ]);
  const only = readLink("#song?lineSteps=48&lineB=1:C4");
  assert(only && "melodics" in only);
  assert.deepEqual([only.melodics?.[1]?.steps, only.drums, only.chords], [48, undefined, undefined]);
});

test("a song leaves every part alone until you keep it, and Keep saves them all", () => {
  const now = () =>
    structuredClone([
      takeBars.get(),
      drums.get().pattern,
      melodics.state.get(),
      chords.get().loop,
      bpm.get(),
      swing.get(),
    ]);
  setKnob(0, "density", 0.8);
  const before = now();
  takeBars.set(1);
  before[0] = 1;
  openLink(SONG_LINK);
  assert.equal(takeBars.get(), 4);
  assert.deepEqual(
    melodics.state.get().lines.map(({ muted, written }) => [muted, Boolean(written)]),
    [
      [false, true],
      [true, false],
    ],
  );
  setKnob(0, "density", 0.1);
  assert.equal(melodics.state.get().lines[0].knobs.density, 0.5);
  setKnob(0, "drop", 0.4);
  putBack();
  assert.deepEqual(now(), before);

  openLink(SONG_LINK);
  setKnob(0, "drop", 0.4);
  keep();
  const kept = now();
  openLink("#song?BD=1&chord=C2,G3,C4,Eb4,G4&lineB=1:C4");
  putBack();
  assert.deepEqual(now(), kept);
  assert.equal(melodics.state.get().lines[0].knobs.drop, 0.4);
  startRow(0);
  assert.equal(melodics.state.get().lines[0].written, null);
});
