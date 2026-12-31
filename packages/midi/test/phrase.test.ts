import assert from "node:assert/strict";
import { test } from "node:test";
import { type Chord, createHarmony } from "../src/engine/harmony.ts";
import { type Knobs, START } from "../src/engine/lanes.ts";
import { createMelodics, type Melodics } from "../src/engine/melodics.ts";
import { Notes } from "../src/engine/notes.ts";
import {
  addAfter,
  degreeOf,
  emptySlot,
  lowestKey,
  mutateSlots,
  phraseNoteAt,
  placeIn,
  type Slot,
  slotNote,
  SLOTS,
  slotsFrom,
  stepsIn,
  turnSlot,
  withSlot,
  without,
} from "../src/engine/phrase.ts";
import { newRow } from "../src/engine/lanes.ts";

const AM7: Chord = {
  root: 9,
  tones: [9, 0, 4, 7],
  bass: 9,
  scale: [9, 11, 0, 2, 4, 5, 7],
  changesAt: null,
  name: "Am7",
};
const DM7: Chord = { ...AM7, root: 2, tones: [2, 5, 9, 0], bass: 2, name: "Dm7" };
/** Home is A2, 45, on the keys from C2 to C4. */
const PLACE = placeIn(START, AM7);
const slot = (degree: number, length = 2, part: Partial<Slot> = {}): Slot => ({
  ...emptySlot(),
  degree,
  length,
  ...part,
});
const phrase = (...slots: Slot[]) => [...slots, ...Array.from({ length: SLOTS - slots.length }, emptySlot)];
const starts = (slots: Slot[], knobs: Partial<Knobs> = {}, steps = 16, chordAt = (_: number) => AM7) =>
  Array.from({ length: steps }, (_, step) =>
    phraseNoteAt(slots, newRow(1), { ...START, ...knobs }, step, chordAt(step)),
  ).flatMap((note) => (note ? [[note.step, note.note]] : []));

test("every key can be written, and reads back as the same note", () => {
  for (const register of [0, 0.3, 0.75, 1]) {
    for (const chord of [AM7, DM7]) {
      const place = placeIn({ ...START, register }, chord);
      assert.equal(place.low, lowestKey({ ...START, register }));
      for (let note = place.low; note <= place.low + 24; note++) {
        assert.equal(slotNote({ ...slot(0), ...degreeOf(note, place) }, place), note);
      }
    }
  }
});

test("notes play one after another, over rests and empty slots, and loop at their own length", () => {
  const slots = phrase(slot(0, 3), slot(1, 2, { on: false }), slot(5, 0), slot(2, 1));
  assert.equal(stepsIn(slots), 6);
  assert.deepEqual(starts(slots, {}, 12), [
    [0, 45],
    [5, 48],
    [6, 45],
    [11, 48],
  ]);
  assert.deepEqual(starts(slots, { shift: 1 / 15 }, 7), [
    [0, 48],
    [1, 45],
    [6, 48],
  ]);
  assert.deepEqual(starts(phrase()), []);
});

test("notes follow the chords, and stay on the 25 keys", () => {
  const slots = phrase(slot(0), slot(2));
  assert.deepEqual(
    starts(slots, {}, 8, (step) => (step < 4 ? AM7 : DM7)).map(([, note]) => note % 12),
    [9, 0, 2, 5],
  );
  for (let degree = -14; degree <= 14; degree++) {
    for (const [, note] of starts(phrase(slot(degree)), { transpose: 1, pace: 1 }, 64)) {
      assert.ok(note >= PLACE.low && note <= PLACE.low + 24);
    }
  }
});

test("turning walks the scale, leaves an altered note for its neighbor, and stops at the last key", () => {
  assert.equal(slotNote(turnSlot(slot(0), 1, PLACE), PLACE), 47);
  const altered = { ...slot(0), ...degreeOf(46, PLACE) };
  assert.deepEqual(
    [1, -1].map((by) => slotNote(turnSlot(altered, by, PLACE), PLACE)),
    [47, 45],
  );
  assert.equal(slotNote(turnSlot(slot(0), 99, PLACE), PLACE), PLACE.low + 24);
  assert.equal(slotNote(turnSlot(slot(0), -99, PLACE), PLACE), PLACE.low);
  assert.deepEqual(turnSlot(slot(0, 0, { on: false }), 1, PLACE), slot(1, 2));
});

test("lengths stay within a slot's and the phrase's longest", () => {
  const slots = phrase(...Array.from({ length: 7 }, () => slot(0, 16)), slot(0, 15));
  assert.equal(withSlot(slots, 8, slot(0, 9))[8].length, 1);
  assert.equal(withSlot(slots, 0, slot(0, 40))[0].length, 16);
  assert.equal(withSlot(slots, 0, slot(0, -3))[0].length, 0);
});

