import assert from "node:assert/strict";
import { test } from "node:test";
import { GENRES, HALVES, type Half, patternsOf } from "@connorjohnlind/midi";

test("every genre has at least a dozen different bottoms and two dozen tops, one bar each", () => {
  for (const genre of GENRES)
    for (const [half, least] of [
      ["bottom", 12],
      ["top", 24],
    ] as [Half, number][]) {
      const patterns = patternsOf(genre, half);
      assert.ok(patterns.length >= least, `${genre.name} ${half} ${patterns.length}`);
      assert.equal(new Set(patterns.map(String)).size, patterns.length, `${genre.name} ${half}`);
      for (const lines of patterns) {
        assert.equal(lines.length, HALVES[half].length);
        for (const line of lines) assert.equal(line.length, 16);
        assert.ok(lines.flat().some(Boolean));
      }
    }
});

test("patterns that follow each other differ in more than one line", () => {
  for (const genre of GENRES) {
    const [first, second] = patternsOf(genre, "bottom");
    assert.notDeepEqual(first[0], second[0]);
    assert.notDeepEqual(first[1], second[1]);
  }
});
