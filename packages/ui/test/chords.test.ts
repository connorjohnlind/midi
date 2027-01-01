import assert from "node:assert/strict";
import { test } from "node:test";
import { splitNumeral } from "../src/Chords/components/ChordsChart/utils/splitNumeral.ts";
import { createBarPattern, createChartRows } from "../src/Chords/components/ChordsChart/utils/chartUtils.ts";

const chord = (numeral: string, beat: number, beatDuration: number, numeralSubscript?: string) => ({
  label: numeral,
  numeral,
  numeralSubscript,
  beat,
  beatDuration,
  time: beat - 1,
  duration: beatDuration,
  notes: [],
});

const barOf = (index: number, numerals: string[]) => {
  const bar = { index, beat: 1 + index * 4, beats: 4, time: index * 4, duration: 4 };
  const each = 4 / numerals.length;
  const placed = numerals.map((numeral, i) => {
    const beat = bar.beat + i * each;
    return { beat, endBeat: beat + each, index: i, segment: chord(numeral, beat, each) };
  });
  return { ...createBarPattern(bar, placed), repeatOfPrevious: false };
};

test("a numeral goes on two lines", () => {
  const split = (numeral: string, added?: string) => splitNumeral(chord(numeral, 1, 4, added));
  assert.deepEqual(split("ii"), { name: "ii", detail: "" });
  assert.deepEqual(split("V7/vi"), { name: "V", detail: "7/vi" });
  assert.deepEqual(split("i7sus2"), { name: "i", detail: "7sus2" });
  assert.deepEqual(split("♯iv°7", "lyd"), { name: "♯iv°", detail: "7 (lyd)" });
});

test("bars that hold too much share a line with fewer", () => {
  const lines = (numerals: string[], isNarrow: boolean) =>
    createChartRows(
      Array.from({ length: 4 }, (_, i) => barOf(i, numerals)),
      isNarrow,
    ).map((row) => row.length);
  assert.deepEqual(lines(["I"], true), [4]);
  assert.deepEqual(lines(["Imaj7", "V7/vi", "vi7", "IVmaj7"], true), [2, 2]);
  assert.deepEqual(lines(["Imaj7", "V7/vi", "vi7", "IVmaj7"], false), [4]);
});
