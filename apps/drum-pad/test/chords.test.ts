import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChord,
  createTake,
  hasHits,
  hitGaps,
  hitSteps,
  identify,
  type LoopChord,
  moveVoice,
  PLAY_START,
  type PlayKnobs,
  Transport,
} from "@connorjohnlind/midi";
import {
  addChord,
  chords,
  hearing,
  changeNotes,
  chordsPlayer,
  chordsTake,
  dueAt,
  isKeepable,
  keepPlay,
  keepTrying,
  meetSteps,
  performanceAt,
  moveChord,
  openLoop,
  remember,
  removeChord,
  playedLoop,
  putBackLoop,
  selectChord,
  selectVoice,
  setBars,
  setChord,
  setHits,
  setNotes,
  shownLoop,
  stepLength,
  togglePin,
  tryDoor,
  setLength,
  setOnChange,
  setPlayKnob,
  toggleHit,
  stepLinger,
  swapVersion,
  takeSteps,
  undo,
  undoKnob,
} from "../src/tabs/chords/chords.ts";
import { shiftWindow, voiceFor, windowFor } from "../src/tabs/chords/keys.ts";
import { createChordPlay, createChordTakePlay, type Performance, soundingAt } from "../src/tabs/chords/player.ts";
import { changeJourney } from "../src/journey.ts";
import { harmony, transport } from "../src/services.ts";
import { saved } from "../src/settings.ts";
import { core } from "../src/tabs/chords/controls.ts";
import { PLAY_KNOBS, WRITE_KNOBS } from "../src/tabs/chords/knobs.ts";
import { addBetween, tools, tryLine } from "../src/tabs/chords/tools.ts";

// Most of these are about the loop as written, which only plays without a road.
changeJourney({ shape: "stay" });

const TICK = 60000 / 120 / 24;
const Cm = createChord(0, "m", 4);
const E: LoopChord = { ...Cm, notes: [40, 56, 59, 64, 67] };

function setup(output: Partial<Performance> = {}) {
  const state = { loop: [Cm, E], channel: 4, bassChannel: 4, split: false, strikeAgain: false, ...output };
  const sent: { on: boolean; channel: number; note: number; step: number; velocity: number }[] = [];
  const bends: { channel: number; value: number }[] = [];
  let now = 1000;
  const transport = new Transport(
    ([status, note, velocity], time) => {
      const channel = (status & 15) + 1;
      if (status >> 4 === 14) bends.push({ channel, value: note + velocity * 128 });
      else sent.push({ on: status >> 4 === 9, channel, note, velocity, step: (time - 1000) / TICK / 6 });
    },
    { now: () => now, every: () => () => {} },
  );
  const player = transport.add(createChordPlay(() => state));
  transport.receive("a", [0xf8], now);
  transport.receive("a", [0xfa], now);
  player.start();
  return {
    state,
    player,
    transport,
    run(steps: number) {
      for (let i = 0; i < steps * 6; i++, now += TICK) transport.receive("a", [0xf8], now);
    },
    ons: (from: number, to: number) =>
      sent.filter(({ on, step }) => on && step >= from - 0.1 && step < to - 0.1).map(({ note }) => note),
    /** Notes started and not ended. */
    hanging: () =>
      sent.reduce((held, { on, channel, note }) => {
        held.delete(`${channel}:${note}`);
        return on ? held.add(`${channel}:${note}`) : held;
      }, new Set<string>()).size,
    sent,
    bends,
  };
}

const play = (part: Partial<PlayKnobs>): PlayKnobs => ({ ...PLAY_START, ...part });

test("strikes each chord once, and lets a note that stays keep ringing", () => {
  const { run, ons, player, hanging } = setup();
  run(12);
  assert.deepEqual(ons(0, 4), Cm.notes);
  assert.deepEqual(ons(4, 8), [40, 56, 59, 64]);
  assert.deepEqual(ons(8, 12), [36, 55, 60, 63]);
  assert.equal(hanging(), 5);
  player.stop();
  assert.equal(hanging(), 0);
});

test("strikes a note that stays again when asked", () => {
  const { run, ons, hanging } = setup({ strikeAgain: true });
  run(8);
  assert.deepEqual(ons(4, 8), E.notes);
  assert.equal(hanging(), 5);
});

