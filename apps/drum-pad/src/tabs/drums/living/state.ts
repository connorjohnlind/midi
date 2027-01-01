/** The beat that keeps changing: what plays now, and everything a person can do to it. */
import {
  type Chain,
  changeAt,
  createValue,
  GENRES,
  type Half,
  HALVES,
  HIT,
  isAway,
  keepBar,
  type LivingBar,
  type LivingBeat,
  livingBar,
  type LivingKnob,
  type LivingKnobs,
  livingKnobsAt,
  LIVING_LINES,
  mod,
  newLivingBeat,
  noRings,
  noTaps,
  patternsOf,
  placeInLoop,
  reshape,
  type Ring,
  rulesOf,
  STEPS,
  strayAt,
  WAYS,
} from "@connorjohnlind/midi";
import { barOf, heldBar, journey } from "../../../journey.ts";
import { harmony } from "../../../services.ts";
import { latest, save, saved, type Settings } from "../../../settings.ts";
import { readOldBeat } from "../oldSet.ts";

const MOST_UNDOS = 50;
const ONE_TURN_MS = 800;

export type Picks = Partial<Record<Half, { genre: number; at: number }>>;
type LivingState = {
  beat: LivingBeat;
  knobs: LivingKnobs;
  /** Whether the knobs are off, so that the pattern plays as it is. */
  isPlain: boolean;
  /** Which way New beat draws, and the knobs were last set to. */
  way: number;
  /** The pattern chosen for each half, as its genre and place in the list. */
  picks: Picks;
  /** The bar this round starts on. A round is as long as the road, and then it repeats or goes on. */
  first: number;
  /** What the lines were as this round began, to play it again. */
  began: LivingBeat["from"];
  /** Whether the round repeats, or the next one goes on from it. */
  isLoop: boolean;
  /** The bar of the round on the page, from 0. */
  shown: number;
};

/** What the drums take from the other parts: how far to go, by which road, and where the chords change. */
function journeyNow() {
  const own = journey.get();
  const bars = Array.from({ length: own.bars }, (_, bar) => bar);
  const nameAt = (step: number) => harmony.chordAt(step).name;
  const arrivals = bars.map((bar) => nameAt((bar + own.bars) * STEPS) !== nameAt((bar + own.bars) * STEPS - 1));
  return {
    // At home with the other parts, the drums still wander around their pattern as far as Change lets them.
    stray: bars.map((bar) => (isAway(own) ? strayAt(own, bar) : 1)),
    road: own.seed,
    arrivals: arrivals.some(Boolean) ? arrivals : [],
  };
}

const FIRST_SEED = 11;
type Saved = Pick<
  LivingBeat,
  "seed" | "figure" | "rings" | "phases" | "kept" | "web" | "chains" | "feel" | "taps" | "locks"
>;
/** What is remembered of a beat. The rest follows from it. */
export type SavedBeat = Saved & Pick<LivingState, "knobs" | "isPlain" | "way" | "picks" | "isLoop">;

const OFF = livingKnobsAt(0);
const rulesNow = ({ knobs, isPlain }: Pick<LivingState, "knobs" | "isPlain">) => rulesOf(isPlain ? OFF : knobs);

function readBeat(own?: SavedBeat): LivingState {
  const { knobs, isPlain = false, way = 0, picks = {}, isLoop = false, ...parts }: Partial<SavedBeat> = own ?? {};
  const all = { knobs: { ...WAYS[way].knobs, ...knobs }, isPlain, way, picks, isLoop };
  const plain = { ...newLivingBeat(parts.seed ?? FIRST_SEED, way, { ...parts, rules: rulesNow(all) }), ...parts };
  const beat = { ...plain, ...journeyNow() };
  return { ...all, beat, first: 0, began: beat.from, shown: 0 };
}
/** The beat as it was when this round began, with the round as the first. */
function savedBeat(): SavedBeat {
  const { beat, first, knobs, isPlain, way, picks, isLoop } = living.get();
  const { seed, figure, rings, phases, kept, web, chains, feel, taps, locks } = beat;
  const moved = Object.entries(locks).map(([bar, lines]) => [Number(bar) - first, lines]);
  return {
    ...{ seed, figure, rings, web, chains, feel, taps, knobs, isPlain, way, picks, isLoop },
    // The loops go on from where they are.
    phases: phases.map((_, line) => placeInLoop(beat, line, first, 0)),
    kept: beat.since === first ? kept : null,
    locks: Object.fromEntries(moved.filter(([bar]) => Number(bar) >= 0)),
  };
}
export const living = createValue(readSaved(saved));
export const keepBeat = () => save("beat", savedBeat());
const change = (part: Partial<LivingState>) => living.set({ ...living.get(), ...part });

// Where the song is

let isPlaying = false;
let lastStep = -2;
const barNow = () => {
  const { first, shown } = living.get();
  return first + (heldBar.get() ?? shown);
};

