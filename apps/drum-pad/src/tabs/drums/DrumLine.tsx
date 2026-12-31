import type { LineCells } from "@connorjohnlind/midi";
import { Button, Select, StepCell, type StepLevel, StepRow, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { choose, type Level, levelAt, levelOf, removeLine, setMuted, setPad, tapStep } from "./actions.ts";
import { drums, drumsPlayer, drumsTake, labelOf, originAt, padOf } from "./drums.ts";
import type { DrumPart } from "./saved.ts";

const COLUMNS = 16;
const LANE_HEIGHT = 24;
const PADS = Array.from({ length: 16 }, (_, i) => ({ value: i, label: `Pad ${i + 1}` }));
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
  /** Goes under the open steps. */
  children: ReactNode;
};

/** One line. Tap it to choose it, which opens its steps to write on. */
export const DrumLine = ({ index, part, cells, isChosen, pen, children }: DrumLineProps) => {
  const isOn = useIsOn(drumsPlayer);
  const { phase } = useValue(drumsTake.state);
  const step = useSongStep(isOn || phase === "recording");
  const current = step === null ? null : (step - originAt(step)) % cells.length;
  const { muted } = part;
  const pad = padOf(part);
  const label = labelOf(part, index);
  return (
    <div>
      <div className="lane-head">
        <button type="button" className="line-name" aria-pressed={isChosen} onClick={() => choose(index)}>
          {label}
        </button>
        <span>
          {cells.filter(({ hit }) => hit).length} in {cells.length}
        </span>
        {isChosen ? (
          <Select
            label={`Pad for ${label}`}
            hideLabel
            options={PADS}
            value={pad}
            onValueChange={(next) => setPad(index, next)}
            style={{ width: 92 }}
          />
        ) : (
          PADS[pad].label
        )}
        <Button
          type="button"
          variant="ghost"
          aria-pressed={muted}
          aria-label={`Mute ${label}`}
          onClick={() => setMuted(index, !muted)}
        >
          {muted ? "Muted" : "Mute"}
        </Button>
      </div>
      {isChosen ? (
        <>
          <div className="steps" role="group" aria-label={`Steps of ${label}`} style={{ opacity: muted ? 0.5 : 1 }}>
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
                  <StepCell level={FILLS[level]} current={at === current}>
                    {written !== null && <i />}
                  </StepCell>
                </button>
              );
            })}
          </div>
          <div className="pens">
            {children}
            <Button
              type="button"
              variant="ghost"
              disabled={drums.get().parts.length < 2}
              aria-label={`Remove ${label}`}
              onClick={removeLine}
            >
              Remove
            </Button>
          </div>
        </>
      ) : (
        <button type="button" className="line-row" aria-label={`Open ${label}`} onClick={() => choose(index)}>
          <StepRow
            label={label}
            steps={cells.map(({ hit, written }) => (hit ? (FILLS[levelOf(written ?? 100)] ?? null) : null))}
            current={current}
            columns={COLUMNS}
            height={LANE_HEIGHT}
            muted={muted}
          />
        </button>
      )}
    </div>
  );
};
