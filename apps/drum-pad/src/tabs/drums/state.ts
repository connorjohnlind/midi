/** The drums as they are now: the lines, what they play, and everything a person can do to them. */
import {
  amountOf,
  type Chain,
  changeAt,
  createValue,
  drawLine,
  type Figure,
  figureOf,
  GENRES,
  HIT,
  keepBar,
  LINE_START,
  type LineValues,
  type LivingBeat,
  livingBar,
  type LivingKnob,
  type LivingKnobs,
  livingKnobsAt,
  type Loop,
  loopsOf,
  mod,
  MOST_DRUM_LINES,
  newLivingBeat,
  PATTERN_KINDS,
  PATTERN_PARTS,
  patternsOf,
  placeInLoop,
  REACTIONS,
  reshape,
  rulesOf,
  soundsOfLoops,
  STEPS,
  WAYS,
  weave,
  withLine,
  withoutLine,
  WRITE_START,
  type WriteKnobs,
  type WriterRow,
} from "@connorjohnlind/midi";
import { latest, save, saved, type Settings } from "../../settings.ts";
import { readOldSet } from "./oldSet.ts";

const MOST_UNDOS = 50;
/** Turns of one knob this close together are undone as one. */
const ONE_TURN_MS = 800;
export const PADS = 16;

/** What a line plays on. Without a name it goes by its track. */
export type DrumPart = {
  name: string;
  pad: number;
  muted: boolean;
  /** How Play and Anchor write it. Without one, it follows from the place of the line. */
  way?: WriterRow["way"];
  /** Whether it stays as it is when a beat is written, whatever its way. */
  isHeld?: boolean;
  chaos?: number;
  /** Its place among the lines that are written. The lowest is the anchor. */
  rank?: number;
};
/** The last pattern tried of each kind, as its genre and place in the list. */
type Picks = Record<number, { genre: number; at: number }>;
export type DrumsNow = {
  parts: DrumPart[];
  /** What the lines play, in the same order. */
  beat: LivingBeat;
  /** The line that is open. */
  chosen: number;
  knobs: LivingKnobs;
  /** Whether the knobs and reactions are off, so that the pattern plays as it is. */
  isPlain: boolean;
  /** What Play and Anchor write from. */
  writer: { seed: number; knobs: WriteKnobs };
  /** The line each part of a pattern goes to, or null to leave it out. */
  goes: (number | null)[];
  picks: Picks;
  /** The bar this round starts on. */
  first: number;
  /** What the lines were as this round began, to play it again. */
  began: LivingBeat["from"];
  /** Whether the round repeats, or the next one goes on from it. */
  isLoop: boolean;
  /** The bar of the round on the page, from 0. */
  shown: number;
};

/** How many bars a round has. Then it repeats or goes on. */
export const ROUND_BARS = 8;
const barOf = (step: number) => Math.floor(step / STEPS) % ROUND_BARS;

const START_LINES = 6;
const FIRST_SEED = 11;
/** What is remembered. The rest follows from it. */
export type SavedBeat = Pick<DrumsNow, "parts" | "knobs" | "isPlain" | "goes" | "picks" | "isLoop"> &
  Partial<Pick<DrumsNow, "writer">> &
  Pick<LivingBeat, "seed" | "figure" | "values" | "phases" | "chains" | "taps"> &
  Partial<Pick<LivingBeat, "marks">>;

const OFF = livingKnobsAt(0);
const rulesNow = ({ knobs, isPlain }: Pick<DrumsNow, "knobs" | "isPlain">) =>
  isPlain ? rulesOf(OFF, 0) : rulesOf(knobs);

