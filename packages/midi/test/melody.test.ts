import assert from "node:assert/strict";
import { test } from "node:test";
import { type Chord, homeChord } from "../src/engine/harmony.ts";
import {
  type Around,
  keepFrom,
  type Melody,
  melodyBar,
  melodyNoteAt,
  newMelody,
  newMelodySettings,
  ownHitAt,
  putNote,
  withPins,
} from "../src/engine/melody.ts";
import { MELODY_MOVES, moveMelody } from "../src/engine/melodyMoves.ts";
import { KEYS_ABOVE } from "../src/engine/phrase.ts";

const HOME = homeChord({ root: 0, mode: "minor" });
const { scale } = HOME;
const chordOn = (degree: number): Chord => {
  const tones = [0, 2, 4, 6].map((by) => scale[(degree + by) % 7]);
  return { ...HOME, root: tones[0], bass: tones[0], tones };
};
/** Cm7, A♭maj7, Fm7 and Gm7, a bar each. */
const LOOP = [0, 5, 3, 4].map(chordOn);
const chordAt = (step: number) => LOOP[Math.floor(step / 16) % 4];
/** Away from home and back over 8 bars. */
const strayAt = (bar: number) => 1 - Math.abs(((bar % 8) - 4) / 4);
const DRUMS = [0, 4, 7, 10, 12];
const hitAt = (step: number) => DRUMS.includes(step % 16);
const AROUND: Around = { chordAt, strayAt };
const AT_HOME: Around = { chordAt, strayAt: () => 0 };
const LOW = 48;
const SEEDS = Array.from({ length: 40 }, (_, seed) => seed);

const melody = (part: Partial<Melody> = {}): Melody => ({
  ...newMelodySettings(),
  notes: [
    { at: 0, length: 3, pitch: 67 },
    { at: 3, length: 3, pitch: 70 },
    { at: 6, length: 6, pitch: 65 },
    { at: 12, length: 4, pitch: 62 },
  ],
  steps: 16,
  low: LOW,
  seed: 1,
  leash: 1,
  ...part,
});
const bars = (line: Melody, around: Around, count = 8) =>
  Array.from({ length: count }, (_, bar) => melodyBar(line, bar, around));
const heard = (line: Melody, around: Around, count = 8) =>
  bars(line, around, count)
    .flat()
    .map(({ step, note, length }) => [step, note, length]);

test("at home it plays what is written", () => {
  const line = melody({ harmony: "stay" });
  assert.deepEqual(
    melodyBar(line, 0, AROUND).map(({ step, note, length }) => ({ at: step, pitch: note, length })),
    line.notes.map(({ at, pitch, length }) => ({ at, pitch, length })),
  );
});

test("the same input gives the same bars, in any order", () => {
  const line = newMelody(3, HOME, LOW);
  const forward = bars(line, AROUND);
  const back = Array.from({ length: 8 }, (_, i) => melodyBar(line, 7 - i, AROUND)).reverse();
  assert.deepEqual(forward, back);
  assert.deepEqual(melodyNoteAt(line, forward[2][0].step, AROUND), forward[2][0]);
});

test("each step away adds changes to the ones already there", () => {
  for (const seed of SEEDS) {
    const line = melody({ seed });
    const changed = [0, 0.25, 0.5, 0.75, 1].map(
      (stray) =>
        new Set(melodyBar(line, 0, { chordAt, strayAt: () => stray }).flatMap((s) => (s.isStray ? [s.index] : []))),
    );
    assert.deepEqual(
      changed.map(({ size }) => size),
      [0, 1, 2, 3, 4],
    );
    changed.slice(1).forEach((set, i) => assert.ok([...changed[i]].every((index) => set.has(index))));
  }
});

test("a leash of 0 never leaves home", () => {
  assert.deepEqual(heard(melody({ leash: 0 }), AROUND), heard(melody({ leash: 0 }), AT_HOME));
});

test("changing only the notes keeps the rhythm, and only the rhythm keeps the notes", () => {
  for (const seed of SEEDS) {
    const line = newMelody(seed, HOME, LOW);
    const steps = (each: Melody, around: Around) => heard(each, around).map(([step]) => step);
    const tuned = { ...line, leash: 1, changes: "notes" as const };
    assert.deepEqual(steps(tuned, AROUND), steps(tuned, AT_HOME));
    const moved = { ...line, leash: 1, changes: "rhythm" as const, harmony: "stay" as const };
    for (const { note, index } of bars(moved, AROUND).flat()) assert.equal(note, line.notes[index].pitch);
  }
});

test("notes stay on the keys, one at a time, and off the half step above a chord note", () => {
  for (const seed of SEEDS)
    for (const part of [
      {},
      { leaps: 1, color: 1 },
      { leaps: 0, color: 0 },
      { density: 0.9 },
      { harmony: "follow" },
    ] as const) {
      const sounds = bars({ ...newMelody(seed, HOME, LOW), leash: 1, ...part }, AROUND).flat();
      sounds.forEach(({ step, note, length }, i) => {
        const { tones } = chordAt(step);
        const pc = note % 12;
        assert.ok(note >= LOW && note <= LOW + KEYS_ABOVE);
        assert.ok(scale.includes(pc));
        assert.ok(tones.includes(pc) || !tones.some((tone) => (pc - tone + 12) % 12 === 1), `${note} at ${step}`);
        assert.ok(length > 0 && step + length <= (sounds[i + 1]?.step ?? Infinity));
      });
    }
});

test("harmony: chord plays only its notes, and follow moves with it", () => {
  for (const { step, note } of bars(melody({ harmony: "chord" }), AT_HOME, 4).flat())
    assert.ok(chordAt(step).tones.includes(note % 12));
  const line = melody({ harmony: "follow", notes: [{ at: 0, length: 4, pitch: 60 }] });
  assert.deepEqual(
    bars(line, AT_HOME, 4)
      .flat()
      .map(({ note }) => note),
    [60, 56, 65, 55],
  );
});

