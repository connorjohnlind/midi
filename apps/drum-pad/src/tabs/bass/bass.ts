import {
  bassBar,
  type BassFigure,
  type BassSound,
  chordAt,
  chordIndexAt,
  createTake,
  createValue,
  drawGround,
  FIGURE_START,
  type Ground,
  groundIndexAt,
  isOutside,
  type GroundNote,
  type GroundSettings,
  livingBar,
  KEYS_ABOVE,
  nameOf,
  Notes,
  nearest,
  onKeys,
  type Play,
  type SoundingNote,
  scaleOf,
  STEPS,
  type StepTime,
  TAKE_GAP_TICKS,
  withBass,
} from "@connorjohnlind/midi";
import { device, harmony, transportOf } from "../../services.ts";
import { save, saved } from "../../settings.ts";
import { createTakeBars, fromTheTop } from "../../takeBars.ts";
import { bassElsewhere, isLoopWritten, performanceAt } from "../chords/chords.ts";
import { aheadOf } from "../chords/player.ts";
import { kit, ROUND_BARS } from "../drums/state.ts";

const FIRST_CHANNEL = 11;
const MOST_PAST = 60;
/** Changes of one kind this close together are undone as one. */
const SAME_CHANGE_MS = 900;
const HEARD_MS = 900;
/** How far a note that slides rings into the next one. */
const SLIDE_TICKS = 2;
/** The kick is on the first track of the drums. */
const KICK_PAD = 0;
const OCTAVE = 12;

export type Written = {
  figure: BassFigure;
  ground: GroundNote[];
  draw: GroundSettings;
  /** Whether it rests on the basses of the chords in place of its own notes. */
  follows: boolean;
  /** Whether anything was written. Until then nothing plays. */
  isWritten: boolean;
};
export type SavedBass = Written & {
  channel: number;
  muted: boolean;
};
type BassState = SavedBass & {
  /** The open note of the ground. */
  selected: number;
};

const FIRST_DRAW: GroundSettings = { count: 4, reach: 0.6, way: "free", seed: 10 };
/** Below this the ground is one held note, which chords may move over. */
const HELD_REACH = 0.08;
const keyNow = () => ({ root: harmony.key.get().root, scale: scaleOf(harmony.key.get()) });
const drawn = (draw: GroundSettings, low: number, before: GroundNote[] = []): GroundNote[] =>
  drawGround(draw, keyNow(), low).map((note, i) => ({ note, length: before[i]?.length ?? STEPS }));
const first = (): SavedBass => ({
  figure: { ...FIGURE_START, hits: 0 },
  draw: FIRST_DRAW,
  ground: drawn(FIRST_DRAW, FIGURE_START.low),
  follows: false,
  channel: FIRST_CHANNEL,
  muted: false,
  isWritten: false,
});

/** What was saved. Earlier versions began with a bass, which isn't yours unless something was changed. */
function restore(own: SavedBass | undefined): SavedBass {
  if (own?.isWritten === false) return { ...first(), channel: own.channel, muted: own.muted };
  return { ...first(), ...own };
}
export const bass = createValue<BassState>({ ...restore(saved.bass), selected: 0 });
/** An idea that is heard in place of what is written, by its id, and what Cancel goes back to. */
export const trying = createValue<{ id: string; before: Written } | null>(null);
bass.onChange(({ selected: _selected, ...rest }) => save("bass", { ...rest, ...trying.get()?.before }));
export const setBass = (part: Partial<BassState>) => bass.set({ ...bass.get(), ...part });

// Undo

