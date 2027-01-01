import assert from "node:assert/strict";
import { test } from "node:test";
import { placeInLoop, STEPS } from "@connorjohnlind/midi";
import { takeBars } from "../src/tabs/drums/drums.ts";
import {
  addLine,
  choose,
  kit,
  newHits,
  passAt,
  pick,
  setKnob,
  tap,
  toggleKnobs,
  undo,
} from "../src/tabs/drums/state.ts";
import { anchorKnobs, lineKnobs, writeKnobs } from "../src/tabs/drums/controls.ts";
import {
  chaosOf,
  orderNow,
  setAnchor,
  setChaos,
  setWay,
  setWriter,
  toggleHeld,
  wayOf,
  writeOther,
} from "../src/tabs/drums/writer.ts";

const home = () => JSON.stringify(kit.get().beat.home);

test("turning a knob writes every line, and one undo takes the whole turn back", () => {
  const before = home();
  setWriter({ busy: 0.5 });
  setWriter({ busy: 0.6 });
  setWriter({ busy: 0.7 });
  assert.notEqual(home(), before);
  undo();
  assert.equal(home(), before);
});

test("a line that stays keeps what it plays while the others are written", () => {
  pick(0, 0, 0);
  const own = JSON.stringify(kit.get().beat.home[0]);
  setWay(0, "keep");
  setWriter({ broken: 0.9 });
  writeOther();
  assert.equal(JSON.stringify(kit.get().beat.home[0]), own);
  setWay(0, "drive");
  assert.notEqual(JSON.stringify(kit.get().beat.home[0]), own);
});

test("the anchor goes first and the others keep their order, and undo brings the old one back", () => {
  assert.equal(orderNow()[0], 0);
  setAnchor(2);
  assert.deepEqual(orderNow(), [2, 0, 1, 3, 4, 5]);
  setAnchor(1);
  assert.deepEqual(orderNow(), [1, 2, 0, 3, 4, 5]);
  undo();
  undo();
  assert.deepEqual(orderNow(), [0, 1, 2, 3, 4, 5]);
  const before = chaosOf(kit.get().parts[3], 3);
  setChaos(3, 0);
  undo();
  assert.equal(chaosOf(kit.get().parts[3], 3), before);
});

test("what was tapped by hand stays while the knobs turn, and goes with another beat", () => {
  tap(1, 0, 3);
  const taps = JSON.stringify(kit.get().beat.taps[1]);
  setWriter({ busy: 0.2 });
  assert.equal(JSON.stringify(kit.get().beat.taps[1]), taps);
  writeOther();
  assert.deepEqual(kit.get().beat.taps[1], {});
});

test("the plain page writes one line alone, whatever the behaviors are", () => {
  setChaos(0, 1);
  const before = kit.get().beat.home.map((line) => JSON.stringify(line));
  choose(2);
  newHits();
  lineKnobs()[0].turn(2);
  kit.get().beat.home.forEach((line, i) => i !== 2 && assert.equal(JSON.stringify(line), before[i]));
});

test("a take is as long as the phrase", () => {
  setWriter({ bars: 0.9 });
  assert.equal(takeBars.get(), 4);
  setWriter({ bars: 0 });
  assert.equal(takeBars.get(), 1);
  assert.ok(kit.get().beat.lengths.every((length) => length === STEPS));
});

test("both pages have 16 knobs, and Anchor leaves a blank where a track has no line", () => {
  assert.equal(writeKnobs().length, 16);
  addLine();
  const knobs = anchorKnobs();
  assert.equal(knobs.length, 16);
  assert.equal(knobs.filter(Boolean).length, kit.get().parts.length);
});

test("knobs that move the beat as it plays stay as they are when it is written again", () => {
  setKnob("rolls", 0.5);
  writeOther();
  assert.equal(kit.get().knobs.rolls, 0.5);
  assert.equal(kit.get().isPlain, false);
  toggleKnobs();
});

test("a held line stays as it is, and moves the way it did once it is let go", () => {
  setWay(1, "flow");
  const own = JSON.stringify(kit.get().beat.home[1]);
  toggleHeld(1);
  setWriter({ busy: 0.9, broken: 0.1 });
  assert.equal(JSON.stringify(kit.get().beat.home[1]), own);
  toggleHeld(1);
  assert.equal(wayOf(kit.get().parts[1], 1), "flow");
  assert.notEqual(JSON.stringify(kit.get().beat.home[1]), own);
});

test("a line shows each of its steps once, and the one that plays is among them", () => {
  choose(0);
  for (const length of [3, 11, 16, 20, 64]) {
    const knob = lineKnobs().find((each) => each?.label === "Length")!;
    knob.turn(length - kit.get().beat.lengths[0]);
    assert.equal(kit.get().beat.lengths[0], length);
    for (const step of [0, 5, 15]) {
      const now = kit.get();
      const bar = now.first + now.shown;
      const steps = passAt(now, 0, step);
      assert.deepEqual(
        steps.map((at) => placeInLoop(now.beat, 0, at.bar, at.step)),
        Array.from({ length }, (_, place) => place),
      );
      assert.ok(steps.some((at) => at.bar === bar && at.step === step) && steps.every((at) => at.bar >= now.first));
    }
  }
});
