import assert from "node:assert/strict";
import { test } from "node:test";
import { chords, isEmpty, putBackLoop } from "../src/tabs/chords/chords.ts";
import { saved } from "../src/settings.ts";
import { putBackDrums } from "../src/tabs/drums/drums.ts";
import { kit } from "../src/tabs/drums/state.ts";
import { createChord, homeChord, type Key, livingBar, melodicsStart } from "@connorjohnlind/midi";
import { readMelodics } from "../src/tabs/melodics/saved.ts";

/** What an earlier version saved, and the first bar its third line played. */
const SEEDS = [
  {
    saved: { seed: 7, macros: { density: 0.5, shift: 0, polymeter: 0, drop: 0, swing: 0, accent: 0.5 } },
    line3: [0, 0, 96, 0, 0, 0, 89, 0, 0, 77, 0, 0, 108, 0, 0, 81],
  },
  {
    saved: { seed: 1234567, macros: { density: 0.8, shift: 0.4, polymeter: 0.6, drop: 0.35, swing: 0, accent: 0.9 } },
    line3: [120, 71, 74, 62, 105, 59, 0, 71, 111, 65, 86, 66, 113, 0, 81, 71],
  },
  {
    saved: { seed: 99, macros: { density: 0.15, shift: 1, polymeter: 1, drop: 0, swing: 0, accent: 0.2 } },
    line3: [0, 91, 0, 0, 0, 0, 0, 91, 0, 0, 0, 0, 0, 0, 94, 0],
  },
];
const forget = () => {
  for (const key of ["beat", "drums", "macros", "seed", "voices", "pattern", "drumPads"] as const) delete saved[key];
};
const heard = (bar: number) => livingBar(kit.get().beat, bar).map((line) => line.map((hit) => hit?.velocity ?? 0));

test("drums saved by earlier versions open with the same lines, tracks, lengths and hits", () => {
  for (const { saved: own, line3 } of SEEDS) {
    forget();
    Object.assign(saved, own, { voices: [0, 1, 8, 3].map((pad) => ({ pad, muted: pad === 1 })) });
    putBackDrums();
    const { parts, beat, isPlain } = kit.get();
    assert.deepEqual(
      parts.map(({ pad, muted }) => [pad, muted]),
      [
        [0, false],
        [1, true],
        [8, false],
        [3, false],
      ],
    );
    // Drop is a knob of the line now, so the hits it left out are there when it is turned down.
    const loop = beat.figure[2].slice(0, 16);
    loop.forEach((velocity, step) => assert.ok(!line3[step] || velocity === line3[step]));
    if (!own.macros.drop) assert.deepEqual(loop.map(Boolean), line3.slice(0, loop.length).map(Boolean));
    assert.equal(beat.values[2].drop > 0, own.macros.drop > 0);
    assert.equal(isPlain, true);
  }
});

test("a written set keeps every drum on a line of its own, as long as it was", () => {
  forget();
  const row = (name: string, steps: number[], length: number, muted = false) => ({
    name,
    muted,
    velocities: Array.from({ length }, (_, step) => (steps.includes(step) ? 100 : 0)),
  });
  saved.pattern = [row("SD", [4, 12], 16), row("BD", [0, 20], 32), row("CP", [4], 16), row("CH", [2], 16, true)];
  saved.drumPads = { BD: 5 };
  putBackDrums();
  const hits = (bar: number, line: number) => heard(bar)[line].flatMap((velocity, step) => (velocity ? [step] : []));
  assert.deepEqual([hits(0, 1), hits(1, 1), hits(0, 0), hits(0, 3)], [[0], [4], [4, 12], [2]]);
  assert.deepEqual(
    kit.get().parts.map(({ name, pad, muted }) => [name, pad, muted]),
    [
      ["Snare", 10, false],
      ["Kick", 5, false],
      ["Clap", 11, false],
      ["Closed hat", 12, true],
    ],
  );
  forget();
  Object.assign(saved, { drums: "broken" });
  putBackDrums();
  assert.ok(heard(0).flat().some(Boolean), "a new beat opens instead");
  forget();
});

test("chords saved with Pace, Gate and even hits play as they did", () => {
  const notes = [36, 55, 60, 63, 67];
  const chord = { notes, pins: notes.map(() => false), length: 16 };
  saved.chords = { loop: [chord], bars: 1, play: { pace: 1, gate: 0.4, hits: 0.25, start: 0, span: 14 / 30 } };
  putBackLoop();
  const { loop, bars, play } = chords.get();
  assert.deepEqual([loop[0].length, bars, play.ring, play.even, play.hits], [8, 0, 0.4, 1, 0.25]);
});

test("the two versions of a loop open as sections A and B", () => {
  const notes = [36, 55, 60, 63, 67];
  const chord = { notes, pins: notes.map(() => false), length: 16 };
  const other = { loop: [chord, chord], bars: 2 };
  saved.chords = { loop: [chord], bars: 1, slot: 1, other };
  putBackLoop();
  const { sections, slot, loop } = chords.get();
  assert.deepEqual(
    sections.map(({ letter, loop }) => [letter, loop.length]),
    [
      ["A", 2],
      ["B", 1],
    ],
  );
  assert.deepEqual([slot, loop.length], [1, 1]);
});

test("the chord and the lines earlier versions began with are gone, and anything changed stays", () => {
  const first = createChord(0, "m9");
  const open = (loop: (typeof first)[]) => {
    saved.chords = { loop, bars: 4, slot: 0, sections: [{ id: 0, letter: "A", loop, bars: 4 }], muted: false };
    putBackLoop();
    return isEmpty(chords.get());
  };
  assert.equal(open([first]), true);
  assert.equal(open([{ ...first, length: 8 }]), false);
  assert.equal(open([first, first]), false);

  const key: Key = { root: 3, mode: "major" };
  const { lines } = melodicsStart(homeChord(key));
  const changed = { ...lines[1], melody: { ...lines[1].melody, notes: lines[1].melody.notes.slice(1) } };
  // Settings are saved as JSON, and the key can change after the lines were drawn.
  const before = JSON.parse(JSON.stringify({ lines: [{ ...lines[0], channel: 7 }, changed, lines[2], lines[3]] }));
  const now = readMelodics(before, { root: 0, mode: "minor" }).lines;
  assert.deepEqual(
    now.map(({ melody }) => melody.notes.length),
    [0, changed.melody.notes.length, 0, 0],
  );
  assert.equal(now[0].channel, 7);
  assert.deepEqual(now[1], before.lines[1]);
});
