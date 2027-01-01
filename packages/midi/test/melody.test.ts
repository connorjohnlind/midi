import assert from "node:assert/strict";
import { test } from "node:test";
import { type Chord, homeChord } from "../src/engine/harmony.ts";
import {
  type Around,
  keepFrom,
  type Melody,
  melodyBar,
  melodyNoteAt,
  newMelodySettings,
  ownHitsIn,
  PATHS,
  putNote,
  withPins,
} from "../src/engine/melody.ts";
import { MELODY_MOVES, moveMelody } from "../src/engine/melodyMoves.ts";
import { newMelody, withHits, withSeed, written } from "../src/engine/melodySource.ts";
import {
  moveTogether,
  resizeMelody,
  shiftMelody,
  slowMelody,
  speedMelody,
  TOGETHER_MOVES,
} from "../src/engine/melodyTogether.ts";
import { KEYS_ABOVE } from "../src/engine/scale.ts";

const HOME = homeChord({ root: 0, mode: "minor" });
const { scale } = HOME;
const chordOn = (degree: number): Chord => {
  const tones = [0, 2, 4, 6].map((by) => scale[(degree + by) % 7]);
  return { ...HOME, root: tones[0], bass: tones[0], tones };
};
/** Cm7, A♭maj7, Fm7 and Gm7, a bar each. */
const LOOP = [0, 5, 3, 4].map(chordOn);
const chordAt = (step: number) => LOOP[Math.floor(step / 16) % 4];
const AROUND: Around = { chordAt };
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

test("turning Change up keeps the changes already there", () => {
  let far = 0;
  for (const seed of SEEDS) {
    const line = newMelody(seed, HOME, LOW);
    const at = (leash: number) => melodyBar({ ...line, leash }, 3, AROUND);
    const changed = [0, 0.25, 0.5, 0.75, 1].map(
      (leash) => new Set(at(leash).flatMap(({ isStray, isAdded, index }) => (isStray && !isAdded ? [index] : []))),
    );
    assert.equal(changed[0].size, 0);
    changed.slice(1).forEach((set, i) => assert.ok([...changed[i]].every((index) => set.has(index))));
    const plain = at(0).map(({ step, note }) => `${step} ${note}`);
    far += at(1).filter(({ step, note }) => !plain.includes(`${step} ${note}`)).length / at(1).length;
    assert.ok(at(1).length > 0);
  }
  assert.ok(far / SEEDS.length > 0.25, `${far / SEEDS.length}`);
});

test("changes come in the measured shares, more at the end, and half the new pitches are the phrase's own", () => {
  const count = { pitch: 0, dropped: 0, added: 0, moved: 0 };
  let known = 0;
  let early = 0;
  let late = 0;
  for (let seed = 0; seed < 400; seed++) {
    const line: Melody = { ...newMelody(seed, HOME, LOW), leash: 0.8, harmony: "stay" };
    const own = new Map(line.notes.map(({ at, pitch }) => [at, pitch]));
    const sounds = [2, 3]
      .flatMap((bar) => melodyBar(line, bar, { chordAt: () => HOME }))
      .map((sound) => ({ ...sound, step: sound.step - line.steps }));
    const played = new Set(sounds.flatMap(({ isAdded, index }) => (isAdded ? [] : [index])));
    line.notes.forEach(({ at }, i) => {
      const isChanged = !played.has(i) || sounds.some(({ index, isStray }) => index === i && isStray);
      if (!played.has(i)) count.dropped++;
      if (isChanged && at < line.steps / 2) early++;
      else if (isChanged) late++;
    });
    for (const { step, note, isAdded, isStray, index } of sounds) {
      if (isAdded) count.added++;
      else if (isStray && step !== line.notes[index].at) count.moved++;
      else if (isStray && note !== own.get(step)) {
        count.pitch++;
        if ([...own.values()].includes(note)) known++;
      }
    }
  }
  const { pitch, dropped, added, moved } = count;
  assert.ok(pitch > dropped && pitch > added && dropped > moved && added > moved, JSON.stringify(count));
  assert.ok(late > early * 1.3, `${early} ${late}`);
  assert.ok(known / pitch > 0.45, `${known / pitch}`);
});

