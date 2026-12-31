import {
  createTake,
  createValue,
  linesAt,
  type LivingBar,
  livingBar,
  LIVING_LINES,
  type Notes,
  type Play,
  rollHits,
  STEPS,
  type StepTime,
} from "@connorjohnlind/midi";
import { transport } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { createTakeBars } from "../../takeBars.ts";
import { arrive, leave, living, ROUND, startRound } from "./living/state.ts";
import { drumFor, type DrumPattern } from "./pattern.ts";
import { type DrumPart, type DrumSet, readDrums, setFrom } from "./saved.ts";

/** Pad 1 plays middle C on channel 1, pad 2 on channel 2, and so on. */
export const OWN_CHANNELS = -1;
const MIDDLE_C = 60;

export type DrumsState = DrumSet & {
  /** The line whose steps are open. */
  chosen: number;
  /** Whether the knobs shape every line instead of the chosen one. */
  forAll: boolean;
  /** Pads chosen for named drums. */
  pads: Record<string, number>;
  /** 1-16. */
  channel: number;
  /** The note pad 1 plays, or `OWN_CHANNELS`. */
  firstNote: number;
};

export const drums = createValue<DrumsState>({
  ...readDrums(saved),
  chosen: 0,
  forAll: true,
  pads: saved.drumPads ?? {},
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
});

export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
const openSet = (set: DrumSet) => changeDrums({ ...set, chosen: 0, forAll: false });

/** Plays a written pattern as it is written, until something is changed. Record then takes the whole of it. */
export function openPattern(pattern: DrumPattern) {
  openSet(setFrom(pattern));
  takeBars.fit(Math.max(...pattern.map(({ velocities }) => velocities.length)));
}

export function keepDrums() {
  changeDrums({});
  takeBars.set(takeBars.get());
}

export function putBackDrums() {
  openSet(readDrums(latest()));
  takeBars.set(takeBars.read(latest()));
}

export const padOf = ({ name, pad }: DrumPart) => (name === null ? pad : (drums.get().pads[name] ?? drumFor(name).pad));
export const labelOf = ({ name }: DrumPart, index: number) =>
  name === null ? `Line ${index + 1}` : drumFor(name).label;

drums.onChange(({ parts, beats, all, morph, pads, channel, firstNote }) => {
  save("drums", { parts, beats, all, morph });
  save("drumPads", pads);
  save("channel", String(channel));
  save("notes", String(firstNote));
});

/** What a pad, counted from 0, plays. */
export const noteOf = (pad: number) => {
  const { channel, firstNote } = drums.get();
  return firstNote === OWN_CHANNELS ? { channel: pad + 1, note: MIDDLE_C } : { channel, note: firstNote + pad };
};

let shown: { set: DrumSet; lines: ReturnType<typeof linesAt> } | null = null;
/** Every line as it plays now. */
export function linesNow(set: DrumSet = drums.get()) {
  if (shown?.set !== set) shown = { set, lines: linesAt(set.beats, set.all, set.morph) };
  return shown.lines;
}

// Where the loops last started over together, and where they will next. A song that starts again lines them up itself.
let origin = { from: 0, next: 0 };
let latestStep = -1;
/** The song step the loops count from at a step. */
export const originAt = (step: number) => (step >= origin.next ? origin.next : origin.from);
/** Starts every loop over together at the next bar. */
export function lineUp() {
  if (latestStep < 0) return;
  origin = { from: originAt(latestStep), next: (Math.floor(latestStep / STEPS) + 1) * STEPS };
}

/** Plays one step of every line, late and with rolls as the bar says. */
function playStep(bar: LivingBar, step: number, { time, stepMs }: StepTime, notes: Notes) {
  const { parts } = drums.get();
  bar.forEach((line, i) => {
    const hit = line[step];
    if (!hit || parts[i].muted) return;
    for (const { at, velocity } of rollHits(hit))
      notes.hit({ ...noteOf(i), velocity, time: time + (hit.late + at) * stepMs }, stepMs / (hit.roll ? 5 : 2));
  });
}
export const takeBars = createTakeBars("drumsTakeBars");
/** Plays the bars of this round once for the box to record, the same every time. */
export const drumsTake = createTake(transport, {
  length: () => takeBars.get() * STEPS,
  begin: () => {
    const { shown } = living.get();
    drumsPlayer.stop();
    startRound();
    const { beat, round } = living.get();
    const from = round * ROUND + Math.min(shown, ROUND - takeBars.get());
    let start = -1;
    return (step, at, notes) => {
      if (start < 0) start = step;
      playStep(livingBar(beat, from + Math.floor((step - start) / STEPS)), step % STEPS, at, notes);
    };
  },
});
const play: Play = (step, at, notes) => {
  const bar = arrive(step);
  playStep(livingBar(living.get().beat, bar), step % STEPS, at, notes);
};
export const drumsPlayer = transport.add(play);
drumsPlayer.onChange(() => {
  if (drumsPlayer.on) drumsTake.cancel();
  else leave();
});
drums.set({
  ...drums.get(),
  parts: LIVING_LINES.map((name, pad) => ({ name, pad, muted: false })),
  chosen: 0,
});
