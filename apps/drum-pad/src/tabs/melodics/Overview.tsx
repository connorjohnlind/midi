import { type LineId, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { barsInView, openBar, tools } from "./actions.ts";
import { melodics, soundsIn, startsIn } from "./melodics.ts";

const HEIGHT = 44;
/** Room for the numbers of the bars. */
const TOP = 15;
const BOTTOM = 4;

type OverviewProps = {
  id: LineId;
  /** The bar that is open under it. */
  bar: number;
  /** The step of the song playing now, or null. */
  step: number | null;
};

/** Every line over the bars around the one that is open, at any pitch. Tap a bar to stay on it, and again to follow the song. */
export const Overview = ({ id, bar, step }: OverviewProps) => {
  const { lines } = useValue(melodics.state);
  const { view } = useValue(tools);
  const count = barsInView();
  const first = bar - (bar % count);
  const bars = Array.from({ length: count }, (_, i) => first + i);
  const notes = lines.flatMap(({ muted }, line) =>
    muted && line !== id ? [] : bars.flatMap((each) => soundsIn(line, each).map((sound) => ({ ...sound, line }))),
  );
  const pitches = notes.map(({ note }) => note);
  const lowest = Math.min(...pitches);
  const range = Math.max(12, Math.max(...pitches) - lowest);
  const row = (HEIGHT - TOP - BOTTOM) / range;
  const y = (note: number) => HEIGHT - BOTTOM - (note - lowest) * row;
  return (
    <div className="overview">
      <span>{view === null ? "Follows" : "Stays"}</span>
      <div style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {bars.map((each, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Stay on bar ${i + 1}`}
            aria-pressed={view === i}
            className={each === bar ? "open" : ""}
            onClick={() => openBar(i)}
          >
            {i + 1}
          </button>
        ))}
        <svg viewBox={`0 0 ${count * STEPS} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {bars.flatMap((each, i) =>
            startsIn(lines[id].melody, each).map((at) => (
              <rect key={`${i} ${at}`} className="start" x={i * STEPS + at} width={0.25} height={HEIGHT} />
            )),
          )}
          {notes.map(({ line, step: at, note, length }) => (
            <rect
              key={`${line} ${at}`}
              className={line === id ? "own" : ""}
              x={at - first * STEPS}
              y={y(note) - 1.5}
              width={length - 0.15}
              height={3}
            />
          ))}
          {step !== null && <rect className="now" x={step - first * STEPS} width={0.4} height={HEIGHT} />}
        </svg>
      </div>
    </div>
  );
};