test("adding and taking out a note keeps 16 slots in order", () => {
  const degrees = (slots: Slot[]) => slots.filter(({ length }) => length).map(({ degree }) => degree);
  const slots = phrase(slot(0), slot(1), slot(2));
  assert.deepEqual(degrees(addAfter(slots, 0)), [0, 0, 1, 2]);
  assert.deepEqual(degrees(without(slots, 1)), [0, 2]);
  const last = [emptySlot(), ...Array.from({ length: 15 }, (_, i) => slot(i))];
  assert.deepEqual(degrees(addAfter(last, 15)), [...Array(15).keys(), 14]);
  const full = Array.from({ length: SLOTS }, () => slot(0));
  assert.equal(addAfter(full, 3), full);
  for (const next of [addAfter(slots, 2), without(slots, 0), addAfter(last, 15)]) assert.equal(next.length, SLOTS);
});

test("Mutate moves one free note at a time, and leaves pinned ones", () => {
  const slots = phrase(slot(0, 2, { pinned: true }), slot(3), slot(5, 2, { on: false }));
  for (let tick = 1; tick < 50; tick++) {
    const next = mutateSlots(slots, 1, { ...START, mutate: 1 }, tick);
    assert.deepEqual(
      next.map((each, i) => each !== slots[i]).flatMap((changed, i) => (changed ? [i] : [])),
      [1],
    );
  }
  assert.equal(mutateSlots(slots, 1, START, 1), slots);
});

test("rests are left out when they and the notes don't both fit", () => {
  const notes = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ at: i * 2, note: 45, length: 1, place: PLACE }));
  assert.deepEqual(
    slotsFrom(notes(8), 16)!.map(({ length }) => length),
    Array(16).fill(1),
  );
  assert.deepEqual(
    slotsFrom(notes(9), 18)!
      .slice(0, 10)
      .map(({ length }) => length),
    [...Array(9).fill(2), 0],
  );
  assert.equal(slotsFrom(notes(17), 34), null);
});

const line = (setup: (melodics: Melodics) => void = () => {}, seed = 14) => {
  const melodics = createMelodics(createHarmony({ root: 9, mode: "minor" }));
  melodics.setRow(0, newRow(seed), false);
  setup(melodics);
  return melodics;
};
/** The messages a line sends, at 6 ms a step. */
const play = (melodics: Melodics, steps = 64) => {
  const sent: { data: number[]; time: number }[] = [];
  const notes = new Notes(
    (data, time) => sent.push({ data, time }),
    (tick) => tick,
  );
  for (let step = 0; step < steps; step++) {
    const tick = step * 6;
    notes.endDue((end) => end <= tick);
    melodics.play(step, { tick, time: tick, stepMs: 6, tickOf: (s) => s * 6 }, notes);
  }
  notes.endAll();
  return sent;
};
const struck = (melodics: Melodics, steps?: number) =>
  play(melodics, steps).filter(({ data }) => (data[0] & 0xf0) === 0x90);

test("your own notes start as a copy that sounds like the row, with its accents", () => {
  for (let seed = 1; seed < 30; seed++) {
    for (const knobs of [{}, { shift: 0.2, drop: 0.4, density: 0.7 }, { density: 1, register: 0.7 }]) {
      const setup = (melodics: Melodics) => {
        for (const [id, value] of Object.entries(knobs)) melodics.setKnob(0, id as keyof Knobs, value);
      };
      const row = line(setup, seed);
      const own = line((melodics) => (setup(melodics), melodics.usePhrase(0, true)), seed);
      const steps = stepsIn(own.slotsOf(0)!);
      const shift = Math.round((knobs.shift ?? 0) * 15);
      const within = ({ time }: { time: number }) => time >= shift * 6 && time < (shift + steps) * 6;
      assert.deepEqual(struck(own).filter(within), struck(row).filter(within));
    }
  }
});

test("a link's line can be copied, and comes back when you switch", () => {
  const written = {
    steps: 32,
    notes: [
      { step: 2, note: 46, length: 3, velocity: 100 },
      { step: 20, note: 55, length: 40, velocity: 100 },
    ],
  };
  const melodics = line((each) => each.change(0, { written }));
  melodics.usePhrase(0, true);
  assert.equal(melodics.sourceOf(0), "phrase");
  assert.deepEqual(
    struck(melodics, 32).map(({ data, time }) => [time / 6, data[1]]),
    [
      [2, 46],
      [20, 55],
    ],
  );
  melodics.usePhrase(0, false);
  assert.equal(melodics.sourceOf(0), "written");
});

