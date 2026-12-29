import assert from "node:assert/strict";
import { test } from "node:test";
import { mutateLoop, performLoop, PLAY_START, strikeAt } from "../src/engine/chordMotion.ts";
import { bridge, holdBass, line } from "../src/engine/chordPath.ts";
import { CHORD_TYPES, createChord, identify, type LoopChord, nameOf } from "../src/engine/chords.ts";
import { basses, colors, revoice, shades, shift, spreads, turnTo } from "../src/engine/chordTools.ts";

const chord = (notes: number[], length = 16, pins: number[] = []): LoopChord => ({
  length,
  notes,
  pins: notes.map((_, i) => pins.includes(i)),
});
const Cm = chord([36, 55, 60, 63, 67]);
const E = chord([40, 56, 59, 64, 68]);
const names = (list: number[][]) => list.map(nameOf);
const everyChord = CHORD_TYPES.flatMap(({ id }) => Array.from({ length: 12 }, (_, root) => createChord(root, id)));
const isInOrder = (notes: number[]) => notes.every((note, i) => !i || note > notes[i - 1]);

test("Shade borrows the chord from darker and brighter scales", () => {
  assert.deepEqual(names(shades(Cm, 0).list), ["Cdim", "Cm", "C"]);
  const F = chord([41, 53, 60, 65, 69]);
  assert.ok(names(shades(F, 0).list).includes("Fm"), "F minor in C, from the darker scale");
  const D = chord([38, 57, 62, 65, 69]);
  assert.ok(names(shades(D, 0).list).includes("D♭"), "the lowered second");
});

test("Color goes from bare to clouded on the same root", () => {
  const { list, at } = colors(Cm);
  assert.equal(nameOf(list[0]), "C5");
  assert.equal(nameOf(list.at(-1)!), "Cm11");
  assert.equal(nameOf(list[at]), "Cm");
  assert.ok(list.every((notes) => identify(notes).root === 0));
});

test("every tool keeps the notes in order and the pinned ones in place", () => {
  for (const each of everyChord) {
    for (const pins of [[], [0], [4], [1, 3]]) {
      const pinned = chord(each.notes, 16, pins);
      const results = [
        ...shades(pinned, 0).list,
        ...colors(pinned).list,
        ...spreads(pinned).list,
        ...basses(pinned, Cm).map(({ notes }) => notes),
        revoice(pinned, 2),
        revoice(pinned, -2),
        shift(pinned, 1) ?? each.notes,
      ];
      for (const notes of results) {
        assert.ok(isInOrder(notes));
        for (const pin of pins) assert.equal(notes[pin], each.notes[pin]);
      }
    }
  }
});

test("Spread and Register keep the chord", () => {
  for (const each of everyChord) {
    const tones = (notes: number[]) => [...new Set(notes.slice(1).map((note) => note % 12))].sort().join();
    for (const notes of [...spreads(each).list, revoice(each, 1), revoice(each, -1)]) {
      assert.equal(tones(notes), tones(each.notes));
    }
  }
});

test("a turn stops at the ends, and starts at the closest from a chord outside the list", () => {
  const choices = colors(Cm);
  assert.deepEqual(turnTo(choices, Cm.notes, 99), choices.list.at(-1));
  assert.deepEqual(turnTo({ list: choices.list, at: -1 }, Cm.notes, 1), Cm.notes);
  assert.deepEqual(turnTo({ list: [], at: -1 }, Cm.notes, 1), Cm.notes);
});

test("a bridge moves a little at each step and shares out the time", () => {
  const path = bridge([Cm, E], 0, 1, 3)!;
  assert.deepEqual(names(path.map(({ notes }) => notes)), ["Cm", "A♭maj7", "A♭", "G♯m", "E"]);
  assert.deepEqual(
    path.map(({ length }) => length),
    [4, 4, 4, 4, 16],
  );
  const back = bridge([Cm, E], 1, 0, 2)!;
  assert.equal(back.length, 4);
  assert.equal(bridge([chord(Cm.notes, 4), E], 0, 1, 3), null, "there is no time for four chords in one beat");
});

test("a line walks one voice and finds chords for its notes", () => {
  const loop = [Cm, Cm, Cm, Cm];
  const tops = (by: number, scale?: number[]) =>
    line(loop, 0, { voice: 4, by, scale, through: 3 })!.map(({ notes }) => notes[4]);
  assert.deepEqual(tops(-1), [67, 66, 65, 64]);
  assert.deepEqual(tops(-1, [0, 2, 3, 5, 7, 8, 10]), [67, 65, 63, 62]);
  assert.deepEqual(tops(0), [67, 67, 67, 67]);
  const bass = line(loop, 0, { voice: 0, by: -1, through: 3 })!;
  assert.deepEqual(
    bass.map(({ notes }) => notes[0]),
    [36, 35, 34, 33],
  );
  assert.ok(bass.every(({ notes }) => identify(notes).type));
  const pinned = [Cm, chord(Cm.notes, 16, [4]), Cm];
  assert.equal(line(pinned, 0, { voice: 4, by: -1, through: 2 }), null, "a pin on the line's voice is in the way");
  assert.deepEqual(line(pinned, 0, { voice: 1, by: -1, through: 2 })![1].notes[4], 67);
});

test("a held bass goes under every chord it fits", () => {
  assert.deepEqual(
    holdBass([Cm, E], 0).map(({ notes }) => notes[0]),
    [36, 36],
  );
});

test("the Play knobs change nothing where they start", () => {
  const loop = [Cm, E];
  assert.deepEqual(performLoop(loop, PLAY_START, 0), loop);
  assert.equal(mutateLoop(loop, PLAY_START, 3), loop);
  assert.deepEqual(Array.from({ length: 16 }, (_, step) => strikeAt(step, 0, 0, PLAY_START)).filter(Boolean), [100]);
});

test("Mutate swaps one chord at most, never a pinned note, and the same round always sounds the same", () => {
  const loop = [Cm, chord(E.notes, 16, [3])];
  const knobs = { ...PLAY_START, mutate: 1 };
  const rounds = Array.from({ length: 20 }, (_, round) => mutateLoop(loop, knobs, round));
  assert.ok(rounds.some((now) => now[1].notes.join() !== E.notes.join()));
  for (const [i, now] of rounds.entries()) {
    assert.equal(now[0], Cm);
    assert.equal(now[1].notes[3], E.notes[3]);
    assert.deepEqual(mutateLoop(loop, knobs, i), now);
  }
});
