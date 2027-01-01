import assert from "node:assert/strict";
import test from "node:test";
import { splitChordName } from "../src/ChordCell/splitChordName.ts";

test("a chord's name is split into its root and the rest", () => {
  const split = (name: string) => Object.values(splitChordName(name));
  assert.deepEqual(split("C"), ["C", ""]);
  assert.deepEqual(split("Cm7"), ["Cm", "7"]);
  assert.deepEqual(split("A♭maj7/C"), ["A♭", "maj7/C"]);
  assert.deepEqual(split("F♯m(add9)/E"), ["F♯m", "add9/E"]);
  assert.deepEqual(split("C5"), ["C", "5"]);
  assert.deepEqual(split("C D♭ E"), ["…", ""]);
});
