import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { homeChord, melodicsStart, newMelodySettings, STEPS } from "@connorjohnlind/midi";
import { controls, harmony } from "../src/services.ts";
import { partsOf } from "../src/surface.ts";
import { tab } from "../src/tab.ts";
import {
  barsInView,
  change,
  chosenLines,
  clearLines,
  fedPitches,
  ideasNow,
  keyboardChannel,
  moreIdeas,
  openBar,
  openPage,
  otherRhythm,
  placeSound,
  pressKey,
  setTools,
  shownBar,
  tapSound,
  tapStep,
  throwDice,
  tools,
  tryIdea,
  writeKey,
} from "../src/tabs/melodics/actions.ts";
import { shapeKnobs } from "../src/tabs/melodics/controls.ts";
import {
  dropIdea,
  edit,
  heldInto,
  keepBar,
  keepIdea,
  melodics,
  soundsIn,
  trying,
  undo,
} from "../src/tabs/melodics/melodics.ts";
import { readMelodics } from "../src/tabs/melodics/saved.ts";

const BARS = Array.from({ length: 8 }, (_, bar) => bar);
/** What a line plays in 8 bars. */
const heard = (id = 0) =>
  BARS.flatMap((bar) => soundsIn(id, bar)).map(({ step, note, length }) => `${step} ${note} ${length}`);
const melodyOf = (id = 0) => melodics.state.get().lines[id].melody;

beforeEach(() => {
  dropIdea();
  melodics.state.set(melodicsStart(homeChord(harmony.key.get())));
  setTools({
    page: "shape",
    group: "line",
    line: 0,
    forAll: false,
    cursor: 0,
    length: 2,
    keys: "play",
    take: 0,
    view: null,
  });
});

test("an idea plays at once, the next one starts from the same tune, and Cancel brings it back", () => {
  const before = heard();
  const [first, second] = ideasNow();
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
  tryIdea(ideasNow()[0]);
  const tried = heard();
  for (const page of ["shape", "keys", "ideas"] as const) {
    openPage({ page });
    assert.deepEqual(heard(), tried, page);
  }
  assert.equal(trying.get(), null);
  undo();
  assert.deepEqual(heard(), before);
});

test("every idea offered changes what is heard, in every group", () => {
  const read = () => melodics.state.get().lines.map(({ muted }, id) => (muted ? null : heard(id)));
  const before = read();
  for (const group of ["line", "lines"] as const) {
    openPage({ group });
    const ideas = ideasNow();
    assert.ok(ideas.length >= 4, group);
    for (const idea of ideas) {
      tryIdea(idea);
      if (idea.name !== "Rarely repeats") assert.notDeepEqual(read(), before, idea.name);
      dropIdea();
    }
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
  setTools({ page: "keys", cursor: 5 });
  writeKey(61);
  assert.equal(tools.get().cursor, 7);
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
  openPage({ page: "ideas", group: "line" });
  // At another speed, every note moves.
  for (const idea of ideasNow().filter(({ name }) => !name.startsWith("Twice"))) {
    tryIdea(idea);
    isThere(idea.name);
    dropIdea();
  }
});

test("every dial changes the tune, and Others makes the same ideas in another way", () => {
  throwDice();
  const read = () => JSON.stringify(melodyOf());
  assert.equal(shapeKnobs().length, 16);
  for (const at of shapeKnobs().keys()) {
    const before = read();
    shapeKnobs()[at].turn(1);
    if (read() === before) shapeKnobs()[at].turn(-1);
    assert.notEqual(read(), before, shapeKnobs()[at].label);
  }
  for (const group of ["line", "lines"] as const) {
    openPage({ group });
    const first = ideasNow();
    const sounds = new Set<string>();
    const read = (ideas: typeof first) => ideas.forEach(({ lines }) => sounds.add(JSON.stringify(lines)));
    for (let i = 0; i < 5; i++) {
      read(ideasNow());
      moreIdeas();
    }
    assert.ok(sounds.size >= 2 * first.length, `${group}: ${sounds.size} from ${first.length}`);
  }
});

test("keys give a line its pitches, in order, over the rhythm it has", () => {
  setTools({ page: "keys", keys: "feed" });
  change("", (melody) => ({ ...melody, density: 0.5 }));
  const places = () => melodyOf().notes.map(({ at }) => at);
  const before = places();
  for (const note of [61, 65, 50]) pressKey(note);
  assert.deepEqual(fedPitches(melodyOf()), [61, 65, 50]);
  assert.deepEqual(places(), before);
  change("", (melody) => ({ ...melody, leash: 1 }));
  const pitches = new Set(BARS.flatMap((bar) => soundsIn(0, bar)).map(({ note }) => note));
  assert.deepEqual([...pitches].sort(), [50, 61, 65]);
  otherRhythm();
  assert.notDeepEqual(places(), before);
  assert.deepEqual(fedPitches(melodyOf()), [61, 65, 50]);
  clearLines();
  pressKey(60);
  assert.ok(soundsIn(0, 0).length > 2);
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

test("a MIDI keyboard writes only while the keys are open, on its channel, and never takes an E16's presses", () => {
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
  assert.deepEqual(
    melodyOf().notes.map(({ pitch }) => pitch),
    [60],
  );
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
  tryIdea(ideasNow()[0]);
  const tried = heard();
  keepIdea();
  tryIdea(ideasNow()[1]);
  dropIdea();
  assert.deepEqual(heard(), tried);
});

test("the overview keeps a bar open, or follows the song, and is as long as the longest line", () => {
  assert.equal(barsInView(), 4);
  assert.deepEqual([shownBar(null), shownBar(6 * STEPS)], [0, 6]);
  openBar(1);
  assert.deepEqual([shownBar(null), shownBar(6 * STEPS), tools.get().cursor], [1, 5, STEPS]);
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
