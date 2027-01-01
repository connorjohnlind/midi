import { scaleOf } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useRef } from "react";
import { useWidth } from "./hooks.ts";
import { KEY_COUNT, middleOf } from "./keyLayout.ts";
import { harmony } from "./services.ts";

/** The keyboard's border. */
const EDGE = 1;
const HEIGHT = 24;
const DOT_Y = 19;
const DOT = 2.5;
/** Between a dot and its arrow. */
const GAP = 1.5;

type KeyDotsProps = {
  low: number;
  /** The notes to put a dot over, from 0, C, to 11. Without them, those of the project's key. */
  scale?: number[];
  /** The notes the piano shows. One outside the key gets a ring. */
  notes?: number[];
  /** Where each voice was and where it is. */
  moves?: number[][];
};

/** A dot over every note of a scale, and an arrow from dot to dot for each voice that moves. */
export const KeyDots = ({ low, scale: own, notes = [], moves = [] }: KeyDotsProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(svg);
  const key = useValue(harmony.key);
  const scale = own ?? scaleOf(key);
  const isIn = (note: number) => scale.includes(note % 12);
  const isShown = (note: number) => note >= low && note < low + KEY_COUNT;
  /** Over a note's key, or the edge the note is past. */
  const xOf = (note: number) =>
    isShown(note) ? EDGE + middleOf(low, note) * (width - 2 * EDGE) : note < low ? 0 : width;
  const moving = moves.filter(([from, to]) => xOf(from) !== xOf(to));
  const used = new Set([...notes, ...moving.flat()]);
  return (
    <svg ref={svg} className="key-dots" viewBox={`0 0 ${width} ${HEIGHT}`} height={HEIGHT} aria-hidden="true">
      {Array.from({ length: KEY_COUNT }, (_, i) => low + i)
        .filter((note) => isIn(note) || used.has(note))
        .map((note) => (
          <circle key={note} className={isIn(note) ? "in" : "out"} cx={xOf(note)} cy={DOT_Y} r={DOT} />
        ))}
      {moving.map(([before, note], i) => {
        const [from, to] = [xOf(before), xOf(note)];
        const end = DOT_Y - DOT - GAP;
        const top = end - Math.min(end + 4, 14 + Math.abs(to - from) * 0.16);
        const head = isShown(note) ? `M${to - 3} ${end - 4}l3 4 3-4` : "";
        return <path key={i} d={`M${from} ${end}C${from} ${top} ${to} ${top} ${to} ${end}${head}`} />;
      })}
    </svg>
  );
};
