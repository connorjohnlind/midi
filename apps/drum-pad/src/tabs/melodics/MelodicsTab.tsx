import { type LineId, MOST_LINES, STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { BarsSelect, Lane, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { harmony } from "../../services.ts";

import { StepGrid } from "../../StepGrid.tsx";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { barsInView, chosenLines, clearLines, LINE_NAMES, throwDice, shownBar, tapStep, tools } from "./actions.ts";
import { Controls } from "./Controls.tsx";
import { chooseLine } from "./controls.ts";
import {
  canUndo,
  keepBar,
  melodics,
  melodicsPlayer,
  melodicsTake,
  past,
  soundsIn,
  takeBars,
  takeSteps,
  trying,
  undo,
} from "./melodics.ts";
import { Overview } from "./Overview.tsx";
import { Roll } from "./Roll.tsx";
import "./melodics.css";

const LINES = [
  ...LINE_NAMES.map((name, i) => ({ value: String(i), label: name.replace("Line ", "") })),
  { value: String(MOST_LINES), label: "All" },
];

export const MelodicsTab = () => {
  const { line, forAll } = useValue(tools);
  const { lines } = useValue(melodics.state);
  useValue(harmony.key);
  useValue(trying);
  useValue(past);
  const isOn = useIsOn(melodicsPlayer);
  const { phase } = useValue(melodicsTake.state);
  const step = useSongStep(isOn || phase === "recording");
  const bars = useValue(takeBars);
  const bar = shownBar(step);
  const { muted } = lines[line];

  return (
    <TabPage
      player={melodicsPlayer}
      take={melodicsTake}
      length={takeSteps()}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <>
          <p className="bar-now">
            Bar {(bar % barsInView()) + 1}
            <small>{harmony.chordAt(bar * STEPS).name}</small>
          </p>
          <Toggle
            options={LINES}
            value={String(forAll ? MOST_LINES : line)}
            onValueChange={(next) => chooseLine(Number(next))}
            ariaLabel="Line"
            uniformWidth
            fullWidth
          />
          <MuteButton name={LINE_NAMES[line]} muted={muted} onClick={() => melodics.change(line, { muted: !muted })} />
        </>
      }
      foot={
        <>
          <Button
            type="button"
            onClick={() => {
              throwDice();
              if (!melodicsPlayer.on) melodicsPlayer.start();
            }}
          >
            Dice
          </Button>
          <Button
            type="button"
            variant="ghost"
            title="Make this round the tune"
            disabled={!lines[line].melody.notes.length}
            onClick={() => keepBar(bar, chosenLines())}
          >
            Keep
          </Button>
          <Button type="button" variant="ghost" disabled={!lines[line].melody.notes.length} onClick={clearLines}>
            Clear
          </Button>
          <Button type="button" variant="ghost" disabled={!canUndo()} onClick={undo}>
            Undo
          </Button>
        </>
      }
      controls={<Controls />}
    >
      <div className="melody-canvas">
        <Overview id={line} bar={bar} step={step} />
        <Roll id={line} bar={bar} step={step} />
      </div>
      <div className="lane-list">
        {lines.map((_, id) => (
          <Hits key={id} id={id} bar={bar} step={step} />
        ))}
      </div>
    </TabPage>
  );
};

/**
 * Where one line starts its notes, over the others, so their gaps can be seen. It has as many squares as the line has
 * steps. A line longer than a bar shows the 16 that play.
 */
const Hits = ({ id, bar, step }: { id: LineId; bar: number; step: number | null }) => {
  const { line } = useValue(tools);
  const { melody, muted } = melodics.state.get().lines[id];
  const isHere = step !== null && Math.floor(step / STEPS) === bar;
  const now = isHere ? step : bar * STEPS;
  const place = now % melody.steps;
  const from = place - (place % STEPS);
  const start = now - place + from;
  return (
    <Lane name={LINE_NAMES[id]} text={`${melody.steps} steps`} isChosen={id === line} onChoose={() => chooseLine(id)}>
      <StepGrid
        label={LINE_NAMES[id]}
        muted={muted}
        current={isHere ? step - start : null}
        steps={Array.from({ length: Math.min(STEPS, melody.steps - from) }, (_, i) => {
          const at = start + i;
          const sound = soundsIn(id, Math.floor(at / STEPS)).find((each) => each.step === at);
          return {
            level: sound && (sound.isAdded ? "soft" : sound.accent ? "accent" : "normal"),
            label: `Step ${from + i + 1}`,
            hasDot: sound && !sound.isAdded && melody.notes[sound.index].pinned,
          };
        })}
        onTap={(i) => tapStep(id, start + i)}
      />
    </Lane>
  );
};
