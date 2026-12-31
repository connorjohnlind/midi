/** The beat that keeps changing: what plays now, and everything a person can do to it. */
import {
  changeAt,
  createValue,
  HIT,
  keepBar,
  type Listening,
  type LivingBeat,
  livingBar,
  LIVING_LINES,
  lockBar,
  mixRules,
  moveTo,
  newLivingBeat,
  type RuleId,
  type Rules,
  STEPS,
  WAYS,
  webOf,
} from "@connorjohnlind/midi";
import { bpm, transport } from "../../../services.ts";

/** A round fills the longest pattern of an Elektron box. */
export const ROUND = 8;
const MOST_UNDOS = 50;
const ONE_TURN_MS = 800;

/** How far from its start each bar of a round is. */
export const SHAPES = {
  return: { label: "Out and back", stray: [0, 0.35, 0.65, 0.9, 1, 0.75, 0.45, 0.15] },
  leave: { label: "Leave", stray: [0, 0.14, 0.28, 0.42, 0.57, 0.71, 0.85, 1] },
  end: { label: "Last bar", stray: [0, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 1] },
  stay: { label: "Far", stray: [1, 1, 1, 1, 1, 1, 1, 1] },
};
export type ShapeId = keyof typeof SHAPES;

type LivingState = {
  beat: LivingBeat;
  /** What each rule was turned by, on top of the way of playing. */
  turned: Partial<Rules>;
  shape: ShapeId;
  /** Which 8 bars play, counted from 0. */
  round: number;
  /** What the lines were as this round began, to play it again. */
  began: LivingBeat["from"];
  /** Whether the round repeats, or the next one goes on from it. */
  isLoop: boolean;
  /** The bar shown while nothing plays, from 0 to 7. */
  shown: number;
};

const FIRST_SEED = 11;
const firstBeat = newLivingBeat(FIRST_SEED, [1, 0, 0]);
export const living = createValue<LivingState>({
  beat: { ...firstBeat, stray: SHAPES.return.stray },
  turned: {},
  shape: "return",
  round: 0,
  began: firstBeat.from,
  isLoop: false,
  shown: 0,
});
const change = (part: Partial<LivingState>) => living.set({ ...living.get(), ...part });

// Where the song is

/** The bar of the round that plays, or null. */
let playing: number | null = null;
/** How many bars the round is ahead of the song. */
let ahead = 0;
let lastStep = -2;
const inRound = (bar: number) => ((bar % ROUND) + ROUND) % ROUND;
export const roundBarAt = (step: number) => inRound(Math.floor(step / STEPS) + ahead);
const barNow = () => {
  const { round, shown } = living.get();
  return round * ROUND + (playing ?? shown);
};

/** Moves to a step of the song, and gives the bar of the beat that plays there. */
export function arrive(step: number): number {
  const bar = roundBarAt(step);
  if (step % STEPS === 0) {
    const goesOn = step === lastStep + 1 && bar === 0;
    if (goesOn) {
      const { isLoop, round, beat, began } = living.get();
      if (isLoop) change({ beat: { ...beat, from: began } });
      else {
        const from = changeAt(beat, (round + 1) * ROUND, {}).from;
        change({ round: round + 1, began: { ...from, before: [] } });
      }
    }
    playing = bar;
    if (living.get().shown !== bar) change({ shown: bar });
  }
  lastStep = step;
  return living.get().round * ROUND + bar;
}
export const leave = () => (playing = null);

export function showBar(bar: number) {
  const step = transport.stepAt(performance.now());
  if (playing !== null && step !== null) {
    ahead = inRound(bar - Math.floor(step / STEPS));
    playing = bar;
  }
  change({ shown: bar });
}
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
  living.set({ ...before, shown: living.get().shown });
  canUndoLiving.set(past.length > 0);
}

/** Changes the beat from the bar that plays, and the start of the round with it, for the next time around. */
function edit(make: (beat: LivingBeat, bar: number) => LivingBeat, what = "", other: Partial<LivingState> = {}) {
  remember(what);
  const { beat, began, round } = living.get();
  const again = make({ ...beat, from: began }, round * ROUND);
  change({ beat: make(beat, barNow()), began: { ...again.from, before: [] }, ...other });
}

// What a person can do

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const rulesFor = (shares: number[], turned: Partial<Rules>): Rules => {
  const rules = mixRules(shares);
  for (const id of Object.keys(turned) as RuleId[]) rules[id] = clamp(rules[id] + turned[id]!);
  return rules;
};

/** Moves between the ways of playing. What the knobs were turned by stays. */
export function setMix(shares: number[], what = "mix") {
  const { turned } = living.get();
  edit((beat, bar) => ({ ...moveTo(beat, bar, shares), rules: rulesFor(shares, turned) }), what);
  if (transport.sync === "own") bpm.set(Math.round(shares.reduce((sum, share, i) => sum + share * WAYS[i].bpm, 0)));
}
export const startOfRule = (id: RuleId) => mixRules(living.get().beat.mix)[id];
export function setRule(id: RuleId, value: number) {
  const turned = { ...living.get().turned, [id]: value - startOfRule(id) };
  edit((beat, bar) => changeAt(beat, bar, { rules: { ...beat.rules, [id]: value } }), id, { turned });
}
export const setShape = (shape: ShapeId) =>
  edit((beat, bar) => changeAt(beat, bar, { stray: SHAPES[shape].stray }), "", { shape });
export const setListening = (line: number, listening: Partial<Listening>) =>
  edit((beat, bar) =>
    changeAt(beat, bar, { web: beat.web.map((each, i) => (i === line ? { ...each, ...listening } : each)) }),
  );

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** Lines that listen to each other in another way. */
export function newWeb() {
  const web = webOf(newSeed(), [1, 0, 0]);
  edit((beat, bar) => changeAt(beat, bar, { web }));
}
/** Another beat, played the same way. */
export function newBeat() {
  const seed = newSeed();
  const { turned, round } = living.get();
  edit((beat) => {
    const next = newLivingBeat(seed, beat.mix);
    return {
      ...next,
      rules: rulesFor(beat.mix, turned),
      stray: beat.stray,
      from: { ...next.from, bar: round * ROUND },
      since: round * ROUND,
    };
  });
}
/** Makes the bar you hear the start, and grows the round again from it. */
export function growFromHere() {
  remember();
  const { beat, round } = living.get();
  const next = keepBar(beat, barNow(), round * ROUND);
  change({ beat: next, began: next.from });
}
export const toggleLock = () => {
  const bar = barNow();
  edit((beat) => lockBar(beat, bar));
};
export const toggleLoop = () => change({ isLoop: !living.get().isLoop });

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
