import assert from "node:assert/strict";
import { test } from "node:test";
import { GENRES, PATTERN_KINDS, patternsOf } from "@connorjohnlind/midi";

const LOW_HALF = 0;
const TOP_HALF = 1;

test("every genre has at least a dozen different low halves and two dozen top ones, one bar each", () => {
  for (const genre of GENRES)
    PATTERN_KINDS.forEach(({ name, parts }, kind) => {
      const patterns = patternsOf(genre, kind);
      const least = kind === LOW_HALF ? 12 : kind === TOP_HALF ? 24 : 0;
      assert.ok(patterns.length >= least, `${genre.name} ${name} ${patterns.length}`);
      assert.equal(new Set(patterns.map(String)).size, patterns.length, `${genre.name} ${name}`);
      for (const lines of patterns) {
        assert.equal(lines.length, parts.length);
        for (const line of lines) assert.equal(line.length, 16);
        assert.ok(lines.flat().some(Boolean));
      }
    });
});

test("patterns that follow each other differ in more than one line", () => {
  for (const genre of GENRES) {
    const [first, second] = patternsOf(genre, LOW_HALF);
    assert.notDeepEqual(first[0], second[0]);
    assert.notDeepEqual(first[1], second[1]);
  }
});
