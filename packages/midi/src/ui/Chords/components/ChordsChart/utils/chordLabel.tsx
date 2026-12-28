import type { CSSProperties } from "react";
import type { MidiChordControls } from "../../../../types.ts";

// Splits a roman numeral (e.g. "I9", "ii7", "Isus4", "V7/vi") into its base, a
// quality part rendered as a superscript (stacked-extension number or sus), and
// any "/target" suffix for secondary chords.
const splitNumeralQuality = (numeral: string): { base: string; quality: string; suffix: string } => {
  const match = numeral.match(/^(.*?)(sus\d+|maj\d+|\d+)?(\/.*)?$/);
  if (!match) return { base: numeral, quality: "", suffix: "" };
  return { base: match[1], quality: match[2] ?? "", suffix: match[3] ?? "" };
};

export const createChordLabel = (segment: MidiChordControls["segments"][number], subscriptStyle?: CSSProperties) => {
  const { base, quality, suffix } = splitNumeralQuality(segment.numeral);

  return (
    <>
      {base}
      {quality && <sub style={subscriptStyle}>{quality}</sub>}
      {suffix}
      {segment.numeralSubscript && <sub style={subscriptStyle}>{`(${segment.numeralSubscript})`}</sub>}
    </>
  );
};
