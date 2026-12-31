import assert from "node:assert/strict";
import { test } from "node:test";
import { createChord, identify, type Key, MAX_CHORDS, nameOf } from "@connorjohnlind/midi";
import { nextIdeas } from "../src/tabs/chords/ideas.ts";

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
  assert.equal(groups(2).at(-1), "Come back");
  assert.equal(every(2).find(({ word }) => word === "Home")?.name, nameOf(loop[0].notes));
});

test("a full loop has no room for another chord", () => {
  assert.deepEqual(nextIdeas(Array(MAX_CHORDS).fill(loop[0]), MAX_CHORDS - 1, key), []);
});