type FirstLine = { part: DrumPart; figure: number[]; values?: Partial<LineValues> };
/** Lines as they are written, with every knob off. */
export const setOf = (lines: FirstLine[]): SavedBeat => ({
  parts: lines.map(({ part }) => part),
  seed: FIRST_SEED,
  figure: lines.map(({ figure }) => figure),
  values: lines.map(({ values }) => ({ ...LINE_START, ...values })),
  phases: lines.map(() => 0),
  chains: [],
  taps: lines.map(() => ({})),
  knobs: OFF,
  isPlain: true,
  goes: PATTERN_PARTS.map((_, part) => (part < lines.length ? part : null)),
  picks: {},
  isLoop: false,
});
const firstSet = () =>
  setOf(
    Array.from({ length: START_LINES }, (_, line) => ({
      part: { name: "", pad: line, muted: false },
      figure: drawLine(FIRST_SEED, line),
    })),
  );

function openSaved({ seed, figure, marks, values, phases, chains, taps, writer, ...own }: SavedBeat): DrumsNow {
  const all = values.map((each) => ({ ...LINE_START, ...each }));
  const beat = { ...newLivingBeat(figure, { seed, rules: rulesNow(own), values: all, chains, marks }), phases, taps };
  const written = { seed: writer?.seed ?? FIRST_SEED, knobs: { ...WRITE_START, ...writer?.knobs } };
  return { ...own, writer: written, beat, chosen: 0, first: 0, began: beat.from, shown: 0 };
}
/** What was saved, by this version or an earlier one. */
function readSaved(own: Settings): DrumsNow {
  const old = own.beat ? null : readOldSet(own);
  return openSaved(own.beat ?? (old ? setOf(old) : firstSet()));
}
export const kit = createValue(readSaved(saved));
const change = (part: Partial<DrumsNow>) => kit.set({ ...kit.get(), ...part });
/** An idea that is heard in place of the drums, by its id, and the drums it came from. */
export const trying = createValue<{ id: string; before: DrumsNow } | null>(null);
/** Remembers the drums as they were when this round began, with the round as the first. */
export function keepKit() {
  const { beat, first, knobs, isPlain, goes, picks, isLoop, writer } = trying.get()?.before ?? kit.get();
  const { parts } = kit.get();
  const { seed, figure, marks, values, chains, taps } = beat;
  // The loops go on from where they are.
  const phases = figure.map((_, line) => placeInLoop(beat, line, first, 0));
  save("beat", {
    parts,
    seed,
    figure,
    marks,
    values,
    phases,
    chains,
    taps,
    knobs,
    isPlain,
    goes,
    picks,
    isLoop,
    writer,
  });
}

// Where the song is

let lastStep = -2;
/** The bar of the beat that plays, or that is shown while nothing does. */
export const barNow = ({ first, shown } = kit.get()) => first + shown;

/**
 * When each step of a line plays, in the time through its loop that is under way at a step of the bar. What would be
 * before the round began is taken from the next time through.
 */
export function passAt(now: DrumsNow, line: number, step: number): { bar: number; step: number }[] {
  const { beat, first } = now;
  const bar = barNow(now);
  const length = beat.lengths[line];
  const start = bar * STEPS + step - placeInLoop(beat, line, bar, step);
  return Array.from({ length }, (_, place) => {
    let at = start + place;
    while (at < first * STEPS) at += length;
    return { bar: Math.floor(at / STEPS), step: at % STEPS };
  });
}

/** Moves to a step of the song, and gives the bar of the beat that plays there. */
export function arrive(step: number): number {
  const bar = barOf(step);
  if (step % STEPS === 0) {
    if (step === lastStep + 1 && bar === 0) nextRound();
    if (kit.get().shown !== bar) change({ shown: bar });
  }
  lastStep = step;
  return kit.get().first + bar;
}
function nextRound() {
  const { isLoop, first, beat, began } = kit.get();
  if (isLoop) return change({ beat: { ...beat, from: began } });
  const next = first + ROUND_BARS;
  change({ first: next, began: changeAt(beat, next, {}).from });
}
/** Plays this round again from its first bar, the same as before, for a take. */
export function startRound() {
  const { beat, began } = kit.get();
  change({ beat: { ...beat, from: began } });
}

// Undo

