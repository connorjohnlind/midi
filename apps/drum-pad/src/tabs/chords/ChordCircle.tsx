import { type Key, nameOf, scaleOf } from "@connorjohnlind/midi";

const SIZE = 320;
const MIDDLE = SIZE / 2;
/** Where the rings begin and end: major outside, minor inside. */
const RINGS = { major: [112, 158], minor: [68, 110] };
const FIFTH = 7;
const NAMES = {
  major: ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"],
  minor: ["Cm", "C♯m", "Dm", "E♭m", "Em", "Fm", "F♯m", "Gm", "G♯m", "Am", "B♭m", "Bm"],
};
const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];

type Place = { root: number; minor: boolean };

const at = (angle: number, radius: number) =>
  `${(MIDDLE + Math.sin(angle) * radius).toFixed(2)} ${(MIDDLE - Math.cos(angle) * radius).toFixed(2)}`;
/** How far round a chord is. A minor chord shares the place of its relative major. */
const angleOf = ({ root, minor }: Place) => ((((root + (minor ? 3 : 0)) * FIFTH) % 12) / 12) * Math.PI * 2;
const HALF = Math.PI / 12;
/** The gap between two chords, the same at every radius. */
const GAP = 1;

function wedge(angle: number, [inner, outer]: number[]) {
  const edge = (radius: number) => HALF - GAP / radius;
  const [i, o] = [edge(inner), edge(outer)];
  return (
    `M${at(angle - i, inner)}L${at(angle - o, outer)}A${outer} ${outer} 0 0 1 ${at(angle + o, outer)}` +
    `L${at(angle + i, inner)}A${inner} ${inner} 0 0 0 ${at(angle - i, inner)}Z`
  );
}

/** Whether the notes of a major or minor chord are all in a scale. */
export const isInKey = (root: number, minor: boolean, scale: number[]) =>
  [0, minor ? 3 : 4, 7].every((step) => scale.includes((root + step) % 12));

type ChordCircleProps = {
  /** Where each chord of the loop is. */
  chords: Place[];
  selected: number;
  musicKey: Key;
  /** The notes a chord would have in place of the selected one, or null when a pinned note rules it out. */
  notesFor: (root: number, minor: boolean) => number[] | null;
  onChoose: (notes: number[]) => void;
};

/**
 * Every major and minor chord on the circle of fifths. The brighter ones are in the key, numbers show
 * where the loop goes, and the arrow is the move to the selected chord.
 */
export const ChordCircle = ({ chords, selected, musicKey, notesFor, onChoose }: ChordCircleProps) => {
  const scale = scaleOf(musicKey);
  const now = chords[selected];
  const before = chords[(selected - 1 + chords.length) % chords.length];
  const [from, to] = [angleOf(before), angleOf(now)];
  const isAt = (place: Place, root: number, minor: boolean) => place.root === root && place.minor === minor;
  return (
    <svg className="circle" viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-label="Chords on the circle of fifths">
      {[false, true].flatMap((minor) =>
        Array.from({ length: 12 }, (_, root) => {
          const place = { root, minor };
          const angle = angleOf(place);
          const ring = RINGS[minor ? "minor" : "major"];
          const [x, y] = at(angle, (ring[0] + ring[1]) / 2)
            .split(" ")
            .map(Number);
          const notes = notesFor(root, minor);
          const isNow = isAt(now, root, minor);
          const inKey = isInKey(root, minor, scale);
          const numeral = NUMERALS[scale.indexOf(root)];
          const places = chords.flatMap((each, i) => (isAt(each, root, minor) ? [i + 1] : []));
          const choose = () => notes && !isNow && onChoose(notes);
          return (
            <g
              key={`${root}${minor}`}
              className={`${isNow ? "now" : ""}${inKey ? " in" : ""}${notes ? "" : " off"}`}
              role="button"
              tabIndex={0}
              aria-pressed={isNow}
              aria-disabled={!notes}
              aria-label={`${NAMES[minor ? "minor" : "major"][root]}${notes ? `, as ${nameOf(notes)}` : ""}${places.length ? `, chord ${places.join(" and ")} of the loop` : ""}`}
              onClick={choose}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                choose();
              }}
            >
              <path d={wedge(angle, ring)} />
              <text x={x} y={y} className={minor ? "small" : ""}>
                {NAMES[minor ? "minor" : "major"][root]}
              </text>
              {inKey && (
                <text x={x} y={y + 14} className="numeral">
                  {minor ? numeral.toLowerCase() : numeral}
                </text>
              )}
              {places.length > 0 && (
                <text x={x} y={y - 14} className="places">
                  {places.join(" ")}
                </text>
              )}
            </g>
          );
        }),
      )}
      {chords.map((place, i) => {
        const [x, y] = at(angleOf(place), 56).split(" ");
        return <circle key={i} className={i === selected ? "dot now" : "dot"} cx={x} cy={y} r={3} />;
      })}
      {from !== to && <Arrow from={from} to={to} />}
    </svg>
  );
};

/** From dot to dot, bent toward the middle. */
const Arrow = ({ from, to }: { from: number; to: number }) => {
  const [x1, y1] = at(from, 50).split(" ").map(Number);
  const [x2, y2] = at(to, 50).split(" ").map(Number);
  // A short move bends less, so it doesn't loop.
  const pull = 1 - 0.8 * (Math.hypot(x2 - x1, y2 - y1) / 100);
  const [cx, cy] = [MIDDLE + ((x1 + x2) / 2 - MIDDLE) * pull, MIDDLE + ((y1 + y2) / 2 - MIDDLE) * pull];
  const lead = Math.atan2(y2 - cy, x2 - cx);
  const barb = (turn: number) => `${x2 - Math.cos(lead + turn) * 7} ${y2 - Math.sin(lead + turn) * 7}`;
  return <path className="arrow" d={`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}M${barb(0.6)}L${x2} ${y2}L${barb(-0.6)}`} />;
};
