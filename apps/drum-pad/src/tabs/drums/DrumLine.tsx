import type { LineCells } from "@connorjohnlind/midi";
import { StepCell, type StepLevel, StepRow, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { choose, type Level, levelAt, levelOf, tapStep } from "./actions.ts";
import { drumsPlayer, drumsTake, labelOf, originAt } from "./drums.ts";
import type { DrumPart } from "./saved.ts";

const COLUMNS = 16;
const FILLS: Record<Level, StepLevel | undefined> = {
  off: undefined,
  ghost: "soft",
  hit: "normal",
  accent: "accent",
};
const WORDS: Record<Level, string> = { off: "silent", ghost: "ghost", hit: "hit", accent: "accent" };

type LineProps = { index: number; part: DrumPart; cells: LineCells["cells"] };

/** The step of a line that plays now, or null. */
function useCurrent(length: number) {
  const isOn = useIsOn(drumsPlayer);
  const { phase } = useValue(drumsTake.state);
  const step = useSongStep(isOn || phase === "recording");
  return step === null ? null : (step - originAt(step)) % length;
}

/** One line of the beat. Tap it to choose it. */
export const DrumLine = ({
  index,
  part,
  cells,
  isChosen,
  height,
}: LineProps & { isChosen: boolean; height: number }) => {
  const current = useCurrent(cells.length);
  const label = labelOf(part, index);
  return (
    <button
      type="button"
      className="line-row"
      aria-label={`${label}${part.muted ? ", muted" : ""}`}
      aria-pressed={isChosen}
      onClick={() => choose(index)}
    >
      <Lane name={label} text={part.muted ? "muted" : `${cells.filter(({ hit }) => hit).length} in ${cells.length}`}>
        <StepRow
          label={label}
          steps={cells.map(({ hit, written }) => (hit ? (FILLS[levelOf(written ?? 100)] ?? null) : null))}
          current={current}
          columns={COLUMNS}
          height={height}
          muted={part.muted}
        />
      </Lane>
    </button>
  );
};

/** The chosen line's steps, large enough to write on. `pen` is what a tap writes. */
export const DrumSteps = ({ index, part, cells, pen }: LineProps & { pen: Level }) => {
  const current = useCurrent(cells.length);
  return (
    <div
      className="steps"
      role="group"
      aria-label={`Steps of ${labelOf(part, index)}`}
      style={{ opacity: part.muted ? 0.5 : 1 }}
    >
      {cells.map(({ written }, at) => {
        const level = levelAt(at);
        return (
          <button
            key={at}
            type="button"
            aria-label={`Step ${at + 1}, ${WORDS[level]}${written === null ? "" : ", written"}`}
            aria-pressed={level !== "off"}
            className={at % 4 === 0 ? "on-beat" : undefined}
            onClick={() => tapStep(at, pen)}
          >
            <StepCell level={FILLS[level]} current={at === current} height="var(--step-height)">
              {written !== null && <i />}
            </StepCell>
          </button>
        );
      })}
    </div>
  );
};
