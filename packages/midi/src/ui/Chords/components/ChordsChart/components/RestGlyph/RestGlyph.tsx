import type { RestKind } from "../../utils/restDurations.ts";

type RestGlyphProps = {
  kind: RestKind;
  dotted?: boolean;
};

// SVG viewBox: 0 0 14 20. Staff mid-line sits at y=10.
// All paths use fill="currentColor"; parent drives active color.

const glyphPaths: Record<RestKind, JSX.Element> = {
  whole: <rect x="1" y="10" width="10" height="4" rx="0.5" fill="currentColor" />,
  half: <rect x="1" y="6" width="10" height="4" rx="0.5" fill="currentColor" />,
  quarter: (
    <path
      d="M7 2 L5 5.5 L8 7.5 L4.5 11 L7.5 13 L5 17"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  eighth: (
    <>
      <line x1="4.5" y1="17" x2="4.5" y2="4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="4.5" cy="17" r="2" fill="currentColor" />
      <path d="M4.5 4 C8 5.5 9 8 6.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </>
  ),
  sixteenth: (
    <>
      <line x1="4.5" y1="17" x2="4.5" y2="3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="4.5" cy="17" r="2" fill="currentColor" />
      <path d="M4.5 3 C8 4.5 9 7 6.5 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M4.5 8 C8 9.5 9 12 6.5 14.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </>
  ),
};

const dotPath = <circle cx="12.5" cy="9" r="1.4" fill="currentColor" />;

export const RestGlyph = ({ kind, dotted = false }: RestGlyphProps) => {
  const viewWidth = dotted ? 15 : 12;

  return (
    <svg viewBox={`0 0 ${viewWidth} 20`} height="1em" width={`${viewWidth / 20}em`} aria-hidden="true">
      {glyphPaths[kind]}
      {dotted && dotPath}
    </svg>
  );
};

RestGlyph.displayName = "RestGlyph";