export const past = createValue<Written[]>([]);
let last = { kind: "", time: -Infinity };
/** Changes what is written. Changes of one `kind` close together are undone as one, and "" is never joined. */
export function edit(kind: string, part: Partial<BassState>) {
  keepIdea();
  const { figure, ground, draw, follows, isWritten } = bass.get();
  const now = performance.now();
  if (!kind || kind !== last.kind || now - last.time > SAME_CHANGE_MS)
    past.set([...past.get(), { figure, ground, draw, follows, isWritten }].slice(-MOST_PAST));
  last = { kind, time: now };
  const length = (part.ground ?? ground).length;
  setBass({ isWritten: true, ...part, selected: Math.min(part.selected ?? bass.get().selected, length - 1) });
}
export function undo() {
  if (trying.get()) return dropIdea();
  const before = past.get().at(-1);
  if (!before) return;
  past.set(past.get().slice(0, -1));
  last = { kind: "", time: -Infinity };
  setBass({ ...before, selected: Math.min(bass.get().selected, before.ground.length - 1) });
}
export const canUndo = () => trying.get() !== null || past.get().length > 0;

/** Plays something else in place of the bass. The next idea starts from the same bass, not from this one. */
export function tryIdea(id: string, part: Partial<Written>) {
  const { figure, ground, draw, follows, isWritten } = bass.get();
  const before = trying.get()?.before ?? { figure, ground, draw, follows, isWritten };
  trying.set({ id, before });
  const next = { ...before, ...part };
  setBass({ ...next, isWritten: true, selected: Math.min(bass.get().selected, next.ground.length - 1) });
}
export function keepIdea() {
  const { before } = trying.get() ?? {};
  if (!before) return;
  past.set([...past.get(), before].slice(-MOST_PAST));
  last = { kind: "", time: -Infinity };
  trying.set(null);
  setBass({});
}
export function dropIdea() {
  const { before } = trying.get() ?? {};
  if (!before) return;
  trying.set(null);
  setBass({ ...before, selected: Math.min(bass.get().selected, before.ground.length - 1) });
}

/** The figure to change. Before anything is written it gets hits, so that the change can be heard. */
export const startedFigure = (): BassFigure => {
  const { figure, isWritten } = bass.get();
  return isWritten ? figure : { ...figure, hits: FIGURE_START.hits };
};
export const editFigure = (kind: string, part: Partial<BassFigure>) =>
  edit(kind, { figure: { ...startedFigure(), ...part } });
/**
 * Draws the ground again with other settings. A drawn note goes to the chord that is there, unless its way leaves the
 * key. A length stays.
 */
export function redraw(part: Partial<GroundSettings>, figure = startedFigure()) {
  const draw = { ...bass.get().draw, ...part };
  const ground = drawn(draw, figure.low, bass.get().ground);
  const isFree = draw.reach < HELD_REACH || isOutside(draw.way);
  edit("ground", { figure, draw, ground: isFree ? ground : ground.map((_, i) => fitted(ground, i)) });
}

// What the bass rests on, and the chords over it

/** What decides the notes of a bass: the one that is written, or an idea for it. */
export type Line = Pick<Written, "figure" | "ground" | "follows"> & { isWritten?: boolean };
/** Whether there are chords to go with. */
export const hasChords = isLoopWritten;
/** The basses of the chords, as a ground. */
const chordBasses = (): GroundNote[] =>
  performanceAt(0).loop.map(({ notes, length }) => ({ note: onKeys(notes[0], bass.get().figure.low), length }));
/** The ground there is now: the bass's own, or the basses of the chords. */
export const groundNow = (now: Line = bass.get()) => (now.follows ? chordBasses() : now.ground);
/** Where a step is in the ground. The chords can be ahead of the song, with Push. */
export function placeAt(step: number, now: Line = bass.get()) {
  const ahead = now.follows ? aheadOf(performanceAt(step)) : 0;
  const { index, start, end } = groundIndexAt(groundNow(now), step + ahead);
  return { index, start: start - ahead, end: end - ahead };
}

/** The chord over a step of the song, or null while there are none. */
export function chordOver(step: number) {
  if (!hasChords() && !bass.get().follows) return null;
  const performance = performanceAt(step);
  const ahead = aheadOf(performance);
  const { loop } = performance;
  const { index, end } = chordIndexAt(loop, step + ahead);
  return { index, end: end - ahead, chord: chordAt(loop, step + ahead), voices: loop[index].notes };
}

