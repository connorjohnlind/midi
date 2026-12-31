/** A drum pattern with every hit written out, as a link brings it. */

/** One drum. `velocities` has one for each step, and 0 is a rest. */
export type PatternRow = { name: string; velocities: number[]; muted: boolean };
export type DrumPattern = PatternRow[];

/** Drum codes, and the pad, from 0, each plays until you change it. */
const DRUMS: Record<string, { label: string; pad: number }> = {
  BD: { label: "Kick", pad: 8 },
  BD2: { label: "Kick 2", pad: 9 },
  SD: { label: "Snare", pad: 10 },
  SN: { label: "Snare", pad: 10 },
  SD2: { label: "Snare 2", pad: 0 },
  CP: { label: "Clap", pad: 11 },
  RS: { label: "Rim", pad: 1 },
  CL: { label: "Claves", pad: 1 },
  CH: { label: "Closed hat", pad: 12 },
  CH2: { label: "Closed hat 2", pad: 13 },
  OH: { label: "Open hat", pad: 14 },
  CY: { label: "Cymbal", pad: 15 },
  RD: { label: "Ride", pad: 7 },
  LT: { label: "Low tom", pad: 2 },
  MT: { label: "Mid tom", pad: 3 },
  HT: { label: "High tom", pad: 4 },
  LC: { label: "Low conga", pad: 2 },
  MC: { label: "Mid conga", pad: 3 },
  HC: { label: "High conga", pad: 4 },
  CB: { label: "Cowbell", pad: 5 },
  AGO: { label: "Agogo", pad: 5 },
  SH: { label: "Shaker", pad: 6 },
  MA: { label: "Maracas", pad: 6 },
  TB: { label: "Tambourine", pad: 6 },
  CA: { label: "Cabasa", pad: 6 },
};

/** A numbered drum, such as CP2, is a second copy of the plain one. */
export function drumFor(name: string): { label: string; pad: number } {
  const known = Object.hasOwn(DRUMS, name) ? DRUMS[name] : null;
  if (known) return known;
  const plain = name.replace(/\d$/, "");
  if (plain === name || !Object.hasOwn(DRUMS, plain)) return { label: name, pad: 0 };
  return { label: `${DRUMS[plain].label} ${name.slice(-1)}`, pad: DRUMS[plain].pad };
}

const KICK = 0;
const BACKBEAT = 1;
const HATS = 2;
const OTHERS = 3;
/** Which of the four kinds of generated line suits a drum. Lines without a name take turns. */
export function roleFor(name: string | null, index: number): number {
  if (name === null) return index % 4;
  if (/^BD/.test(name)) return KICK;
  if (/^(SD|SN|CP|RS)/.test(name)) return BACKBEAT;
  return /^(CH|OH|RD|SH|MA|TB|CA)\d?$/.test(name) ? HATS : OTHERS;
}
