/** The five clips: one line each (two when linked), with one knob moving at a time. Bars count from 0. */
import { barsPerTick, mutate, newRow, noteAt, START, STEPS } from "../../packages/midi/src/engine/index.ts";

export const BARS = 20;

export const CLIPS = [
  {
    id: "polymeter",
    bpm: 116,
    root: 9,
    seed: 14,
    patch: "pulse",
    knobs: {
      density: 0.6,
      polymeter: 0,
      gate: 0.35,
      slide: 0.1,
      notes: 0.55,
      range: 0.55,
      register: 0.28,
      chords: 0.35,
    },
    moves: [
      { bar: 4, knobs: { polymeter: 0.17 } },
      { bar: 8, knobs: { polymeter: 0.5 } },
      { bar: 14, knobs: { polymeter: 0.67 } },
    ],
  },
  {
    id: "density",
    bpm: 108,
    root: 2,
    seed: 28,
    patch: "pluck",
    knobs: { density: 0.12, polymeter: 0.5, gate: 0.4, slide: 0, notes: 0.7, range: 0.62, register: 0.72, chords: 0.3 },
    sweep: {
      knob: "density",
      points: [
        [0, 0.12],
        [2, 0.12],
        [13, 0.9],
        [15, 0.9],
        [19, 0.3],
      ],
    },
  },
  {
    id: "transpose",
    bpm: 122,
    root: 0,
    seed: 49,
    patch: "pulse",
    knobs: {
      density: 0.85,
      polymeter: 0.33,
      gate: 0.3,
      slide: 0.05,
      notes: 0.4,
      range: 0.75,
      register: 0.2,
      transpose: 0,
      pace: 0.8,
      chords: 0.4,
    },
    moves: [
      { bar: 4, knobs: { transpose: 0.4 } },
      { bar: 12, knobs: { transpose: 0.85 } },
    ],
  },
  {
    id: "mutate",
    bpm: 128,
    root: 7,
    seed: 84,
    patch: "acid",
    knobs: {
      density: 0.7,
      polymeter: 0.17,
      accent: 0.8,
      gate: 0.3,
      slide: 0.35,
      notes: 0.5,
      range: 0.7,
      register: 0.2,
      mutate: 0,
      pace: 1,
      chords: 0.4,
    },
    moves: [
      { bar: 4, knobs: { mutate: 0.5 } },
      { bar: 8, knobs: { mutate: 0.9 } },
      { bar: 14, knobs: { mutate: 0 } },
    ],
  },
  {
    id: "link",
    bpm: 112,
    root: 5,
    seed: 14,
    patch: "pulse",
    knobs: {
      density: 0.45,
      polymeter: 0.5,
      gate: 0.35,
      slide: 0.08,
      notes: 0.55,
      range: 0.55,
      register: 0.18,
      chords: 0.35,
    },
    linked: {
      from: 4,
      patch: "pluck",
      knobs: {
        density: 0.4,
        polymeter: 0.5,
        gate: 0.35,
        slide: 0,
        notes: 0.55,
        range: 0.55,
        register: 0.78,
        chords: 0.35,
      },
      moves: [
        { bar: 8, knobs: { shift: 0.2 } },
        { bar: 12, knobs: { shift: 0.47 } },
        { bar: 16, knobs: { shift: 0.73 } },
      ],
    },
  },
];

/** Plays a clip through the rules. Returns what each line does at every step. */
export function play(clip) {
  const chord = minorSeventh(clip.root);
  const lines = [clip, clip.linked].filter(Boolean).map((line) => ({ ...line, now: { ...START, ...line.knobs } }));
  let row = newRow(clip.seed);
  let tick = 0;
  return Array.from({ length: BARS * STEPS }, (_, step) => {
    for (const line of lines) {
      const move = line.moves?.find(({ bar }) => bar * STEPS === step);
      if (move) line.now = { ...line.now, ...move.knobs };
      if (line.sweep) line.now = { ...line.now, [line.sweep.knob]: sweepAt(line.sweep.points, step) };
    }
    const nextTick = Math.floor(step / STEPS / barsPerTick(lines[0].now));
    const before = row;
    if (nextTick !== tick) row = mutate(row, lines[0].now, nextTick);
    tick = nextTick;
    return {
      step,
      row,
      rewritten: row.cells.findIndex((cell, i) => cell !== before.cells[i]),
      lines: lines.map(({ now, from = 0 }) => ({
        knobs: now,
        note: step >= from * STEPS ? noteAt(row, now, step, chord) : null,
      })),
    };
  });
}

function minorSeventh(root) {
  const from = (intervals) => intervals.map((interval) => (root + interval) % 12);
  return { root, tones: from([0, 3, 7, 10]), scale: from([0, 2, 3, 5, 7, 9, 10]) };
}

/** Follows the points once a beat, in whole hundredths like the knobs on screen. */
function sweepAt(points, step) {
  const bar = Math.floor(step / 4) / 4;
  const next = Math.max(
    1,
    points.findIndex(([at]) => at > bar),
  );
  const [[fromBar, from], [toBar, to]] = points.at(-1)[0] <= bar ? points.slice(-2) : [points[next - 1], points[next]];
  const share = Math.min(1, (bar - fromBar) / (toBar - fromBar));
  return Math.round((from + (to - from) * share) * 100) / 100;
}
