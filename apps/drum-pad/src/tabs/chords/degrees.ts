import { type Built, identify, shellOf } from "@connorjohnlind/midi";
import { buildDegreeByPitchClass } from "@connorjohnlind/ui";

/** The names of a chord's notes as `Piano` writes them, counted from its root. A color keeps the name it has in the chord's. */
export function degreesOf(notes: number[], built?: Built) {
  const { root, type } = identify(notes, built);
  const tones = type?.tones ?? notes.map((note) => (note - root + 120) % 12);
  const { third, fifth } = shellOf(tones);
  const has = (...some: number[]) => tones.some((tone) => some.includes(tone));
  const names = buildDegreeByPitchClass(root % 12, has(10, 11), third === "minor", has(3, 4));
  const rename = (tone: number, name: string) => (names[(root + tone) % 12] = name);
  if (third === "major") rename(3, "♯9");
  if (fifth !== 6) rename(6, "♯11");
  if (fifth !== 8 && has(10, 11)) rename(8, "♭13");
  return names;
}