test("changing only the notes keeps the rhythm, and only the rhythm keeps the notes", () => {
  for (const seed of SEEDS) {
    const line = newMelody(seed, HOME, LOW);
    const steps = (each: Melody) => heard(each, AROUND).map(([step]) => step);
    const tuned = { ...line, leash: 1, changes: "notes" as const };
    assert.deepEqual(steps(tuned), steps({ ...tuned, leash: 0 }));
    const moved = { ...line, leash: 1, changes: "rhythm" as const, harmony: "stay" as const };
    for (const { note, index } of bars(moved, AROUND).flat()) assert.equal(note, line.notes[index].pitch);
    assert.notDeepEqual(steps(moved), steps({ ...moved, leash: 0 }));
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
  for (const { step, note } of bars(melody({ harmony: "chord", leash: 0 }), AROUND, 4).flat())
    assert.ok(chordAt(step).tones.includes(note % 12));
  const line = melody({ harmony: "follow", leash: 0, notes: [{ at: 0, length: 4, pitch: 60 }] });
  assert.deepEqual(
    bars(line, AROUND, 4)
      .flat()
      .map(({ note }) => note),
    [60, 56, 65, 55],
  );
});

test("two melodies can listen to each other's own hits", () => {
  const a = melody({ listen: "lines" });
  const b = melody({ listen: "lines", seed: 9 });
  const plain = heard({ ...b, listen: "free" }, AROUND).map(([step]) => step);
  const own = Array.from({ length: 8 }, (_, bar) => ownHitsIn(b, bar)).flat();
  assert.deepEqual(own, plain);
  const sounds = bars(a, { ...AROUND, lineAt: (step) => own.includes(step) }).flat();
  assert.ok(sounds.every(({ step }) => !plain.includes(step)));
});

test("Density keeps the strong places, and adds without moving what is written", () => {
  const steps = (density: number) =>
    bars(melody({ density }), AROUND, 1)
      .flat()
      .map(({ step }) => step);
  assert.deepEqual(steps(0.25), [0, 12]);
  assert.deepEqual(steps(0), [0]);
  assert.equal(steps(1).length, 16);
  assert.ok([0, 3, 6, 12].every((step) => steps(0.7).includes(step)));
});

test("spreading evenly ends as even as whole steps allow, and leaves pinned notes", () => {
  const steps = (even: number, notes = melody().notes) =>
    bars(melody({ even, notes, harmony: "stay" }), AROUND, 1)
      .flat()
      .map(({ step }) => step);
  assert.deepEqual(steps(0), [0, 3, 6, 12]);
  assert.deepEqual(steps(1), [0, 4, 8, 12]);
  assert.ok(steps(1, melody().notes.with(1, { at: 3, length: 3, pitch: 70, pinned: true })).includes(3));
});

test("a pitch loop turns over the same rhythm", () => {
  const notes = heard(melody({ harmony: "stay", pitchLoop: 3, leash: 0 }), AROUND, 2).map(([, note]) => note);
  assert.deepEqual(notes, [67, 70, 65, 67, 70, 65, 67, 70]);
});

test("a note placed by hand never changes", () => {
  const pinned = { at: 6, length: 2, pitch: 61, pinned: true };
  for (const seed of SEEDS) {
    const line = putNote(melody({ seed, listen: "lines", density: 0, leaps: 1, color: 1, harmony: "chord" }), pinned);
    const around: Around = { chordAt, lineAt: () => true };
    for (const sounds of bars(line, around)) assert.equal(sounds.find(({ step }) => step % 16 === 6)?.note, 61);
    assert.deepEqual(withPins(line, newMelody(seed, HOME, LOW)).notes.find(({ at }) => at === 6)?.pitch, 61);
  }
});

test("each round after the first changes its own notes, and Change at 0 repeats", () => {
  const line = newMelody(5, HOME, LOW);
  const around: Around = { chordAt: () => HOME };
  const rounds = (leash: number) =>
    [0, 1, 2, 3, 4].map((round) =>
      [0, 1]
        .flatMap((bar) => melodyBar({ ...line, leash }, round * 2 + bar, around))
        .map(({ step, note }) => `${step % 32} ${note}`)
        .join(),
    );
  assert.equal(new Set(rounds(0)).size, 1);
  assert.equal(rounds(0.6)[0], rounds(0)[0]);
  assert.equal(new Set(rounds(0.6)).size, 5);
});

test("a kept bar plays the same once it is home", () => {
  for (const seed of SEEDS)
    for (const harmony of ["stay", "fit", "chord", "follow"] as const) {
      const line = { ...newMelody(seed, HOME, LOW), leash: 1, harmony, leaps: 0.7, color: 0.8, density: 0.6 };
      for (const bar of [2, 3]) {
        const kept = keepFrom(line, bar, AROUND, 99);
        const notes = (each: Melody) =>
          // A bar in the second half of the round brings its first half too.
          [2, 3].flatMap((at) => melodyBar(each, at, AROUND).map(({ step, note }) => [step, note]));
        assert.deepEqual(notes({ ...kept, leash: 0 }), notes(line), `${harmony} ${seed} ${bar}`);
      }
    }
});

test("every setting of a source is heard, and the two ends of each are far apart", () => {
  const made = (settings: Parameters<typeof newMelody>[4], part: Partial<Melody> = {}) => {
    const line = { ...newMelody(5, HOME, LOW, 16, settings), leash: 0, harmony: "stay" as const, ...part };
    return melodyBar(line, 0, AROUND).map(({ note }) => note);
  };
  assert.equal(new Set(made({ hits: 12, count: 8, spread: 0, path: "dice" })).size, 1);
  const wide = made({ hits: 16, count: 16, spread: 1, path: "rise" });
  assert.ok(Math.max(...wide) - Math.min(...wide) >= 22);
  const up = made({ hits: 8, count: 4, spread: 0.5, path: "rise" });
  const turns = up.slice(0, 4).filter((note, i) => note > up[(i + 1) % 4]).length;
  assert.equal(turns, 1, "it only goes back down once");
  assert.deepEqual(up.slice(0, 4), up.slice(4));
  const twice = made({ hits: 8, count: 4, each: 2, spread: 0.5, path: "rise" });
  assert.deepEqual(
    twice,
    up.slice(0, 4).flatMap((note) => [note, note]),
  );
  const drift = { ...newMelody(5, HOME, LOW, 16, { hits: 4, count: 3, path: "rise" }), leash: 0 };
  assert.notDeepEqual(
    melodyBar(drift, 0, AROUND).map(({ note }) => note),
    melodyBar(drift, 1, AROUND).map(({ note }) => note),
  );
});

test("drawn lines stay on their keys and in the scale, and notes by hand stay with them", () => {
  for (const seed of SEEDS)
    for (const path of PATHS) {
      const line = newMelody(seed, HOME, LOW, 16 + (seed % 9), {
        hits: seed,
        count: 1 + (seed % 16),
        spread: seed / 39,
        path,
      });
      for (const { pitch } of line.notes)
        assert.ok(pitch >= LOW && pitch <= LOW + KEYS_ABOVE && scale.includes(pitch % 12), `${seed} ${path} ${pitch}`);
      const own = putNote(written(line), { at: 6, length: 2, pitch: 61, pinned: true });
      const again = withHits(withSeed(own, seed + 1, HOME), 3);
      assert.equal(again.notes.find(({ at }) => at === 6)?.pitch, 61);
      assert.equal(again.notes.length, 3);
    }
});

test("Hits turned up and back finds the same hits, and a written line sounds as it did", () => {
  const line = newMelody(3, HOME, LOW, 32, { hits: 9 });
  assert.deepEqual(
    withHits(withHits(line, 20), 9).notes.map(({ at, pitch }) => [at, pitch]),
    line.notes.map(({ at, pitch }) => [at, pitch]),
  );
  const still = { ...line, leash: 0 };
  assert.deepEqual(heard(written(still), AROUND, 2), heard(still, AROUND, 2));
  assert.equal(withHits(line, 0).notes.length, 0);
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
  const one = moveMelody(newMelody(3, HOME, LOW), "oneNote", over)!;
  assert.equal(
    new Set(
      bars({ ...one, leash: 0 }, AROUND)
        .flat()
        .map(({ note }) => note),
    ).size,
    1,
  );
});

test("a tune by its own habits only takes steps the phrase already takes", () => {
  for (const seed of SEEDS) {
    const line = newMelody(seed, HOME, LOW);
    const next = moveMelody(line, "ownHabits", { chordAt, home: 0 });
    if (!next) continue;
    const pairs = (each: Melody) =>
      each.notes.map(({ pitch }, i, all) => `${pitch} ${all[(i + 1) % all.length].pitch}`);
    const known = pairs(line);
    assert.ok(
      pairs(next)
        .slice(0, -1)
        .every((pair) => known.includes(pair)),
    );
  }
});

test("moves over several lines leave the first as it is, and every line on its keys", () => {
  const lines = [0, 1, 2].map((i) => newMelody(i + 5, HOME, 36 + 12 * i));
  const pinned = { at: 5, length: 1, pitch: 61, pinned: true };
  lines[1] = putNote(lines[1], pinned);
  const make = (move: (typeof TOGETHER_MOVES)[number]) => moveTogether(lines, 0, [1, 2], move, { chordAt, home: 0 });
  for (const move of TOGETHER_MOVES) {
    const made = make(move);
    if (!made) continue;
    assert.equal(made[0], lines[0]);
    assert.ok(made[1].notes.some(({ at, pitch }) => at === 5 && pitch === 61));
    for (const { notes, steps, low } of made.slice(1)) {
      let end = 0;
      for (const { at, length, pitch } of notes.filter((note) => note.at < steps)) {
        assert.ok(at >= end && length > 0, move);
        assert.ok(pitch >= low && pitch <= low + KEYS_ABOVE, move);
        end = at + length;
      }
    }
  }
  assert.deepEqual(
    make("slideApart")?.map(({ steps }) => steps),
    [32, 31, 30],
  );
  const gaps = make("fillGaps")!;
  const starts = gaps.flatMap(({ notes }) => notes.filter((note) => !note.pinned).map(({ at }) => at));
  assert.equal(new Set(starts).size, starts.length);
});

test("a shorter line keeps the notes past its end, and shifting there and back changes nothing", () => {
  const line = melody();
  assert.deepEqual(resizeMelody(resizeMelody(line, 7), 16), line);
  assert.deepEqual(resizeMelody(shiftMelody(shiftMelody(resizeMelody(line, 12), 3), -3), 16), line);
  assert.deepEqual(
    resizeMelody(line, 24).notes.map(({ at }) => at),
    [0, 3, 6, 12, 16, 19, 22],
  );
  assert.deepEqual(
    shiftMelody(line, 3).notes.map(({ at }) => at),
    [3, 6, 9, 15],
  );
  assert.deepEqual(speedMelody(slowMelody(line)!), line);
});
