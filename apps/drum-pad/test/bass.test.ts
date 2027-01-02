import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { BASS_LANES, FIGURE_START, scaleOf } from "@connorjohnlind/midi";
import { harmony } from "../src/services.ts";
import {
  bass,
  dropIdea,
  groundNow,
  keepIdea,
  meetings,
  moveToChord,
  redraw,
  setBass,
  setFollows,
  setGroundNote,
  soundsIn,
  takeBasses,
  tryIdea,
  trying,
  undo,
} from "../src/tabs/bass/bass.ts";
import { throwDice } from "../src/tabs/bass/controls.ts";
import { tapStep } from "../src/tabs/bass/hand.ts";
import { ideasFor } from "../src/tabs/bass/ideas.ts";
import { chords, changeLoop } from "../src/tabs/chords/chords.ts";
import { bassesUnder, ideasOver, ideasOverAll } from "../src/tabs/chords/over.ts";

const pins = [false, false, false, false, false];
// Cm7 and A♭maj7, a bar each.
const LOOP = [
  { notes: [36, 58, 60, 63, 67], length: 16, pins },
  { notes: [32, 56, 60, 63, 67], length: 16, pins },
];
const ground = (...notes: number[]) => notes.map((note) => ({ note, length: 16 }));

test("starts without notes, until one is put in or the dice are thrown", () => {
  setBass({ figure: { ...FIGURE_START, hits: 0 }, isWritten: false });
  const count = () => [0, 1].flatMap((bar) => soundsIn(bar)).length;
  assert.equal(count(), 0);
  for (const lane of BASS_LANES.filter((each) => each !== "kick")) {
    const { list } = ideasFor(bass.get(), lane);
    list.find(6);
    assert.equal(list.found.length, 6, `${lane} has ideas to start from`);
  }
  tapStep(4);
  assert.equal(count(), 2, "only the one put in, in every bar");
  undo();
  assert.equal(count(), 0);
  throwDice();
  assert.ok(count() > 4);
});

beforeEach(() => {
  harmony.key.set({ ...harmony.key.get(), root: 0, mode: "minor" });
  changeLoop(LOOP);
  setBass({ ground: ground(36, 36), follows: false, selected: 0, isWritten: true });
});

test("a bass note is an inversion when its chord has it, and a stray when it doesn’t", () => {
  const [home, inverted] = meetings(ground(36, 36));
  assert.ok(home.chords[0].isIn);
  assert.ok(inverted.chords[0].isIn);
  assert.match(inverted.chords[0].name, /\/C$/);
  const [stray] = meetings(ground(37, 36));
  assert.equal(stray.chords[0].isIn, false);
});

test("another chord leaves the bass’s own notes alone", () => {
  setBass({ ground: ground(37, 41) });
  changeLoop(LOOP.toReversed());
  assert.deepEqual(groundNow(), ground(37, 41));
});

test("a stray moves to the nearest note of its chord only when asked, and undo brings it back", () => {
  setBass({ ground: ground(37, 36) });
  moveToChord(0);
  assert.equal(groundNow()[0].note, 36);
  undo();
  assert.equal(groundNow()[0].note, 37);
});

test("a bass that follows goes along with the chords, and its own notes wait", () => {
  const own = ground(41, 43);
  setBass({ ground: own });
  setFollows(true);
  const names = () => groundNow().map(({ note }) => note % 12);
  assert.deepEqual(names(), [0, 8]);
  changeLoop(LOOP.toReversed());
  assert.deepEqual(names(), [8, 0]);
  setFollows(false);
  assert.deepEqual(groundNow(), own);
});

test("a change by hand while it follows starts from the chords’ basses", () => {
  setFollows(true);
  setGroundNote(0, 39);
  assert.equal(bass.get().follows, false);
  assert.deepEqual(
    groundNow().map(({ note }) => note % 12),
    [3, 8],
  );
});

test("the chords’ basses replace its own only when asked", () => {
  setBass({ ground: ground(41) });
  takeBasses();
  assert.deepEqual(
    groundNow().map(({ note }) => note % 12),
    [0, 8],
  );
  undo();
  assert.deepEqual(groundNow(), ground(41));
});

test("a ground that is drawn goes to the chords over it", () => {
  for (let seed = 1; seed < 12; seed++) {
    redraw({ seed, count: 2, reach: 0.6 });
    assert.ok(
      meetings(groundNow()).every(({ chords }) => chords.every(({ isIn }) => isIn)),
      `seed ${seed}`,
    );
  }
});

test("chords over the bass leave its notes and the other chords alone", () => {
  const scale = scaleOf(harmony.key.get());
  for (const { ideas } of ideasOver(LOOP, 1, 41, scale, 0))
    for (const { loop } of ideas) {
      assert.equal(loop[1].notes[0], 41);
      assert.equal(loop[0], LOOP[0]);
    }
  const own = ground(36, 39, 41, 43);
  for (const { loop } of ideasOverAll(LOOP, own, scale, 0))
    assert.deepEqual(
      loop.map(({ notes }) => notes[0]),
      [36, 39, 41, 43],
    );
  assert.deepEqual(bassesUnder(LOOP, null), [36, 32]);
  assert.deepEqual(bassesUnder(LOOP, ground(41, 43)), [41, 43]);
});

test("an idea plays in place of the bass until it is kept or dropped", () => {
  const before = groundNow();
  const { figure } = bass.get();
  tryIdea("pedal", { ground: ground(36, 36, 36), follows: false });
  tryIdea("short", { figure: { ...figure, hold: 0 } });
  assert.deepEqual(groundNow(), before, "the second idea starts from the bass, not from the first idea");
  dropIdea();
  assert.equal(bass.get().figure, figure);
  tryIdea("short", { figure: { ...figure, hold: 0 } });
  keepIdea();
  assert.equal(trying.get(), null);
  assert.equal(bass.get().figure.hold, 0);
  undo();
  assert.equal(bass.get().figure, figure);
});

test("ideas go on in every lane, and only one that moves the ground stops it from following", () => {
  setFollows(true);
  for (const lane of BASS_LANES) {
    const { list, from, lineOf } = ideasFor(bass.get(), lane);
    list.find(60);
    assert.equal(list.found.length, 60, lane);
    assert.equal(new Set(list.found.map(({ id }) => id)).size, 60);
    for (const { made } of list.found) assert.equal(lineOf(made).follows, made.ground === from.ground);
  }
  setFollows(false);
});
