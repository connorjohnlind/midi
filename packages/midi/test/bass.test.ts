import assert from "node:assert/strict";
import test from "node:test";
import {
  BASS_ROLES,
  bassBar,
  type BassFigure,
  chordsOver,
  chordsOverAll,
  drawGround,
  FIGURE_START,
  GROUND_WAYS,
  type Ground,
  groundIndexAt,
  type GroundNote,
  KEYS_ABOVE,
  loopFrom,
  OVER_WAYS,
  STEPS,
} from "@connorjohnlind/midi";

const LOW = 24;
const C_MINOR = [0, 2, 3, 5, 7, 8, 10];
const key = { root: 0, scale: C_MINOR };
const bars = (...notes: number[]): GroundNote[] => notes.map((note) => ({ note, length: STEPS, over: null }));
const around = (ground: GroundNote[], kickAt?: (step: number) => boolean) => ({
  kickAt,
  groundAt: (step: number): Ground => {
    const { index, start, end } = groundIndexAt(ground, step);
    return {
      ...{ note: ground[index].note, next: ground[(index + 1) % ground.length].note, start, end },
      ...{ tones: null, scale: C_MINOR },
    };
  },
});
const GROUND = bars(36, 32, 29, 31);
const play = (part: Partial<BassFigure> = {}, ground = GROUND, kickAt?: (step: number) => boolean, count = 8) =>
  Array.from({ length: count }, (_, bar) =>
    bassBar({ ...FIGURE_START, low: LOW, ...part }, bar, around(ground, kickAt)),
  ).flat();

test("every way draws a ground of the key that starts at home and stays on the keys", () => {
  for (const way of GROUND_WAYS)
    for (const count of [1, 2, 4, 8])
      for (const reach of [0, 0.5, 1])
        for (let seed = 0; seed < 20; seed++) {
          const ground = drawGround({ count, reach, way, seed }, key, LOW);
          assert.equal(ground.length, count);
          assert.equal(ground[0] % 12, 0);
          assert.ok(ground.every((note) => C_MINOR.includes(note % 12) && note >= LOW && note <= LOW + KEYS_ABOVE));
          assert.deepEqual(ground, drawGround({ count, reach, way, seed }, key, LOW));
        }
});

test("without reach the ground is one held note", () => {
  for (const way of GROUND_WAYS)
    assert.equal(new Set(drawGround({ count: 4, reach: 0, way, seed: 3 }, key, LOW)).size, 1, way);
});

test("each note of the ground is heard as it arrives", () => {
  for (let seed = 0; seed < 20; seed++) {
    const sounds = play({ seed, around: 1, jumps: 1 });
    GROUND.forEach(({ note }, i) => assert.equal(sounds.find(({ step }) => step === i * STEPS)?.note, note));
  }
});

test("one line: no two notes at once, none past its bar's ground, and a slide reaches the next note", () => {
  for (let seed = 0; seed < 30; seed++) {
    const sounds = play({ seed, hits: 9, around: 0.6, slide: 1, hold: 0.9, change: 0.5 });
    sounds.slice(0, -1).forEach((sound, i) => {
      const next = sounds[i + 1];
      assert.ok(sound.step + sound.length <= next.step);
      assert.ok(sound.note >= LOW && sound.note <= LOW + KEYS_ABOVE);
      if (sound.slides) assert.ok(sound.step + sound.length === next.step && sound.note !== next.note);
    });
  }
});

test("Around at 0 plays only the ground, and Jumps only its octaves", () => {
  const homes = play({ around: 0, jumps: 1, lead: "none", hits: 8 });
  homes.forEach(({ note, step }) => assert.equal(note % 12, GROUND[Math.floor(step / STEPS) % 4].note % 12));
  assert.ok(homes.some(({ note, step }) => note !== GROUND[Math.floor(step / STEPS) % 4].note));
});

