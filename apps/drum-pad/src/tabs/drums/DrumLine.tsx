import type { LineCells } from "@connorjohnlind/midi";
import { type StepLevel, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { choose, type Level, levelOfCell, tapStepOf } from "./actions.ts";
import { drumsPlayer, drumsTake, labelOf, originAt } from "./drums.ts";
import type { DrumPart } from "./saved.ts";

const FILLS: Record<Level, StepLevel | undefined> = {
  off: undefined,
  ghost: "soft",
  hit: "normal",
  accent: "accent",
};
const WORDS: Record<Level, string> = { off: "silent", ghost: "ghost", hit: "hit", accent: "accent" };

type DrumLineProps = {
  index: number;
  part: DrumPart;
  cells: LineCells["cells"];
  isChosen: boolean;
  /** What a tap writes. */
  pen: Level;
};

/** One line of the beat. Tap its name to choose it, or a step to write there. */
export const DrumLine = ({ index, part, cells, isChosen, pen }: DrumLineProps) => {
  const isOn = useIsOn(drumsPlayer);
  const { phase } = useValue(drumsTake.state);
  const step = useSongStep(isOn || phase === "recording");
  const label = labelOf(part, index);
  return (
    <Lane
      name={label}
      text={part.muted ? "muted" : `${cells.filter(({ hit }) => hit).length} in ${cells.length}`}
      isChosen={isChosen}
      onChoose={() => choose(index)}
    >
      <StepGrid
        label={`Steps of ${label}`}
        steps={cells.map((cell, at) => {
          const level = levelOfCell(cell);
          const isWritten = cell.written !== null;
          return {
            level: FILLS[level],
            label: `${label}, step ${at + 1}, ${WORDS[level]}${isWritten ? ", written" : ""}`,
            hasDot: isWritten,
          };
        })}
        current={step === null ? null : (step - originAt(step)) % cells.length}
        muted={part.muted}
        onTap={(at) => tapStepOf(index, at, pen)}
      />
    </Lane>
  );
};
