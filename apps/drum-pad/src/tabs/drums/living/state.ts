/** The beat that keeps changing: what plays now, and everything a person can do to it. */
import {
  changeAt,
  createValue,
  HIT,
  keepBar,
  type Listening,
  type LivingBar,
  type LivingBeat,
  noTaps,
  livingBar,
  LIVING_LINES,
  type Chain,
  chainsOf,
  type Feel,
  reshape,
  rewind,
  type Ring,
  lockBar,
  mixRules,
  moveTo,
  newLivingBeat,
  placeInLoop,
  type RuleId,
  type Rules,
  STEPS,
  strayAt,
  WAYS,
  webOf,
} from "@connorjohnlind/midi";
import { barOf, heldBar, journey } from "../../../journey.ts";
import { bpm, harmony, transport } from "../../../services.ts";
import { latest, save, saved } from "../../../settings.ts";

const MOST_UNDOS = 50;
const ONE_TURN_MS = 800;

type LivingState = {
  beat: LivingBeat;
  /** What each rule was turned by, on top of the way of playing. */
  turned: Partial<Rules>;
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
    stray: bars.map((bar) => strayAt(own, bar)),
    road: own.seed,
    arrivals: arrivals.some(Boolean) ? arrivals : [],
  };
}

const FIRST_SEED = 11;
const FIRST_MIX = [1, 0, 0];
/** What is remembered of a beat. The rest follows from it. */
export type SavedBeat = Pick<
  LivingBeat,
  "seed" | "mix" | "figure" | "rings" | "phases" | "kept" | "web" | "chains" | "feel" | "taps" | "locks"
> & { turned: Partial<Rules>; isLoop: boolean };

function readBeat(own?: SavedBeat): LivingState {
  const { turned = {}, isLoop = false, ...parts }: Partial<SavedBeat> = own ?? {};
  const { seed = FIRST_SEED, mix = FIRST_MIX } = parts;
  const plain = { ...newLivingBeat(seed, mix, rulesFor(mix, turned)), ...parts };
  const beat = { ...rewind(reshape(plain, 0, {})), ...journeyNow() };
  return { beat, turned, first: 0, began: beat.from, isLoop, shown: 0 };
}
/** The beat as it was when this round began, with the round as the first. */
function savedBeat(): SavedBeat {
  const { beat, turned, isLoop, first } = living.get();
  const { seed, mix, figure, rings, phases, kept, web, chains, feel, taps, locks } = beat;
  // The loops go on from where they are.
  const phasesNow = phases.map((_, line) => placeInLoop(beat, line, first, 0));
  const moved = Object.entries(locks).map(([bar, lines]) => [Number(bar) - first, lines]);
  return {
    ...{ seed, mix, figure, rings, phases: phasesNow, web, chains, feel, taps, turned, isLoop },
    kept: beat.since === first ? kept : null,
    locks: Object.fromEntries(moved.filter(([bar]) => Number(bar) >= 0)),
  };
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
function rulesFor(shares: number[], turned: Partial<Rules>): Rules {
  const rules = mixRules(shares);
  for (const id of Object.keys(turned) as RuleId[]) rules[id] = clamp(rules[id] + turned[id]!);
  return rules;
}
export const living = createValue(readBeat(saved.beat));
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
  change({ beat: { ...beat, arrivals }, first: next, began: { ...from, before: [] } });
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
  change({ beat: make(beat, barNow()), began: { ...again.from, before: [] }, ...other });
  keepBeat();
}
function edit(make: (beat: LivingBeat, bar: number) => LivingBeat, what = "", other: Partial<LivingState> = {}) {
  remember(what);
  apply(make, other);
}
// The journey belongs to every part, so Undo here leaves it alone.
journey.onChange(({ bars }) => {
  const { beat, turned, isLoop, shown } = living.get();
  // Rounds of another length are counted from this one again.
  if (bars !== beat.stray.length)
    change({ ...readBeat(savedBeat()), turned, isLoop, shown: Math.min(shown, bars - 1) });
  else apply((own, bar) => changeAt(own, bar, journeyNow()));
});

// What a person can do

