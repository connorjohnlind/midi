import { LIVING_LINES, type LivingHit, type Why } from "@connorjohnlind/midi";
import { Lane } from "../../../components.tsx";
import { setMuted } from "../actions.ts";
import type { DrumPart } from "../saved.ts";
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
  part: DrumPart;
  hits: (LivingHit | null)[];
  taps: (number | null)[];
  current: number | null;
};
/** One line of the bar that plays. The color says why a hit is there, and its height how loud it is. */
export const LivingLine = ({ index, part, hits, taps, current }: LivingLineProps) => {
  const name = LIVING_LINES[index];
  return (
    <Lane name={name} text={part.muted ? "muted" : ""} onChoose={() => setMuted(index, !part.muted)}>
      <div className={part.muted ? "living-line muted" : "living-line"} role="group" aria-label={`Steps of ${name}`}>
        {hits.map((hit, step) => (
          <button
            key={step}
            type="button"
            className={step === current ? "now" : ""}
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
