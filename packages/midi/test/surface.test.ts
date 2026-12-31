import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { createE16, labelsMessage, pack, ringsMessage } from "../src/midi/e16.ts";
import { createSurface, HOLD_MS, type Instrument, type Part, rangeKnob } from "../src/midi/surface.ts";

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1000 });
});

function rig() {
  const values: Record<string, number> = { density: 0.5, push: 0.2, steps: 0, length: 0.1 };
  const muted: Record<string, boolean> = { kick: false, snare: false, lineA: false };
  const heard: string[] = [];
  const part = (id: string): Part => ({
    short: id.slice(0, 4),
    label: id,
    muted: muted[id],
    setMuted: (next) => (muted[id] = next),
  });
  const knob = (id: string, extra = {}) =>
    rangeKnob({
      short: id.slice(0, 4),
      label: id,
      get: () => values[id],
      set: (value) => (values[id] = value),
      ...extra,
    });
  const make = (title: string, extra: Partial<Instrument>): Instrument => ({
    title,
    short: title.slice(0, 4),
    color: [255, 0, 0],
    core: () => [],
    parts: () => [],
    ...extra,
  });
  const surface = createSurface(
    {
      drums: make("Drums", {
        core: () => [
          knob("density", { start: 0.5, tap: () => void heard.push("tap"), second: knob("push") }),
          null,
          knob("steps"),
        ],
        write: () => [knob("length")],
        parts: () => [part("kick"), part("snare")],
        play: () => void heard.push("play drums"),
        isOn: () => false,
      }),
      melodics: make("Melodics", { parts: () => [part("lineA")] }),
    },
    "drums",
  );
  const tap = (i: number) => {
    surface.press(i, true);
    surface.press(i, false);
  };
  return { surface, values, muted, heard, tap };
}

test("a turn moves the value, and the title says so for a moment", () => {
  const { surface, values } = rig();
  surface.turn(0, 12);
  assert.equal(values.density, 0.62);
  assert.equal(surface.view().title, "density 62");
  mock.timers.tick(1600);
  assert.equal(surface.view().title, "Drums");
});

test("a tap acts on release, and a hold resets instead", () => {
  const { surface, values, heard, tap } = rig();
  tap(0);
  assert.deepEqual(heard, ["tap"]);
  surface.turn(0, 20);
  surface.press(0, true);
  mock.timers.tick(HOLD_MS);
  assert.equal(values.density, 0.5);
  surface.press(0, false);
  assert.deepEqual(heard, ["tap"]);
});

test("turning a held knob moves its second value, and neither taps nor resets", () => {
  const { surface, values, heard } = rig();
  surface.press(0, true);
  surface.turn(0, 10);
  mock.timers.tick(HOLD_MS);
  surface.press(0, false);
  assert.equal(values.push.toFixed(2), "0.30");
  assert.equal(values.density, 0.5);
  assert.deepEqual(heard, []);
});

test("every second value is a knob of its own on the More page", () => {
  const { surface, values } = rig();
  surface.goTo("more");
  assert.deepEqual(
    surface.knobs().map((knob) => knob?.label),
    ["push"],
  );
  surface.turn(0, 10);
  assert.equal(values.push.toFixed(2), "0.30");
});

test("More opens only where there are second values", () => {
  const { surface } = rig();
  assert.deepEqual([surface.has("more"), surface.has("more", "melodics")], [true, false]);
  surface.goTo("more");
  surface.goTo("more", "melodics");
  assert.equal(surface.state.get().page, "core");
});

test("a tap of Shift goes between playing and writing", () => {
  const { surface } = rig();
  surface.shift(true);
  surface.shift(false);
  assert.equal(surface.state.get().page, "write");
  surface.shift(true);
  surface.shift(false);
  assert.equal(surface.state.get().page, "core");
});