/** Moves to a step of the song, and gives the bar of the beat that plays there. */
export function arrive(step: number): number {
  const bar = barOf(step);
  if (step % STEPS === 0) {
    if (step === lastStep + 1 && bar === 0) nextRound();
    isPlaying = true;
    if (living.get().shown !== bar) change({ shown: bar });
  }
  lastStep = step;
  return living.get().first + bar;
}
function nextRound() {
  const { isLoop, first, beat, began } = living.get();
  const { arrivals, stray } = journeyNow();
  if (isLoop) return change({ beat: { ...beat, arrivals, from: began } });
  const next = first + stray.length;
  const { from } = changeAt(beat, next, {});
  change({ beat: { ...beat, arrivals }, first: next, began: from });
}
export const leave = () => (isPlaying = false);
heldBar.onChange((bar) => bar !== null && !isPlaying && change({ shown: bar }));

/** Plays this round again from its first bar, the same as before, for a take. */
export function startRound() {
  const { beat, began } = living.get();
  change({ beat: { ...beat, from: began } });
}

// Undo

const past: LivingState[] = [];
let last = { what: "", at: 0 };
export const canUndoLiving = createValue(false);
function remember(what = "") {
  const at = Date.now();
  if (!what || what !== last.what || at - last.at > ONE_TURN_MS) {
    past.push(living.get());
    if (past.length > MOST_UNDOS) past.shift();
    canUndoLiving.set(true);
  }
  last = { what, at };
}
export function undoLiving() {
  const before = past.pop();
  last = { what: "", at: 0 };
  if (!before) return;
  const { shown, isLoop } = living.get();
  living.set({ ...before, beat: { ...before.beat, ...journeyNow() }, shown, isLoop });
  canUndoLiving.set(past.length > 0);
  keepBeat();
}

/** Changes the beat from the bar that plays, and the start of the round with it, for the next time around. */
function apply(make: (beat: LivingBeat, bar: number) => LivingBeat, other: Partial<LivingState> = {}) {
  const { beat, began, first } = living.get();
  const again = make({ ...beat, from: began }, first);
  change({ beat: make(beat, barNow()), began: again.from, ...other });
  keepBeat();
}
function edit(make: (beat: LivingBeat, bar: number) => LivingBeat, what = "", other: Partial<LivingState> = {}) {
  remember(what);
  apply(make, other);
}
// The journey belongs to every part, so Undo here leaves it alone.
journey.onChange(({ bars }) => {
  const { beat, shown } = living.get();
  // Rounds of another length are counted from this one again.
  if (bars !== beat.stray.length) change({ ...readBeat(savedBeat()), shown: Math.min(shown, bars - 1) });
  else apply((own, bar) => changeAt(own, bar, journeyNow()));
});

// What a person can do

const withRules = (next: Pick<LivingState, "knobs" | "isPlain">, what = "", rings?: Ring[]) =>
  edit(
    (beat, bar) => {
      const rules = rulesNow(next);
      return reshape(beat, bar, { rules, ...(rings && { rings }) });
    },
    what,
    next,
  );
/** Turns a knob. When they are off, only this one comes on, so the change starts from the pattern as it is. */
export function setKnob(name: LivingKnob, value: number) {
  const { knobs, isPlain, beat } = living.get();
  // Lengths shapes every line at once, over what each was given on its own.
  const rings = name === "lengths" ? beat.rings.map((ring) => ({ ...ring, length: null })) : undefined;
  withRules({ knobs: { ...(isPlain ? OFF : knobs), [name]: value }, isPlain: false }, name, rings);
}
/** Sets all the knobs at once. The pattern stays, and New beat then draws this way. */
export function setWay(way: number) {
  const { seed } = living.get().beat;
  const { knobs, web, chains } = WAYS[way];
  edit(
    (beat, bar) => ({ ...reshape(beat, bar, { rules: rulesOf(knobs) }), web: web(seed), chains: chains(seed) }),
    "",
    { knobs, way, isPlain: false },
  );
}
/** Takes the knobs off the pattern, or puts them back as they were. */
export function toggleKnobs() {
  const { knobs, isPlain, way } = living.get();
  const isStill = Object.values(knobs).every((value) => !value);
  withRules({ knobs: isStill ? WAYS[way].knobs : knobs, isPlain: !isPlain });
}

/** Plays one half of a pattern exactly as it is, over the other half that plays now. */
export function pick(half: Half, genre: number, at: number) {
  const patterns = patternsOf(GENRES[genre], half);
  const place = mod(at, patterns.length);
  const lines = HALVES[half];
  const of = <T>(own: T[], make: (index: number) => T) =>
    own.map((each, line) => (lines.includes(line) ? make(lines.indexOf(line)) : each));
  edit(
    (beat, bar) => {
      const figure = of(beat.figure, (i) => patterns[place][i]);
      const rings = of(beat.rings, () => noRings()[0]);
      // The new half starts on beat 1, and a step set by hand on a line goes with that line.
      const plain = {
        ...beat,
        kept: null,
        locks: {},
        phases: of(beat.phases, () => 0),
        taps: of(beat.taps, () => noTaps()[0]),
      };
      return reshape(plain, bar, { figure, rings, rules: rulesOf(OFF) });
    },
    `pick ${half}`,
    { picks: { ...living.get().picks, [half]: { genre, at: place } }, isPlain: true },
  );
}

