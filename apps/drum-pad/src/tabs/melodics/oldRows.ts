/**
 * The rows of notes that melodies were made of before they were written tunes, read as the notes they played. The
 * rules below are the ones those rows were made for and only serve to play them as they were, so they never change.
 */
import { type Chord, euclid, mix, mod, moveBy, random, STEPS, type WrittenLine } from "@connorjohnlind/midi";

/** As long as a pattern of a box can be. */
const MOST_STEPS = 128;
const SLIDE_REACH = 4;
/** How many steps of silence a row may end with before it counts as held. */
const LONGEST_NOTE = 16;

export type OldRow = { row: Row; knobs: Knobs; everyHit?: boolean };

/** What a row plays over a chord, from the start of the song until it repeats or a pattern is full. */
export function writeRow(
  { row, knobs, everyHit }: OldRow,
  chord: Pick<Chord, "root" | "tones" | "scale">,
): WrittenLine {
  const all = Array.from({ length: MOST_STEPS }, (_, step) => noteAt(row, knobs, step, chord, everyHit));
  const keyOf = (note: LineNote | null) => (note ? `${note.note} ${note.accent} ${note.slide}` : "");
  const steps = [1, 2, 4, 8]
    .map((bars) => bars * STEPS)
    .find((length) => all.every((note, step) => keyOf(note) === keyOf(all[step % length])))!;
  const played = all.slice(0, steps).filter((note) => note !== null);
  const notes = played.map((now, i) => {
    const gap = (played[i + 1]?.step ?? steps + played[0].step) - now.step;
    const slides = now.slide && gap <= SLIDE_REACH;
    const length = slides ? gap : Math.max(1, Math.round(Math.min(lengthOf(knobs.gate), gap, LONGEST_NOTE)));
    return { step: now.step, note: now.note, length, velocity: velocityOf(now, knobs.accent) };
  });
  return { steps, notes };
}

/** In steps: very short, through two steps halfway, to held until the next note. */
function lengthOf(gate: number): number {
  if (gate === 1) return Infinity;
  return gate < 0.5 ? 0.25 + 3.3 * gate : 2 + (gate - 0.5) * 8;
}

function velocityOf({ step, accent }: LineNote, amount: number): number {
  const uneven = ((step * 7919) % 17) / 17 - 0.5;
  const level = 0.45 + (accent ? 0.55 : -0.2) * amount + uneven * 0.12 * amount;
  return Math.max(1, Math.min(127, Math.round(level * 127)));
}

// The old rules

/** Lane lengths for each Polymeter position. `touch` is shared by the slide and octave lanes. */
const LENGTHS = [
  { notes: 8, mask: 16, accent: 16, touch: 8 },
  { notes: 12, mask: 16, accent: 16, touch: 8 },
  { notes: 10, mask: 16, accent: 16, touch: 8 },
  { notes: 5, mask: 12, accent: 16, touch: 8 },
  { notes: 7, mask: 12, accent: 16, touch: 8 },
  { notes: 7, mask: 12, accent: 10, touch: 8 },
  { notes: 7, mask: 11, accent: 9, touch: 5 },
];
/** Bars between slow ticks for each Pace position. */
const PACE = [16, 8, 4, 2, 1, 0.5];
const MOST_PITCHES = 8;
const FIFTH = 7;
const OCTAVE = 12;

type KnobId =
  | "density"
  | "shift"
  | "polymeter"
  | "drop"
  | "accent"
  | "gate"
  | "slide"
  | "notes"
  | "range"
  | "order"
  | "register"
  | "transpose"
  | "pace"
  | "chords";
/** Every knob runs from 0 to 1. */
type Knobs = Record<KnobId, number>;

/** Random numbers from 0 to 1, not notes. The knobs and the chord decide what they mean. */
type Row = {
  seed: number;
  cells: number[];
  pitches: number[];
  octaves: number[];
  slides: number[];
  moves: number[];
  hits: number;
};

type LineNote = {
  step: number;
  cell: number;
  note: number;
  accent: boolean;
  slide: boolean;
};

const lengthsOf = (knobs: Knobs) => pick(LENGTHS, knobs.polymeter);
const barsPerTick = (knobs: Knobs) => pick(PACE, knobs.pace);
const pitchCount = (knobs: Knobs) => 1 + Math.round(knobs.notes * (MOST_PITCHES - 1));
const shiftSteps = (knobs: Knobs) => Math.round(knobs.shift * (STEPS - 1));

/** The on and off steps of every lane, for playing and for drawing. */
function lanesOf(row: Row, knobs: Knobs) {
  const { notes, mask, accent, touch } = lengthsOf(knobs);
  const octaveChance = (knobs.range - 0.5) * 1.2;
  return {
    notes,
    gate: gateOf(row, knobs),
    mask: euclid(mask - Math.round(knobs.drop * 0.75 * mask), mask),
    accent: euclid(3 + Math.round(accent / 5), accent),
    slide: Array.from({ length: touch }, (_, i) => row.slides[i] < knobs.slide),
    octave: Array.from({ length: touch }, (_, i) => row.octaves[i] < octaveChance),
  };
}