/** Moves between the ways of playing. What the knobs were turned by stays. */
export function setMix(shares: number[], what = "mix") {
  const { turned } = living.get();
  edit((beat, bar) => moveTo(beat, bar, shares, rulesFor(shares, turned)), what);
  if (transport.sync === "own") bpm.set(Math.round(shares.reduce((sum, share, i) => sum + share * WAYS[i].bpm, 0)));
}
export const startOfRule = (id: RuleId) => mixRules(living.get().beat.mix)[id];
/** These two shape every line at once, over what each was given on its own. */
const SHAPED: Partial<Record<RuleId, "length" | "even">> = { cycle: "length", even: "even" };
export function setRule(id: RuleId, value: number) {
  const turned = { ...living.get().turned, [id]: value - startOfRule(id) };
  edit(
    (beat, bar) => {
      const rules = { ...beat.rules, [id]: value };
      const own = SHAPED[id];
      return own
        ? reshape(beat, bar, { rules, rings: beat.rings.map((ring) => ({ ...ring, [own]: null })) })
        : changeAt(beat, bar, { rules });
    },
    id,
    { turned },
  );
}
export const setListening = (line: number, listening: Partial<Listening>) =>
  edit((beat, bar) =>
    changeAt(beat, bar, { web: beat.web.map((each, i) => (i === line ? { ...each, ...listening } : each)) }),
  );

/** Gives a line its own length, amount, evenness or turn. Many lines changed together are undone together. */
export const setRing = (line: number, ring: Partial<Ring>) =>
  edit(
    (beat, bar) =>
      reshape(beat, bar, { rings: beat.rings.map((each, i) => (i === line ? { ...each, ...ring } : each)) }),
    "lines",
  );
export const setFeel = (feel: Feel) => edit((beat, bar) => changeAt(beat, bar, { feel }));
export const setChain = (index: number, chain: Partial<Chain>) =>
  edit((beat, bar) =>
    changeAt(beat, bar, { chains: beat.chains.map((each, i) => (i === index ? { ...each, ...chain } : each)) }),
  );

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** Lines that listen to each other in another way. */
export function newWeb() {
  const seed = newSeed();
  edit((beat, bar) => changeAt(beat, bar, { web: webOf(seed, FIRST_MIX), chains: chainsOf(seed, FIRST_MIX) }));
}
/** Another beat, played the same way. */
export function newBeat() {
  const seed = newSeed();
  const { turned, first } = living.get();
  edit((beat) => {
    const next = newLivingBeat(seed, beat.mix, rulesFor(beat.mix, turned));
    return {
      ...next,
      ...journeyNow(),
      from: { ...next.from, bar: first },
      since: first,
    };
  });
}
/** Makes a bar of the round the start, and grows the round again from it. */
export function growFrom(bar: number) {
  remember();
  const { beat, first } = living.get();
  const next = keepBar(beat, first + bar, first);
  change({ beat: next, began: next.from });
  keepBeat();
}
export const toggleLock = () => {
  const bar = barNow();
  edit((beat) => lockBar(beat, bar));
};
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
  living.set(readBeat(latest().beat));
}
const LINK_RULES: Partial<Rules> = { leash: 0.5, change: 0.4, anchor: 0.8, crowd: 0.5 };
/** Plays bars as they are written, over and over. The rules start at nothing, ready to be turned up. */
export function openBeat(bars: number[][][], length: number) {
  forget();
  const base = mixRules(FIRST_MIX);
  const turned: Partial<Rules> = {};
  for (const id of Object.keys(base) as RuleId[]) turned[id] = (LINK_RULES[id] ?? 0) - base[id];
  const [figure] = bars;
  const written = (bar: number[][]): LivingBar =>
    bar.map((line) =>
      line.map((velocity) => (velocity ? { velocity, full: velocity, why: "home", late: 0, roll: null } : null)),
    );
  const rounds = Array.from({ length: journey.get().bars }, (_, bar) => [bar, written(bars[bar % bars.length])]);
  living.set(
    readBeat({
      seed: FIRST_SEED,
      mix: FIRST_MIX,
      figure,
      rings: LIVING_LINES.map(() => ({ length, amount: null, turn: 0, even: 0 })),
      phases: LIVING_LINES.map(() => 0),
      kept: null,
      web: LIVING_LINES.map(() => ({ how: "free", to: 0 })),
      chains: [],
      feel: "rush",
      taps: noTaps(),
      // Bars that differ are kept as they are. Free one to let it change.
      locks: bars.length > 1 ? Object.fromEntries(rounds) : {},
      turned,
      isLoop: true,
    }),
  );
}
