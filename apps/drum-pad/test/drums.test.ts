import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deepList,
  DRUM_LANES,
  drumIdeas,
  GENRES,
  hitsOfBar,
  livingBar,
  MOST_DRUM_LINES,
  patternsOf,
  soundOfLoops,
  STEPS,
  WAYS,
} from "@connorjohnlind/midi";
import { controller } from "../src/controller.ts";
import { OWN_CHANNELS } from "../src/device.ts";
import { device, transport } from "../src/services.ts";
import { saved } from "../src/settings.ts";
import { partsOf } from "../src/surface.ts";
import { lineKnobs } from "../src/tabs/drums/controls.ts";
import {
  changeDrums,
  drumsPlayer,
  drumsTake,
  labelOf,
  noteOf,
  setMuted,
  moveTo,
  takeBars,
} from "../src/tabs/drums/drums.ts";
import {
  addLine,
  canUndo,
  choose,
  clear,
  dropIdea,
  keepIdea,
  loopsNow,
  tryIdea,
  keepHeard,
  kit,
  newBeat,
  newHits,
  chooseTrack,
  interlock,
  levelNow,
  resetShared,
  setLevel,
  setShared,
  sharedNow,
  pick,
  removeLine,
  sendPart,
  setChain,
  setKnob,
  setPart,
  setValues,
  setWay,
  surpriseChains,
  tap,
  toggleKnobs,
  toggleLoop,
  undo,
} from "../src/tabs/drums/state.ts";

const STEP_MS = 125;
const barNow = (bar: number) => {
  const { beat, first } = kit.get();
  return livingBar(beat, first + bar).map((line) => line.map((hit) => hit?.velocity ?? 0));
};
const round = () => [0, 1, 2, 3, 4, 5, 6, 7].map(barNow);

const sent: { step: number; hit: string }[] = [];
const start = performance.now();
let tick = 0;
device.connect({
  inputs: () => [],
  outputs: () => [{ id: "a", name: "Digitakt II" }],
  onPortsChanged: () => {},
  onMessage: () => {},
  send(_, [status, note, velocity], time = 0) {
    if (status >> 4 === 9) sent.push({ step: Math.floor((time - start) / STEP_MS + 0.01), hit: `${note}:${velocity}` });
    return true;
  },
});
const run = (steps: number) => {
  for (let i = 0; i < steps * 6; i++, tick++) transport.receive("box", [0xf8], start + (tick * STEP_MS) / 6);
};
const between = (from: number, to: number) => sent.filter(({ step }) => step >= from && step < to);

test("a take plays the whole round from its first bar, the same every time", () => {
  takeBars.set(8);
  setWay(0);
  toggleLoop();
  const takes = [0, 1].map(() => {
    tick = 0;
    sent.length = 0;
    transport.receive("box", [0xfa], start);
    run(3 * STEPS + 5);
    drumsTake.arm();
    run(14 * STEPS);
    assert.equal(drumsTake.state.get().phase, "done");
    return between(0, 17 * STEPS);
  });
  assert.ok(takes[0].length > 80);
  assert.deepEqual(takes[1], takes[0]);
  toggleLoop();
});

test("the beat goes on changing round after round, and repeats when it loops", () => {
  const play = (rounds: number) => {
    tick = 0;
    transport.receive("box", [0xfa], start);
    drumsPlayer.start();
    run(rounds * 8 * STEPS + 1);
    drumsPlayer.stop();
  };
  const first = round();
  play(1);
  assert.notDeepEqual(round(), first);
  toggleLoop();
  const second = round();
  play(2);
  assert.deepEqual(round(), second);
  toggleLoop();
});

test("tracks play notes on one channel, or one note on their own channels", () => {
  changeDrums({ channel: 10, firstNote: 0 });
  assert.deepEqual(noteOf(3), { channel: 10, note: 3 });
  changeDrums({ firstNote: OWN_CHANNELS });
  assert.deepEqual(noteOf(3), { channel: 4, note: 60 });
  changeDrums({ firstNote: 0 });
});