/** Adds steps in a fixed order, so a busier setting always contains the sparser one. */
function gateOf(row: Row, knobs: Knobs): boolean[] {
  const { density } = knobs;
  const count = Math.round(density < 0.5 ? mix(1, row.hits, density * 2) : mix(row.hits, STEPS, density * 2 - 1));
  const spread = euclid(row.hits, STEPS);
  const order = spread
    .map((hit, step) => ({ step, rank: step === 0 ? -1 : (hit ? 0 : 1) + random(row.seed, 10, step) }))
    .sort((a, b) => a.rank - b.rank);
  const gate = Array<boolean>(STEPS).fill(false);
  for (const { step } of order.slice(0, count)) gate[(step + shiftSteps(knobs)) % STEPS] = true;
  return gate;
}

/** How far the row is read ahead each step. Only jumps that reach every cell are offered. */
function strideOf(knobs: Knobs): number {
  const { notes } = lengthsOf(knobs);
  return pick(
    Array.from({ length: notes - 1 }, (_, i) => i + 1).filter((jump) => gcd(jump, notes) === 1),
    knobs.order,
  );
}

/** Which of the row's pitches a cell plays. The first is the most common, the second half as common, and so on. */
function pitchOf(cell: number, count: number): number {
  const weights = weightsOf(count);
  let left = cell * weights.reduce((sum, weight) => sum + weight, 0);
  let index = 0;
  while (index < count - 1 && left >= weights[index]) left -= weights[index++];
  return index;
}

function weightsOf(count: number): number[] {
  return Array.from({ length: count }, (_, i) => 1 / (i + 1));
}

/** Which cell is read after `position` moves of the row. */
function cellAt(position: number, knobs: Knobs): number {
  const { notes } = lengthsOf(knobs);
  return ((position % notes) * strideOf(knobs)) % notes;
}

/** The pitch classes left at a Chords setting, from the chord's whole scale down to its root. */
function allowedNotes({ root, tones, scale }: Pick<Chord, "root" | "tones" | "scale">, chords: number): number[] {
  const above = (note: number) => mod(note - root, OCTAVE);
  const rank = (note: number) => {
    if (note === root) return 0;
    if (tones.includes(note)) return above(note) === FIFTH ? 1 : 2;
    return tones.some((tone) => mod(note - tone, OCTAVE) === 1) ? 4 : 3;
  };
  return [...scale]
    .sort((a, b) => rank(a) - rank(b) || above(a) - above(b))
    .slice(0, Math.max(1, Math.round(mix(scale.length, 1, chords))));
}

/**
 * What a line plays at a step counted from the start of the song, or null for silence.
 *
 * @param everyHit Whether the row waits during rests instead of moving on every step.
 */
function noteAt(
  row: Row,
  knobs: Knobs,
  step: number,
  chord: Pick<Chord, "root" | "tones" | "scale">,
  everyHit = false,
): LineNote | null {
  const lanes = lanesOf(row, knobs);
  const plays = (at: number) => lanes.gate[at % STEPS] && lanes.mask[at % lanes.mask.length];
  if (!plays(step)) return null;

  const position = everyHit
    ? hitsBefore(step, (STEPS * lanes.mask.length) / gcd(STEPS, lanes.mask.length), plays)
    : step;
  const cell = cellAt(position, knobs);
  const pitch = row.pitches[pitchOf(row.cells[cell], pitchCount(knobs))];

  const home = homeNote(knobs, chord);
  const inScale = nearest(chord.scale, home + pitch * Math.min(1, knobs.range * 2) * OCTAVE);
  const moved = moveBy(inScale, transposeAt(row, knobs, step), chord.scale);
  const note = nearest(allowedNotes(chord, knobs.chords), moved);

  const touch = step % lanes.slide.length;
  return {
    step,
    cell,
    note: note + (lanes.octave[touch] ? OCTAVE : 0),
    accent: lanes.accent[step % lanes.accent.length],
    slide: lanes.slide[touch],
  };
}

/** The chord's root closest to the line's register. */
const homeNote = (knobs: Knobs, chord: Pick<Chord, "root">) =>
  nearest([chord.root], Math.round(mix(28, 72, knobs.register)));

/** How many scale steps Transpose moves the line by. */
function transposeAt(row: Row, knobs: Knobs, step: number): number {
  const move = row.moves[Math.floor(step / STEPS / barsPerTick(knobs)) % row.moves.length];
  return Math.round(move * knobs.transpose * 5);
}

/** How many steps play before `step`, when the pattern repeats every `period` steps. */
function hitsBefore(step: number, period: number, plays: (step: number) => boolean): number {
  const count = (length: number) => Array.from({ length }, (_, at) => plays(at)).filter(Boolean).length;
  return Math.floor(step / period) * count(period) + count(step % period);
}

function nearest(pitchClasses: number[], target: number): number {
  let best: number | null = null;
  for (let note = Math.floor(target) - OCTAVE; note <= target + OCTAVE; note++) {
    if (!pitchClasses.includes(mod(note, OCTAVE))) continue;
    if (best === null || Math.abs(note - target) < Math.abs(best - target)) best = note;
  }
  return best ?? Math.round(target);
}

function pick<T>(list: T[], amount: number): T {
  return list[Math.round(amount * (list.length - 1))];
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}
