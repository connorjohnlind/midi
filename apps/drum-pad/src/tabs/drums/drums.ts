import { buildLanes, createValue, LANE_COUNT, MACROS, type Macros, type Play, velocityAt } from "@connorjohnlind/midi";
import { swing, transport } from "../../services.ts";
import { type DrumVoice, latest, save, saved, type Settings } from "../../settings.ts";
import { drumFor, type DrumPattern, rowVelocityAt } from "./pattern.ts";

const FIRST_SEED = 7;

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
  /** The note pad 1 plays. */
  firstNote: number;
};

const starts = Object.fromEntries(MACROS.map(({ id, start }) => [id, start])) as Macros;
const patternIn = ({ seed, macros, pattern }: Settings) => ({
  seed: seed ?? FIRST_SEED,
  macros: { ...starts, ...macros },
  pattern: pattern ?? null,
});
export const savedDrums = () => patternIn(latest());
export const drums = createValue<DrumsState>({
  ...patternIn(saved),
  pads: saved.drumPads ?? {},
  voices: Array.from({ length: LANE_COUNT }, (_, i) => ({ pad: i, muted: false, ...saved.voices?.[i] })),
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
});

export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
/** Plays a written pattern as it is written, until a knob is turned. */
export const openPattern = (pattern: DrumPattern) => changeDrums({ pattern, macros: starts });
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
  return { channel, note: firstNote + pad };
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
export const drumsPlayer = transport.add(play);
