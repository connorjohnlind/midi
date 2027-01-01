import { type Built, identify } from "@connorjohnlind/midi";
import { buildDegreeByPitchClass } from "@connorjohnlind/ui";

/** The names of a chord's notes as `Piano` writes them, counted from its root. */
export function degreesOf(notes: number[], built?: Built) {
  const { root } = identify(notes, built);
  const has = (...steps: number[]) => notes.some((note) => steps.includes((note - root + 120) % 12));
  return buildDegreeByPitchClass(root % 12, has(10, 11), has(3) && !has(4), has(3, 4));
}