const [LOW_HALF, TOP_HALF, KICK] = [0, 1, 2];

test("lines are added, removed, named and sent to any track, and play there", () => {
  while (kit.get().parts.length > 1) removeLine();
  removeLine();
  assert.equal(kit.get().parts.length, 1, "one line always stays");
  clear();
  moveTo(0, 6);
  addLine();
  assert.deepEqual([kit.get().parts.map(({ pad }) => pad), kit.get().chosen], [[6, 0], 1]);
  moveTo(1, 6);
  assert.deepEqual(
    kit.get().parts.map(({ pad }) => pad),
    [0, 6],
    "they swap",
  );
  moveTo(1, 0);
  moveTo(1, 13);
  assert.equal(kit.get().parts[0].pad, 6);
  assert.equal(labelOf(kit.get().parts[1]), "Track 14");
  setPart(1, { name: "Bell" });
  assert.equal(labelOf(kit.get().parts[1]), "14 Bell");
  chooseTrack(6);
  assert.equal(kit.get().chosen, 0);
  chooseTrack(9);
  assert.deepEqual([kit.get().parts[2].pad, kit.get().chosen], [9, 2], "an unused track gets a line");
  removeLine();
  tap(1, 0, 3);
  tick = 0;
  sent.length = 0;
  transport.receive("box", [0xfa], start);
  drumsPlayer.start();
  run(STEPS);
  drumsPlayer.stop();
  assert.deepEqual([...new Set(sent.map(({ hit }) => hit))], ["13:100"]);
  for (let i = 0; i < 20; i++) addLine();
  assert.equal(kit.get().parts.length, MOST_DRUM_LINES);
  assert.equal(new Set(kit.get().parts.map(({ pad }) => pad)).size, MOST_DRUM_LINES);
  newBeat();
  assert.ok(
    kit.get().beat.home.every((line) => line.some(Boolean)),
    "a beat for any kit, from nothing",
  );
  while (kit.get().parts.length > 6) removeLine(6);
});

test("any line can be removed while another stays open, and Undo brings it back as it was", () => {
  while (kit.get().parts.length < 4) addLine();
  choose(2);
  setMuted(0, true);
  const { parts, beat } = kit.get();
  removeLine(0);
  assert.deepEqual(kit.get().parts, parts.slice(1));
  assert.equal(kit.get().parts[kit.get().chosen], parts[2], "the open line stays open");
  undo();
  assert.deepEqual(kit.get().parts, parts);
  assert.deepEqual(kit.get().beat.figure, beat.figure);
  setMuted(0, false);

  tap(1, 0, 0);
  assert.notEqual(levelNow(), null);
  removeLine(0);
  choose(1);
  assert.equal(levelNow(), null, "the knob for the tapped step doesn't pass to another line");
  undo();
  undo();
});

test("Undo takes back a turn of a knob at once and everything else done to the lines, but not mutes", () => {
  while (canUndo.get()) undo();
  clear();
  newBeat();
  while (canUndo.get()) undo();
  newBeat();
  const before = round();
  const steps = [
    () => [0.5, 0.7, 1].forEach((value) => setKnob("cut", value)),
    newBeat,
    () => newHits(0),
    () => clear(0),
    () => clear(),
    () => tap(4, 0, 5),
    () => setWay(1),
    () => pick(TOP_HALF, 3, 5),
    () => setValues(0, { length: 5 }),
    addLine,
    () => removeLine(0),
  ];
  for (const [i, change] of steps.entries()) {
    change();
    assert.notDeepEqual(round(), before, String(i));
    setMuted(2, true);
    undo();
    assert.deepEqual(round(), before, String(i));
    if (i < 9) assert.equal(kit.get().parts[2].muted, true);
    setMuted(2, false);
  }
  undo();
  assert.equal(canUndo.get(), false);
});

