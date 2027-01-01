import type { MidiChordSegment } from "../../../../types.ts";

const PARTS = /^([♭♯b#]*[IViv]+[°ø+]?)(.*)$/;

/** A numeral on the two lines of a `ChordCell`: V and 7/vi for V7/vi. What follows in parentheses is where it is borrowed from, or an added note. */
export const splitNumeral = ({ numeral, numeralSubscript }: MidiChordSegment) => {
  const [, name, detail] = numeral.match(PARTS) ?? ["", numeral, ""];
  return { name, detail: [detail, numeralSubscript && `(${numeralSubscript})`].filter(Boolean).join(" ") };
};
