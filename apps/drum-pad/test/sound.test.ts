import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { OWN_CHANNELS } from "../src/device.ts";
import { KIT, rhodesFor } from "../src/sound/sound.ts";
import { changeDrums, drumAt, moveTo, noteOf, openPattern } from "../src/tabs/drums/drums.ts";

const isThere = (file: string) => existsSync(new URL(`../src/sound/samples/${file}.flac`, import.meta.url));

test("every track has an 808 sound, whatever notes the pads play", () => {
  assert.equal(new Set(KIT).size, 16);
  for (const name of KIT) assert.ok(isThere(`808/${name}`), name);
  for (const firstNote of [0, 60, OWN_CHANNELS]) {
    changeDrums({ firstNote });
    const heard = KIT.map((_, pad) => drumAt(noteOf(pad).channel, noteOf(pad).note));
    assert.deepEqual(heard, [...KIT]);
  }
  changeDrums({ firstNote: 0 });
});

test("a named drum keeps its sound on any track", () => {
  const hit = (name: string) => ({ name, velocities: [100], muted: false });
  openPattern(["BD", "SD2", "CP3", "RD", "ZZ"].map(hit));
  const soundAt = (pad: number) => drumAt(1, noteOf(pad).note);
  assert.deepEqual([8, 11, 7].map(soundAt), ["BD", "CP", "CY"]);
  moveTo(0, 4);
  assert.equal(soundAt(4), "BD");
});

test("every note has a Rhodes sample close to it", () => {
  for (let note = 28; note <= 98; note++) {
    const { recorded, rate } = rhodesFor(note);
    assert.ok(isThere(`rhodes/${recorded}`));
    assert.ok(Math.abs(note - recorded) <= 3, `${note} is played with ${recorded}`);
    assert.ok(Math.abs(rate - 2 ** ((note - recorded) / 12)) < 1e-9);
  }
});
