import { LIVING_LINES, STEPS } from "@connorjohnlind/midi";

/** A drum pattern with every hit written out, as a link brings it. */

/** One drum. `velocities` has one for each step, and 0 is a rest. */
export type PatternRow = { name: string; velocities: number[]; muted: boolean };
export type DrumPattern = PatternRow[];

/** Which line of the beat each drum plays on, by the start of its code. */
const LINES: [codes: RegExp, line: number][] = [
  [/^BD/, 0],
  [/^(SD|SN|CP|RS)/, 1],
  [/^(CH|SH|MA|TB|CA)/, 2],
  [/^(OH|CY|RD)/, 3],
  [/^(LT|MT|HT|LC|MC|HC)/, 4],
];
const OTHERS = 5;
export const lineFor = (name: string) => LINES.find(([codes]) => codes.test(name))?.[1] ?? OTHERS;

/** The pattern on the six lines, one bar after another. Drums that share a line keep the louder hit. */
export function barsOf(pattern: DrumPattern): number[][][] {
  const length = Math.max(...pattern.map(({ velocities }) => velocities.length));
  return Array.from({ length: Math.ceil(length / STEPS) }, (_, bar) =>
    LIVING_LINES.map((_, line) => {
      const rows = pattern.filter(({ name, muted }) => !muted && lineFor(name) === line);
      return Array.from({ length: STEPS }, (_, step) =>
        Math.max(0, ...rows.map(({ velocities }) => velocities[(bar * STEPS + step) % velocities.length])),
      );
    }),
  );
}
