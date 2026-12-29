import {
  buildLanes,
  createValue,
  createTake,
  LANE_COUNT,
  MACROS,
  type Macros,
  type Play,
  STEPS,
  velocityAt,
} from "@connorjohnlind/midi";
import { swing, transport } from "../../services.ts";
import { type DrumVoice, latest, save, saved, type Settings } from "../../settings.ts";
import { createTakeBars } from "../../takeBars.ts";
import { drumFor, type DrumPattern, rowVelocityAt } from "./pattern.ts";

const FIRST_SEED = 7;
/** Pad 1 plays middle C on channel 1, pad 2 on channel 2, and so on. */
export const OWN_CHANNELS = -1;
const MIDDLE_C = 60;

type DrumsState = {
  seed: number;
  macros: Macros;
  voices: DrumVoice[];
  /** Plays instead of the generated lines, or null. */
  pattern: DrumPattern | null;
  /** Pads chosen for the drums of written patterns. */
  pads: Record<string, number>;
  /** 1-16. */
  channel: number;
  /** The note pad 1 plays, or `OWN_CHANNELS`. */
  firstNote: number;
};

const starts = Object.fromEntries(MACROS.map(({ id, start }) => [id, start])) as Macros;
const patternIn = ({ seed, macros, pattern }: Settings) => ({
  seed: seed ?? FIRST_SEED,
  macros: { ...starts, ...macros },
  pattern: pattern ?? null,
});
export const drums = createValue<DrumsState>({
  ...patternIn(saved),
  pads: saved.drumPads ?? {},
  voices: Array.from({ length: LANE_COUNT }, (_, i) => ({ pad: i, muted: false, ...saved.voices?.[i] })),
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
});

export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
/** Plays a written pattern as it is written, until a knob is turned. Record then takes the whole of it. */
export function openPattern(pattern: DrumPattern) {
  changeDrums({ pattern, macros: starts });
  takeBars.fit(Math.max(...pattern.map(({ velocities }) => velocities.length)));
}
export function keepDrums() {
  changeDrums({});
  takeBars.set(takeBars.get());
}

export function putBackDrums() {
  changeDrums(patternIn(latest()));
  takeBars.set(takeBars.read(latest()));
}

export const padOf = (name: string) => drums.get().pads[name] ?? drumFor(name).pad;

drums.onChange(({ seed, macros, voices, pattern, pads, channel, firstNote }) => {
  save("seed", seed);
  save("macros", macros);
  save("voices", voices);
  save("pattern", pattern);
  save("drumPads", pads);
  save("channel", String(channel));
  save("notes", String(firstNote));
});

/** What a pad, counted from 0, plays. */
export const noteOf = (pad: number) => {
  const { channel, firstNote } = drums.get();
  return firstNote === OWN_CHANNELS ? { channel: pad + 1, note: MIDDLE_C } : { channel, note: firstNote + pad };
};

const play: Play = (step, { time, stepMs }, notes) => {
  const { seed, voices, pattern } = drums.get();
  if (pattern) {
    pattern.forEach((row, i) => {
      const velocity = row.muted ? 0 : rowVelocityAt(row, i, step, drums.get().macros);
      if (velocity) notes.hit({ ...noteOf(padOf(row.name)), velocity, time }, stepMs / 2);
    });
    return;
  }
  const macros = { ...drums.get().macros, swing: swing.get() };
  const lanes = buildLanes(seed, macros);
  lanes.forEach((_, i) => {
    const { pad, muted } = voices[i];
    const velocity = muted ? 0 : velocityAt(lanes, i, step, seed, macros);
    if (velocity) notes.hit({ ...noteOf(pad), velocity, time }, stepMs / 2);
  });
};
export const takeBars = createTakeBars("drumsTakeBars");
/** Plays the lines once for the box to record, just as they would play at that place in the song. */
export const drumsTake = createTake(transport, {
  length: () => takeBars.get() * STEPS,
  begin: () => {
    drumsPlayer.stop();
    return play;
  },
});
export const drumsPlayer = transport.add(play);
drumsPlayer.onChange(() => drumsPlayer.on && drumsTake.cancel());
