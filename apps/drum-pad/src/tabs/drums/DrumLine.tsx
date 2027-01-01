import { livingBar, type LivingHit, STEPS, type Why } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { labelOf } from "./drums.ts";
import { barNow, choose, kit, passAt, tap } from "./state.ts";

export const WHYS: Record<Why, { label: string; words: string }> = {
  home: { label: "Pattern", words: "from the pattern" },
  changed: { label: "Changed", words: "changed" },
  line: { label: "Reacts", words: "reacts to another line" },
  echo: { label: "Echo", words: "echo" },
  cut: { label: "Cut", words: "cut" },
  tap: { label: "By hand", words: "by hand" },
};
/**
 * One line as it plays: as many squares as it has steps, 16 to a row, from where it starts over. The color says why a
 * hit is there, and its height how loud it is.
 */
export const DrumLine = ({ index, current }: { index: number; current: number | null }) => {
  const now = useValue(kit);
  const { beat, parts, chosen } = now;
  const { muted } = parts[index];
  const length = beat.lengths[index];
  const name = labelOf(parts[index]);
  const steps = passAt(now, index, current ?? 0);
  return (
    <Lane
      name={name}
      text={muted ? "muted" : length === STEPS ? "" : `${length} steps`}
      isChosen={index === chosen}
      onChoose={() => choose(index)}
    >
      <div className={muted ? "drum-line muted" : "drum-line"} role="group" aria-label={`Steps of ${name}`}>
        {steps.map(({ bar, step }, place) => (
          <Square
            key={place}
            hit={livingBar(beat, bar)[index][step]}
            label={`${name}, step ${place + 1}`}
            isNow={step === current && bar === barNow(now)}
            hasDot={beat.taps[index][place] !== undefined}
            onTap={() => tap(index, bar, step)}
          />
        ))}
      </div>
    </Lane>
  );
};

type SquareProps = {
  hit: LivingHit | null;
  label: string;
  isNow: boolean;
  hasDot: boolean;
  onTap: () => void;
};
const Square = ({ hit, label, isNow, hasDot, onTap }: SquareProps) => (
  <button
    type="button"
    className={isNow ? "now" : undefined}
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
