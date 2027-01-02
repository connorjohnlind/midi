import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChord,
  type Key,
  keysOf,
  type LoopChord,
  MAX_CHORDS,
  nameOf,
  notesOf,
  typeOf,
} from "@connorjohnlind/midi";
import {
  type Lane,
  laneIdeas,
  type LaneIdea,
  LANES,
  type Place,
  placeFor,
  readLanes,
} from "../src/tabs/chords/lanes.ts";

const key: Key = { root: 0, mode: "minor" };
const loop = [createChord(0, "m9"), createChord(8, "maj7"), createChord(5, "m7"), createChord(7, "7")];
const open = (part: "change" | "next", selected: number, chords: LoopChord[] = loop) =>
  placeFor(part, chords, selected, key, null)!;
const ideasIn = (lane: Lane, place: Place) => laneIdeas(lane, place).flatMap(({ ideas }) => ideas);
/** Makes one decision after another, each on top of the last, as taps on the page do. */
function decide(
  place: Place,
  selected: number,
  part: "change" | "next",
  ...picks: [Lane, (idea: LaneIdea) => boolean][]
) {
  for (const [lane, isIt] of picks) {
    const idea = ideasIn(lane, place).find(isIt);
    assert.ok(idea, `${lane} on ${nameOf(place.chord.notes)}`);
    place = placeFor(part, loop, selected, key, idea as LaneIdea)!;
  }
  return place;
}
const named = (name: string) => (idea: LaneIdea) => idea.name === name;
const nameNow = ({ chord }: Place) => nameOf(notesOf(chord), chord.built);

test("every lane has options everywhere, which change only their own chord and can be played", () => {
  for (const part of ["change", "next"] as const) {
    for (const selected of [0, 1, 3]) {
      const place = open(part, selected);
      for (const lane of LANES) {
        const ideas = ideasIn(lane, place);
        assert.ok(ideas.length, `${lane} ${part} ${selected}`);
        assert.equal(new Set(ideas.map(({ id }) => id)).size, ideas.length, `ids of ${lane}`);
        for (const { loop: made, at, play } of ideas) {
          made.forEach((chord, i) => i === at || assert.equal(chord, place.loop[i]));
          const { notes } = made[at];
          assert.ok(notes.every((note, i) => note >= 28 && note <= 88 && (!i || note > notes[i - 1])));
          assert.deepEqual(play, [(at - 1 + made.length) % made.length, at]);
        }
      }
    }
  }
});

test("decisions stack: a bass on the third stays there through another root, kind and color", () => {
  const start = open("change", 2);
  const over = decide(start, 2, "change", ["bass", named("Fm7/A♭")]);
  assert.equal(nameNow(over), "Fm7/A♭");
  const moved = decide(start, 2, "change", ["bass", named("Fm7/A♭")], ["root", named("B♭7/D")]);
  assert.equal(nameNow(moved), "B♭7/D");
  const turned = decide(
    start,
    2,
    "change",
    ["bass", named("Fm7/A♭")],
    ["kind", named("Fmaj7/A")],
    ["color", named("Fmaj9/A")],
  );
  assert.equal(nameNow(turned), "Fmaj9/A");
});

test("a top note and a spread stay when another lane changes", () => {
  const isOpen = ({ name }: LaneIdea) => name === "Open";
  const isNear = ({ word }: LaneIdea) => /^(Creeps|Steps)/.test(word);
  const place = decide(open("change", 1), 1, "change", ["top", isNear], ["spread", isOpen]);
  const [top, span] = [place.chord.notes[4], place.chord.notes[4] - place.chord.notes[1]];
  assert.ok(Math.abs(top - loop[0].notes[4]) <= 2);
  assert.ok(span >= 13 && span <= 19, String(span));
  const colored = decide(place, 1, "change", ["bass", () => true]);
  assert.equal(colored.chord.notes[4], top);
  assert.equal(readLanes(colored).spread.text, "Open");
});

test("a new chord leaves open what the one before it decided", () => {
  const { loop: over } = decide(open("change", 3), 3, "change", ["bass", named("G7/B")]);
  const place = open("next", 3, over);
  assert.deepEqual([place.recipe?.bass, place.recipe?.top, place.recipe?.spread], [null, null, null]);
  assert.ok(ideasIn("root", place).some(({ name }) => name === "Fm7"));
});

test("a chosen color goes along to a new root", () => {
  const place = decide(open("next", 3), 3, "next", ["color", () => true], ["color", named("G13")]);
  const roots = laneIdeas("root", place).find(({ name }) => name.startsWith("Leads to"))!.ideas;
  assert.ok(roots.some(({ name }) => name === "G13"));
});

test("lanes know the chord before, and the last chord comes before the first", () => {
  assert.equal(nameOf(open("change", 0).before!.notes), "G7");
  assert.equal(nameOf(open("next", 3).before!.notes), "G7");
  const basses = ideasIn("bass", open("change", 1));
  assert.ok(basses.some(({ word, loop: made }) => word === "Stays" && made[1].notes[0] === loop[0].notes[0]));
});

