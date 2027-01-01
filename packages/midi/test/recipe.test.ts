import assert from "node:assert/strict";
import { test } from "node:test";
import { CHORD_TYPES, chordAt, createChord, identify, type LoopChord, nameOf } from "../src/engine/chords.ts";
import { build, carryColor, cook, KIND_IDS, kindOf, KINDS, readRecipe, type Recipe } from "../src/engine/recipe.ts";

const Cm7 = createChord(0, "m7");
const recipe = (part: Partial<Recipe>): Recipe => ({
  ...{ root: 0, type: "m7", bass: null, top: null, spread: null },
  ...part,
});
const made = (part: Partial<Recipe>, before: LoopChord = Cm7) => {
  const whole = recipe(part);
  return cook(whole, before, build(whole, { before: before.notes })!);
};
const name = ({ notes, built }: LoopChord) => nameOf(notes, built);
const third = { degree: 3, note: 39 };

test("every chord type has one kind, and its color carries over to every other", () => {
  const all = KIND_IDS.flatMap((kind): string[] => [...KINDS[kind]]);
  assert.deepEqual([...all].sort(), CHORD_TYPES.map(({ id }) => id).sort());
  for (const type of all) for (const kind of KIND_IDS) assert.equal(kindOf(carryColor(type, kind)), kind);
  assert.equal(carryColor("m9", "major"), "maj9");
  assert.equal(carryColor("m7", "dominant"), "7");
  assert.equal(carryColor("maj9", "open"), "9sus4");
});

test("a bass keeps its part in the chord when the root and the kind change", () => {
  assert.equal(name(made({ type: "m", bass: third })), "Cm/E♭");
  assert.equal(name(made({ root: 10, type: "", bass: third })), "B♭/D");
  assert.equal(name(made({ root: 10, type: "m", bass: third })), "B♭m/D♭");
});

test("a bass held for itself stays under any chord", () => {
  const held = { degree: null, note: 36 };
  for (const root of [1, 5, 8, 10]) assert.equal(made({ root, type: "maj7", bass: held }).notes[0], 36);
});

test("a top note keeps its part, and the nearest one stands in when a chord doesn't have it", () => {
  const top = { degree: 9, note: 74 };
  assert.equal(made({ type: "m9", top }).notes[4], 74);
  assert.equal(made({ root: 5, type: "m9", top }).notes[4] % 12, 7);
  assert.equal(made({ type: "m", top }).notes[4] % 12, 0);
});

test("each spread is wider than the one before", () => {
  const spans = (["tight", "close", "open", "wide"] as const).map((spread) => {
    const { notes } = made({ spread });
    return notes[4] - notes[1];
  });
  assert.ok(
    spans.every((span, i) => !i || span > spans[i - 1]),
    spans.join(" "),
  );
});

test("a chord is called what it was built as until its notes no longer fit", () => {
  const chord = made({ bass: third });
  assert.equal(name(chord), "Cm7/E♭");
  assert.equal(nameOf(chord.notes), "E♭6");
  assert.equal(chordAt([chord], 0).root, 0);
  const moved = { ...chord, notes: createChord(5, "m9").notes };
  assert.equal(name(moved), "Fm9");
});

test("what was decided reads back from the loop, and a note moved by hand is decided no more", () => {
  const top = { degree: 7, note: 70 };
  const chord = made({ bass: third, top, spread: "open" });
  const read = readRecipe(chord)!;
  assert.deepEqual([read.bass?.degree, read.top?.degree, read.spread], [3, 7, "open"]);
  assert.equal(readRecipe({ ...chord, notes: chord.notes.with(4, chord.notes[4] + 2) })?.top ?? null, null);
  assert.equal(readRecipe({ notes: [36, 49, 50, 51, 52] }), null);
});

test("pinned notes stay, and a chord without them can't be made", () => {
  const pinned = { ...Cm7, pins: Cm7.notes.map((_, i) => i === 4) };
  const at = (root: number, type: string) => build(recipe({ root, type }), { before: Cm7.notes, pinned });
  const top = Cm7.notes[4];
  assert.equal(at(top % 12, "maj7")?.[4], top);
  assert.equal(at((top + 1) % 12, "m"), null);
});

test("every chord type on every root is made in order and read back as itself", () => {
  for (const { id } of CHORD_TYPES) {
    for (let root = 0; root < 12; root++) {
      const { notes, built } = made({ root, type: id });
      assert.ok(notes.every((note, i) => !i || note > notes[i - 1]));
      assert.equal(identify(notes, built).type?.id, id);
      assert.equal(identify(notes, built).root, root);
    }
  }
});

test("a chord with a key of its own gives the other tabs that key's scale, until a later key", () => {
  const loop: LoopChord[] = [
    createChord(0, "m7"),
    { ...createChord(7, "m7"), key: { root: 7, mode: "minor" } },
    createChord(0, "m7"),
    { ...createChord(0, "m7"), key: { root: 0, mode: "minor" } },
  ];
  const scale = (at: number) => [...chordAt(loop, at * 16).scale].sort((a, b) => a - b);
  assert.ok(scale(1).includes(9) && scale(2).includes(9), "A is in G minor");
  assert.ok(scale(3).includes(8), "A♭ is in C minor");
  const key = (at: number) => chordAt(loop, at * 16).key?.root;
  assert.deepEqual([key(0), key(1), key(2), key(3)], [undefined, 7, 7, 0]);
});
