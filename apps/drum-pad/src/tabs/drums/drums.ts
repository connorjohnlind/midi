import {
  buildLanes,
  createValue,
  LANE_COUNT,
  MACROS,
  type Macros,
  type Play,
  velocityAt,
} from "@connorjohnlind/midi/engine";
import { swing, transport } from "../../services.ts";
import { type DrumVoice, save, saved } from "../../settings.ts";

const FIRST_SEED = 7;

type DrumsState = {
  seed: number;
  macros: Macros;
  voices: DrumVoice[];
  /** 1-16. */
  channel: number;
  /** The note pad 1 plays. */
  firstNote: number;
};

const starts = Object.fromEntries(MACROS.map(({ id, start }) => [id, start])) as Macros;
export const drums = createValue<DrumsState>({
  seed: saved.seed ?? FIRST_SEED,
  macros: { ...starts, ...saved.macros },
  voices: Array.from({ length: LANE_COUNT }, (_, i) => ({ pad: i, muted: false, ...saved.voices?.[i] })),
  channel: Number(saved.channel ?? 1),
  firstNote: Number(saved.notes ?? 0),
});

export const changeDrums = (part: Partial<DrumsState>) => drums.set({ ...drums.get(), ...part });
drums.onChange(({ seed, macros, voices, channel, firstNote }) => {
  save("seed", seed);
  save("macros", macros);
  save("voices", voices);
  save("channel", String(channel));
  save("notes", String(firstNote));
});

/** What a pad, counted from 0, plays. */
export const noteOf = (pad: number) => {
  const { channel, firstNote } = drums.get();
  return { channel, note: firstNote + pad };
};

const play: Play = (step, { time, stepMs }, notes) => {
  const { seed, voices } = drums.get();
  const macros = { ...drums.get().macros, swing: swing.get() };
  const lanes = buildLanes(seed, macros);
  lanes.forEach((_, i) => {
    const { pad, muted } = voices[i];
    const velocity = muted ? 0 : velocityAt(lanes, i, step, seed, macros);
    if (velocity) notes.hit({ ...noteOf(pad), velocity, time }, stepMs / 2);
  });
};
export const drumsPlayer = transport.add(play);
