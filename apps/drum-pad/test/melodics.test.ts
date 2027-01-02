import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  homeChord,
  MELODY_LANES,
  melodicsStart,
  newMelodySettings,
  sourceOf,
  STEPS,
  TOGETHER_LANES,
} from "@connorjohnlind/midi";
import { controls, harmony } from "../src/services.ts";
import { partsOf } from "../src/surface.ts";
import { tab } from "../src/tab.ts";
import {
  barsInView,
  change,
  chosenLines,
  clearLines,
  ideasNow,
  keyboardChannel,
  openBar,
  openPage,
  placeSound,
  pressKey,
  setTools,
  shownBar,
  tapSound,
  tapStep,
  throwDice,
  tools,
  putAt,
} from "../src/tabs/melodics/actions.ts";
import {
  addChord,
  moveChord,
  openLoop,
  removeChord,
  selectChord,
  setNotes,
  undo as undoChords,
} from "../src/tabs/chords/chords.ts";
import { keysKnobs, shapeKnobs } from "../src/tabs/melodics/controls.ts";
import {
  dropIdea,
  edit,
  heldInto,
  keepBar,
  keepIdea,
  melodics,
  soundsIn,
  trying,
  tryLines,
  undo,
} from "../src/tabs/melodics/melodics.ts";
import { FILLS, fillPools, poolOf, setPools } from "../src/tabs/melodics/pools.ts";
import { readMelodics } from "../src/tabs/melodics/saved.ts";

const BARS = Array.from({ length: 8 }, (_, bar) => bar);
/** What a line plays in 8 bars. */
const heard = (id = 0) =>
  BARS.flatMap((bar) => soundsIn(id, bar)).map(({ step, note, length }) => `${step} ${note} ${length}`);
/** The first ideas of the lane that is open. */
const ideas = (count = 60) => {
  const list = ideasNow();
  list.find(count);
  return list.found;
};
const tryIdea = ({ id, made }: ReturnType<typeof ideas>[number]) => tryLines(id, made);
const LANES = [...MELODY_LANES, ...TOGETHER_LANES];
const melodyOf = (id = 0) => melodics.state.get().lines[id].melody;

beforeEach(() => {
  dropIdea();
  melodics.state.set(melodicsStart(homeChord(harmony.key.get())));
  setTools({
    page: "shape",
    lane: "shape",
    line: 0,
    forAll: false,
    view: null,
  });
});

test("an idea plays at once, the next one starts from the same tune, and Cancel brings it back", () => {
  const before = heard();
  const [first, second] = ideas();
  tryIdea(first);
  const tried = heard();
  assert.notDeepEqual(tried, before);
  tryIdea(second);
  tryIdea(first);
  assert.deepEqual(heard(), tried);
  dropIdea();
  assert.deepEqual(heard(), before);
});

test("opening another page changes nothing that is heard, and Undo still goes back", () => {
  const before = heard();
  tryIdea(ideas()[0]);
  const tried = heard();
  for (const page of ["shape", "keys", "ideas"] as const) {
    openPage({ page });
    assert.deepEqual(heard(), tried, page);
  }
  assert.equal(trying.get(), null);
  undo();
  assert.deepEqual(heard(), before);
});

test("every lane goes on and on, and every idea changes what is heard and is unlike the others", () => {
  const read = () => JSON.stringify(melodics.state.get().lines.map(({ muted }, id) => (muted ? null : heard(id))));
  const before = read();
  for (const lane of LANES) {
    openPage({ lane });
    const found = ideas(80);
    assert.equal(found.length, 80, lane);
    const sounds = new Set<string>();
    for (const idea of found) {
      tryIdea(idea);
      assert.notEqual(read(), before, idea.name);
      sounds.add(read());
      dropIdea();
    }
    // Two can differ only in how loud a note is.
    assert.ok(sounds.size > 60, `${lane}: ${sounds.size}`);
  }
});

test("a dial back at its start leaves the tune as it was, and the dice turned back finds it again", () => {
  throwDice();
  const before = heard();
  for (const name of ["Spread", "Color", "Hold", "Change"]) {
    const { turn, reset, label } = shapeKnobs().find(({ label }) => label === name)!;
    turn(-50);
    assert.notDeepEqual(heard(), before, label);
    reset!();
    assert.deepEqual(heard(), before, label);
  }
  throwDice(3);
  assert.notDeepEqual(heard(), before);
  throwDice(-3);
  assert.deepEqual(heard(), before);
});