/** What a note of the ground meets: the chords over it, and those it isn't a note of. */
export type Meeting = { note: number; chords: { index: number; name: string; over: string; isIn: boolean }[] };
/** How each note of a ground gets on with the chords over it, from a step where the ground starts. */
export function meetings(ground: GroundNote[], from = 0): Meeting[] {
  let start = from;
  return ground.map(({ note, length }) => {
    const end = start + length;
    const met: Meeting["chords"] = [];
    for (let at = start; at < end;) {
      const over = chordOver(at);
      if (!over) break;
      const { chord, voices } = over;
      if (met.at(-1)?.index !== over.index)
        met.push({
          index: over.index,
          name: nameOf(withBass(note, voices.slice(1))),
          over: chord.name,
          isIn: chord.tones.includes(note % OCTAVE),
        });
      at = over.end;
    }
    start = end;
    return { note, chords: met };
  });
}
/** A note of a ground moved to the nearest one that is in most of the chords over it. */
function fitted(ground: GroundNote[], index: number): GroundNote {
  const { low } = bass.get().figure;
  const { note } = ground[index];
  const misses = (other: number) =>
    meetings(ground.with(index, { ...ground[index], note: other }))[index].chords.filter(({ isIn }) => !isIn).length;
  const nearest = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).sort(
    (a, b) => misses(a) - misses(b) || Math.abs(a - note) - Math.abs(b - note) || a - b,
  );
  return { ...ground[index], note: nearest[0] };
}

const groundAt = (now: Line, step: number, over: typeof chordOver): Ground => {
  const ground = groundNow(now);
  const { index, start, end } = placeAt(step, now);
  const chord = over(step)?.chord ?? null;
  const scale = scaleOf(chord?.key ?? harmony.key.get());
  return {
    note: ground[index].note,
    next: ground[(index + 1) % ground.length].note,
    start,
    end,
    tones: chord && chord.tones,
    // The key's own notes, unless the chord leaves it.
    scale: chord && !chord.tones.every((tone) => scale.includes(tone)) ? chord.scale : scale,
  };
};

/** Whether the drums have a kick to listen to. */
export const kickLine = () => kit.get().parts.findIndex(({ pad, muted }) => pad === KICK_PAD && !muted);
let heardKick: { beat: object; bars: Map<number, boolean[]> } | null = null;
export function kickAt(step: number): boolean {
  const { beat, first: from } = kit.get();
  const line = kickLine();
  if (line < 0) return false;
  if (heardKick?.beat !== beat) heardKick = { beat, bars: new Map() };
  const bar = from + (Math.floor(step / STEPS) % ROUND_BARS);
  const id = bar * 100 + line;
  const hits = heardKick.bars.get(id) ?? livingBar(beat, bar)[line].map(Boolean);
  heardKick.bars.set(id, hits);
  return hits[step % STEPS] ?? false;
}

/** Everything the bass starts in a bar of the song. */
export const soundsIn = (bar: number, now: Line = bass.get()): BassSound[] =>
  bar < 0 || now.isWritten === false ? [] : bassBar(now.figure, bar, aroundOf(now));
/** What a bass listens to. `over` can remember the chords, for many lines at once. */
export const aroundOf = (now: Line, over = chordOver) => ({
  groundAt: (step: number) => groundAt(now, step, over),
  ...(kickLine() >= 0 && { kickAt }),
});
/** What still rings at the start of a bar from the one before. */
export const heldInto = (bar: number) => soundsIn(bar - 1).filter(({ step, length }) => step + length > bar * STEPS);

// Playing

function createBassPlay(isMuted: () => boolean): Play {
  let sounding: SoundingNote | null = null;
  return (step: number, at: StepTime, notes: Notes) => {
    const now = isMuted() ? null : soundsIn(Math.floor(step / STEPS)).find((sound) => sound.step === step);
    if (sounding && isMuted()) notes.end(sounding, at.tick);
    if (!now) return;
    const { note, velocity, length, slides } = now;
    const end = at.tickOf(step + length) + (slides ? SLIDE_TICKS : -TAKE_GAP_TICKS);
    sounding = notes.start({ channel: bass.get().channel, note, velocity, time: at.time }, end);
  };
}