const past: DrumsNow[] = [];
let last = { what: "", at: 0 };
export const canUndo = createValue(false);
function remember(what = "") {
  // Whatever comes next goes on from the idea that is heard.
  trying.set(null);
  const at = Date.now();
  if (!what || what !== last.what || at - last.at > ONE_TURN_MS) {
    past.push(kit.get());
    if (past.length > MOST_UNDOS) past.shift();
    canUndo.set(true);
  }
  last = { what, at };
}
const momentOf = ({ name, pad, muted }: DrumPart) => ({ name, pad, muted });
export function undo() {
  trying.set(null);
  const before = past.pop();
  last = { what: "", at: 0 };
  if (!before) return;
  const { parts, shown, isLoop } = kit.get();
  // Mutes, names and tracks belong to the moment, so Undo only brings back lines.
  const isSame = before.parts.length === parts.length;
  const kept = before.parts.map((part, i) => (isSame ? { ...part, ...momentOf(parts[i]) } : part));
  kit.set({ ...before, parts: kept, shown, isLoop });
  canUndo.set(past.length > 0);
  keepKit();
}
/** Puts other drums in place of these, which Undo doesn't bring back. */
function replaceAll(next: DrumsNow) {
  trying.set(null);
  past.length = 0;
  canUndo.set(false);
  kit.set(next);
}
export const putBackKit = () => replaceAll(readSaved(latest()));
export const openSet = (set: SavedBeat) => replaceAll(openSaved(set));

type Make = (beat: LivingBeat, bar: number) => LivingBeat;
/** Changes the beat from the bar that plays, and the start of the round with it, for the next time around. */
export function edit(make: Make, what = "", other: Partial<DrumsNow> = {}) {
  remember(what);
  const { beat, began, first } = kit.get();
  const again = make({ ...beat, from: began }, first);
  change({ beat: make(beat, barNow()), began: again.from, ...other });
  keepKit();
}

// Lines

const replaced = <T>(list: T[], at: number, make: (item: T) => T) =>
  list.map((each, i) => (i === at ? make(each) : each));
export function choose(chosen: number) {
  if (chosen !== kit.get().chosen) keepIdea();
  change({ chosen });
}
export function setPart(line: number, part: Partial<DrumPart>) {
  change({ parts: replaced(kit.get().parts, line, (own) => ({ ...own, ...part })) });
  keepKit();
}

/** Adds an empty line on a track, or on the first one that no other line plays. */
export function addLine(track?: number) {
  const { parts } = kit.get();
  if (parts.length >= MOST_DRUM_LINES) return;
  const isFree = (pad: number) => !parts.some((part) => part.pad === pad);
  const pad = track ?? Math.max(0, Array.from({ length: PADS }, (_, i) => i).findIndex(isFree));
  edit((beat, bar) => withLine(beat, bar, Array<number>(STEPS).fill(0)), "", {
    parts: [...parts, { name: "", pad, muted: false }],
    chosen: parts.length,
  });
}
/** Opens the line that plays a track, and adds one when none does. */
export function chooseTrack(pad: number) {
  const line = kit.get().parts.findIndex((part) => part.pad === pad);
  if (line < 0) addLine(pad);
  else choose(line);
}
/** The lines in the order of their tracks. */
export const inOrder = ({ parts } = kit.get()) =>
  parts.map((_, line) => line).sort((a, b) => parts[a].pad - parts[b].pad);
/** Takes a line out with everything it plays. The last one stays. */
export function removeLine(line = kit.get().chosen) {
  const { parts, goes, chosen } = kit.get();
  if (parts.length < 2) return;
  touched.set(null);
  edit((beat, bar) => withoutLine(beat, bar, line), "", {
    parts: parts.filter((_, i) => i !== line),
    // The open line stays open. In place of a removed one, the next opens.
    chosen: Math.min(line < chosen ? chosen - 1 : chosen, parts.length - 2),
    goes: goes.map((to) => (to === null || to === line ? null : to > line ? to - 1 : to)),
  });
}

