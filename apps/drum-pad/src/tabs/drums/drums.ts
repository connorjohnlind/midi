import {
  createTake,
  createValue,
  type LivingBar,
  livingBar,
  type Notes,
  type Play,
  rollHits,
  STEPS,
  type StepTime,
} from "@connorjohnlind/midi";
import { OWN_CHANNELS } from "../../device.ts";
import { sound, transportOf } from "../../services.ts";
import { latest, save, saved } from "../../settings.ts";
import { KIT, type KitSound } from "../../sound/sound.ts";
import { createTakeBars, fromTheTop } from "../../takeBars.ts";
import { drumFor, type DrumPattern, soundFor } from "./pattern.ts";
import { arrive, type DrumPart, keepKit, kit, openSet, putBackKit, setOf, setPart, startRound } from "./state.ts";

const MIDDLE_C = 60;

export type DrumsState = {
  /** 1-16. */
  channel: number;
  /** The note track 1 plays, or `OWN_CHANNELS`. */
  firstNote: number;
  /** Tracks chosen for named drums, so that every link uses them. */
  pads: Record<string, number>;
};
export const drums = createValue<DrumsState>({
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
  pads: saved.drumPads ?? {},
});
export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
drums.onChange(({ channel, firstNote, pads }) => {
  save("channel", String(channel));
  save("notes", String(firstNote));
  save("drumPads", pads);
});

export const labelOf = ({ name, pad }: DrumPart) => (name ? `${pad + 1} ${name}` : `Track ${pad + 1}`);
export const setMuted = (line: number, muted: boolean) => setPart(line, { muted });
/** Sends a line to another track. One that was there takes its place. */
export function moveTo(line: number, pad: number) {
  const { parts } = kit.get();
  const { name, pad: from } = parts[line];
  const other = parts.findIndex((part) => part.pad === pad);
  if (other >= 0) setPart(other, { pad: from });
  setPart(line, { pad });
  if (name) changeDrums({ pads: { ...drums.get().pads, [name]: pad } });
}

/** Plays a written pattern as it is written, until something is changed. Record then takes the whole of it. */
export function openPattern(pattern: DrumPattern) {
  const { pads } = drums.get();
  openSet(
    setOf(
      pattern.map(({ name, velocities, muted }) => {
        const { label, pad } = drumFor(name);
        // An earlier version saved tracks under the short name.
        return { part: { name: label, pad: pads[label] ?? pads[name] ?? pad, muted }, figure: velocities };
      }),
    ),
  );
  takeBars.fit(Math.max(...pattern.map(({ velocities }) => velocities.length)));
}
export function keepDrums() {
  keepKit();
  takeBars.set(takeBars.get());
}
export function putBackDrums() {
  putBackKit();
  takeBars.set(takeBars.read(latest()));
}

/** What a track, counted from 0, plays. */
export const noteOf = (pad: number) => {
  const { channel, firstNote } = drums.get();
  return firstNote === OWN_CHANNELS ? { channel: pad + 1, note: MIDDLE_C } : { channel, note: firstNote + pad };
};

/** The page's own sound for a note that `noteOf` gives: what the line is named after, or what its track plays. */
export function drumAt(channel: number, note: number): KitSound | null {
  const { firstNote } = drums.get();
  const pad = firstNote === OWN_CHANNELS ? channel - 1 : note - firstNote;
  const name = kit.get().parts.find((part) => part.pad === pad)?.name;
  return (name && soundFor(name)) || (KIT[pad] ?? null);
}
sound.readDrums(drumAt);

/** Plays one step of every line, late and with rolls as the bar says. */
function playStep(bar: LivingBar, step: number, { time, stepMs }: StepTime, notes: Notes) {
  const { parts } = kit.get();
  bar.forEach((line, i) => {
    const hit = line[step];
    if (!hit || parts[i].muted) return;
    for (const { at, velocity } of rollHits(hit))
      notes.hit(
        { ...noteOf(parts[i].pad), velocity, time: time + (hit.late + at) * stepMs },
        stepMs / (hit.roll ? 5 : 2),
      );
  });
}
export const takeBars = createTakeBars("drumsTakeBars");
const lengthOfTake = () => takeBars.get() * STEPS;
/** Plays this round once for the box to record, the same every time. */
export const drumsTake = createTake(transportOf("drums"), {
  length: lengthOfTake,
  begin: () => {
    drumsPlayer.stop();
    startRound();
    const { beat, first } = kit.get();
    return fromTheTop(
      (step, at, notes) => playStep(livingBar(beat, first + Math.floor(step / STEPS)), step % STEPS, at, notes),
      lengthOfTake(),
    );
  },
});
const play: Play = (step, at, notes) => {
  const bar = arrive(step);
  playStep(livingBar(kit.get().beat, bar), step % STEPS, at, notes);
};
export const drumsPlayer = transportOf("drums").add(play);
drumsPlayer.onChange(() => drumsPlayer.on && drumsTake.cancel());