test("the knobs of the open line shape that line alone", () => {
  setWay(0);
  toggleKnobs();
  choose(3);
  const before = kit.get().beat.home;
  const knob = (label: string) => lineKnobs().find((each) => each.label === label)!;
  for (const [label, by] of [
    ["Hits", 4],
    ["Length", -4],
    ["Even", 100],
    ["Shift", 2],
  ] as const)
    knob(label).turn(by);
  const { beat } = kit.get();
  assert.equal(beat.lengths[3], 12);
  assert.equal(beat.values[3].turn, 2);
  before.forEach((line, i) => (i === 3 ? assert.notDeepEqual : assert.deepEqual)(beat.home[i], line));
  knob("Length").reset!();
  assert.equal(kit.get().beat.lengths[3], 16);
});

test("one knob moves every line, keeps what sets them apart, and turns back to where it was", () => {
  const hits = () => kit.get().beat.home.map((line) => line.filter(Boolean).length);
  const before = hits();
  const middle = sharedNow("amount");
  setShared("amount", 0);
  assert.ok(hits().every((count) => !count));
  setShared("amount", 0.9);
  assert.ok(hits().every((count, i) => count >= before[i]));
  setShared("amount", middle);
  assert.deepEqual(hits(), before);
  setShared("ghosts", 1);
  assert.ok(Math.abs(sharedNow("amount") - middle) < 1e-9, "ghosts don’t count as hits");
  resetShared("ghosts");
  resetShared("amount");
  assert.ok(kit.get().beat.values.every(({ amount, ghosts }) => amount === null && ghosts === 0));
  interlock();
  assert.ok(kit.get().beat.values.some(({ turn }) => turn > 0));
  undo();
});

test("All lines reaches every line of the kit", () => {
  const lineAt = (i: number) => partsOf("drums")[i].line!;
  assert.equal(partsOf("drums").length, kit.get().parts.length);
  lineAt(4).setCycle(7);
  lineAt(4).setAmount(3 / 7);
  assert.deepEqual([lineAt(4).cycle, Math.round(lineAt(4).amount * 7)], [7, 3]);
  const heard = Array.from({ length: 14 }, (_, step) => lineAt(4).velocityAt(step) > 0);
  assert.deepEqual(heard.slice(0, 7), heard.slice(7));
});

test("a pattern is painted on the lines it is sent to, as it is, and the first knob starts from there", () => {
  setWay(0);
  sendPart(0, 5);
  assert.equal(kit.get().goes[0], 5);
  const others = kit.get().beat.figure[2];
  pick(LOW_HALF, 0, 2);
  const [kick, snare] = patternsOf(GENRES[0], LOW_HALF)[2];
  for (const bar of round()) assert.deepEqual([bar[5], bar[1]], [kick, snare]);
  assert.deepEqual(kit.get().beat.figure[2], others);
  const was = kit.get().beat.figure[3];
  sendPart(0, 3);
  assert.deepEqual([kit.get().beat.figure[3], kit.get().beat.figure[5]], [kick, was], "its hits go with it");
  setKnob("rolls", 0.5);
  const { knobs, isPlain, beat } = kit.get();
  assert.equal(isPlain, false);
  assert.deepEqual([knobs.rolls, knobs.change, knobs.cut], [0.5, 0, 0]);
  const hits = Array.from({ length: 8 }, (_, bar) => livingBar(beat, bar).flat()).flat();
  assert.ok(hits.some((hit) => hit?.roll));
  setWay(0);
  assert.deepEqual(kit.get().beat.figure[3], kick, "the knobs lie on top");
  toggleKnobs();
  for (const bar of round()) assert.deepEqual(bar[3], kick);
  toggleKnobs();
  assert.equal(kit.get().knobs.cut, WAYS[0].knobs.cut);
});

test("one part of a pattern goes on whichever line is open", () => {
  choose(2);
  pick(KICK, 1, 1);
  assert.deepEqual(kit.get().beat.figure[2], patternsOf(GENRES[1], KICK)[1][0]);
});

