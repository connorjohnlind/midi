import { livingBar, type LivingHit, STEPS, type Why } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { IconButton, Lane, MuteButton } from "../../components.tsx";
import { labelOf, setMuted } from "./drums.ts";
import { barNow, choose, kit, passAt, removeLine, tap } from "./state.ts";

export const WHYS: Record<Why, { label: string; words: string }> = {
  home: { label: "Pattern", words: "from the pattern" },
  changed: { label: "Changed", words: "changed" },
  line: { label: "Reacts", words: "reacts to another line" },
  echo: { label: "Echo", words: "echo" },
  cut: { label: "Cut", words: "cut" },
  tap: { label: "By hand", words: "by hand" },
};
const TRASH = "M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 9h6.8l.6-9M6.7 7v4M9.3 7v4";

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
      <div className="lane-tools">
        <MuteButton name={name} muted={muted} onClick={() => setMuted(index, !muted)} />
        <IconButton
          label={`Remove ${name}`}
          path={TRASH}
          disabled={parts.length < 2}
          onClick={() => removeLine(index)}
        />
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
