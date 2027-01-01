import assert from "node:assert/strict";
import { test } from "node:test";
import { livingBar } from "@connorjohnlind/midi";
import { readLink } from "../src/link.ts";
import { keep, opened, openLink, putBack } from "../src/opened.ts";
import { bpm, swing } from "../src/services.ts";
import { chords, chordsPlayer, undo } from "../src/tabs/chords/chords.ts";
import { living, setKnob as setDrumKnob } from "../src/tabs/drums/living/state.ts";
import { edit, melodics, soundsIn, takeBars } from "../src/tabs/melodics/melodics.ts";
import { drumsPlayer } from "../src/tabs/drums/drums.ts";
import { barsOf, lineFor } from "../src/tabs/drums/pattern.ts";

const DRUM_LINK = "#drums?bpm=122&swing=58&BD=1,5,9,13&CP=5:110,13:1";
const CHORD_LINK = "#chords?bpm=84&chord=C2,G3,C4,Eb4,G4&chord=Ab1,Ab3,C4,F%234,G4:8";

/** The velocities a line of the drums plays in the first bars. */
const heard = (line: number, bars = 2) =>
  Array.from({ length: bars }, (_, bar) => livingBar(living.get().beat, bar)[line]).flatMap((steps) =>
    steps.map((hit) => hit?.velocity ?? 0),
  );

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
    "chords?chord=C2,G3,C4,Eb4,G4:65",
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

test("every drum finds a line, and drums that share one keep the louder hit", () => {
  assert.deepEqual(["BD2", "CP", "CH", "RD", "HC", "Zap", "constructor"].map(lineFor), [0, 1, 2, 3, 4, 5, 5]);
  const { pattern } = drumsIn("#drums?SD=5:90&CP=5:110,13:20");
  assert.deepEqual([barsOf(pattern)[0][1][4], barsOf(pattern)[0][1][12]], [110, 20]);
});

test("a link plays as it is written, also over more bars or fewer steps", () => {
  openLink("#drums?BD=1,17,22:60&CH=3");
  assert.deepEqual(
    heard(0, 4).flatMap((velocity, step) => (velocity ? [[step, velocity]] : [])),
    [0, 32].flatMap((from) => [
      [from, 100],
      [from + 16, 100],
      [from + 21, 60],
    ]),
  );
  openLink("#drums?steps=12&BD=1");
  assert.deepEqual(
    heard(0, 3).flatMap((velocity, step) => (velocity ? [step] : [])),
    [0, 12, 24, 36],
  );
  putBack();
});

test("a drum link leaves your beat alone until you keep it", () => {
  setDrumKnob("echo", 0.9);
  bpm.set(100);
  const mine = heard(0, 8);

  openLink(DRUM_LINK);
  assert.equal(drumsPlayer.on, false);
  assert.equal(bpm.get(), 122);
  assert.notDeepEqual(heard(0, 8), mine);
  setDrumKnob("echo", 0.1);
  putBack();
  assert.equal(opened.get(), null);
  assert.deepEqual([heard(0, 8), bpm.get(), swing.get()], [mine, 100, 0]);
  assert.equal(living.get().knobs.echo, 0.9);

  openLink(DRUM_LINK);
  setDrumKnob("echo", 0.3);
  keep();
  openLink("#drums?BD=2");
  putBack();
  assert.ok(Math.abs(living.get().knobs.echo - 0.3) < 1e-9);
  assert.equal(bpm.get(), 122);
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
      living.get().beat.figure,
      melodics.state.get(),
      chords.get().loop,
      bpm.get(),
      swing.get(),
    ]);
  const leaps = (value: number) => edit("", [0], (melody) => ({ ...melody, leaps: value }));
  leaps(0.8);
  const before = now();
  takeBars.set(1);
  before[0] = 1;
  openLink(SONG_LINK);
  assert.equal(takeBars.get(), 4);
  assert.deepEqual(
    melodics.state.get().lines.map(({ muted }) => muted),
    [false, true, true, true],
  );
  // Every round plays as it is written.
  for (const round of [0, 4]) {
    assert.deepEqual(
      [0, 2].flatMap((bar) =>
        soundsIn(0, round + bar).map(({ step, note, length, velocity }) => [step % 64, note, length, velocity]),
      ),
      [
        [0, 33, 3, 110],
        [6, 40, 1, 100],
        [32, 43, 1, 100],
      ],
    );
  }
  leaps(0.1);
  putBack();
  assert.deepEqual(now(), before);

  openLink(SONG_LINK);
  leaps(0.4);
  keep();
  const kept = now();
  openLink("#song?BD=1&chord=C2,G3,C4,Eb4,G4&lineB=1:C4");
  putBack();
  assert.deepEqual(now(), kept);
  assert.equal(melodics.state.get().lines[0].melody.leaps, 0.4);
});