test("listening keeps hits on another part, or off it", () => {
  for (const seed of SEEDS) {
    const line = { ...newMelody(seed, HOME, LOW), leash: 1 };
    for (const [listen, on] of [
      ["with", true],
      ["around", false],
    ] as const) {
      const sounds = bars({ ...line, listen }, { ...AROUND, hitAt }).flat();
      assert.ok(sounds.length > 0);
      assert.ok(sounds.every(({ step }) => hitAt(step) === on));
    }
  }
});

test("two melodies can listen to each other's own hits", () => {
  const a = melody({ listen: "around" });
  const b = melody({ listen: "around", seed: 9 });
  const plain = heard({ ...b, listen: "free" }, AROUND).map(([step]) => step);
  for (let step = 0; step < 128; step++) assert.equal(ownHitAt(b, step, strayAt), plain.includes(step));
  const sounds = bars(a, { ...AROUND, hitAt: (step) => ownHitAt(b, step, strayAt) }).flat();
  assert.ok(sounds.every(({ step }) => !plain.includes(step)));
});

test("giving way thins only the full bars", () => {
  const line = melody({ give: 1 });
  const around: Around = { ...AT_HOME, busyAt: (bar) => (bar === 3 ? 1 : 0) };
  assert.deepEqual(
    bars(line, around, 4).map(({ length }) => length),
    [4, 4, 4, 0],
  );
});

test("Density keeps the strong places, and adds without moving what is written", () => {
  const steps = (density: number) =>
    bars(melody({ density }), AT_HOME, 1)
      .flat()
      .map(({ step }) => step);
  assert.deepEqual(steps(0.25), [0, 12]);
  assert.deepEqual(steps(0), [0]);
  assert.equal(steps(1).length, 16);
  assert.ok([0, 3, 6, 12].every((step) => steps(0.7).includes(step)));
});

test("a pitch loop turns over the same rhythm", () => {
  const notes = heard(melody({ harmony: "stay", pitchLoop: 3 }), AT_HOME, 2).map(([, note]) => note);
  assert.deepEqual(notes, [67, 70, 65, 67, 70, 65, 67, 70]);
});

test("a note placed by hand never changes", () => {
  const pinned = { at: 6, length: 2, pitch: 61, pinned: true };
  for (const seed of SEEDS) {
    const line = putNote(
      melody({ seed, listen: "with", give: 1, density: 0, leaps: 1, color: 1, harmony: "chord" }),
      pinned,
    );
    const around: Around = { chordAt, strayAt: () => 1, hitAt, busyAt: () => 1 };
    for (const sounds of bars(line, around)) assert.equal(sounds.find(({ step }) => step % 16 === 6)?.note, 61);
    assert.deepEqual(withPins(line, newMelody(seed, HOME, LOW)).notes.find(({ at }) => at === 6)?.pitch, 61);
  }
});

test("a kept bar plays the same once it is home", () => {
  for (const seed of SEEDS)
    for (const harmony of ["stay", "fit", "chord", "follow"] as const) {
      const line = { ...newMelody(seed, HOME, LOW), leash: 1, harmony, leaps: 0.7, color: 0.8, density: 0.6 };
      for (const bar of [2, 3]) {
        const kept = keepFrom(line, bar, AROUND, 99);
        const notes = (each: Melody, around: Around) =>
          [bar, bar + 1].flatMap((at) => melodyBar(each, at, around).map(({ step, note }) => [step, note]));
        assert.deepEqual(notes(kept, AT_HOME), notes(line, AROUND), `${harmony} ${seed} ${bar}`);
      }
    }
});

test("new melodies move mostly by step, and their second half starts like the first", () => {
  let small = 0;
  let large = 0;
  let all = 0;
  for (const seed of SEEDS) {
    const { notes } = newMelody(seed, HOME, LOW);
    assert.equal(notes[0].pitch, notes.find(({ at }) => at === notes[0].at + 16)?.pitch);
    notes.slice(1).forEach(({ pitch }, i) => {
      const by = Math.abs(pitch - notes[i].pitch);
      all++;
      if (by <= 2) small++;
      if (by >= 6) large++;
    });
  }
  assert.ok(small / all > 0.35, `${small / all}`);
  assert.ok(large / all < 0.25, `${large / all}`);
});

test("moves change the phrase, and stay on its keys", () => {
  const over = { chordAt, home: 0 };
  for (const seed of SEEDS)
    for (const move of MELODY_MOVES) {
      const line = putNote(newMelody(seed, HOME, LOW), { at: 6, length: 2, pitch: 61, pinned: true });
      const next = moveMelody(line, move, over);
      if (!next) continue;
      let end = 0;
      for (const { at, length, pitch } of next.notes) {
        assert.ok(at >= end && length > 0 && at + length <= next.steps, `${move} at ${at}`);
        assert.ok(pitch >= LOW && pitch <= LOW + KEYS_ABOVE);
        end = at + length;
      }
      assert.ok(
        next.notes.some(({ at, pitch }) => at === 6 && pitch === 61),
        move,
      );
    }
  const pitches = (each: Melody | null) => each?.notes.map(({ pitch }) => pitch);
  assert.deepEqual(pitches(moveMelody(melody(), "backwards", over)), [62, 65, 70, 67]);
  assert.deepEqual(pitches(moveMelody(melody(), "newEnding", over)), [67, 70, 65, 62, 67, 70, 62, 60]);
  assert.equal(moveMelody(melody({ notes: [] }), "backwards", over), null);
});