test("a change to the sounding chord is heard within a 16th", () => {
  const { run, ons, state, hanging } = setup();
  run(1);
  state.loop = [{ ...Cm, notes: moveVoice(Cm.notes, 4, 1) }, E];
  run(2);
  assert.deepEqual(ons(1, 4), [68]);
  assert.equal(hanging(), 5);
});

test("the bass can have its own channel", () => {
  const { run, sent } = setup({ bassChannel: 9 });
  run(2);
  assert.deepEqual([...new Set(sent.filter(({ channel }) => channel === 9).map(({ note }) => note))], [36]);
});

test("strikes the chord again after a device change ended it", () => {
  const { run, transport, hanging } = setup();
  run(1);
  transport.endNotes();
  assert.equal(hanging(), 0);
  run(1);
  assert.equal(hanging(), 5);
});

test("in the background each chord is struck once and never left hanging", () => {
  const { run, transport, ons, hanging } = setup();
  transport.setBackground(true);
  run(8);
  assert.deepEqual(ons(0, 4), Cm.notes);
  assert.deepEqual(ons(4, 7.5), E.notes);
  assert.equal(hanging(), 0);
});

test("edits a loop, and undoes every change", () => {
  const first = chords.get().loop;
  addChord();
  assert.equal(chords.get().loop.length, 2);
  assert.equal(chords.get().selected, 1);

  tryDoor(E.notes);
  assert.deepEqual(shownLoop(chords.get())[1].notes, E.notes);
  assert.notDeepEqual(chords.get().loop[1].notes, E.notes);
  keepTrying();
  assert.deepEqual(chords.get().loop[1].notes, E.notes);
  assert.equal(chords.get().trying, null);

  stepLength(1);
  assert.equal(chords.get().loop[1].length, 17, "a length is any number of 16ths");
  togglePin(4);
  assert.equal(setChord(1, ""), false);
  assert.equal(setChord(0, "m"), true);
  assert.equal(chords.get().loop[1].notes[4], E.notes[4]);

  remember();
  setNotes(moveVoice(chords.get().loop[1].notes, 1, -1));
  setNotes(moveVoice(chords.get().loop[1].notes, 1, -1));
  removeChord();
  assert.equal(chords.get().loop.length, 1);
  removeChord();
  assert.equal(chords.get().loop.length, 1);
  for (let i = 0; i < 7; i++) undo();
  assert.deepEqual(chords.get().loop, first);
  undo();
  assert.deepEqual(chords.get().loop, first);
});

test("a moved or deleted chord comes back where it was", () => {
  const G = createChord(7, "");
  openLoop([Cm, E, G]);
  const isMoved = (loop: LoopChord[], selected: number) => {
    assert.deepEqual(chords.get().loop, loop);
    assert.equal(chords.get().selected, selected);
  };
  moveChord(-1);
  isMoved([Cm, E, G], 0);
  moveChord(1);
  moveChord(1);
  isMoved([E, G, Cm], 2);
  moveChord(1);
  isMoved([E, G, Cm], 2);
  undo();
  isMoved([E, Cm, G], 1);
  removeChord();
  isMoved([E, G], 0);
  undo();
  isMoved([E, Cm, G], 1);
});

test("the loop length is the bars you set, and changes only with them", () => {
  openLoop([
    { ...Cm, length: 24 },
    { ...E, length: 28 },
  ]);
  const lengths = () => playedLoop(chords.get()).map(({ length }) => length);
  assert.equal(chords.get().bars, 4, "a link without a length opens at the whole bars that hold its chords");
  assert.deepEqual(lengths(), [24, 40]);
  addChord();
  addChord();
  assert.equal(chords.get().bars, 4);
  assert.deepEqual(lengths(), [24, 24, 16]);
  undo();
  undo();
  setBars(2);
  assert.deepEqual(lengths(), [24, 8]);
  setBars(1);
  assert.deepEqual(lengths(), [16]);
  undo();
  undo();
  assert.equal(chords.get().bars, 4);
});