test("other chords in the same place get other options after another chord", () => {
  const after = (chord: LoopChord) => ideasIn("root", open("change", 1, [chord, loop[1], loop[2]])).map(({ id }) => id);
  const [one, other] = [after(createChord(0, "m9")), after(createChord(3, "maj9"))];
  assert.ok(one.filter((id) => !other.includes(id)).length > 20);
});

test("Root offers chords that lead to the next one and to the key's home", () => {
  const groups = laneIdeas("root", open("change", 1));
  const names = (title: string) => groups.find(({ name }) => name === title)?.ideas.map(({ name }) => name);
  assert.deepEqual(names("Leads to Fm7")?.slice(0, 3), ["C7♭9", "G♭7", "Edim7"]);
  assert.ok(names("Leads to C minor")?.includes("D♭7"));
});

test("another key keeps the chord's place in it, and holds until a chord has its own", () => {
  const into = laneIdeas("key", open("change", 1));
  const options = into.flatMap(({ ideas }) => ideas);
  const usual = options.slice(0, 23).map(({ name }) => name);
  assert.ok(
    usual.every((name) => /(major|minor)$/.test(name)) && options.some(({ name }) => name === "C lydian dominant"),
  );
  const moved = options.find(({ name }) => name === "G minor")!;
  assert.equal(moved.word, "E♭maj7");
  assert.deepEqual(
    keysOf(moved.loop).map((each) => each?.root ?? null),
    [null, 7, 7, 7],
  );
  const place = placeFor("change", loop, 1, key, moved)!;
  assert.deepEqual(place.key, { root: 7, mode: "minor" });
  assert.ok(laneIdeas("root", place).some(({ name }) => name === "Leads to G minor"));
  const [back] = laneIdeas("key", place);
  assert.equal(back.ideas[0].loop[1].key, undefined);
});

test("keys are sorted by whether the chord before is in both", () => {
  const [both] = laneIdeas("key", open("change", 1));
  assert.equal(both.name, "Cm9 is in both keys");
  assert.ok(both.ideas.some(({ name }) => name === "E♭ major"));
  assert.ok(both.ideas.every(({ name }) => name !== "B major"));
});

test("a chord alone begins from ideas and can use every lane", () => {
  const alone = open("change", 0, [loop[0]]);
  assert.equal(alone.before, null);
  for (const lane of LANES) assert.ok(ideasIn(lane, alone).length, lane);
  assert.equal(laneIdeas("root", alone)[0].name, "A chord to begin with");
});

test("notes without a name, pins and a full loop are all handled", () => {
  const odd = { ...loop[0], notes: [36, 49, 50, 51, 52] };
  for (const lane of LANES) ideasIn(lane, open("change", 0, [odd, loop[1]]));
  const pinned = { ...loop[1], pins: loop[1].notes.map((_, i) => i === 4) };
  const place = open("change", 1, [loop[0], pinned]);
  for (const lane of LANES)
    for (const { loop: made } of ideasIn(lane, place)) assert.equal(made[1].notes[4], pinned.notes[4], lane);
  assert.equal(placeFor("next", Array(MAX_CHORDS).fill(loop[0]), MAX_CHORDS - 1, key, null), null);
});

test("colors stack one after another, and go on to another root and kind", () => {
  const stacked = decide(
    open("change", 3),
    3,
    "change",
    ["color", named("G7♭9")],
    ["color", named("G7(♭9,♯9)")],
    ["color", named("G7(♭9,♯9,♭13)")],
  );
  assert.equal(nameNow(stacked), "G7(♭9,♯9,♭13)");
  const moved = decide(stacked, 3, "change", ["root", named("D7(♭9,♯9,♭13)")]);
  assert.equal(nameNow(moved), "D7(♭9,♯9,♭13)");
  assert.ok(ideasIn("kind", stacked).some(({ name }) => name === "Gm9(13)"));
  const less = decide(stacked, 3, "change", ["color", ({ word }) => word === "− 5"]);
  assert.equal(nameNow(less), "G7♯5(♭9,♯9)");
});

test("every color, however far, sounds every note of its name but the fifth and a root the bass has", () => {
  for (const selected of [0, 1, 2, 3]) {
    for (const { loop: made, name, word } of ideasIn("color", open("change", selected))) {
      const { built } = made[selected];
      const heard = notesOf(made[selected]).map((note) => (note - built!.root + 120) % 12);
      const silent = typeOf(built!.type).tones.filter((tone) => !heard.includes(tone));
      assert.ok(
        silent.every((tone) => tone === 7),
        name,
      );
      assert.ok([name, word].includes(nameOf(notesOf(made[selected]), built)), name);
    }
  }
});

test("each lane goes on past its first group", () => {
  const counts = { key: 50, root: 150, kind: 15, color: 90, bass: 15, top: 20, spread: 40 };
  const place = open("change", 3);
  for (const lane of LANES) assert.ok(ideasIn(lane, place).length >= counts[lane], lane);
});

test("a note the chord doesn't have can be its top note, and joins its color", () => {
  const added = laneIdeas("top", open("change", 3)).find(({ name }) => name === "A new color on top")!;
  for (const { loop: made, word } of added.ideas) {
    const { notes, built } = made[3];
    assert.ok(typeOf(built!.type).tones.includes((notes[4] - 7) % 12), word);
  }
});