test("Kick goes from never together to only with it", () => {
  const kickAt = (step: number) => step % 4 === 0;
  for (let seed = 0; seed < 20; seed++) {
    const free = { seed, lead: "none" as const };
    assert.ok(play({ ...free, kick: 0 }, GROUND, kickAt).every(({ step }) => !kickAt(step)));
    assert.ok(play({ ...free, kick: 1 }, GROUND, kickAt).every(({ step }) => kickAt(step)));
    assert.deepEqual(play({ ...free, kick: 0.5 }, GROUND, kickAt), play({ ...free, kick: 0.5 }));
  }
});

test("Lead in reaches the next note from where it says", () => {
  const last = (lead: "step" | "half" | "fifth") => play({ lead, hand: {} }).filter(({ why }) => why === "lead");
  last("half").forEach(({ note, step }) => {
    const next = GROUND[(Math.floor(step / STEPS) + 1) % 4].note;
    assert.ok([1, 11].includes(Math.abs(note - next) % 12));
  });
  assert.equal(last("fifth").length, 8);
});

test("Change leaves the first round as it is and repeats at 0", () => {
  const held = bars(36);
  const shape = (sounds: ReturnType<typeof play>, bar: number) =>
    sounds
      .filter(({ step }) => Math.floor(step / STEPS) === bar)
      .map(({ step, note }) => [step % STEPS, note].join())
      .join(" ");
  const same = play({ change: 0 }, held);
  const changed = play({ change: 1 }, held);
  for (let bar = 1; bar < 8; bar++) assert.equal(shape(same, bar), shape(same, 0));
  assert.equal(shape(changed, 0), shape(same, 0));
  assert.ok([1, 2, 3, 4].some((bar) => shape(changed, bar) !== shape(same, 0)));
});

test("a note by hand goes along with the ground, and one taken out stays out", () => {
  const sounds = play({ hand: { 6: { by: 7, length: 2 }, 0: null } });
  const inBar = (bar: number) => sounds.filter(({ step }) => Math.floor(step / STEPS) === bar);
  assert.equal(inBar(0).find(({ step }) => step === 6)?.note, 43);
  assert.equal(inBar(1).find(({ step }) => step === STEPS + 6)?.note, 39);
  assert.ok(sounds.every(({ step }) => step % STEPS !== 0));
  // Nor does it come back a step later.
  const without = play().filter(({ step }) => step % STEPS === 1).length;
  assert.equal(sounds.filter(({ step }) => step % STEPS === 1).length, without);
});

test("chords over a bass are grouped by what the bass is in them", () => {
  const found = chordsOver(36, C_MINOR, null);
  for (const role of BASS_ROLES) assert.ok(found[role].length, role);
  assert.match(found.root[0].name, /^C/);
  const all = BASS_ROLES.flatMap((role) => found[role].map(({ over }) => over));
  assert.ok(all.every((over) => over.length === 4 && over.every((note) => note > 36)));
  assert.equal(new Set(all.map(String)).size, all.length);
  const others = chordsOver(36, C_MINOR, null, { skip: 1 });
  assert.notDeepEqual(others.third, found.third);
});

test("every way finds chords for the whole bass and leaves its notes alone", () => {
  for (const way of OVER_WAYS) {
    const overs = chordsOverAll(GROUND, C_MINOR, way);
    assert.ok(overs, way);
    assert.equal(overs.length, GROUND.length);
    const loop = loopFrom(GROUND.map((each, i) => ({ ...each, over: overs[i] })));
    assert.deepEqual(
      loop?.map(({ notes }) => notes[0]),
      GROUND.map(({ note }) => note),
    );
  }
  const held = chordsOverAll(GROUND, C_MINOR, "held")!;
  assert.equal(new Set(held.map((over) => over.at(-1))).size, 1);
});

test("filling the rest keeps the chords that are there", () => {
  const [first] = chordsOver(36, C_MINOR, null).third;
  const ground = GROUND.with(0, { ...GROUND[0], over: first.over });
  assert.deepEqual(chordsOverAll(ground, C_MINOR, "smooth", { fixed: true })?.[0], first.over);
  assert.equal(loopFrom(ground), null);
});
