import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type LoopBars,
  type LoopChord,
  chordAt,
  chordIndexAt,
  createChord,
  describeMove,
  doors,
  fitLoop,
  identify,
  loopLength,
  moveVoice,
  nameOf,
  noteName,
  scalesFor,
  CHORD_TYPES,
  voice,
} from "../src/engine/chords.ts";

const pc = (note: number) => note % 12;
const chord = (notes: number[], length = 16, pins: number[] = []): LoopChord => ({
  length,
  notes,
  pins: notes.map((_, i) => pins.includes(i)),
});
const Cm = [36, 55, 60, 63, 67];

test("names chords from their notes", () => {
  const names = {
    Cm,
    Am9: [45, 55, 59, 64, 72],
    "Fm(maj7)": [41, 56, 60, 64, 72],
    "Cm(add9)/E♭": [39, 55, 62, 63, 72],
    "G♯m": [44, 56, 59, 63, 71],
    "E/G♯": [44, 56, 59, 64, 71],
    Dmaj9: [38, 54, 61, 64, 69],
    "A♭maj7": [44, 55, 60, 63, 72],
    "A♭maj7/D": [38, 56, 60, 63, 67],
    C5: [36, 48, 55, 60, 67],
  };
  for (const [name, notes] of Object.entries(names)) assert.equal(nameOf(notes), name);
});

test("shows the notes when no chord type fits", () => {
  assert.equal(identify([36, 49, 50, 51, 52]).type, null);
  assert.equal(nameOf([36, 49, 50, 51, 52]), "C D♭ D E♭ E");
});

test("every chord type on every root can be placed and holds only its own notes", () => {
  for (const { id, tones } of CHORD_TYPES) {
    for (let root = 0; root < 12; root++) {
      const { notes } = createChord(root, id);
      assert.equal(notes.length, 5, `${id} on ${root}`);
      assert.ok(notes.every((note, i) => i === 0 || note > notes[i - 1]));
      assert.equal(pc(notes[0]), root);
      const allowed = tones.map((tone) => pc(root + tone));
      assert.ok(notes.every((note) => allowed.includes(pc(note))));
      const found = identify(notes);
      assert.equal(found.root, root, `${id} on ${root} was named ${nameOf(notes)}`);
      assert.equal(found.type?.id, id);
    }
  }
});

test("a pinned note stays, and a chord without it can't be placed", () => {
  const pinned = chord(Cm, 16, [4]);
  assert.equal(voice(0, "", Cm, { pinned })?.[4], 67);
  assert.equal(voice(1, "", Cm, { pinned }), null);
});

test("doors name the relation and share the notes they claim", () => {
  const list = doors(chord(Cm), chord(Cm), null);
  const named = (name: string) => list.filter((door) => door.name === name).map(({ notes }) => nameOf(notes));
  assert.deepEqual(named("Far mediant"), ["E", "A"]);
  assert.deepEqual(named("Slide"), ["B"]);
  assert.deepEqual(named("Flip"), ["C"]);
  assert.deepEqual(named("Close relative"), ["E♭", "A♭"]);
  assert.deepEqual(named("Chromatic mediant"), ["E♭m", "G♯m", "Em", "Am"]);
  for (const { name, shared, notes } of list) {
    const both = new Set(Cm.map(pc));
    assert.equal(new Set(notes.map(pc).filter((note) => both.has(note))).size, shared, name);
  }
  const expected: Record<string, number> = {
    "Close relative": 2,
    Flip: 2,
    Fifth: 1,
    "Chromatic mediant": 1,
    Slide: 1,
    "Far mediant": 0,
    Neighbor: 0,
    Tritone: 0,
  };
  for (const root of [0, 5, 11]) {
    for (const type of ["", "m"]) {
      const from = createChord(root, type);
      for (const { name, shared } of doors(from, from, null))
        assert.equal(shared, expected[name], `${name} from ${root}${type}`);
    }
  }
});

test("the eeriest door moves every voice a semitone", () => {
  const far = doors(chord(Cm), chord(Cm), null).find(({ notes }) => nameOf(notes) === "E")!;
  assert.equal(describeMove(Cm, far.notes), "All four voices move a semitone");
});

test("doors carry the color over", () => {
  const from = createChord(0, "m9");
  const names = doors(from, from, null).map(({ notes }) => nameOf(notes));
  assert.ok(names.includes("E♭m9"), names.join(" "));
  assert.ok(names.includes("Emaj9"), names.join(" "));
});

