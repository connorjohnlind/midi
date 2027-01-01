import type { KitSound } from "../../sound/sound.ts";

/** One drum of a pattern with every hit written out, as a link brings it. `velocities` has one for each step, and 0 is a rest. */
export type PatternRow = { name: string; velocities: number[]; muted: boolean };
export type DrumPattern = PatternRow[];

/** Drum codes, the pad, from 0, each plays until you change it, and the page's own sound that is closest. */
const DRUMS: Record<string, { label: string; pad: number; sound: KitSound }> = {
  BD: { label: "Kick", pad: 8, sound: "BD" },
  BD2: { label: "Kick 2", pad: 9, sound: "BD" },
  SD: { label: "Snare", pad: 10, sound: "SD" },
  SN: { label: "Snare", pad: 10, sound: "SD" },
  SD2: { label: "Snare 2", pad: 0, sound: "SD" },
  CP: { label: "Clap", pad: 11, sound: "CP" },
  RS: { label: "Rim", pad: 1, sound: "RS" },
  CL: { label: "Claves", pad: 1, sound: "CL" },
  CH: { label: "Closed hat", pad: 12, sound: "CH" },
  CH2: { label: "Closed hat 2", pad: 13, sound: "CH" },
  OH: { label: "Open hat", pad: 14, sound: "OH" },
  CY: { label: "Cymbal", pad: 15, sound: "CY" },
  RD: { label: "Ride", pad: 7, sound: "CY" },
  LT: { label: "Low tom", pad: 2, sound: "LT" },
  MT: { label: "Mid tom", pad: 3, sound: "MT" },
  HT: { label: "High tom", pad: 4, sound: "HT" },
  LC: { label: "Low conga", pad: 2, sound: "LC" },
  MC: { label: "Mid conga", pad: 3, sound: "MC" },
  HC: { label: "High conga", pad: 4, sound: "HC" },
  CB: { label: "Cowbell", pad: 5, sound: "CB" },
  AGO: { label: "Agogo", pad: 5, sound: "CB" },
  SH: { label: "Shaker", pad: 6, sound: "MA" },
  MA: { label: "Maracas", pad: 6, sound: "MA" },
  TB: { label: "Tambourine", pad: 6, sound: "MA" },
  CA: { label: "Cabasa", pad: 6, sound: "MA" },
};

/** A numbered drum, such as CP2, is a second copy of the plain one. */
export function drumFor(name: string): { label: string; pad: number } {
  const known = Object.hasOwn(DRUMS, name) ? DRUMS[name] : null;
  if (known) return known;
  const plain = name.replace(/\d$/, "");
  if (plain === name || !Object.hasOwn(DRUMS, plain)) return { label: name, pad: 0 };
  return { label: `${DRUMS[plain].label} ${name.slice(-1)}`, pad: DRUMS[plain].pad };
}

/** The page's own sound for a drum of this label, or null for one it doesn't know. */
export function soundFor(label: string): KitSound | null {
  const known = (name: string) => Object.values(DRUMS).find((drum) => drum.label === name)?.sound;
  return known(label) ?? known(label.replace(/ \d$/, "")) ?? null;
}
