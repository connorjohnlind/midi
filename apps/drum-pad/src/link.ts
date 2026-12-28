/** Reads a pattern written in a link. The README describes the format. Links can come from anyone, so nothing is guessed. */
import { CHORD_LENGTHS, HIGHEST_NOTE, type LoopChord, LOWEST_NOTE, MAX_CHORDS, VOICES } from "@connorjohnlind/midi";
import type { DrumPattern } from "./tabs/drums/pattern.ts";

export const MIN_BPM = 30;
export const MAX_BPM = 300;
const MOST_CHARACTERS = 8000;
const MOST_ROWS = 16;
const MOST_STEPS = 64;
const BAR = 16;
const USUAL_VELOCITY = 100;
/** Swing in percent, as Elektron boxes show it. The Swing knob ends at a triplet feel. */
const STRAIGHT = 50;
const TRIPLET = 200 / 3;
const MOST_SWING = 80;
const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `bpm` is null when the link doesn't set one, and `swing` runs from 0 to 1. */
export type Link = { bpm: number | null; swing: number } & (
  { kind: "drums"; pattern: DrumPattern } | { kind: "chords"; loop: LoopChord[] }
);

class Unreadable extends Error {}
const refuse = (reason: string): never => {
  throw new Unreadable(reason);
};

/** Null when the address holds no pattern, or `problem` when it holds one that can't be read. */
export function readLink(hash: string): Link | { problem: string } | null {
  const [, kind, query] = /^#(drums|chords)\?(.*)$/s.exec(hash) ?? [];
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
    return kind === "drums"
      ? { kind, bpm, swing, pattern: readPattern(number("steps", 1, MOST_STEPS), [...params]) }
      : { kind: "chords", bpm, swing, loop: readLoop([...params]) };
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
    if (!/^[A-Z][A-Za-z]{0,5}\d?$/.test(name)) refuse("It has a drum with a name that can’t be read.");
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

function readLoop(params: [string, string][]): LoopChord[] {
  if (params.some(([name]) => name !== "chord")) refuse("It holds something other than chords.");
  if (!params.length) refuse("It has no chords.");
  if (params.length > MAX_CHORDS) refuse(`It has more than ${MAX_CHORDS} chords.`);
  return params.map(([, text], i) => {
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
