import {
  createMelodics,
  createTake,
  createValue,
  keepFrom,
  LONGEST_CYCLE,
  type Line,
  type LineId,
  type Melody,
  type MelodySound,
  STEPS,
  type WrittenLine,
} from "@connorjohnlind/midi";
import { harmony, transportOf } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { createTakeBars, fromTheTop } from "../../takeBars.ts";
import { melodyFrom, readMelodics } from "./saved.ts";

const MOST_PAST = 40;
/** Changes of one kind this close together are undone as one. */
const SAME_CHANGE_MS = 900;

export const melodics = createMelodics(
  {
    chordAt: harmony.chordAt,
    placeAt: harmony.placeAt,
  },
  readMelodics(saved.melodics, harmony.key.get()),
);
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** The lines from before the idea that plays now, or null while none is being tried. */
export const trying = createValue<{ id: string; before: Line[] } | null>(null);
/** What Undo goes back to, newest last. */
export const past = createValue<Line[][]>([]);
melodics.state.onChange(({ lines }) => save("melodics", { lines: trying.get()?.before ?? lines }));

const linesNow = () => melodics.state.get().lines;
const remember = (lines: Line[]) => past.set([...past.get(), lines].slice(-MOST_PAST));
/** Channels are settings, so going back never changes them. */
const setLines = (lines: Line[]) =>
  melodics.state.set({ lines: lines.map((line, i) => ({ ...line, channel: linesNow()[i].channel })) });

let last = { kind: "", time: -Infinity };
/** Changes some melodies. Changes of one `kind` close together are undone as one, and "" is never joined. */
export function edit(kind: string, ids: LineId[], change: (melody: Melody, id: LineId) => Melody) {
  keepIdea();
  const now = performance.now();
  if (!kind || kind !== last.kind || now - last.time > SAME_CHANGE_MS) remember(linesNow());
  last = { kind, time: now };
  setLines(linesNow().map((line, id) => (ids.includes(id) ? { ...line, melody: change(line.melody, id) } : line)));
}

/** Plays other lines in place of these. The next idea starts from the same ones, not from this one. */
export function tryLines(id: string, lines: Line[]) {
  trying.set({ id, before: trying.get()?.before ?? linesNow() });
  setLines(lines);
}
export function keepIdea() {
  const { before } = trying.get() ?? {};
  if (!before) return;
  remember(before);
  last = { kind: "", time: -Infinity };
  trying.set(null);
  setLines(linesNow());
}
export function dropIdea() {
  const { before } = trying.get() ?? {};
  if (!before) return;
  trying.set(null);
  setLines(before);
}
export const canUndo = () => trying.get() !== null || past.get().length > 0;
export function undo() {
  if (trying.get()) return dropIdea();
  const before = past.get().at(-1);
  if (!before) return;
  past.set(past.get().slice(0, -1));
  last = { kind: "", time: -Infinity };
  setLines(before);
}
/** Changes every melody, those that Undo goes back to as well, without a step of its own for Undo. */
export function changeAll(make: (melody: Melody, id: LineId) => Melody) {
  const made = (lines: Line[]) => lines.map((line, id) => ({ ...line, melody: make(line.melody, id) }));
  past.set(past.get().map(made));
  const now = trying.get();
  if (now) trying.set({ ...now, before: made(now.before) });
  setLines(made(linesNow()));
}
function forget() {
  trying.set(null);
  past.set([]);
}

/** Shows written lines, played as written until something is changed. One that is missing is muted. */
export function openLines(written: [WrittenLine | null, WrittenLine | null]) {
  forget();
  melodics.state.set({
    lines: linesNow().map((line, i) =>
      written[i] ? { ...line, melody: melodyFrom(written[i]), muted: false } : { ...line, muted: true },
    ),
  });
  // Record then takes the whole of the longest line.
  takeBars.fit(Math.max(...written.map((line) => line?.steps ?? 0)));
}

export function keepLines() {
  keepIdea();
  melodics.state.set({ ...melodics.state.get() });
  takeBars.set(takeBars.get());
}

/** Brings the saved lines back, on the channels chosen since. */
export function putBackLines() {
  forget();
  setLines(readMelodics(latest().melodics, harmony.key.get()).lines);
  takeBars.set(takeBars.read(latest()));
}

export const takeBars = createTakeBars("melodicsTakeBars");
/** How long a take is, in steps. */
export const takeSteps = () => takeBars.get() * STEPS;

// What a bar holds stays the same until one of these changes, or the chords do.
let version = 0;
const known = new Map<string, MelodySound[]>();
for (const value of [melodics.state, harmony.key])
  value.onChange(() => {
    version++;
    known.clear();
  });
/** Everything a line starts in a bar of the song, muted or not. */
export function soundsIn(id: LineId, bar: number): MelodySound[] {
  const chords = Array.from({ length: STEPS }, (_, i) => harmony.chordAt(bar * STEPS + i));
  const places = Array.from({ length: STEPS }, (_, i) => harmony.placeAt(bar * STEPS + i));
  const key = [
    ...[version, id, bar],
    ...chords.map(({ root, tones, scale }) => [root, tones, scale].join()),
    ...places.map((place) => place && [place.index, place.start, place.end].join()),
  ].join(" ");
  const sounds = known.get(key) ?? melodics.barOf(id, bar);
  if (known.size > MOST_KNOWN) known.clear();
  known.set(key, sounds);
  return sounds;
}
const MOST_KNOWN = 400;

/** The note that began in an earlier bar and is still held when a bar starts, in a list of one or none. */
export function heldInto(id: LineId, bar: number): MelodySound[] {
  for (let at = bar - 1; at >= Math.max(0, bar - LONGEST_CYCLE / STEPS); at--) {
    const last = soundsIn(id, at).at(-1);
    if (last) return last.step + last.length > bar * STEPS ? [last] : [];
  }
  return [];
}
/** The steps of a bar on which a melody starts over. */
export const startsIn = ({ steps }: Melody, bar: number) =>
  Array.from({ length: STEPS }, (_, at) => at).filter((at) => (bar * STEPS + at) % steps === 0);

/** What a line has sounding at a step, or null. */
export function soundingAt(id: LineId, step: number): MelodySound | null {
  const bar = Math.floor(step / STEPS);
  const before = [...heldInto(id, bar), ...soundsIn(id, bar)].findLast((sound) => sound.step <= step);
  return before && step < before.step + before.length ? before : null;
}

/** Makes what lines play around a bar of the song the tune they start from, every line unless told which. */
export function keepBar(bar: number, ids: LineId[] = linesNow().map((_, id) => id)) {
  const lines = linesNow();
  edit("", ids, (melody, id) => keepFrom(melody, bar, melodics.aroundOf(id, lines), randomSeed()));
}

/** Plays the lines that aren't muted once for the box to record. */
export const melodicsTake = createTake(transportOf("melodics"), {
  length: takeSteps,
  begin: () => {
    melodicsPlayer.stop();
    return fromTheTop(melodics.play, takeSteps());
  },
});
export const melodicsPlayer = transportOf("melodics").add(melodics.play);
melodicsPlayer.onChange(() => melodicsPlayer.on && melodicsTake.cancel());