/** Changes the values of a line. Many lines changed together are undone together. */
export const setValues = (line: number, values: Partial<LineValues>, what = "lines") =>
  edit(
    (beat, bar) => reshape(beat, bar, { values: replaced(beat.values, line, (own) => ({ ...own, ...values })) }),
    what,
  );

/** Which lines the knobs for all lines move: every one, the open one alone, or all the others. */
export type Reach = "all" | "only" | "but";
const reaches = (reach: Reach, isOpen: boolean) => (reach === "all" || isOpen === (reach === "only") ? 1 : 0);
/** What the lines are set to, or null for a mix made by hand. */
export const reachNow = ({ beat, chosen } = kit.get()): Reach | null =>
  (["all", "only", "but"] as const).find((reach) =>
    beat.values.every(({ chaos }, line) => chaos === reaches(reach, line === chosen)),
  ) ?? null;
export const setReach = (reach: Reach) =>
  edit((beat, bar) =>
    reshape(beat, bar, {
      values: beat.values.map((own, line) => ({ ...own, chaos: reaches(reach, line === kit.get().chosen) })),
    }),
  );

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** Other hits that move the way these do, for one line or for all. Their values stay. */
function redraw(beat: LivingBeat, bar: number, seed: number, isDrawn: (line: number) => boolean) {
  const drawn = (own: number[], line: number) => {
    const next = drawLine(seed, line, own.some(Boolean) ? own : beat.home[line]);
    // A line that is shorter than its first hit starts with it instead.
    const first = next.findIndex(Boolean);
    return first < (beat.values[line].length ?? next.length) ? next : [...next.slice(first), ...next.slice(0, first)];
  };
  return reshape(
    {
      ...beat,
      taps: beat.taps.map((taps, i) => (isDrawn(i) ? {} : taps)),
    },
    bar,
    {
      figure: beat.figure.map((line, i) => (isDrawn(i) ? drawn(line, i) : line)),
      // With Hits at none, there would be nothing to hear.
      values: beat.values.map((each, i) => (isDrawn(i) && !each.amount ? { ...each, amount: null } : each)),
    },
  );
}
export function newHits(line = kit.get().chosen) {
  const seed = newSeed();
  edit((beat, bar) => redraw(beat, bar, seed, (i) => i === line));
}
export function newBeat() {
  const seed = newSeed();
  edit((beat, bar) => ({ ...redraw(beat, bar, seed, () => true), seed }));
}
/** Takes every hit off a line, or off all of them. */
export const clear = (line?: number) =>
  edit((beat, bar) => {
    const isCleared = (i: number) => line === undefined || i === line;
    return reshape({ ...beat, taps: beat.taps.map((taps, i) => (isCleared(i) ? {} : taps)) }, bar, {
      figure: beat.figure.map((own, i) => (isCleared(i) ? own.map(() => 0) : own)),
      values: beat.values.map((own, i) => (isCleared(i) ? { ...own, amount: null } : own)),
    });
  });

// Ideas

/** The values of a line whose hits are written down as they are heard. */
const AS_WRITTEN = { length: null, amount: null, turn: 0, even: 0, ghosts: 0 };
/** What every line plays before Chaos, with the hits put in by hand. */
export const loopsNow = ({ beat } = trying.get()?.before ?? kit.get()): Loop[] =>
  loopsOf(
    beat.home.map((line, i) => line.map((velocity, place) => beat.taps[i][place] ?? velocity)),
    beat.homeMarks,
  );
