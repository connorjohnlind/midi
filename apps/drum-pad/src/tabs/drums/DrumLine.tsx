import { livingBar, type LivingHit, placeInLoop, STEPS, type Why } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { labelOf } from "./drums.ts";
import { barNow, choose, kit, tap } from "./state.ts";

export const WHYS: Record<Why, { label: string; words: string }> = {
  home: { label: "Pattern", words: "from the pattern" },
  changed: { label: "Changed", words: "changed" },
  line: { label: "Reacts", words: "reacts to another line" },
  echo: { label: "Echo", words: "echo" },
  cut: { label: "Cut", words: "cut" },
  tap: { label: "By hand", words: "by hand" },
};
const MOST_ROWS = 4;

/**
 * One line as it plays, 16 steps to a row. A line longer than a bar shows all its bars. The color says why a hit is
 * there, and its height how loud it is.
 */
export const DrumLine = ({ index, current }: { index: number; current: number | null }) => {
  const now = useValue(kit);
  const { beat, parts, chosen } = now;
  const { muted } = parts[index];
  const length = beat.lengths[index];
  const name = labelOf(parts[index]);
  const bar = barNow(now);
  const rows = Math.min(MOST_ROWS, Math.ceil(length / STEPS));
  // The row of its loop that plays now keeps its place among the others.
  const from = Math.max(0, bar - Math.floor(placeInLoop(beat, index, bar, 0) / STEPS));
  return (
    <Lane
      name={name}
      text={muted ? "muted" : length === STEPS ? "" : `${length} steps`}
      isChosen={index === chosen}
      onChoose={() => choose(index)}
    >
      <div className={muted ? "drum-line muted" : "drum-line"} role="group" aria-label={`Steps of ${name}`}>
        {Array.from({ length: rows }, (_, row) =>
          livingBar(beat, from + row)[index].map((hit, step) => (
            <Square
              key={`${row} ${step}`}
              hit={hit}
              place={placeInLoop(beat, index, from + row, step)}
              label={`${name}, step ${row * STEPS + step + 1}`}
              isNow={step === current && from + row === bar}
              startsOver={length % STEPS !== 0}
              hasDot={beat.taps[index][placeInLoop(beat, index, from + row, step)] !== undefined}
              onTap={() => tap(index, from + row, step)}
            />
          )),
        )}
      </div>
    </Lane>
  );
};

type SquareProps = {
  hit: LivingHit | null;
  place: number;
  label: string;
  isNow: boolean;
  startsOver: boolean;
  hasDot: boolean;
  onTap: () => void;
};
const Square = ({ hit, place, label, isNow, startsOver, hasDot, onTap }: SquareProps) => (
  <button
    type="button"
    className={`${isNow ? "now" : ""}${startsOver && !place ? " again" : ""}`}
    aria-pressed={hit !== null}
    aria-label={`${label}, ${hit ? WHYS[hit.why].words : "silent"}`}
    onClick={onTap}
  >
    <span>
      {hit && <i className={hit.why} style={{ height: `${28 + (hit.velocity / 127) * 72}%` }} />}
      {hit?.roll && <small>{hit.roll.hits}</small>}
      {hasDot && <b />}
    </span>
  </button>
);