export const takeBars = createTakeBars("bassTakeBars");
export const takeSteps = () => takeBars.get() * STEPS;
export const bassTake = createTake(transportOf("bass"), {
  length: takeSteps,
  begin: () => {
    bassPlayer.stop();
    return fromTheTop(
      createBassPlay(() => false),
      takeSteps(),
    );
  },
});
export const bassPlayer = transportOf("bass").add(createBassPlay(() => bass.get().muted));

/** One bass at a time: while this one plays, the chords leave theirs out. */
const settle = () => {
  const { muted, isWritten } = bass.get();
  const isOn = bassPlayer.on && !muted && isWritten;
  if (isOn !== bassElsewhere.get()) bassElsewhere.set(isOn);
};
bass.onChange(settle);
export const setMuted = (muted: boolean) => setBass({ muted });
bassPlayer.onChange(() => {
  if (bassPlayer.on) bassTake.cancel();
  settle();
});

/** The bass's own notes, for the chords to show under them, or null while it follows them or has no part in the song. */
export const ownGround = () => {
  const { follows, ground, isWritten } = bass.get();
  return !follows && isWritten ? ground : null;
};

// Hearing by hand

const heard = new Notes(device.sendFrom("bass"), () => 0);
let silencing: ReturnType<typeof setTimeout> | undefined;
device.onLeave(() => heard.endAll());
/** Plays a note once, unless the bass plays already. */
export function hear(note: number) {
  if (bassPlayer.on || bassTake.isOn()) return;
  clearTimeout(silencing);
  heard.endAll();
  heard.start({ channel: bass.get().channel, note, velocity: 100, time: performance.now() });
  silencing = setTimeout(() => heard.endAll(), HEARD_MS);
}

// The ground by hand. A change while it follows the chords starts from their basses, and makes them its own.

const changeGround = (kind: string, ground: GroundNote[], part: Partial<BassState> = {}) =>
  edit(kind, { figure: startedFigure(), ground, follows: false, ...part });
export function select(index: number) {
  setBass({ selected: index });
  hear(groundNow()[index].note);
}
export function setGroundNote(index: number, note: number) {
  const ground = groundNow();
  changeGround("", ground.with(index, { ...ground[index], note }), { selected: index });
  hear(note);
}
export function setGroundLength(index: number, length: number) {
  const ground = groundNow();
  changeGround("length", ground.with(index, { ...ground[index], length }), { selected: index });
}
export function addGroundNote() {
  const ground = groundNow();
  const at = Math.min(bass.get().selected, ground.length - 1);
  changeGround("", ground.toSpliced(at + 1, 0, { ...ground[at] }), { selected: at + 1 });
}
export function removeGroundNote() {
  const ground = groundNow();
  const at = Math.min(bass.get().selected, ground.length - 1);
  if (ground.length > 1) changeGround("", ground.toSpliced(at, 1), { selected: Math.max(0, at - 1) });
}
export const setFollows = (follows: boolean) => edit("", { figure: startedFigure(), follows });
/** Writes the basses of the chords in place of the bass's own notes, to go on from there. */
export const takeBasses = () => changeGround("", chordBasses());
/** Moves a note to the nearest one in the chord over it. */
export function moveToChord(index: number) {
  const ground = groundNow();
  const next = fitted(ground, index);
  changeGround("", ground.with(index, next), { selected: index });
  hear(next.note);
}

// Another key moves the ground along. What was never changed stays unwritten.
let keyBefore = harmony.key.get();
harmony.key.onChange((key) => {
  dropIdea();
  const up = (key.root - keyBefore.root + OCTAVE) % OCTAVE;
  const by = up > OCTAVE / 2 ? up - OCTAVE : up;
  const isSameMode = key.mode === keyBefore.mode;
  const scale = scaleOf(key);
  keyBefore = key;
  const { ground, figure, isWritten } = bass.get();
  edit("key", {
    isWritten,
    ground: ground.map(({ note, length }) => ({
      note: onKeys(isSameMode ? note + by : nearest(scale, note + by), figure.low),
      length,
    })),
  });
});
