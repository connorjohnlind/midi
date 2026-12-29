import assert from "node:assert/strict";
import { test } from "node:test";
import { createChord, createTake, type LoopChord, moveVoice, Transport } from "@connorjohnlind/midi";
import {
  addChord,
  chords,
  hearing,
  keepDoor,
  moveChord,
  openLoop,
  remember,
  removeChord,
  playedLoop,
  selectChord,
  setBars,
  setChord,
  setNotes,
  shownLoop,
  stepLength,
  togglePin,
  tryDoor,
  undo,
} from "../src/tabs/chords/chords.ts";
import { createChordPlay, createChordTakePlay } from "../src/tabs/chords/player.ts";

const TICK = 60000 / 120 / 24;
const Cm = createChord(0, "m", 4);
const E: LoopChord = { ...Cm, notes: [40, 56, 59, 64, 67] };

function setup(output: Partial<Parameters<typeof createChordPlay>[0] extends () => infer R ? R : never> = {}) {
  const state = { loop: [Cm, E], channel: 4, bassChannel: 4, strikeAgain: false, ...output };
  const sent: { on: boolean; channel: number; note: number; step: number }[] = [];
  let now = 1000;
  const transport = new Transport(
    ([status, note], time) =>
      sent.push({ on: status >> 4 === 9, channel: (status & 15) + 1, note, step: (time - 1000) / TICK / 6 }),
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
  };
}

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
  keepDoor();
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
    begin: () => createChordTakePlay({ loop, channel: 7, bassChannel: 7, strikeAgain: false }),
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
