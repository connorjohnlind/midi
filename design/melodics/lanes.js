/** The melodics rules: short loops of different lengths read one row of notes. Pure functions, so the same input always gives the same line. */
import { euclid, random, STEPS } from "../../apps/drum-pad/public/engine.js";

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
const MOST_CELLS = 12;
const MOST_PITCHES = 8;
const FIFTH = 7;
const OCTAVE = 12;

/** Every knob runs from 0 to 1. */
export const START = {
  density: 0.5,
  shift: 0,
  polymeter: 0.35,
  drop: 0,
  swing: 0,
  accent: 0.5,
  gate: 0.3,
  slide: 0.15,
  notes: 0.45,
  range: 0.5,
  order: 0,
  register: 0.3,
  mutate: 0,
  transpose: 0,
  pace: 0.4,
  chords: 0.4,
};

export const lengthsOf = (knobs) => pick(LENGTHS, knobs.polymeter);
export const barsPerTick = (knobs) => pick(PACE, knobs.pace);
export const pitchCount = (knobs) => 1 + Math.round(knobs.notes * (MOST_PITCHES - 1));
export const shiftSteps = (knobs) => Math.round(knobs.shift * (STEPS - 1));

/** How many bars pass before every lane lines up again. */
export function cycleBars(knobs) {
  return Object.values(lengthsOf(knobs)).reduce((all, length) => (all / gcd(all, length)) * length, STEPS) / STEPS;
}

/** A row holds random numbers, not notes. The knobs and the chord decide what they mean. */
export function newRow(seed) {
  const fill = (length, salt) => Array.from({ length }, (_, i) => random(seed, salt, i));
  return {
    seed,
    cells: fill(MOST_CELLS, 1),
    pitches: [0, ...fill(MOST_PITCHES, 2).slice(1)],
    octaves: fill(8, 3),
    slides: fill(8, 4),
    moves: [0, ...fill(4, 5).slice(1).map((value) => value * 2 - 1)],
    hits: 5 + Math.floor(random(seed, 6) * 6),
  };
}

/** At a slow tick, may rewrite one cell. Returns the same row when nothing changes. */
export function mutate(row, knobs, tick) {
  if (random(row.seed, 7, tick) >= knobs.mutate) return row;
  const cells = [...row.cells];
  cells[Math.floor(random(row.seed, 8, tick) * lengthsOf(knobs).notes)] = random(row.seed, 9, tick);
  return { ...row, cells };
}

/** The on and off steps of every lane, for playing and for drawing. */
export function lanesOf(row, knobs) {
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
function gateOf(row, knobs) {
  const { density } = knobs;
  const count = Math.round(density < 0.5 ? mix(1, row.hits, density * 2) : mix(row.hits, STEPS, density * 2 - 1));
  const spread = euclid(row.hits, STEPS);
  const order = spread
    .map((hit, step) => ({ step, rank: step === 0 ? -1 : (hit ? 0 : 1) + random(row.seed, 10, step) }))
    .sort((a, b) => a.rank - b.rank);
  const gate = Array(STEPS).fill(false);
  for (const { step } of order.slice(0, count)) gate[(step + shiftSteps(knobs)) % STEPS] = true;
  return gate;
}

/** How far the row is read ahead each step. Only jumps that reach every cell are offered. */
export function strideOf(knobs) {
  const { notes } = lengthsOf(knobs);
  return pick(
    Array.from({ length: notes - 1 }, (_, i) => i + 1).filter((jump) => gcd(jump, notes) === 1),
    knobs.order,
  );
}

/** Which of the row's pitches a cell plays. The first is the most common, the second half as common, and so on. */
export function pitchOf(cell, count) {
  const weights = Array.from({ length: count }, (_, i) => 1 / (i + 1));
  let left = cell * weights.reduce((sum, weight) => sum + weight, 0);
  let index = 0;
  while (index < count - 1 && left >= weights[index]) left -= weights[index++];
  return index;
}

/** The pitch classes left at a Chords setting, from the chord's whole scale down to its root. */
export function allowedNotes({ root, tones, scale }, chords) {
  const above = (note) => mod(note - root, OCTAVE);
  const rank = (note) => {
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
 * @param {(step: number) => { root: number, tones: number[], scale: number[] }} chordAt
 * @param {boolean} everyHit Whether the row waits during rests instead of moving on every step.
 */
export function noteAt(row, knobs, step, chordAt, everyHit = false) {
  const lanes = lanesOf(row, knobs);
  const plays = (at) => lanes.gate[at % STEPS] && lanes.mask[at % lanes.mask.length];
  if (!plays(step)) return null;

  const position = everyHit ? Array.from({ length: step }, (_, at) => plays(at)).filter(Boolean).length : step;
  const cell = ((position % lanes.notes) * strideOf(knobs)) % lanes.notes;
  const pitch = row.pitches[pitchOf(row.cells[cell], pitchCount(knobs))];

  const chord = chordAt(step);
  const home = nearest([chord.root], Math.round(mix(28, 72, knobs.register)));
  const move = row.moves[Math.floor(step / STEPS / barsPerTick(knobs)) % row.moves.length];
  const inScale = nearest(chord.scale, home + pitch * Math.min(1, knobs.range * 2) * OCTAVE);
  const moved = moveBy(inScale, Math.round(move * knobs.transpose * 5), chord.scale);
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

function moveBy(note, degrees, scale) {
  for (let left = Math.abs(degrees); left > 0; ) {
    note += Math.sign(degrees);
    if (scale.includes(mod(note, OCTAVE))) left--;
  }
  return note;
}

function nearest(pitchClasses, target) {
  let best = null;
  for (let note = Math.floor(target) - OCTAVE; note <= target + OCTAVE; note++) {
    if (!pitchClasses.includes(mod(note, OCTAVE))) continue;
    if (best === null || Math.abs(note - target) < Math.abs(best - target)) best = note;
  }
  return best;
}

function pick(list, amount) {
  return list[Math.round(amount * (list.length - 1))];
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

function mod(value, size) {
  return ((value % size) + size) % size;
}

function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}