test("a note placed by hand is heard every round, through knobs, ideas and roads", () => {
  putAt(0, 5, 61, 2);
  const isThere = (why: string) => {
    for (const bar of [0, 2, 4, 6]) {
      const note = soundsIn(0, bar).find(({ step }) => step === bar * STEPS + 5)?.note;
      assert.equal(note, 61, `${why}, bar ${bar}`);
    }
  };
  isThere("as written");
  change("", (melody) => ({ ...melody, leash: 1, leaps: 1, color: 0, density: 0.1, even: 1 }));
  isThere("with knobs");
  throwDice();
  isThere("in a new tune");
  for (const lane of ["shape", "scale"] as const) {
    openPage({ page: "ideas", lane });
    for (const idea of ideas().filter(({ depth }) => depth === 1)) {
      tryIdea(idea);
      isThere(idea.name);
      dropIdea();
    }
  }
});

test("every dial changes the tune", () => {
  throwDice();
  const read = () => JSON.stringify(melodyOf());
  assert.equal(shapeKnobs().length, 16);
  for (const at of shapeKnobs().keys()) {
    const before = read();
    shapeKnobs()[at].turn(1);
    if (read() === before) shapeKnobs()[at].turn(-1);
    assert.notEqual(read(), before, shapeKnobs()[at].label);
  }
});

/** What line A plays from one step to another. */
const notesFrom = (start: number, end: number) =>
  Array.from({ length: Math.ceil(end / STEPS) }, (_, bar) => soundsIn(0, bar))
    .flat()
    .filter(({ step }) => step >= start && step < end)
    .map(({ note }) => note);
const chordOf = (notes: number[], length = STEPS) => ({ notes, length, pins: notes.map(() => false) });
const LOOP = [chordOf([36, 51, 60, 62, 70]), chordOf([30, 53, 61, 66, 70], 24), chordOf([37, 53, 61, 67, 72], 24)];

test("a line plays only the notes chosen over each chord, in the order the knobs give", () => {
  openLoop(LOOP);
  setTools({ page: "keys", chord: 0 });
  const own = notesFrom(40, 64);
  for (const key of [67, 60, 70]) pressKey(key, 0);
  for (const key of [66, 61]) pressKey(key, 1);
  const isIn = (start: number, end: number, pool: number[]) =>
    [0, 64, 640, 1280].every((from) => notesFrom(from + start, from + end).every((note) => pool.includes(note)));
  const isKept = () => isIn(0, 16, [60, 67, 70]) && isIn(16, 40, [61, 66]);
  assert.deepEqual(poolOf(melodyOf(), 0), [60, 67, 70]);
  assert.ok(isKept());
  assert.deepEqual(notesFrom(40, 64), own, "a chord without any plays as before");
  const [notes, path, , dice, hits, even, , leash] = keysKnobs();
  leash.turn(-100);
  hits.turn(100);
  path.turn(-10);
  notes.turn(3 - sourceOf(melodyOf()).count);
  assert.equal(new Set(notesFrom(0, 3)).size, 3, "each comes before one comes again");
  assert.deepEqual(notesFrom(0, 3), notesFrom(3, 6));
  const before = heard();
  for (const turn of [() => dice.turn(1), () => path.turn(5), () => hits.turn(-50), () => even.turn(9)]) {
    turn();
    assert.ok(isKept());
  }
  assert.notDeepEqual(heard(), before);
  change("", (melody) => ({ ...melody, leash: 1, color: 1, harmony: "follow" }));
  assert.ok(isKept(), "nothing leaves the notes that were chosen");
  pressKey(67, 0);
  assert.deepEqual(poolOf(melodyOf(), 0), [60, 70], "a second press takes one out");
});

test("a note moved by hand leaves the others of the pattern as they were", () => {
  openLoop(LOOP);
  fillPools(0, [0, 1, 2], "chord");
  change("", (melody) => ({ ...melody, leash: 0 }));
  const before = heard();
  const [first] = soundsIn(0, 0);
  placeSound(0, "", first, { note: first.note + 1 });
  const moved = heard().filter((sound, i) => sound !== before[i]);
  assert.ok(moved.length && moved.every((sound) => Number(sound.split(" ")[0]) % melodyOf().steps === first.step));
  setPools(0, [0, 1, 2], () => []);
  assert.equal(melodyOf().pools, undefined);
});

