import {
  bassBar,
  type BassFigure,
  type BassSound,
  chordAt,
  createTake,
  createValue,
  drawGround,
  FIGURE_START,
  type Ground,
  groundIndexAt,
  type GroundNote,
  type GroundSettings,
  livingBar,
  type LoopChord,
  loopFrom,
  Notes,
  nearest,
  onKeys,
  type Play,
  type SoundingNote,
  scaleOf,
  STEPS,
  type StepTime,
  TAKE_GAP_TICKS,
} from "@connorjohnlind/midi";
import { device, harmony, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";
import { createTakeBars, fromTheTop } from "../../takeBars.ts";
import {
  bassElsewhere,
  changeLoop,
  chords,
  chordsPlayer,
  chordsTake,
  performanceAt,
  readChordsFrom,
  setBars,
} from "../chords/chords.ts";
import { aheadOf, channelOf } from "../chords/player.ts";

import { kit, ROUND_BARS } from "../drums/state.ts";

const FIRST_CHANNEL = 11;
const MOST_PAST = 60;
/** Changes of one kind this close together are undone as one. */
const SAME_CHANGE_MS = 900;
const HEARD_MS = 900;
/** How far a note that slides rings into the next one. */
const SLIDE_TICKS = 2;
const OVER_VELOCITY = 84;
/** The kick is on the first track of the drums. */
const KICK_PAD = 0;
const OCTAVE = 12;

/** Which part the other one follows. */
export type Lead = "bass" | "chords";
export type Written = { figure: BassFigure; ground: GroundNote[]; draw: GroundSettings };
export type SavedBass = Written & { lead: Lead; channel: number; muted: boolean };
type BassState = SavedBass & {
  /** The open note of the ground. */
  selected: number;
  /** The ground with chords that are being tried. */
  trying: { id: string; ground: GroundNote[] } | null;
};

const FIRST_DRAW: GroundSettings = { count: 4, reach: 0.6, way: "free", seed: 10 };
const keyNow = () => ({ root: harmony.key.get().root, scale: scaleOf(harmony.key.get()) });
const drawn = (draw: GroundSettings, low: number, before: GroundNote[] = []): GroundNote[] =>
  drawGround(draw, keyNow(), low).map((note, i) => {
    const was = before[i];
    // A chord stays with a note that stays.
    return { note, length: was?.length ?? STEPS, over: was?.note === note ? was.over : null };
  });
const first = (): SavedBass => ({
  figure: FIGURE_START,
  draw: FIRST_DRAW,
  ground: drawn(FIRST_DRAW, FIGURE_START.low),
  lead: "bass",
  channel: FIRST_CHANNEL,
  muted: false,
});

export const bass = createValue<BassState>({ ...first(), ...saved.bass, selected: 0, trying: null });
bass.onChange(({ selected: _selected, trying: _trying, ...rest }) => save("bass", rest));
export const setBass = (part: Partial<BassState>) => bass.set({ ...bass.get(), ...part });

// Undo

export const past = createValue<Written[]>([]);
let last = { kind: "", time: -Infinity };
/** Changes what is written. Changes of one `kind` close together are undone as one, and "" is never joined. */
export function edit(kind: string, part: Partial<Written> & Partial<BassState>) {
  const { figure, ground, draw } = bass.get();
  const now = performance.now();
  if (!kind || kind !== last.kind || now - last.time > SAME_CHANGE_MS)
    past.set([...past.get(), { figure, ground, draw }].slice(-MOST_PAST));
  last = { kind, time: now };
  const length = (part.ground ?? ground).length;
  setBass({ trying: null, ...part, selected: Math.min(part.selected ?? bass.get().selected, length - 1) });
}
export function undo() {
  if (bass.get().trying) return setBass({ trying: null });
  const before = past.get().at(-1);
  if (!before) return;
  past.set(past.get().slice(0, -1));
  last = { kind: "", time: -Infinity };
  setBass({ ...before, selected: Math.min(bass.get().selected, before.ground.length - 1) });
}
export const canUndo = () => bass.get().trying !== null || past.get().length > 0;

export const editFigure = (kind: string, part: Partial<BassFigure>) =>
  edit(kind, { figure: { ...bass.get().figure, ...part } });
/** Draws the ground again with other settings. A note that stays keeps its chord and every note its length. */
export function redraw(part: Partial<GroundSettings>, figure = bass.get().figure) {
  const draw = { ...bass.get().draw, ...part };
  edit("ground", { figure, draw, ground: drawn(draw, figure.low, bass.get().ground) });
}

// What the bass rests on

/** The ground that leads now: the bass's own, with what is being tried in it, or the basses of the chords. */
export function groundNow(): GroundNote[] {
  const { lead, trying, ground, figure } = bass.get();
  if (lead === "bass") return trying?.ground ?? ground;
  return performanceAt(0).loop.map(({ notes: [low, ...over], length }) => ({
    note: onKeys(low, figure.low),
    length,
    over,
  }));
}
/** Where a step is in the ground. The chords can be ahead of the song, with Push. */
export function placeAt(step: number) {
  const ahead = bass.get().lead === "chords" ? aheadOf(performanceAt(step)) : 0;
  const { index, start, end } = groundIndexAt(groundNow(), step + ahead);
  return { index, start: start - ahead, end: end - ahead };
}

/** A ground as a loop of chords. A note without one stands for itself and its fifth. */
const asLoop = (ground: GroundNote[]): LoopChord[] =>
  ground.map(({ note, length, over }) => ({ length, notes: [note, ...(over ?? [note + OCTAVE + 7])], pins: [] }));
let known: { ground: GroundNote[]; key: object; each: Omit<Ground, "start" | "end">[] } | null = null;
/** What each note of the ground gives the bass, worked out once for each ground. */
function told(): Omit<Ground, "start" | "end">[] {
  const { lead, trying, ground: own } = bass.get();
  const source = lead === "bass" ? (trying?.ground ?? own) : null;
  const key = harmony.key.get();
  if (source && known?.ground === source && known.key === key) return known.each;
  const ground = source ?? groundNow();
  const scale = scaleOf(key);
  let start = 0;
  const loop = asLoop(ground);
  const each = ground.map(({ note, over, length }, i) => {
    const chord = over && chordAt(loop, start);
    start += length;
    return {
      note,
      next: ground[(i + 1) % ground.length].note,
      tones: chord && chord.tones,
      // The key's own notes, unless the chord leaves it.
      scale: chord && !chord.tones.every((tone) => scale.includes(tone)) ? chord.scale : scale,
    };
  });
  if (source) known = { ground: source, key, each };
  return each;
}
const groundAt = (step: number): Ground => {
  const { index, start, end } = placeAt(step);
  return { ...told()[index], start, end };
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
export const soundsIn = (bar: number): BassSound[] =>
  bar < 0 ? [] : bassBar(bass.get().figure, bar, { groundAt, ...(kickLine() >= 0 && { kickAt }) });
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
export const bassTake = createTake(transport, {
  length: takeSteps,
  begin: () => {
    bassPlayer.stop();
    return fromTheTop(
      createBassPlay(() => false),
      takeSteps(),
    );
  },
});
export const bassPlayer = transport.add(createBassPlay(() => bass.get().muted));

/** The chords that were chosen over the bass, held, while the bass leads. */
export const overPlayer = transport.add((step, at, notes) => {
  if (bass.get().lead !== "bass") return;
  const { index, start, end } = placeAt(step);
  const ground = groundNow();
  const { over } = ground[index];
  const now = over?.join() ?? "";
  if (step !== start && now === sounds) return;
  sounds = now;
  held.forEach((note) => notes.end(note, at.tick - TAKE_GAP_TICKS));
  const output = chords.get();
  held = (over ?? []).map((note, i) =>
    notes.start(
      { channel: channelOf(i + 1, output), note, velocity: OVER_VELOCITY, time: at.time },
      at.tickOf(end) - TAKE_GAP_TICKS,
    ),
  );
});
let held: SoundingNote[] = [];
let sounds = "";

/** Two sets of chords never play at once, so the loop of the Chords tab leads when it plays with the bass. */
function settle() {
  if (chordsPlayer.on && (bassPlayer.on || overPlayer.on) && bass.get().lead === "bass") setLead("chords");
  const isPlaying = bassPlayer.on && !bass.get().muted;
  if (bassElsewhere.get() !== isPlaying) bassElsewhere.set(isPlaying);
}
export function setLead(lead: Lead) {
  setBass({ lead, trying: null });
  if (lead === "bass" && chordsPlayer.on) {
    chordsPlayer.stop();
    overPlayer.start();
  } else if (lead === "chords" && overPlayer.on) {
    overPlayer.stop();
    if (!chordsPlayer.on) chordsPlayer.start();
  }
}
export const setMuted = (muted: boolean) => {
  setBass({ muted });
  settle();
};
bassPlayer.onChange(() => {
  if (bassPlayer.on) bassTake.cancel();
  settle();
});
overPlayer.onChange(() => {
  sounds = "";
  settle();
});
chordsPlayer.onChange(settle);

// The other tabs follow the chords of the bass while it leads and plays.
readChordsFrom((step) => {
  if (bass.get().lead !== "bass" || !(bassPlayer.on || overPlayer.on) || chordsTake.isOn()) return null;
  const ground = groundNow();
  const { index } = placeAt(step);
  return ground[index].over ? chordAt(asLoop(ground), step) : null;
});

// Hearing by hand

const heard = new Notes(device.send, () => 0);
let silencing: ReturnType<typeof setTimeout> | undefined;
device.onLeave(() => heard.endAll());
/** Plays a note of the ground with its chord once, unless the bass plays already. */
export function hear({ note, over }: Pick<GroundNote, "note" | "over">) {
  if (bassPlayer.on || overPlayer.on || bassTake.isOn()) return;
  clearTimeout(silencing);
  heard.endAll();
  const output = chords.get();
  const time = performance.now();
  heard.start({ channel: bass.get().channel, note, velocity: 100, time });
  over?.forEach((each, i) =>
    heard.start({ channel: channelOf(i + 1, output), note: each, velocity: OVER_VELOCITY, time }),
  );
  silencing = setTimeout(() => heard.endAll(), HEARD_MS);
}

// The ground by hand

const changeGround = (kind: string, ground: GroundNote[], part: Partial<BassState> = {}) =>
  edit(kind, { ground, ...part });
export function select(index: number) {
  setBass({ selected: index });
  hear(groundNow()[index]);
}
export function setGroundNote(index: number, note: number) {
  const { ground } = bass.get();
  const next = { ...ground[index], note, over: ground[index].note === note ? ground[index].over : null };
  changeGround("", ground.with(index, next), { selected: index });
  hear(next);
}
export function setGroundLength(index: number, length: number) {
  const { ground } = bass.get();
  changeGround("length", ground.with(index, { ...ground[index], length }), { selected: index });
}
export function addGroundNote() {
  const { ground, selected } = bass.get();
  changeGround("", ground.toSpliced(selected + 1, 0, { ...ground[selected] }), { selected: selected + 1 });
}
export function removeGroundNote() {
  const { ground, selected } = bass.get();
  if (ground.length > 1) changeGround("", ground.toSpliced(selected, 1), { selected: Math.max(0, selected - 1) });
}
/** Takes the basses of the chords as the bass's own ground, to go on from there. */
export function takeFromChords() {
  const ground = groundNow();
  changeGround("", ground);
  setLead("bass");
}

// Chords over the ground

/** Plays a ground with other chords. The next one starts from the same place. */
export function tryGround(id: string, ground: GroundNote[], index: number | null) {
  setBass({ trying: { id, ground } });
  if (bassPlayer.on && !overPlayer.on) overPlayer.start();
  if (index !== null) hear(ground[index]);
  else if (!bassPlayer.on) {
    bassPlayer.start();
    overPlayer.start();
  }
}
export function keepTrying() {
  const { trying } = bass.get();
  if (trying) changeGround("", trying.ground);
}
export const clearChords = () =>
  changeGround(
    "",
    bass.get().ground.map((each) => ({ ...each, over: null })),
  );

/** The ground as a loop, when each of its notes has a chord. */
export const loopNow = () => loopFrom(groundNow());
/** Puts the chords in the Chords tab, which leads from then on. Undo there brings the loop it had back. */
export function sendToChords() {
  const loop = loopNow();
  if (!loop) return;
  keepTrying();
  const wasOn = overPlayer.on;
  changeLoop(loop);
  if (chords.get().bars) setBars(0);
  setBass({ lead: "chords" });
  overPlayer.stop();
  if (wasOn && !chordsPlayer.on) chordsPlayer.start();
}

// Another key moves the ground and its chords along. Between major and minor the chords go, since they would be others.
let keyBefore = harmony.key.get();
harmony.key.onChange((key) => {
  const up = (key.root - keyBefore.root + OCTAVE) % OCTAVE;
  const by = up > OCTAVE / 2 ? up - OCTAVE : up;
  const isSameMode = key.mode === keyBefore.mode;
  const scale = scaleOf(key);
  keyBefore = key;
  const { ground, figure } = bass.get();
  edit("key", {
    ground: ground.map(({ note, length, over }) => ({
      note: onKeys(isSameMode ? note + by : nearest(scale, note + by), figure.low),
      length,
      over: isSameMode && over ? over.map((each) => each + by) : null,
    })),
  });
});