test("a tapped chord is heard alone, and a door after the chord before it", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  openLoop([Cm, E, Cm]);
  const heard: (number | null)[] = [];
  const stop = hearing.onChange((index) => index !== null && heard.push(index));
  selectChord(1);
  t.mock.timers.tick(5000);
  assert.deepEqual(heard, [1]);
  tryDoor(moveVoice(E.notes, 4, 1));
  t.mock.timers.tick(900);
  t.mock.timers.tick(5000);
  assert.deepEqual(heard, [1, 0, 1]);
  assert.equal(hearing.get(), null);
  stop();
});

test("a take strikes every note of every chord, and ends them before the next", () => {
  const { transport, run, sent, hanging } = setup();
  const loop = [Cm, E];
  const take = createTake(transport, {
    length: () => 8,
    begin: () => createChordTakePlay(() => ({ loop, channel: 7, bassChannel: 7, split: false, strikeAgain: false })),
  });
  transport.receive("a", [0xfc], 1000);
  transport.receive("a", [0xfa], 1000);
  take.arm();
  run(12);
  const taken = sent.filter(({ channel }) => channel === 7);
  const notesAt = (from: number, on: boolean) =>
    taken.filter((each) => each.on === on && each.step >= from - 0.1 && each.step < from + 3.9).map(({ note }) => note);
  assert.deepEqual(notesAt(0, true), Cm.notes);
  assert.deepEqual(notesAt(0, false), Cm.notes);
  assert.deepEqual(notesAt(4, true), E.notes);
  assert.deepEqual(notesAt(4, false), E.notes);
  assert.equal(taken.length, 20);
  assert.equal(hanging(), 5, "the other player's chord still rings");
});

test("a voice that lingers stays on the chord before, then falls into place", () => {
  const { run, sent, hanging } = setup({ loop: [Cm, { ...E, linger: [0, 0, 2, 0, 0] }] });
  run(8);
  const second = sent.filter(({ on, step }) => on && step > 3.5 && step < 7.5);
  assert.deepEqual(
    second.map(({ note, step }) => [note, Math.round(step)]),
    [
      [40, 4],
      [56, 4],
      [64, 4],
      [59, 6],
    ],
  );
  const end = sent.find(({ on, note, step }) => !on && note === 60 && step > 1)!;
  assert.equal(Math.round(end.step), 6);
  assert.equal(hanging(), 5);
});

test("Hits strike again inside a chord, and Gate shortens every strike", () => {
  const { run, sent, state, hanging } = setup({ loop: [{ ...Cm, length: 16 }] });
  state.knobs = play({ hits: 0.25 });
  run(16);
  const steps = () => [...new Set(sent.filter(({ on }) => on).map(({ step }) => Math.round(step)))];
  assert.deepEqual(steps(), [0, 4, 8, 12, 16]);
  assert.equal(hanging(), 5);
  const before = sent.length;
  state.knobs = play({ hits: 0.25, gate: 0.5 });
  run(16);
  const ends = sent.slice(before).filter(({ on, step }) => !on && step > 21);
  assert.deepEqual([...new Set(ends.map(({ step }) => Math.round(step)))], [22, 26, 30]);
});

test("Strum starts each voice after the one below", () => {
  const { run, sent } = setup({ knobs: play({ strum: 1 }) });
  run(1);
  const at = sent.filter(({ on }) => on).map(({ step }) => Math.round(step * 2) / 2);
  assert.deepEqual(at, [0, 0.5, 1, 1.5, 2]);
});

test("Voices leaves out the low ones, and ends them at once", () => {
  const { run, state, hanging } = setup();
  run(1);
  state.knobs = play({ voices: 0 });
  run(1);
  assert.equal(hanging(), 3);
});

test("with a channel each, Drift bends every voice on its own and stopping puts it back", () => {
  const { run, bends, player, sent } = setup({ split: true, channel: 14, bassChannel: 1, knobs: play({ drift: 1 }) });
  run(8);
  assert.deepEqual(
    [...new Set(sent.map(({ channel }) => channel))].sort(),
    [1, 1, 14, 15, 16].filter((c, i) => i),
  );
  assert.ok(bends.length > 8);
  player.stop();
  const last = new Map(bends.map(({ channel, value }) => [channel, value]));
  assert.ok([...last.values()].every((value) => value === 8192));
});