test("a tap writes a hit or silences one, its loudness has a knob, and the next tap gives the step back", () => {
  clear();
  tap(0, 0, 2);
  assert.equal(barNow(0)[0][2], 100);
  setLevel(40);
  assert.deepEqual([barNow(0)[0][2], levelNow()], [40, 40]);
  tap(0, 0, 2);
  assert.equal(barNow(0)[0][2], 0);
  newHits(0);
  const at = barNow(0)[0].findIndex(Boolean);
  tap(0, 0, at);
  assert.equal(barNow(0)[0][at], 0);
  tap(0, 0, at);
  assert.ok(barNow(0)[0][at] > 0);
});

test("reactions work between any two lines, and never on one alone", () => {
  choose(1);
  setChain(0, { line: 0, target: 1, every: 3 });
  setChain(0, { line: 1 });
  const [chain] = kit.get().beat.chains;
  assert.deepEqual([chain.line, chain.target], [1, 0]);
  assert.equal(kit.get().isPlain, false);
  surpriseChains();
  assert.ok(kit.get().beat.chains.every(({ line, target }) => line !== target));
  removeLine(0);
  assert.ok(kit.get().beat.chains.every(({ line, target }) => line < 5 && target < 5));
});

test("Keep writes the bar that is heard into the lines, and every bar then plays it", () => {
  newBeat();
  setWay(0);
  setKnob("echo", 0);
  const { beat, first, shown } = kit.get();
  const heard = hitsOfBar(livingBar(beat, first + shown)).map((line) => line.map(Boolean));
  keepHeard();
  assert.equal(kit.get().isPlain, true);
  assert.deepEqual(
    barNow(0).map((line) => line.map(Boolean)),
    heard,
  );
});

test("the lines and the knobs are remembered as they are", () => {
  setKnob("change", 1);
  tap(3, 0, 9);
  const { knobs, taps, parts } = JSON.parse(JSON.stringify(saved.beat));
  assert.equal(knobs.change, 1);
  assert.equal(Object.keys(taps[3]).length, 1);
  assert.deepEqual(parts, kit.get().parts);
});

test("an idea plays in place of the drums, the next one starts from the same ones, and only Keep saves it", () => {
  // With the knobs off, no track listens to the one that changes.
  keepHeard();
  choose(0);
  tap(0, 0, 6);
  const before = round();
  const loops = loopsNow();
  const from = { loops, names: loops.map((_, line) => `track ${line + 1}`), open: [0] };
  for (const lane of DRUM_LANES) {
    const list = deepList(from, drumIdeas(lane, from), soundOfLoops);
    list.find(30);
    for (const { id, made } of list.found) {
      tryIdea(id, made.loops);
      assert.deepEqual(loopsNow(), loops);
      assert.deepEqual(barNow(0).slice(1), before[0].slice(1), "the other tracks stay");
    }
    const figure = JSON.stringify(saved.beat?.figure);
    dropIdea();
    assert.deepEqual(round(), before);
    assert.equal(JSON.stringify(saved.beat?.figure), figure);
  }
  const loud = loops.with(0, [
    { velocity: 90, roll: { hits: 3, steps: 2, curve: 1 } },
    null,
    { velocity: 90, late: 0.5 },
  ]);
  tryIdea("by hand", loud);
  setMuted(1, true);
  keepIdea();
  assert.equal(saved.beat?.marks?.[0][0].roll?.hits, 3);
  assert.ok(kit.get().parts[1].muted);
  assert.deepEqual(loopsNow()[0], loud[0]);
  undo();
  assert.deepEqual(round(), before);
  setMuted(1, false);
});

test("a controller turns the knobs", () => {
  controller.setup.set({ ...controller.setup.get(), mode: "relative-2s", presses: [] });
  setKnob("change", 0.2);
  controller.receive([0xb0, 102, 20]);
  assert.ok(Math.abs(kit.get().knobs.change - 0.4) < 0.01);
});