test("each fill has another way at every tap, and comes round to the first", () => {
  openLoop(LOOP);
  for (const fill of FILLS) {
    setPools(0, [0], () => []);
    const ways: string[] = [];
    do {
      fillPools(0, [0], fill);
      ways.push(poolOf(melodyOf(), 0).join());
    } while (ways.length < 200 && (ways.length === 1 || ways.at(-1) !== ways[0]));
    assert.ok(ways.length < 200 && ways.every(Boolean), fill);
    assert.equal(new Set(ways).size, ways.length - 1, fill);
    assert.ok(fill === "all" || ways.length > 5, `${fill}: ${ways.length}`);
  }
});

test("the chosen notes go where their chord goes", () => {
  openLoop(LOOP);
  setTools({ page: "keys" });
  LOOP.forEach((_, i) => pressKey(60 + i, i));
  const pools = () => melodyOf().pools;
  selectChord(0);
  moveChord(1);
  assert.deepEqual(pools(), [[61], [60], [62]]);
  addChord();
  assert.deepEqual(pools(), [[61], [60], [60], [62]], "a copy takes them along");
  removeChord();
  selectChord(0);
  removeChord();
  assert.deepEqual(pools(), [[60], [62]]);
  undoChords();
  assert.deepEqual(pools(), [[61], [60], [62]], "and Undo brings them back");
  selectChord(1);
  setNotes([36, 51, 60, 62, 69]);
  assert.deepEqual(pools(), [[61], [60], [62]], "a changed chord keeps them");
  clearLines();
  pressKey(64, 0);
  assert.ok(notesFrom(0, 32).length > 2, "a line without notes gets a rhythm");
});

test("Keep makes the round that plays the tune the next ones start from", () => {
  change("", (melody) => ({ ...melody, leash: 1 }));
  const inRound = (round: number) =>
    [0, 1].flatMap((bar) => soundsIn(0, round * 2 + bar)).map(({ step, note }) => [step % 32, note]);
  const round = inRound(2);
  assert.notDeepEqual(round, inRound(0));
  keepBar(5, [0]);
  assert.deepEqual(inRound(0), round);
});

test("a tap adds a note, takes one out, or makes one yours that a round added", () => {
  clearLines();
  tapStep(0, 4);
  tapStep(0, 20);
  assert.deepEqual(
    melodyOf().notes.map(({ at, pinned }) => [at, pinned]),
    [
      [4, true],
      [20, true],
    ],
  );
  const [sound] = soundsIn(0, 0);
  placeSound(0, "", sound, { step: 6, note: sound.note + 2 });
  assert.equal(melodyOf().notes[0].at, 6);
  tapStep(0, 6);
  assert.deepEqual(
    melodyOf().notes.map(({ at }) => at),
    [20],
  );
  edit("", [0], (melody) => ({ ...melody, density: 0.7 }));
  const added = soundsIn(0, 0).find(({ isAdded }) => isAdded)!;
  tapSound(0, added);
  assert.ok(melodyOf().notes.some(({ at, pitch, pinned }) => at === added.step && pitch === added.note && pinned));
});

test("one turn of many steps is undone at once, and every other change by itself", () => {
  const { color } = melodyOf();
  for (let i = 0; i < 5; i++) shapeKnobs()[5].turn(1);
  clearLines();
  undo();
  assert.ok(melodyOf().color > color && melodyOf().notes.length);
  undo();
  assert.equal(melodyOf().color, color);
});

test("All changes every line that plays, and no line that is muted", () => {
  setTools({ forAll: true });
  assert.deepEqual(chosenLines(), [0, 1]);
  throwDice();
  change("", (melody) => ({ ...melody, density: 0.2 }));
  assert.deepEqual(
    melodics.state.get().lines.map(({ melody }) => melody.density),
    [0.2, 0.2, 0.5, 0.5],
  );
});

test("each line can be shaped with the others, and tells when it repeats", () => {
  const lineOf = () => partsOf("melodics").find(({ label }) => label === "Line A")!.line!;
  change("", (melody) => ({ ...melody, leash: 0 }));
  assert.equal(lineOf().repeats(), null, "its 7 pitches meet its 11 hits much later");
  lineOf().setCycle(12);
  assert.deepEqual([lineOf().cycle, lineOf().repeats()], [12, null]);
  change("", (melody) => ({ ...melody, accents: [], harmony: "stay", source: undefined }));
  assert.equal(lineOf().repeats(), 12);
  const hits = () => Array.from({ length: 12 }, (_, step) => +!!lineOf().velocityAt(step));
  const before = hits();
  lineOf().setShift(1);
  assert.deepEqual(hits(), [before.at(-1), ...before.slice(0, -1)]);
  change("", (melody) => ({ ...melody, leash: 1 }));
  assert.equal(lineOf().repeats(), null);
});