/** Plays other loops in place of these. The next idea starts from the same drums, not from this one. */
export function tryIdea(id: string, loops: Loop[]) {
  if (trying.get()) undo();
  const before = kit.get();
  const old = soundsOfLoops(loopsNow());
  const { figure, marks } = figureOf(loops);
  const isNew = soundsOfLoops(loops).map((sound, line) => sound !== old[line]);
  edit((beat, bar) =>
    reshape(
      {
        ...beat,
        phases: beat.phases.map((phase, line) =>
          isNew[line] && figure[line].length !== beat.lengths[line] ? 0 : phase,
        ),
        taps: beat.taps.map((taps, line) => (isNew[line] ? {} : taps)),
      },
      bar,
      {
        figure: beat.figure.map((own, line) => (isNew[line] ? figure[line] : own)),
        marks: beat.marks.map((own, line) => (isNew[line] ? marks[line] : own)),
        values: beat.values.map((own, line) => (isNew[line] ? { ...own, ...AS_WRITTEN } : own)),
      },
    ),
  );
  trying.set({ id, before });
  keepKit();
}
export function keepIdea() {
  if (!trying.get()) return;
  trying.set(null);
  keepKit();
}
export const dropIdea = () => void (trying.get() && undo());

// Steps

/** The step that was tapped last, by its place in the loop of its line. */
const touched = createValue<{ line: number; place: number } | null>(null);
const write = (line: number, taps: Record<number, number>, what = "") =>
  edit((own, at) => changeAt(own, at, { taps: replaced(own.taps, line, () => taps) }), what, { chosen: line });

/** Writes a hit by hand or takes it out, and gives the step back to the line on the next tap. It stays where it is put. */
export function tap(line: number, bar: number, step: number) {
  const { beat } = kit.get();
  const place = placeInLoop(beat, line, bar, step);
  const { [place]: written, ...others } = beat.taps[line];
  const plays = livingBar(beat, bar)[line][step] !== null;
  write(line, written === undefined ? { ...others, [place]: plays ? 0 : HIT } : others);
  touched.set({ line, place });
}
/** How loud the last tapped step of the open line is, or null when there is none to change. */
export function levelNow(): number | null {
  const { beat, chosen } = kit.get();
  const at = touched.get();
  if (at?.line !== chosen || at.place >= beat.lengths[chosen]) return null;
  return beat.taps[chosen][at.place] ?? beat.home[chosen][at.place];
}
export function setLevel(velocity: number) {
  const at = touched.get();
  if (levelNow() === null || !at) return;
  write(at.line, { ...kit.get().beat.taps[at.line], [at.place]: velocity }, `level ${at.line} ${at.place}`);
}

// Knobs for all lines

/** What every line has of its own and one knob moves in all of them. */
export type SharedValue = "amount" | "even" | "drop" | "accent" | "ghosts" | "late";
const ownOf = (beat: LivingBeat, id: SharedValue) =>
  beat.values.map((values, line) => (id === "amount" ? amountOf(beat, line) : values[id]));
/** The lines the knobs for all lines move, without empty ones while another plays. */
const movedNow = ({ values, home }: LivingBeat) => {
  const reached = values.flatMap(({ chaos }, line) => (chaos ? [line] : []));
  const busy = reached.filter((line) => home[line].some(Boolean) || values[line].amount !== null);
  return busy.length ? busy : reached;
};
const middleOf = (list: number[]) => list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);
/** Where the lines were before a knob for all of them began to turn, so that turning back brings them back. */
let turning: { id: SharedValue; before: number[]; lines: number[]; after: LineValues[] } | null = null;
function turnNow(id: SharedValue) {
  const { beat } = kit.get();
  if (turning?.id !== id || turning.after !== beat.values)
    turning = { id, before: ownOf(beat, id), lines: movedNow(beat), after: beat.values };
  return turning;
}
/** Where all the lines are with one of their values, on average. */
export function sharedNow(id: SharedValue) {
  const { beat } = kit.get();
  const own = ownOf(beat, id);
  return middleOf(
    (turning?.id === id && turning.after === beat.values ? turning.lines : movedNow(beat)).map((line) => own[line]),
  );
}
/** Moves a value of all the lines. What sets them apart stays, and only goes as the knob nears an end. */
export function setShared(id: SharedValue, to: number) {
  const now = turnNow(id);
  const middle = middleOf(now.lines.map((line) => now.before[line]));
  const moved = (own: number) =>
    to <= middle ? (middle ? (own * to) / middle : 0) : own + ((1 - own) * (to - middle)) / (1 - middle);
  setAll(id, (line) => (now.lines.includes(line) ? moved(now.before[line]) : undefined));
  turning = { ...now, after: kit.get().beat.values };
}
/** Puts a value of all the lines back where it does nothing. */
export const resetShared = (id: SharedValue) => {
  const lines = movedNow(kit.get().beat);
  setAll(id, (line) => (lines.includes(line) ? LINE_START[id] : undefined));
};
const setAll = (id: SharedValue, valueOf: (line: number) => number | null | undefined) =>
  edit((beat, bar) => {
    const values = beat.values.map((own, line) => {
      const value = valueOf(line);
      return value === undefined ? own : { ...own, [id]: value };
    });
    return reshape(beat, bar, { values });
  }, `all ${id}`);

