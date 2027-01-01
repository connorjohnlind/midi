const PARTS = /^([A-G][♭♯b#]{0,2}(?:m(?!aj))?)(\S*)$/;

/** A chord's name on the two lines of a `ChordCell`: its root with a minor's m, and the rest. Notes with no name are "…". */
export function splitChordName(chord: string): { name: string; detail: string } {
  const [, name = "…", rest = ""] = chord.match(PARTS) ?? [];
  return { name, detail: rest.replace(/[()]/g, "") };
}