test("a take of a busy loop never holds a note past the next strike", () => {
  const { transport, run, sent, player } = setup();
  player.stop();
  const loop = [Cm, { ...E, linger: [0, 0, 2, 0, 0] }];
  const take = createTake(transport, {
    length: () => 8,
    begin: () =>
      createChordTakePlay(() => ({
        loop,
        channel: 7,
        bassChannel: 7,
        split: false,
        strikeAgain: false,
        knobs: play({ hits: 0.5 }),
      })),
  });
  transport.receive("a", [0xfc], 1000);
  transport.receive("a", [0xfa], 1000);
  take.arm();
  run(10);
  const taken = sent.filter(({ channel }) => channel === 7);
  const held = new Set<number>();
  for (const { on, note } of [...taken].sort((a, b) => a.step - b.step)) {
    if (on) assert.ok(!held.has(note));
    if (on) held.add(note);
    else held.delete(note);
  }
  assert.equal(held.size, 0);
});

test("A and B are two loops with their own Undo", () => {
  openLoop([Cm, E]);
  swapVersion();
  assert.deepEqual(chords.get().loop, [Cm, E], "the other version starts as a copy");
  removeChord();
  assert.equal(chords.get().loop.length, 1);
  swapVersion();
  assert.equal(chords.get().loop.length, 2);
  undo();
  assert.equal(chords.get().loop.length, 2, "Undo leaves the other version alone");
  swapVersion();
  undo();
  assert.equal(chords.get().loop.length, 2);
  swapVersion();
});

test("a whole turn of a knob is one change, and pressing it takes back only its own", () => {
  openLoop([Cm, E]);
  const knob = (id: string) => WRITE_KNOBS.find((each) => each.id === id)!;
  knob("shift").turn(1);
  knob("shift").turn(1);
  assert.deepEqual(
    chords.get().loop[0].notes,
    Cm.notes.map((note) => note + 2),
  );
  knob("color").press();
  assert.notDeepEqual(chords.get().loop[0].notes, Cm.notes);
  knob("shift").press();
  assert.deepEqual(chords.get().loop[0].notes, Cm.notes);
  assert.equal(undoKnob("shift"), false);
});

test("every knob can be turned and pressed on any chord", () => {
  assert.equal(WRITE_KNOBS.length, 16);
  assert.equal(new Set(PLAY_KNOBS).size, 16);
  for (const loop of [[Cm], [Cm, E, Cm, E]]) {
    for (const { id, read, turn, press } of WRITE_KNOBS) {
      openLoop(loop);
      for (const steps of [1, -1, 3, -5]) turn(steps);
      const { fill, text } = read(chords.get().loop[chords.get().selected]);
      assert.ok(text.length > 0 && text.length < 7, `${id} shows ${text}`);
      assert.ok(Number.isFinite(fill));
      press();
      assert.ok(chords.get().loop.every(({ notes }) => notes.every((note, i) => !i || note > notes[i - 1])));
    }
  }
});

test("a line is only kept when asked, and an edit drops it", () => {
  openLoop([Cm, Cm, Cm, Cm]);
  selectVoice(4);
  assert.ok(tryLine(1));
  assert.deepEqual(
    shownLoop(chords.get()).map(({ notes }) => notes[4]),
    [0, 1, 2, 3].map((by) => Cm.notes[4] - by),
  );
  assert.equal(tools.get().walk, 1);
  changeNotes(moveVoice(Cm.notes, 0, 1));
  assert.equal(chords.get().trying, null);
  assert.equal(tools.get().walk, null);
  undo();
  assert.ok(tryLine(1));
  keepTrying();
  assert.equal(chords.get().loop[3].notes[4], Cm.notes[4] - 3);
  undo();
});

test("a chord put between two shares the time of the first", () => {
  openLoop([{ ...Cm, length: 16 }, E]);
  addBetween();
  const { loop, selected } = chords.get();
  assert.equal(loop.length, 3);
  assert.equal(selected, 1);
  assert.equal(loop[0].length + loop[1].length, 16);
  assert.deepEqual(loop[2].notes, E.notes);
  undo();
  assert.equal(chords.get().loop.length, 2);
});