/** Starts the lines later, each where it meets the fewest hits of the others, so that they fill each other's gaps. */
export function interlock() {
  const { beat } = kit.get();
  const lines = movedNow(beat);
  const shifts = weave(
    lines.map((line) => beat.home[line].map(Boolean)),
    "apart",
  );
  edit((own, bar) =>
    reshape(own, bar, {
      values: own.values.map((each, line) => {
        const at = lines.indexOf(line);
        return at < 0 ? each : { ...each, turn: mod(each.turn + shifts[at], own.lengths[line]) };
      }),
    }),
  );
}

/** Turns a knob. When they are off, only this one comes on, so the change starts from the pattern as it is. */
export function setKnob(name: LivingKnob, value: number) {
  const { knobs, isPlain } = kit.get();
  const next = { knobs: { ...(isPlain ? OFF : knobs), [name]: value }, isPlain: false };
  edit((beat, bar) => reshape(beat, bar, { rules: rulesNow(next) }), name, next);
}
/** Sets all the knobs at once. The pattern stays. */
export function setWay(way: number) {
  const next = { knobs: WAYS[way].knobs, isPlain: false };
  edit((beat, bar) => reshape(beat, bar, { rules: rulesNow(next) }), "", next);
}
/** Plays the pattern as it is, or with the knobs and reactions as they were. */
export function toggleKnobs() {
  const { knobs, isPlain, beat } = kit.get();
  const isStill = !beat.chains.length && Object.values(knobs).every((value) => !value);
  const next = { knobs: isPlain && isStill ? WAYS[0].knobs : knobs, isPlain: !isPlain };
  edit((own, bar) => reshape(own, bar, { rules: rulesNow(next) }), "", next);
}
/** Writes the bar that is heard into the lines, and takes the knobs off. */
export function keepHeard() {
  const { beat, first, goes } = kit.get();
  const next = keepBar(beat, barNow(), first);
  remember();
  const plain = reshape(next, first, { rules: rulesOf(OFF, 0) });
  change({ beat: plain, began: plain.from, isPlain: true, picks: {}, goes });
  keepKit();
}
export function toggleLoop() {
  change({ isLoop: !kit.get().isLoop });
  keepKit();
}

// Reactions

