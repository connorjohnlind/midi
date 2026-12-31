import { LIVING_LINES, type LivingHit, STEPS, type Why } from "@connorjohnlind/midi";
import { Lane } from "../../../components.tsx";
import { setMuted } from "../drums.ts";
import { tapLiving } from "./state.ts";

export const WHYS: Record<Why, { label: string; words: string }> = {
  home: { label: "Start", words: "from the start" },
  changed: { label: "Changed", words: "changed" },
  line: { label: "Reacts", words: "reacts to another line" },
  echo: { label: "Echo", words: "echo" },
  cut: { label: "Cut", words: "cut" },
  tap: { label: "By hand", words: "by hand" },
};

type LivingLineProps = {
  index: number;
  isMuted: boolean;
  hits: (LivingHit | null)[];
  taps: (number | null)[];
  /** The step of its loop that the bar starts on, and how long the loop is. */
  place: number;
  length: number;
  current: number | null;
};
/** One line of the bar that plays. The color says why a hit is there, and its height how loud it is. */
export const LivingLine = ({ index, isMuted, hits, taps, place, length, current }: LivingLineProps) => {
  const name = LIVING_LINES[index];
  return (
    <Lane
      name={name}
      text={isMuted ? "muted" : length < STEPS ? `every ${length} steps` : ""}
      onChoose={() => setMuted(index, !isMuted)}
    >
      <div className={isMuted ? "living-line muted" : "living-line"} role="group" aria-label={`Steps of ${name}`}>
        {hits.map((hit, step) => (
          <button
            key={step}
            type="button"
            className={`${step === current ? "now" : ""}${length < STEPS && (place + step) % length === 0 ? " again" : ""}`}
            aria-pressed={hit !== null}
            aria-label={`${name}, step ${step + 1}, ${hit ? WHYS[hit.why].words : "silent"}`}
            onClick={() => tapLiving(index, step)}
          >
            <span>
              {hit && <i className={hit.why} style={{ height: `${28 + (hit.velocity / 127) * 72}%` }} />}
              {hit?.roll && <small>{hit.roll.hits}</small>}
              {taps[step] !== null && <b />}
            </span>
          </button>
        ))}
      </div>
    </Lane>
  );
};