test("a ready rhythm replaces the row of hits, and none leaves each chord struck once", () => {
  openLoop([Cm, E]);
  setPlayKnob("start", 0.4);
  setHits([0, 6, 12]);
  assert.deepEqual(hitSteps(chords.get().play), [0, 6, 12]);
  setHits([]);
  assert.equal(hasHits(chords.get().play), false);
});

test("Linger and Pace change what plays, and never the loop as written", () => {
  openLoop([Cm, E]);
  selectChord(1);
  stepLinger(4, 9);
  assert.equal(chords.get().loop[1].linger![4], 2, "a voice lingers for half of its chord at most");
  const { loop } = chords.get();
  setPlayKnob("pace", 0);
  setPlayKnob("color", 1);
  assert.equal(takeSteps(chords.get()), chords.get().bars * 32);
  assert.equal(chords.get().loop, loop);
  assert.equal(chordsPlayer.on, false);
  openLoop([Cm]);
  assert.deepEqual(chords.get().play, PLAY_START, "a loop that is opened plays as written");
});

/** The steps something is struck on, and the lowest note there. */
const strikes = (sent: { on: boolean; step: number; note: number }[]) => [
  ...new Map(sent.filter(({ on }) => on).map(({ step, note }): [number, number] => [Math.round(step), note])),
];
const lowest = (loop: LoopChord[]): LoopChord[] =>
  loop.map((chord) => ({ ...chord, notes: [...chord.notes.slice(1).map((note) => note + 12), chord.notes[0]] }));

test("a chord waits for the next hit, and the one before rings until then", () => {
  // Hits on 0, 3, 6 of 8: the chord that is due at 4 is heard at 6.
  const { run, sent, hanging } = setup({ loop: lowest([Cm, E]), knobs: play({ hits: 3 / 16, span: 6 / 30 }) });
  run(15);
  assert.deepEqual(strikes(sent), [
    [0, 36],
    [3, 36],
    [6, 40],
    [8, 36],
    [11, 36],
    [14, 40],
  ]);
  const end = sent.find(({ on, note, step }) => !on && note === 36 && step > 3.5)!;
  assert.equal(Math.round(end.step), 6);
  assert.equal(hanging(), 5);
});

test("a chord can also be struck as it starts, between the hits", () => {
  const knobs = { ...play({ hits: 3 / 16, span: 6 / 30 }), onChange: true };
  const { run, sent } = setup({ loop: lowest([Cm, E]), knobs });
  run(7);
  assert.deepEqual(strikes(sent), [
    [0, 36],
    [3, 36],
    [4, 40],
    [6, 40],
  ]);
});

test("Push changes the chords early or late, without moving the hits", () => {
  const early = setup({ loop: lowest([Cm, E]), knobs: play({ push: 0.5 + 1 / 16 }) });
  early.run(8);
  assert.deepEqual(strikes(early.sent), [
    [0, 36],
    [3, 40],
    [7, 36],
  ]);
  const late = setup({ loop: lowest([Cm, E]), knobs: play({ push: 0.5 - 1 / 16 }) });
  late.run(8);
  assert.deepEqual(strikes(late.sent).slice(-2), [
    [1, 36],
    [5, 40],
  ]);
  const hits = setup({ loop: lowest([Cm, E]), knobs: play({ hits: 0.5, push: 0.5 + 1 / 16 }) });
  hits.run(5);
  assert.deepEqual(strikes(hits.sent), [
    [0, 36],
    [2, 36],
    [4, 40],
  ]);
});

test("a muted loop is silent, and ends what rings", () => {
  const { run, state, sent, hanging } = setup();
  run(1);
  state.muted = true;
  run(8);
  assert.equal(hanging(), 0);
  assert.equal(sent.filter(({ on }) => on).length, 5);
});

test("a take with late chords starts with the chord that rings from the end of the loop", () => {
  const { transport, run, sent, player } = setup();
  player.stop();
  const loop = lowest([Cm, E]);
  const take = createTake(transport, {
    length: () => 8,
    begin: () =>
      createChordTakePlay(() => ({
        ...{ loop, channel: 7, bassChannel: 7, split: false, strikeAgain: false },
        knobs: play({ push: 0.5 - 2 / 16 }),
      })),
  });
  transport.receive("a", [0xfc], 1000);
  transport.receive("a", [0xfa], 1000);
  take.arm();
  run(10);
  assert.deepEqual(strikes(sent.filter(({ channel }) => channel === 7)), [
    [0, 40],
    [2, 36],
    [6, 40],
  ]);
});

