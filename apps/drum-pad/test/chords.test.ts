import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChord,
  createTake,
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
  keepTrying,
  moveChord,
  openLoop,
  remember,
  removeChord,
  playedLoop,
  selectChord,
  selectVoice,
  setBars,
  setChord,
  setNotes,
  shownLoop,
  stepLength,
  togglePin,
  tryDoor,
  setPlayKnob,
  stepLinger,
  swapVersion,
  takeSteps,
  undo,
  undoKnob,
} from "../src/tabs/chords/chords.ts";
import { createChordPlay, createChordTakePlay, type Performance } from "../src/tabs/chords/player.ts";
import { PLAY_KNOBS, WRITE_KNOBS } from "../src/tabs/chords/knobs.ts";
import { tools, tryBridge, tryLine } from "../src/tabs/chords/tools.ts";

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
  assert.equal(chords.get().loop[1].length, 20);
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

test("Density strikes again inside a chord, and Gate shortens every strike", () => {
  const { run, sent, state, hanging } = setup({ loop: [{ ...Cm, length: 16 }] });
  state.knobs = play({ density: 0.25 });
  run(16);
  const steps = () => [...new Set(sent.filter(({ on }) => on).map(({ step }) => Math.round(step)))];
  assert.deepEqual(steps(), [0, 4, 8, 12]);
  assert.equal(hanging(), 5);
  const before = sent.length;
  state.knobs = play({ density: 0.25, gate: 0.5 });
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
        knobs: play({ density: 0.5 }),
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

test("a line or bridge is only kept when asked, and an edit drops it", () => {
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
  openLoop([{ ...Cm, length: 16 }, E]);
  assert.ok(tryBridge(1, 3));
  keepTrying();
  assert.equal(chords.get().loop.length, 5);
  assert.equal(
    chords
      .get()
      .loop.slice(0, 4)
      .reduce((sum, { length }) => sum + length, 0),
    16,
  );
  undo();
  assert.equal(chords.get().loop.length, 2);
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