/** How many reactions there are. One that counts to 0 is off. */
export const CHAINS = 4;
const setChains = (chains: Chain[], what = "") => {
  const next = { knobs: kit.get().isPlain ? OFF : kit.get().knobs, isPlain: false };
  edit((beat, bar) => changeAt(beat, bar, { chains, rules: rulesNow(next) }), what, next);
};
/** All the reactions, with the ones that are off. */
export function chainsNow({ beat, parts } = kit.get()): Chain[] {
  const lines = parts.length;
  return Array.from(
    { length: CHAINS },
    (_, i) =>
      beat.chains[i] ?? { line: i % lines, every: 0, target: (i + 1) % lines, then: REACTIONS[i % REACTIONS.length] },
  );
}
/** Changes a reaction. A line can't react to itself, so choosing the other one swaps them. */
export function setChain(index: number, part: Partial<Chain>) {
  const own = chainsNow()[index];
  const next = { ...own, ...part };
  if (next.line === next.target) [next.line, next.target] = [own.target, own.line];
  setChains(
    replaced(chainsNow(), index, () => next),
    `chain ${index}`,
  );
}
export const clearChains = () => setChains([]);
/** How many hits set a reaction off. */
export const COUNTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 19, 21, 24, 29, 32];
/** A surprise counts no further than this, so that it is heard soon. */
const SOON = 13;
/** Two or three reactions between lines that play something. */
export function surpriseChains() {
  const { beat } = kit.get();
  const busy = beat.home.flatMap((line, i) => (line.some(Boolean) ? [i] : []));
  const from = busy.length > 1 ? busy : beat.home.map((_, i) => i);
  if (from.length < 2) return;
  const any = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
  setChains(
    Array.from({ length: 2 + Math.floor(Math.random() * 2) }, () => {
      const target = any(from);
      return {
        line: any(from.filter((line) => line !== target)),
        target,
        every: any(COUNTS.filter((count) => count > 1 && count <= SOON)),
        then: any([...REACTIONS]),
      };
    }),
  );
}

// Patterns

const sent = (kind: number) => {
  const { chosen, goes } = kit.get();
  const { parts } = PATTERN_KINDS[kind];
  // A part alone goes to the open line.
  return parts.length === 1 ? [chosen] : parts.map((part) => goes[part]);
};
/** Paints a pattern over the lines it goes to, just as it is. What the other lines play stays. */
export function pick(kind: number, genre: number, at: number) {
  const patterns = patternsOf(GENRES[genre], kind);
  if (!patterns.length) return;
  const place = mod(at, patterns.length);
  const to = sent(kind);
  const isPainted = (line: number) => to.includes(line);
  edit(
    (beat, bar) => {
      const figure = beat.figure.map((own, line) => (isPainted(line) ? patterns[place][to.indexOf(line)] : own));
      const clean = { length: null, amount: null, turn: 0, even: 0, drop: 0, accent: 0.5, late: 0, roll: 0, ghosts: 0 };
      // A painted line starts on beat 1, and what was written on it by hand goes with the old hits.
      const over = {
        ...beat,
        phases: beat.phases.map((phase, line) => (isPainted(line) ? 0 : phase)),
        taps: beat.taps.map((taps, line) => (isPainted(line) ? {} : taps)),
      };
      return reshape(over, bar, {
        figure,
        values: beat.values.map((own, line) => (isPainted(line) ? { ...own, ...clean } : own)),
        rules: rulesOf(OFF, 0),
      });
    },
    `pick ${kind}`,
    { picks: { ...kit.get().picks, [kind]: { genre, at: place } }, isPlain: true },
  );
}
/** Sends a part of the patterns to another line, and what it plays there with it. A part that was there swaps places. */
export function sendPart(part: number, line: number) {
  const { goes, picks } = kit.get();
  const from = goes[part];
  if (from === line) return change({ goes: replaced(goes, part, () => null) });
  const other = goes.indexOf(line);
  const next = goes.map((to, i) => (i === part ? line : i === other ? from : to));
  const isPlaying = PATTERN_KINDS.some(({ parts }, kind) => parts.length > 1 && parts.includes(part) && picks[kind]);
  if (from === null || !isPlaying) return change({ goes: next });
  const swap = <T>(list: T[]) => list.map((each, i) => (i === line ? list[from] : i === from ? list[line] : each));
  edit(
    (beat, bar) =>
      reshape({ ...beat, phases: swap(beat.phases), taps: swap(beat.taps) }, bar, {
        figure: swap(beat.figure) as Figure,
        marks: swap(beat.marks),
        values: swap(beat.values),
      }),
    "",
    { goes: next },
  );
}