test("Shift held shows the map, and Shift with a knob goes there at once", () => {
  const { surface, tap, heard } = rig();
  surface.shift(true);
  mock.timers.tick(300);
  assert.equal(surface.view().title, "Go to");
  surface.turn(0, 5);
  tap(8);
  surface.shift(false);
  assert.deepEqual(heard, ["play drums"]);
  assert.deepEqual(surface.state.get(), { instrument: "drums", page: "core", map: false });

  surface.shift(true);
  tap(1);
  surface.shift(false);
  assert.deepEqual(surface.state.get(), { instrument: "melodics", page: "core", map: false });
});

test("the Mix page mutes with a tap or with a turn, in places that stay put", () => {
  const { surface, muted, tap } = rig();
  surface.goTo("mix");
  assert.equal(surface.knobs()[14]?.label, "lineA");
  tap(0);
  surface.turn(14, -1);
  assert.deepEqual(muted, { kick: true, snare: false, lineA: true });
  surface.turn(0, 1);
  assert.equal(muted.kick, false);
  tap(15);
  assert.deepEqual(muted, { kick: false, snare: false, lineA: false });
});

const ACK = [0xf0, 0x00, 0x21, 0x5b, 0x02, 0x01, 0x06, 0x53, 0xf7];

test("bytes are packed in groups of seven, with their top bits first", () => {
  assert.deepEqual(pack([1, 128, 3]), [0b010, 1, 0, 3]);
  assert.equal(pack(Array(80).fill(0)).length, 92);
});

test("messages are what the E16 expects", () => {
  const { surface } = rig();
  const labels = labelsMessage(surface.view());
  assert.equal(labels.length, 101);
  assert.deepEqual(labels.slice(0, 8), [0xf0, 0x00, 0x21, 0x5b, 0x02, 0x01, 0x06, 0x03]);
  assert.ok(labels.slice(1, -1).every((byte) => byte < 128));
  assert.deepEqual(ringsMessage([{ i: 3, fill: 1, color: [255, 0, 0] }]).slice(8), [0, 3, 20, 0, 0, 127, 127, 0, 0xf7]);
});

test("nothing is drawn or taken until the E16 answers", () => {
  const { surface, values } = rig();
  const sent: number[][] = [];
  const e16 = createE16(surface, (data) => Boolean(sent.push(data)));
  e16.start();
  assert.equal(e16.receive([0xb0, 1, 5]), false);
  assert.equal(values.density, 0.5);
  assert.deepEqual(
    sent.map((data) => data[7]),
    [0x55],
  );
  e16.receive(ACK);
  assert.equal(e16.link.get(), "on");
  assert.deepEqual(
    sent.map((data) => data[7]),
    [0x55, 0x03, 0x04],
  );
  assert.equal(e16.receive([0xb0, 1, 127]), true);
  assert.equal(values.density, 0.49);
  // A CC from a box, or another channel, isn't the E16's.
  assert.equal(e16.receive([0xb0, 74, 5]), false);
  assert.equal(e16.receive([0xb1, 1, 5]), false);
});

test("an E16 that goes away is called again, and stopping gives its scene back", () => {
  const { surface } = rig();
  const sent: number[][] = [];
  const e16 = createE16(surface, (data) => Boolean(sent.push(data)));
  e16.start();
  e16.receive(ACK);
  mock.timers.tick(5000);
  mock.timers.tick(1500);
  assert.equal(e16.link.get(), "calling");
  e16.receive(ACK);
  assert.equal(e16.link.get(), "on");
  e16.stop();
  assert.equal(sent.at(-1)![7], 0);
  const { length } = sent;
  mock.timers.tick(20000);
  assert.equal(sent.length, length);
});

test("only the rings that changed are sent again", () => {
  const { surface } = rig();
  const sent: number[][] = [];
  const e16 = createE16(surface, (data) => Boolean(sent.push(data)));
  e16.start();
  e16.receive(ACK);
  sent.length = 0;
  surface.turn(0, 1);
  surface.turn(0, 1);
  mock.timers.tick(100);
  assert.deepEqual(
    sent.map((data) => data[7]),
    [0x03, 0x04],
  );
  assert.equal(sent[1].length, 17);
});
