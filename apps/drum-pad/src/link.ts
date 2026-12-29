/** Reads the parts of a song written in a link. The README describes the format. Links can come from anyone, so nothing is guessed. */
import {
  CHORD_LENGTHS,
  HIGHEST_NOTE,
  type LoopChord,
  LOWEST_NOTE,
  MAX_CHORDS,
  VOICES,
  type WrittenLine,
} from "@connorjohnlind/midi";
import type { DrumPattern } from "./tabs/drums/pattern.ts";

export const MIN_BPM = 30;
export const MAX_BPM = 300;
const MOST_CHARACTERS = 16000;
const MOST_ROWS = 16;
const MOST_STEPS = 64;
const BAR = 16;
/** The bars a line can fill when the link doesn't say, so it stays in step with the other parts. */
const LINE_BARS = [1, 2, 4, 8];
const MOST_LINE_STEPS = BAR * 8;
const USUAL_VELOCITY = 100;
/** Swing in percent, as Elektron boxes show it. The Swing knob ends at a triplet feel. */
const STRAIGHT = 50;
const TRIPLET = 200 / 3;
const MOST_SWING = 80;
const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `bpm` is null when the link doesn't set one, and `swing` runs from 0 to 1. */
export type Link = {
  bpm: number | null;
  swing: number;
  drums?: DrumPattern;
  /** Lines A and B, where null is one the link leaves out. */
  melodics?: [WrittenLine | null, WrittenLine | null];
  chords?: LoopChord[];
};

class Unreadable extends Error {}
const refuse = (reason: string): never => {
  throw new Unreadable(reason);
};

/** Null when the address holds no pattern, or `problem` when it holds one that can't be read. */
export function readLink(hash: string): Link | { problem: string } | null {
  const [, kind, query] = /^#(song|drums|chords)\?(.*)$/s.exec(hash) ?? [];
  if (!kind) return null;
  try {
    if (query.length > MOST_CHARACTERS) refuse("It is too long.");
    const params = new URLSearchParams(query);
    const take = (name: string) => {
      const values = params.getAll(name);
      params.delete(name);
      if (values.length > 1) refuse(`It sets ${name} more than once.`);
      return values.at(0) ?? null;
    };
    const number = (name: string, least: number, most: number) => {
      const text = take(name);
      if (text === null) return null;
      return whole(text, least, most) ?? refuse(`Its ${name} must be a whole number from ${least} to ${most}.`);
    };
    const bpm = number("bpm", MIN_BPM, MAX_BPM);
    const swing = Math.min(1, ((number("swing", STRAIGHT, MOST_SWING) ?? STRAIGHT) - STRAIGHT) / (TRIPLET - STRAIGHT));
    const link: Link = { bpm, swing };
    if (kind !== "drums") {
      const chords = params.getAll("chord");
      params.delete("chord");
      if (chords.length || kind === "chords") link.chords = readLoop(chords);
    }
    if (kind === "song") {
      const steps = number("lineSteps", 1, MOST_LINE_STEPS);
      const [a, b] = [take("lineA"), take("lineB")];
      if (a !== null || b !== null) {
        link.melodics = [a === null ? null : readLine("A", a, steps), b === null ? null : readLine("B", b, steps)];
      } else if (steps) refuse("It sets lineSteps, but has no line.");
    }
    if (kind === "chords") {
      if (params.size) refuse("It holds something other than chords.");
      return link;
    }
    const steps = number("steps", 1, MOST_STEPS);
    if (params.size || steps || kind === "drums") link.drums = readPattern(steps, [...params]);
    if (!link.drums && !link.melodics && !link.chords) refuse("It is empty.");
    return link;
  } catch (error) {
    if (error instanceof Unreadable) return { problem: error.message };
    throw error;
  }
}

