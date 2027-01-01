import { type Line, STEPS } from "@connorjohnlind/midi";
import { useMemo } from "react";
import { melodics } from "./melodics.ts";

const BARS = { short: 2, long: 8 };
const HEIGHT = 24;
const NOTE = 3.4;
/** Half steps the drawing covers at least, so a small move looks small. */
const LEAST_SPAN = 7;

type PreviewProps = { lines: Line[]; before: Line[] };

/** Every line an idea writes, drawn small. What differs from before is in the accent color. */
export const Preview = ({ lines, before }: PreviewProps) => {
  const { notes, bars } = useMemo(() => {
    const read = (all: Line[], id: number) =>
      Array.from({ length: BARS.long }, (_, bar) => melodics.barOf(id, bar, all)).flat();
    const all = lines.flatMap((line, id) => {
      if (line === before[id] || line.muted) return [];
      const old = new Map(before[id].muted ? [] : read(before, id).map((sound) => [sound.step, sound]));
      return read(lines, id).map((sound) => {
        const was = old.get(sound.step);
        const isNew = was?.note !== sound.note || was.length !== sound.length || was.accent !== sound.accent;
        return { ...sound, id, isNew };
      });
    });
    // What only changes later is drawn longer, up to where it does.
    const isSoon = all.some(({ step, isNew }) => isNew && step < BARS.short * STEPS);
    const bars = isSoon ? BARS.short : BARS.long;
    return { bars, notes: all.filter(({ step }) => step < bars * STEPS) };
  }, [lines, before]);
  const pitches = notes.map(({ note }) => note);
  const low = Math.min(...pitches);
  const span = Math.max(LEAST_SPAN, Math.max(...pitches) - low);
  return (
    <svg viewBox={`0 0 ${bars * STEPS} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {notes.map(({ id, step, note, length, isNew }) => (
        <rect
          key={`${id} ${step}`}
          className={isNew ? "new" : ""}
          x={step + 0.1}
          y={(1 - (note - low) / span) * (HEIGHT - NOTE)}
          width={Math.max(0.6, Math.min(length, bars * STEPS - step) - 0.2)}
          height={NOTE}
        />
      ))}
    </svg>
  );
};