test("hits are tapped in, move with Start, and go back to even with Hits", () => {
  openLoop([Cm]);
  for (const step of [0, 3, 10]) toggleHit(step);
  assert.deepEqual(hitSteps(chords.get().play), [0, 3, 10]);
  setPlayKnob("start", 2 / 15);
  assert.deepEqual(hitSteps(chords.get().play), [2, 5, 12]);
  toggleHit(5);
  assert.deepEqual(hitSteps(chords.get().play), [2, 12]);
  setPlayKnob("span", 1);
  assert.deepEqual(hitSteps(chords.get().play), [2, 12], "a longer row starts on the same step");
  setPlayKnob("span", 14 / 30);
  setPlayKnob("hits", 0);
  assert.deepEqual(hitSteps(chords.get().play), []);
  setPlayKnob("start", 0);
  setPlayKnob("hits", 5 / 16);
  assert.deepEqual(hitGaps(chords.get().play), [4, 3, 3, 3, 3]);
});

test("a loop can be as long as its chords, and a take lasts until the hits meet them again", () => {
  openLoop([Cm, E]);
  selectChord(0);
  setLength(7);
  setBars(0);
  assert.equal(takeSteps(chords.get()), 11);
  setPlayKnob("hits", 3 / 16);
  setPlayKnob("span", 6 / 30);
  assert.equal(meetSteps(chords.get()), 88);
  assert.equal(takeSteps(chords.get()), 88);
  setPlayKnob("span", 1);
  assert.equal(takeSteps(chords.get()), 11, "too long for a box's pattern, so only the loop");
  setLength(999);
  assert.equal(chords.get().loop[0].length, 64);
  setLength(0);
  assert.equal(chords.get().loop[0].length, 1);
});

test("Keep writes what is heard into the loop, and Undo brings the knobs back", () => {
  openLoop([Cm, E]);
  assert.equal(isKeepable(chords.get()), false);
  setPlayKnob("shade", 0.25);
  setPlayKnob("register", 0.75);
  setPlayKnob("hits", 0.5);
  const heard = performanceAt(0).loop.map(({ notes }) => notes);
  keepPlay();
  assert.deepEqual(
    chords.get().loop.map(({ notes }) => notes),
    heard,
  );
  assert.deepEqual(
    performanceAt(0).loop.map(({ notes }) => notes),
    heard,
  );
  assert.equal(isKeepable(chords.get()), false);
  assert.equal(chords.get().play.hits, 0.5, "the rhythm stays as it is");
  setPlayKnob("hits", 0.25);
  undo();
  assert.deepEqual(chords.get().loop, [Cm, E]);
  assert.deepEqual([chords.get().play.shade, chords.get().play.register], [0.25, 0.75]);
  assert.equal(chords.get().play.hits, 0.25, "only the knobs Keep moved come back");
});

test("the knobs saved before Hits sound as they did", () => {
  const before = { density: 0.25, shift: 0.2, drop: 0.3 };
  saved.chords = { loop: [Cm, E], bars: 1, play: before };
  putBackLoop();
  const { play, muted } = chords.get();
  assert.deepEqual([play.hits, play.start, play.onChange, play.drop, muted], [0.25, 0.2, true, 0.3, false]);
  // The first chord starts at 0 and the second at 4, and the row adds 3, 7, 11 and 15.
  assert.deepEqual(hitSteps(play), [3, 7, 11, 15]);
  const { run, sent } = setup({ loop: lowest([Cm, E]), knobs: { ...play, drop: 0 }, strikeAgain: true });
  run(8);
  assert.deepEqual(
    strikes(sent).map(([step]) => step),
    [0, 3, 4, 7, 8],
  );
});

