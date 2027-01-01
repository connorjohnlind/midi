import {
  createTake,
  createValue,
  type LivingBar,
  livingBar,
  LIVING_LINES,
  type Notes,
  type Play,
  rollHits,
  STEPS,
  type StepTime,
} from "@connorjohnlind/midi";
import { inHold, inTake, takeLength } from "../../journey.ts";
import { transport } from "../../services.ts";
import { latest, save, saved, type Settings } from "../../settings.ts";
import { createTakeBars } from "../../takeBars.ts";
import { arrive, growFrom, keepBeat, leave, living, openBeat, putBackBeat, startRound } from "./living/state.ts";
import { readOldBeat } from "./oldSet.ts";
import { barsOf, type DrumPattern } from "./pattern.ts";

/** Line 1 plays middle C on channel 1, line 2 on channel 2, and so on. */
export const OWN_CHANNELS = -1;
const MIDDLE_C = 60;

export type DrumsState = {
  muted: boolean[];
  /** 1-16. */
  channel: number;
  /** The note line 1 plays, or `OWN_CHANNELS`. */
  firstNote: number;
};
const mutesIn = (own: Settings) => {
  const mutes = own.drumMutes ?? (own.beat ? [] : readOldBeat(own)?.muted);
  return LIVING_LINES.map((_, line) => mutes?.[line] ?? false);
};
export const drums = createValue<DrumsState>({
  muted: mutesIn(saved),
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
});
export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
export const setMuted = (line: number, isMuted: boolean) =>
  changeDrums({ muted: drums.get().muted.map((each, i) => (i === line ? isMuted : each)) });
drums.onChange(({ muted, channel, firstNote }) => {
  save("drumMutes", muted);
  save("channel", String(channel));
  save("notes", String(firstNote));
});

/** Plays a written pattern as it is written, until something is changed. Record then takes the whole of it. */
export function openPattern(pattern: DrumPattern) {
  const bars = barsOf(pattern);
  openBeat(bars, Math.min(STEPS, ...pattern.map(({ velocities }) => velocities.length)));
  changeDrums({ muted: LIVING_LINES.map(() => false) });
  takeBars.fit(bars.length * STEPS);
}
export function keepDrums() {
  keepBeat();
  changeDrums({});
  takeBars.set(takeBars.get());
}
export function putBackDrums() {
  putBackBeat();
  changeDrums({ muted: mutesIn(latest()) });
  takeBars.set(takeBars.read(latest()));
}

/** What a line plays. */
export const noteOf = (line: number) => {
  const { channel, firstNote } = drums.get();
  return firstNote === OWN_CHANNELS ? { channel: line + 1, note: MIDDLE_C } : { channel, note: firstNote + line };
};

/** Every hit of a bar of the round, one line above the other, for the map. */
export function drumMarks(bar: number) {
  const { beat, first } = living.get();
  const { muted } = drums.get();
  return livingBar(beat, first + bar).flatMap((line, i) =>
    line.flatMap((hit, step) =>
      hit && !muted[i]
        ? [{ step: step + hit.late, height: 1 - i / (LIVING_LINES.length - 1), level: hit.velocity / 127 }]
        : [],
    ),
  );
}
export const keepBar = growFrom;

/** Plays one step of every line, late and with rolls as the bar says. */
function playStep(bar: LivingBar, step: number, { time, stepMs }: StepTime, notes: Notes) {
  const { muted } = drums.get();
  bar.forEach((line, i) => {
    const hit = line[step];
    if (!hit || muted[i]) return;
    for (const { at, velocity } of rollHits(hit))
      notes.hit({ ...noteOf(i), velocity, time: time + (hit.late + at) * stepMs }, stepMs / (hit.roll ? 5 : 2));
  });
}
export const takeBars = createTakeBars("drumsTakeBars");
const lengthOfTake = () => takeLength(takeBars.get() * STEPS);
/** Plays this round once for the box to record, the same every time. */
export const drumsTake = createTake(transport, {
  length: lengthOfTake,
  begin: () => {
    drumsPlayer.stop();
    startRound();
    const { beat, first } = living.get();
    return inTake(
      (step, at, notes) => playStep(livingBar(beat, first + Math.floor(step / STEPS)), step % STEPS, at, notes),
      lengthOfTake(),
    );
  },
});
const play: Play = (step, at, notes) => {
  const bar = arrive(step);
  playStep(livingBar(living.get().beat, bar), step % STEPS, at, notes);
};
export const drumsPlayer = transport.add(inHold(play));
drumsPlayer.onChange(() => {
  if (drumsPlayer.on) drumsTake.cancel();
  else leave();
});
