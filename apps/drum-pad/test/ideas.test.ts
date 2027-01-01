import assert from "node:assert/strict";
import { test } from "node:test";
import { createChord, identify, type Key, MAX_CHORDS, nameOf } from "@connorjohnlind/midi";
import { chordIdeas, loopIdeas, nextIdeas, startIdeas } from "../src/tabs/chords/ideas.ts";

const key: Key = { root: 0, mode: "minor" };
const loop = [createChord(0, "m9"), createChord(8, "maj7"), createChord(1, "maj7")];
const every = (selected: number) => nextIdeas(loop, selected, key).flatMap(({ ideas }) => ideas);

test("each idea is a different chord with a name, and changes only the next one", () => {
  for (const selected of [0, 1, 2]) {
    const ideas = every(selected);
    const names = ideas.map(({ name }) => name);
    assert.equal(new Set(names).size, names.length);
    for (const idea of ideas) {
      const notes = idea.loop[selected + 1].notes;
      assert.ok(identify(notes).type, idea.name);
      assert.ok(notes.every((note, i) => !i || note > notes[i - 1]));
      assert.notEqual(idea.name, nameOf(loop[selected].notes));
      idea.loop.forEach((chord, i) => i === selected + 1 || assert.equal(chord, loop[i]));
    }
  }
});

test("Double meaning moves only the bass, and Hanging keeps it", () => {
  const now = loop[0].notes;
  const of = (word: string) => every(0).filter((idea) => idea.word === word);
  assert.ok(of("Double meaning").length && of("Hanging").length);
  for (const idea of of("Double meaning")) assert.deepEqual(idea.loop[1].notes.slice(1), now.slice(1));
  for (const idea of of("Hanging")) assert.equal(idea.loop[1].notes[0], now[0]);
});

test("the ways back appear once there is somewhere to go back to", () => {
  const groups = (selected: number) => nextIdeas(loop, selected, key).map(({ name }) => name);
  assert.ok(!groups(0).includes("Come back"));
  assert.ok(groups(2).includes("Come back"));
  assert.equal(every(2).find(({ word }) => word === "Home")?.name, nameOf(loop[0].notes));
});

test("a full loop has no room for another chord", () => {
  assert.deepEqual(nextIdeas(Array(MAX_CHORDS).fill(loop[0]), MAX_CHORDS - 1, key), []);
});

test("the same chord leads on in other ways after another chord, and what the two did comes first", () => {
  const after = (root: number, type: string) =>
    nextIdeas([loop[0], createChord(root, type), createChord(5, "m9")], 2, key);
  const names = (groups: ReturnType<typeof after>) => groups.flatMap(({ ideas }) => ideas.map(({ name }) => name));
  const one = after(8, "maj7");
  const other = names(after(1, "maj7"));
  assert.match(one[0].name, /^A♭maj7 to Fm9/);
  assert.ok(one[0].ideas.length >= 8);
  assert.ok(names(one).filter((name) => !other.includes(name)).length >= 7);
});

test("a chord from outside brings the ways back to the top, and a long stay the ways out", () => {
  const order = (...chords: [number, string][]) => {
    const made = chords.map(([root, type]) => createChord(root, type));
    return nextIdeas(made, made.length - 1, key).map(({ name }) => name);
  };
  assert.equal(order([0, "m9"], [8, "maj7"], [6, "m9"])[1], "Come back");
  assert.equal(order([0, "m9"], [8, "maj9"], [3, "maj9"], [5, "m9"])[1], "Step outside");
});

test("a loop can begin from many chords, and any draw gives others", () => {
  const names = (seed: number) => startIdeas([loop[0]], key, seed)[0].ideas.map(({ name }) => name);
  assert.ok(names(0).length >= 10 && names(5).length >= 8);
  assert.notDeepEqual(names(0), names(5));
});

test("a chord can give its place to others under the same top note, and a loop can turn, go back or fill up", () => {
  const others = chordIdeas(loop, 1).find(({ name }) => name === "Another chord in its place")!.ideas;
  assert.ok(others.length >= 4);
  for (const idea of others) assert.equal(idea.loop[1].notes.at(-1), loop[1].notes.at(-1));
  const order = loopIdeas(loop, 0).find(({ name }) => name === "The order")!.ideas;
  const length = (chords: typeof loop) => chords.reduce((sum, chord) => sum + chord.length, 0);
  assert.deepEqual(
    order.map(({ word, loop: made }) => [word, made.length, length(made)]),
    [
      ["One later", 3, 48],
      ["Backwards", 3, 48],
      ["In between", 6, 48],
    ],
  );
});