test("on an E16 one click is one step, and taps mute, choose when chords strike, undo and keep", () => {
  openLoop([Cm, E]);
  const knob = (short: string) => core().find((each) => each?.short === short)!;
  knob("Hits").turn(5);
  knob("Span").turn(-3);
  knob("Strt").turn(2);
  knob("Push").turn(3);
  assert.deepEqual(
    ["Hits", "Span", "Strt", "Push"].map((short) => knob(short).read().text),
    ["5", "13", "3", "+3"],
  );
  knob("Span").tap!();
  assert.equal(knob("Span").read().text, "16");
  assert.equal(knob("Strt").read().text, "3");
  assert.equal(knob("Hits").tap!(), "Chords muted");
  assert.equal(chords.get().muted, true);
  knob("Hits").tap!();
  knob("Strt").tap!();
  assert.equal(chords.get().play.onChange, true);
  assert.equal(knob("Keep").tap!(), "No changes");
  knob("Rgst").turn(1);
  assert.equal(knob("Keep").tap!(), "Kept");
  assert.notDeepEqual(chords.get().loop, [Cm, E]);
  knob("Undo").tap!();
  assert.deepEqual(chords.get().loop, [Cm, E]);
  for (const each of core()) {
    if (!each) continue;
    for (const { short, read } of each.second ? [each, each.second] : [each]) {
      assert.ok(short.length <= 4);
      assert.ok(Number.isFinite(read().fill));
    }
  }
});

test("a 25-key piano starts where it shows the selected chord, then the loop, near its usual place", () => {
  assert.equal(windowFor([55, 60, 63, 67], [55, 60, 63, 67], 48), 48);
  assert.equal(windowFor([36], [36, 32], 24), 24);
  assert.equal(windowFor([60, 67, 76, 79], [55, 60, 63, 67, 60, 67, 76, 79], 48), 60, "the selected chord comes first");
  assert.equal(windowFor([50, 55, 60, 65], [50, 55, 60, 65, 84], 48), 48);
  assert.deepEqual([shiftWindow(48, 1), shiftWindow(72, 1), shiftWindow(24, -1)], [60, 72, 24]);
});

test("a tapped key only moves a voice of its own piano, without crossing another", () => {
  assert.equal(voiceFor(Cm.notes, 57, 4, [1, 2, 3, 4]), 1);
  assert.equal(voiceFor(Cm.notes, 30, 4, [1, 2, 3, 4]), null);
  assert.equal(voiceFor(Cm.notes, 57, 0, [0]), null);
  assert.equal(voiceFor(Cm.notes, 41, 0, [0]), 0);
});

test("the pianos show what sounds: the chord that still rings, and nothing after a short gate or when muted", () => {
  const performance: Performance = {
    ...{ loop: [Cm, E], channel: 4, bassChannel: 4, split: false, strikeAgain: false },
    knobs: play({ hits: 3 / 16, span: 6 / 30 }),
  };
  assert.deepEqual(soundingAt(5, performance), Cm.notes);
  assert.deepEqual(soundingAt(6, performance), E.notes);
  const silent = [null, null, null, null, null];
  const short = { ...performance, knobs: { ...performance.knobs!, gate: 0.3 } };
  assert.deepEqual(soundingAt(5, short), silent);
  assert.deepEqual(soundingAt(6, { ...performance, muted: true }), silent);
});

/**
 * Plays a loop on a box's clock. `to` goes on to a step, and `now` says which chord is
 * due there or some steps later, and how many 16ths into it.
 */
function playing(loop: LoopChord[], bars: number) {
  openLoop(loop, bars);
  const real = performance.now;
  let time = real.call(performance) + 10_000;
  let tick = -1;
  performance.now = () => time;
  const receive = (status: number) => transport.receive("box", [status], time);
  receive(0xf8);
  receive(0xfa);
  chordsPlayer.start();
  const step = () => tick / 6;
  return {
    to(next: number) {
      for (; tick < next * 6; tick++) {
        time += TICK;
        receive(0xf8);
      }
    },
    now(later = 0) {
      const { index, done } = dueAt(step() + later);
      const played = performanceAt(step() + later).loop[index];
      // The other tabs follow the same chord.
      assert.equal(harmony.chordAt(step() + later).root, identify(played.notes).root);
      return [index, Math.round(done * played.length)];
    },
    restart() {
      tick = -1;
      receive(0xfa);
    },
    stop() {
      chordsPlayer.stop();
      receive(0xfc);
      performance.now = real;
    },
  };
}
const four = [0, 5, 7, 2].map((root) => createChord(root, "m", 8));