function readPattern(length: number | null, params: [string, string][]): DrumPattern {
  if (!params.length) refuse("It has no drums.");
  if (params.length > MOST_ROWS) refuse(`It has more than ${MOST_ROWS} drums.`);
  if (new Set(params.map(([name]) => name)).size < params.length) refuse("It has the same drum twice.");
  const rows = params.map(([name, text]) => {
    if (!/^[A-Z][A-Za-z]{0,5}\d?$/.test(name)) refuse("It has a part or a drum this page doesn’t know.");
    const hits = text.split(",").map((hit) => {
      const [step, velocity, ...rest] = hit.split(":");
      const at = whole(step, 1, length ?? MOST_STEPS);
      const loud = velocity === undefined ? USUAL_VELOCITY : whole(velocity, 1, 127);
      return at === null || loud === null || rest.length
        ? refuse(`The steps for ${name} can’t be read.`)
        : { at, loud };
    });
    if (new Set(hits.map(({ at }) => at)).size < hits.length) refuse(`${name} has the same step twice.`);
    return { name, hits };
  });
  const last = Math.max(...rows.flatMap(({ hits }) => hits.map(({ at }) => at)));
  const steps = length ?? Math.ceil(last / BAR) * BAR;
  return rows.map(({ name, hits }) => {
    const velocities = Array<number>(steps).fill(0);
    for (const { at, loud } of hits) velocities[at - 1] = loud;
    return { name, velocities, muted: false };
  });
}

function readLine(name: string, text: string, length: number | null): WrittenLine {
  const most = length ?? MOST_LINE_STEPS;
  const notes = text.split(",").map((each) => {
    const [step, pitch, long = "1", velocity = String(USUAL_VELOCITY), ...rest] = each.split(":");
    const at = whole(step, 1, most);
    const note = noteNumber(pitch ?? "");
    const lasts = whole(long, 1, most);
    const loud = whole(velocity, 1, 127);
    return at === null || lasts === null || loud === null || !(note <= 127) || rest.length
      ? refuse(`The notes of line ${name} can’t be read.`)
      : { step: at - 1, note, length: lasts, velocity: loud };
  });
  notes.sort((a, b) => a.step - b.step);
  if (notes.some(({ step }, i) => step === notes[i - 1]?.step)) refuse(`Line ${name} has two notes on one step.`);
  const last = notes[notes.length - 1].step + 1;
  return { steps: length ?? LINE_BARS.map((bars) => bars * BAR).find((steps) => steps >= last)!, notes };
}

function readLoop(params: string[]): LoopChord[] {
  if (!params.length) refuse("It has no chords.");
  if (params.length > MAX_CHORDS) refuse(`It has more than ${MAX_CHORDS} chords.`);
  return params.map((text, i) => {
    const [names, time = String(BAR), ...rest] = text.split(":");
    const notes = names.split(",").map(noteNumber);
    const length = whole(time, 1, Math.max(...CHORD_LENGTHS));
    if (rest.length || length === null || !CHORD_LENGTHS.includes(length)) {
      return refuse(`The length of chord ${i + 1} must be one of ${CHORD_LENGTHS.join(", ")}.`);
    }
    const isPlayable = notes.every(
      (note, at) => note >= LOWEST_NOTE && note <= HIGHEST_NOTE && (!at || note > notes[at - 1]),
    );
    if (notes.length !== VOICES || !isPlayable) {
      return refuse(`Chord ${i + 1} must be ${VOICES} notes from low to high, between E1 and E6.`);
    }
    return { length, notes, pins: Array<boolean>(VOICES).fill(false) };
  });
}

/** A name such as "Eb4" as a MIDI note, where C4 is 60, or NaN. */
function noteNumber(name: string): number {
  const [, letter, accidental, octave] = /^([A-G])([b#]?)(\d)$/.exec(name) ?? [];
  return (Number(octave) + 1) * 12 + PITCH_CLASS[letter] + (accidental === "b" ? -1 : accidental === "#" ? 1 : 0);
}

function whole(text: string, least: number, most: number): number | null {
  const value = /^\d{1,3}$/.test(text) ? Number(text) : NaN;
  return value >= least && value <= most ? value : null;
}