/** Gives a line its own length, amount, evenness or turn. Many lines changed together are undone together. */
export const setRing = (line: number, ring: Partial<Ring>) =>
  edit(
    (beat, bar) =>
      reshape(beat, bar, { rings: beat.rings.map((each, i) => (i === line ? { ...each, ...ring } : each)) }),
    "lines",
  );
const LEAST_REACT = 0.6;
/** Reactions are heard only while React is up, so changing one turns it up. */
function react(make: (beat: LivingBeat) => Partial<LivingBeat>) {
  const { knobs, isPlain } = living.get();
  const own = isPlain ? OFF : knobs;
  const next = { knobs: own.react ? own : { ...own, react: LEAST_REACT }, isPlain: false };
  edit((beat, bar) => changeAt(beat, bar, { ...make(beat), rules: rulesNow(next) }), "", next);
}
export const setChain = (index: number, chain: Partial<Chain>) =>
  react(({ chains }) => ({ chains: chains.map((each, i) => (i === index ? { ...each, ...chain } : each)) }));

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** Lines that listen to each other in another way. */
export function newReactions() {
  const seed = newSeed();
  react(() => ({ web: WAYS[0].web(seed), chains: WAYS[0].chains(seed) }));
}
/** Draws another beat. The knobs stay as they are. */
export function newBeat() {
  const seed = newSeed();
  const { way, first } = living.get();
  edit(
    ({ rules }) => {
      const next = newLivingBeat(seed, way, { rules });
      return { ...next, ...journeyNow(), from: { ...next.from, bar: first }, since: first };
    },
    "",
    { picks: {} },
  );
}
/** Makes a bar of the round the start, and grows the round again from it. */
export function growFrom(bar: number) {
  remember();
  const { beat, first } = living.get();
  const next = keepBar(beat, first + bar, first);
  change({ beat: next, began: next.from });
  keepBeat();
}
/** Writes the bar that is heard into the pattern, and takes the knobs off it. */
export function keepHeard() {
  const { beat, first, shown } = living.get();
  const next = keepBar(beat, first + (heldBar.get() ?? shown), first);
  remember();
  const plain = { ...reshape(next, first, { rules: rulesOf(OFF) }), kept: null };
  change({ beat: plain, began: plain.from, isPlain: true, picks: {} });
  keepBeat();
}
export function toggleLoop() {
  change({ isLoop: !living.get().isLoop });
  keepBeat();
}

/** Adds or silences a step by hand, or gives it back to the rules. It stays in every bar. */
export function tapLiving(line: number, step: number) {
  const { taps } = living.get().beat;
  const plays = livingBar(living.get().beat, barNow())[line][step] !== null;
  const velocity = taps[line][step] === null ? (plays ? 0 : HIT) : null;
  edit((beat, bar) =>
    changeAt(beat, bar, {
      taps: beat.taps.map((own, i) => (i === line ? own.map((each, at) => (at === step ? velocity : each)) : own)),
    }),
  );
}

export const LINE_CHOICES = LIVING_LINES.map((label, value) => ({ value, label }));

// Links

const forget = () => {
  past.length = 0;
  canUndoLiving.set(false);
};
/** Brings back the beat that was saved. */
export function putBackBeat() {
  forget();
  living.set(readSaved(latest()));
}
/** Plays bars as they are written, over and over, with the knobs off. */
export function openBeat(bars: number[][][], length: number) {
  forget();
  living.set(
    readBeat(
      writtenBeat(
        bars,
        LIVING_LINES.map(() => length),
      ),
    ),
  );
}
/** What was saved, by this version or by one before the six lines. */
function readSaved(own: Settings): LivingState {
  const old = own.beat ? null : readOldBeat(own);
  return readBeat(old ? writtenBeat(old.bars, old.lengths) : own.beat);
}
/** Written bars as a beat with the knobs off. `lengths` are the steps after which each line starts over. */
function writtenBeat(bars: number[][][], lengths: number[]): SavedBeat {
  const written = (bar: number[][]): LivingBar =>
    bar.map((line) =>
      line.map((velocity) => (velocity ? { velocity, full: velocity, why: "home", late: 0, roll: null } : null)),
    );
  const count = Math.max(bars.length, journey.get().bars);
  const rounds = Array.from({ length: count }, (_, bar) => [bar, written(bars[bar % bars.length])]);
  return {
    seed: FIRST_SEED,
    figure: bars[0],
    rings: lengths.map((length) => ({ length, amount: null, turn: 0, even: 0 })),
    phases: LIVING_LINES.map(() => 0),
    kept: null,
    web: LIVING_LINES.map(() => ({ how: "free", to: 0 })),
    chains: [],
    feel: "rush",
    taps: noTaps(),
    // Bars that differ are kept as they are. Free one to let it change.
    locks: bars.length > 1 ? Object.fromEntries(rounds) : {},
    knobs: WAYS[0].knobs,
    isPlain: true,
    way: 0,
    picks: {},
    isLoop: true,
  };
}