test("a MIDI keyboard chooses notes only while the keys are open, on its channel, and never takes an E16's presses", () => {
  const send = (...data: number[]) => controls.some((take) => take("keys", new Uint8Array(data)));
  tab.set("melodics");
  clearLines();
  keyboardChannel.set(1);
  assert.equal(send(0x90, 60, 100), false);
  openPage({ page: "keys" });
  assert.equal(send(0x90, 60, 100), true);
  assert.equal(send(0x90, 60, 0), false);
  assert.equal(send(0x91, 62, 100), false);
  assert.equal(send(0x90, 16, 100), false);
  assert.deepEqual(poolOf(melodyOf(), 0), [60]);
});

test("notes from an earlier version and its rows play as they did, on their channels", () => {
  const key = harmony.key.get();
  const { root } = homeChord(key);
  const knobs = {
    ...{ density: 0.5, shift: 0, polymeter: 0.35, drop: 0, accent: 0.5, gate: 0.3, slide: 0.15, notes: 0.45 },
    ...{ range: 0.5, order: 0, register: 0.5, transpose: 0, pace: 0.4, chords: 0.4 },
  };
  const some = Array.from({ length: 12 }, (_, i) => (i * 0.37) % 1);
  const row = {
    seed: 14,
    cells: some,
    pitches: some,
    octaves: some,
    slides: some,
    moves: [0, 0.2, -0.4, 0.6],
    hits: 7,
  };
  const slot = { degree: 0, alter: 0, on: true, length: 4 };
  const { lines } = readMelodics(
    {
      lines: [
        { channel: 5, muted: true, row, knobs, phrase: { slots: [slot, { ...slot, on: false }, slot], isOn: true } },
        { channel: 6, muted: false, row, knobs, phrase: { slots: [slot], isOn: false } },
      ],
    },
    key,
  );
  assert.equal(lines.length, 4);
  const [{ channel, muted, melody }, second] = lines;
  assert.deepEqual([channel, muted, melody.steps, melody.leash], [5, true, 12, 0]);
  assert.deepEqual(
    melody.notes.map(({ at, pitch, pinned }) => [at, pitch % 12, pinned]),
    [
      [0, root, true],
      [8, root, true],
    ],
  );
  assert.deepEqual([second.channel, second.melody.leash], [6, 0]);
  assert.deepEqual(
    second.melody.notes.slice(0, 7).map(({ at }) => at),
    [0, 3, 5, 7, 10, 12, 14],
  );
  assert.ok(second.melody.notes.every(({ pitch }) => Number.isInteger(pitch)));
});

test("a tried idea is not lost when it is kept and another is tried", () => {
  tryIdea(ideas()[0]);
  const tried = heard();
  keepIdea();
  tryIdea(ideas()[1]);
  dropIdea();
  assert.deepEqual(heard(), tried);
});

test("the overview keeps a bar open, or follows the song, and is as long as the longest line", () => {
  assert.equal(barsInView(), 4);
  assert.deepEqual([shownBar(null), shownBar(6 * STEPS)], [0, 6]);
  openBar(1);
  assert.deepEqual([shownBar(null), shownBar(6 * STEPS)], [1, 5]);
  openBar(1);
  assert.equal(shownBar(6 * STEPS), 6);
  change("", (melody) => ({ ...melody, steps: 7 * STEPS }));
  assert.equal(barsInView(), 7);
});

test("a note held for several bars is shown in each of them", () => {
  const notes = [{ at: 0, length: 3 * STEPS, pitch: 60 }];
  change("", (melody) => ({ ...melody, steps: 4 * STEPS, notes, leash: 0, harmony: "stay" }));
  assert.deepEqual(
    [0, 1, 2, 3].map((bar) => heldInto(0, bar).length),
    [0, 1, 1, 0],
  );
});

test("empty lines have ideas to start from, and trying one writes only the chosen line", () => {
  const { lines } = melodics.state.get();
  melodics.state.set({
    lines: lines.map((line) => ({ ...line, melody: { ...line.melody, notes: [] }, muted: false })),
  });
  for (const lane of MELODY_LANES) {
    setTools({ lane });
    const found = ideas(6);
    assert.equal(found.length, 6, lane);
    assert.ok(found.every(({ made }) => made[0].melody.notes.length && !made[1].melody.notes.length));
  }
});