test("Back undoes your own notes, and B plays A's when linked", () => {
  const melodics = line((each) => each.usePhrase(0, true));
  const first = melodics.slotsOf(0)!;
  assert.equal(melodics.canGoBack(0), false);
  melodics.setSlots(0, phrase(slot(4, 8)));
  melodics.state.set({ ...melodics.state.get(), linked: true });
  melodics.change(0, { muted: true });
  melodics.change(1, { muted: false });
  const heard = struck(melodics, 16);
  assert.deepEqual(
    heard.map(({ data, time }) => [data[0] & 0xf, time / 6]),
    [
      [2, 0],
      [2, 8],
    ],
  );
  melodics.back(1);
  assert.equal(melodics.slotsOf(0), first);
});

test("no note hangs, and Gate runs from short to held over the rests", () => {
  const lengthAt = (gate: number) => {
    const melodics = line((each) => {
      each.usePhrase(0, true);
      each.setSlots(0, phrase(slot(0, 4), slot(0, 4, { on: false })));
      each.setKnob(0, "gate", gate);
      each.setKnob(0, "slide", 0);
    });
    const sent = play(melodics, 32);
    const ons = sent.filter(({ data }) => (data[0] & 0xf0) === 0x90).length;
    assert.equal(ons, sent.length - ons);
    return Math.round((sent.find(({ data }) => (data[0] & 0xf0) === 0x80)!.time / 6) * 10) / 10;
  };
  assert.deepEqual([0, 0.6, 1].map(lengthAt), [1, 4, 8]);
});

/** A line of your own notes over a chord that changes every bar. */
const overChords = (setup: (melodics: Melodics) => void = () => {}) => {
  const harmony = createHarmony({ root: 9, mode: "minor" });
  harmony.setSource((step) => (Math.floor(step / 16) % 2 ? DM7 : AM7));
  const melodics = createMelodics(harmony);
  setup(melodics);
  return melodics;
};
const pitches = (melodics: Melodics, steps: number) => struck(melodics, steps).map(({ data }) => data[1]);

test("your notes stay put while the chords change, unless you let the chords move them", () => {
  const four = (melodics: Melodics) => {
    melodics.usePhrase(0, true);
    melodics.setSlots(0, phrase(slot(0, 8), slot(2, 8)));
  };
  const stays = overChords(four);
  assert.deepEqual(pitches(stays, 32), [45, 48, 45, 48]);
  const follows = overChords((melodics) => (four(melodics), melodics.setFollows(0, true)));
  assert.deepEqual(pitches(follows, 32), [45, 48, 38, 41]);
  for (const melodics of [stays, follows]) {
    melodics.setKnob(0, "transpose", 1);
    melodics.setKnob(0, "pace", 1);
    const heard = pitches(melodics, 64);
    // Transpose adds 0, 3, 4 and 1 scale steps, half a bar each: A, F, E and D over A minor.
    if (melodics === stays) assert.deepEqual(heard.slice(0, 4), [45, 53, 52, 50]);
    for (let step = 0; step < 64; step += 8) {
      const drawn = melodics.phraseLine(0, step)!.notes.find((note) => note.step === step % 16)!;
      assert.equal(drawn.note, heard[step / 8]);
    }
  }
});

test("a copy sounds like the row over changing chords too, and keeps those notes", () => {
  for (let seed = 1; seed < 20; seed++) {
    const row = overChords((melodics) => melodics.setRow(0, newRow(seed), false));
    const own = overChords((melodics) => (melodics.setRow(0, newRow(seed), false), melodics.usePhrase(0, true)));
    const steps = stepsIn(own.slotsOf(0)!);
    const copy = pitches(own, steps * 2);
    assert.deepEqual(copy.slice(0, copy.length / 2), pitches(row, steps));
    assert.deepEqual(copy.slice(copy.length / 2), copy.slice(0, copy.length / 2));
  }
});

test("Loops plays the first notes with the rests after them, and lines up at the next bar", () => {
  const melodics = line((each) => {
    each.usePhrase(0, true);
    each.setSlots(0, phrase(slot(0, 3), slot(1, 2), slot(0, 1, { on: false }), slot(2, 2), slot(3, 2)));
    each.setLoop(0, 2);
  });
  assert.deepEqual(melodics.loopOf(0), { count: 2, all: 4 });
  const times = (steps: number) => struck(melodics, steps).map(({ time }) => time / 6);
  assert.deepEqual(times(14), [0, 3, 6, 9, 12]);
  // The bar played last ends at step 13, so the loop starts over at 16 instead of 18.
  melodics.lineUp();
  assert.deepEqual(
    [15, 16, 18, 19].map((step) => melodics.noteOf(0, step)?.cell ?? null),
    [1, 0, null, 1],
  );
  assert.deepEqual(times(20), [0, 3, 6, 9, 12, 15, 18]);
  melodics.setLoop(0, 99);
  melodics.setSlots(0, addAfter(melodics.slotsOf(0)!, 4));
  assert.deepEqual(melodics.loopOf(0), { count: 5, all: 5 });
  melodics.setLoop(0, 0);
  assert.equal(melodics.loopOf(0).count, 1);
});
