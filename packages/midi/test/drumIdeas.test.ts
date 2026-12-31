import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beatIdeas,
  fewestMarked,
  FIRST_BEAT,
  HIT,
  type Hits,
  lineIdeas,
  lineOf,
  evenLine,
  linesAt,
  ALL_START,
} from "@connorjohnlind/midi";

const line = (text: string): Hits => [...text].map((each) => (each === "x" ? HIT : 0));
const BEAT = ["x...x...x...x...", "....x.......x...", "..x...x..x..x..x", ".x.....x....x..."].map(line);
const ROLES = [0, 1, 2, 3];

test("every device finds something to do in a plain beat, to one line at a time", () => {
  const ideas = beatIdeas(BEAT, ROLES);
  assert.equal(ideas.length, 10);
  for (const { beat, line: changed } of ideas) {
    assert.deepEqual(
      beat.flatMap((hits, i) => (String(hits) === String(BEAT[i]) ? [] : [i])),
      [changed],
    );
  }
});

test("however many moves are kept, beat 1 and the pulse stay", () => {
  for (let walk = 0; walk < 600; walk++) {
    let beat = walk % 2 ? FIRST_BEAT : BEAT;
    for (let move = 0; move < 12; move++) {
      const only = (walk + move) % 5;
      const ideas = only < 4 ? lineIdeas(beat, only, ROLES) : beatIdeas(beat, ROLES);
      if (!ideas.length) continue;
      beat = ideas[(walk * 7 + move * 3) % ideas.length].beat;
      assert.ok(beat[0][0], "the kick keeps beat 1");
      assert.ok(fewestMarked(beat) >= 2);
      assert.ok(beat.every(({ length }) => length >= 12 && length <= 64));
    }
  }
});

test("a line made from an idea plays exactly its hits", () => {
  const own = evenLine(7, 0);
  for (const { beat } of beatIdeas(BEAT, ROLES)) {
    const lines = beat.map((hits) => lineOf(hits, own));
    linesAt([lines, lines], ALL_START, 0).forEach(({ cells }, i) =>
      assert.deepEqual(
        cells.map(({ hit, written }) => (hit ? (written ?? HIT) : 0)),
        beat[i],
      ),
    );
  }
});

test("an empty line gets places to start", () => {
  const ideas = lineIdeas([BEAT[0], line("................")], 1, ROLES);
  assert.equal(ideas.length, 5);
});

test("the first beat has every device to offer, off the beat first", () => {
  const ideas = beatIdeas(FIRST_BEAT, ROLES);
  assert.equal(ideas.length, 10);
  assert.equal(ideas[0].name, "Off the beat");
});