test("a loop whose lengths change while it plays stays on its chord", () => {
  const { to, now, restart, stop } = playing(four, 0);
  to(42);
  assert.deepEqual(now(), [1, 2], "the second time round, on the second chord");
  selectChord(0);
  setLength(13);
  assert.deepEqual(
    [now(), now(5), now(6)],
    [
      [1, 2],
      [1, 7],
      [2, 0],
    ],
  );
  setLength(3);
  assert.deepEqual(now(), [1, 2]);
  selectChord(1);
  setLength(20);
  assert.deepEqual(
    [now(), now(17), now(18)],
    [
      [1, 2],
      [1, 19],
      [2, 0],
    ],
  );
  setLength(1);
  assert.deepEqual(
    [now(), now(1)],
    [
      [1, 0],
      [2, 0],
    ],
    "shorter than where it is, so the next one follows",
  );
  undo();
  restart();
  to(3);
  assert.deepEqual(now(), [1, 0], "a song that starts again starts at the top, and the first chord is 3 long now");
  stop();
});

test("adding, deleting and moving chords, bars and Pace keep the place too", () => {
  const { to, now, stop } = playing(four, 0);
  to(18);
  assert.deepEqual(now(), [2, 2]);
  selectChord(0);
  addChord();
  assert.deepEqual(now(), [3, 2]);
  removeChord();
  assert.deepEqual(now(), [2, 2]);
  selectChord(2);
  moveChord(1);
  assert.deepEqual(now(), [3, 2]);
  moveChord(-1);
  assert.deepEqual(now(), [2, 2]);
  setPlayKnob("pace", 0);
  assert.deepEqual(
    [now(), now(12)],
    [
      [2, 4],
      [3, 0],
    ],
  );
  setPlayKnob("pace", 1);
  assert.deepEqual(
    [now(), now(3)],
    [
      [2, 1],
      [3, 0],
    ],
  );
  setPlayKnob("pace", 0.5);
  assert.deepEqual(now(), [2, 2]);
  removeChord();
  assert.deepEqual(now(1), [2, 0], "the chord after a deleted one starts at once");
  undo();
  setBars(1);
  assert.deepEqual(now(1), [0, 0], "a chord past the end makes way for the top");
  stop();
});

test("Push still moves the chords, and nothing else moves the loop", () => {
  const { to, now, stop } = playing(four, 2);
  to(18);
  setPlayKnob("push", 0.5 + 3 / 16);
  assert.deepEqual(now(), [2, 5]);
  setPlayKnob("push", 0.5);
  setPlayKnob("color", 0.75);
  setPlayKnob("hits", 0.5);
  selectChord(2);
  changeNotes(moveVoice(chords.get().loop[2].notes, 0, 1));
  assert.equal(performanceAt(18).moved, 0);
  stop();
});

test("the other version carries on from the same time after its top", () => {
  const { to, now, stop } = playing(four, 0);
  to(42);
  swapVersion();
  assert.deepEqual(now(), [1, 2], "a copy is in the same place");
  removeChord();
  selectChord(0);
  setLength(4);
  const place = () => {
    const [index, inside] = now();
    return performanceAt(0)
      .loop.slice(0, index)
      .reduce((sum, { length }) => sum + length, inside);
  };
  const before = place();
  swapVersion();
  assert.equal(place(), before);
  stop();
});

test("a take starts at the first chord, wherever the loop was", () => {
  const { to, now, stop } = playing(four, 0);
  to(10);
  selectChord(0);
  setLength(11);
  assert.notEqual(performanceAt(11).moved, 0);
  chordsTake.arm();
  to(35);
  assert.equal(chordsTake.state.get().phase, "recording");
  assert.equal(chordsPlayer.on, false);
  assert.deepEqual(now(), [0, 0]);
  chordsTake.cancel();
  stop();
});

test("a loop that stays in its place strikes nothing again", () => {
  const { run, state, ons, sent, hanging } = setup();
  run(6);
  const before = sent.length;
  state.loop = [{ ...Cm, length: 7 }, E];
  state.moved = 3;
  run(1);
  assert.equal(sent.length, before, "the second chord rings on");
  run(2);
  assert.deepEqual(ons(8, 9), [36, 55, 60, 63]);
  assert.equal(hanging(), 5);
});