test("doors never move a pinned note, the bass included", () => {
  for (const type of CHORD_TYPES) {
    const from = createChord(7, type.id);
    for (const pin of [0, 1, 4]) {
      const current = { ...from, pins: from.notes.map((_, i) => i === pin) };
      for (const { notes } of doors(from, current, from)) {
        assert.equal(notes[pin], from.notes[pin]);
        assert.ok(notes.every((note, i) => i === 0 || note > notes[i - 1]));
      }
    }
  }
});

test("chords no type fits still have doors", () => {
  const odd = chord([36, 49, 50, 51, 52]);
  assert.ok(doors(odd, odd, null).length > 8);
});

test("walking through doors keeps the voices in a playable range", () => {
  for (let pick = 0; pick < 16; pick++) {
    let at = chord(Cm);
    for (let i = 0; i < 40; i++) {
      const list = doors(at, chord(at.notes), null);
      at = chord(list[(pick + i * 5) % list.length].notes);
      assert.ok(at.notes[0] >= 28 && at.notes[4] <= 88, String(at.notes));
    }
  }
});

test("a voice stops before it meets its neighbors", () => {
  assert.deepEqual(moveVoice(Cm, 2, 1), [36, 55, 61, 63, 67]);
  assert.deepEqual(moveVoice(Cm, 2, 9), [36, 55, 62, 63, 67]);
  assert.deepEqual(moveVoice(Cm, 0, 40), [54, 55, 60, 63, 67]);
});

test("spells notes to suit the chord", () => {
  assert.equal(noteName(56, [40, 56, 59, 64, 68]), "G♯");
  assert.equal(noteName(56, [41, 56, 60, 65, 68], true), "A♭3");
});

test("finds the chord at any step, looping both ways", () => {
  const loop = [chord(Cm, 16), chord(Cm, 6), chord(Cm, 8)];
  assert.deepEqual(chordIndexAt(loop, 0), { index: 0, start: 0, end: 16 });
  assert.deepEqual(chordIndexAt(loop, 21.9), { index: 1, start: 16, end: 22 });
  assert.deepEqual(chordIndexAt(loop, 30), { index: 0, start: 30, end: 46 });
  assert.deepEqual(chordIndexAt(loop, -1), { index: 2, start: -8, end: 0 });
});

test("tells the other tabs the chord, its scale and when it changes", () => {
  const loop = [createChord(0, "m7", 16), createChord(8, "maj7", 16), createChord(8, "m", 8), createChord(4, "", 24)];
  const at = chordAt(loop, 64 + 20);
  assert.equal(at.name, "A♭maj7");
  assert.equal(at.root, 8);
  assert.deepEqual(at.tones, [8, 0, 3, 7]);
  assert.equal(at.bass, 8);
  assert.equal(at.changesAt, 96);
  assert.equal(at.scale[0], 8);
  assert.equal(chordAt(loop.slice(0, 1), 5).changesAt, null);
});

test("every chord type fits its scale", () => {
  for (const { id } of CHORD_TYPES) {
    for (let root = 0; root < 12; root++) {
      const { tones, scale } = chordAt([createChord(root, id), createChord(3, "m")], 0);
      assert.equal(new Set(scale).size, 7);
      assert.ok(
        tones.every((tone) => scale.includes(tone)),
        `${id} on ${root}`,
      );
    }
  }
});

test("neighboring scales change as little as they can", () => {
  const [first, second] = scalesFor([createChord(0, ""), createChord(5, "")]);
  assert.ok(first.filter((tone) => second.includes(tone)).length >= 6);
});

test("a loop holds its last chord to the end, and leaves out chords past it", () => {
  const loop = [24, 24, 24, 16].map((length) => createChord(0, "m", length));
  const lengths = (bars: LoopBars) => fitLoop(loop, bars).map(({ length }) => length);
  assert.deepEqual(lengths("auto"), [24, 24, 24, 24]);
  assert.deepEqual(lengths("exact"), [24, 24, 24, 16]);
  assert.deepEqual(lengths(8), [24, 24, 24, 56]);
  assert.deepEqual(lengths(4), [24, 24, 16]);
  assert.deepEqual(lengths(3), [24, 24]);
  assert.equal(loopLength(loop, "auto"), 96);
  assert.equal(chordIndexAt(fitLoop(loop, 4), 64).index, 0);
});
