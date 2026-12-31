import { differenceCount, STEPS } from "@connorjohnlind/midi";
import { Button, Knob, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { BarsSelect, ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { TakeNotice } from "../../Notice.tsx";
import { swing } from "../../services.ts";
import { TakeButton } from "../../TakeButton.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import {
  addLine,
  canUndo,
  clearHits,
  copyBeat,
  type Level,
  MOST_LINES,
  newHits,
  shapeAll,
  sideNow,
  startOf,
  turn,
  undo,
  valueOf,
} from "./actions.ts";
import "./controls.ts";
import { DrumLine } from "./DrumLine.tsx";
import {
  changeDrums,
  drums,
  drumsPlayer,
  drumsTake,
  labelOf,
  lineUp,
  linesNow,
  OWN_CHANNELS,
  takeBars,
} from "./drums.ts";
import { knobText, KNOBS } from "./knobs.ts";
import "./drums.css";

const PAD_NOTES = [
  { value: 0, label: "Tracks 1–16" },
  { value: OWN_CHANNELS, label: "Channels 1–16" },
  { value: 60, label: "Notes from middle C" },
];
const PENS: { value: Level; label: string }[] = [
  { value: "hit", label: "Hit" },
  { value: "accent", label: "Accent" },
  { value: "ghost", label: "Ghost" },
];

export const DrumsTab = () => {
  const { channel, firstNote } = useValue(drums);
  const bars = useValue(takeBars);
  return (
    <>
      <div className="actions take-actions">
        <PlayButton player={drumsPlayer} />
        <TakeButton take={drumsTake} length={bars * STEPS} />
        <BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />
      </div>
      <TakeNotice player={drumsPlayer} take={drumsTake} length={bars * STEPS} />
      <div className="halves">
        <Lines />
        <div className="stack">
          <Shape />
          <TwoBeats />
        </div>
      </div>
      <section className="settings" aria-label="Drums output">
        {firstNote !== OWN_CHANNELS && (
          <ChannelSelect label="Channel" value={channel} onValueChange={(next) => changeDrums({ channel: next })} />
        )}
        <Select
          label="Pads play"
          options={PAD_NOTES}
          value={firstNote}
          onValueChange={(next) => changeDrums({ firstNote: next })}
        />
      </section>
    </>
  );
};

const Lines = () => {
  const { parts, chosen } = useValue(drums);
  const [pen, setPen] = useState<Level>("hit");
  const lines = linesNow();
  const areEven = lines.every(({ cells }) => cells.length === lines[0].cells.length);
  return (
    <div className="card lanes">
      {parts.map((part, i) => (
        <DrumLine key={i} index={i} part={part} cells={lines[i].cells} isChosen={i === chosen} pen={pen}>
          <Toggle
            options={PENS}
            value={pen}
            onValueChange={(next) => setPen(next as Level)}
            ariaLabel="A tap writes"
            size="xs"
            uniformWidth
            fullWidth
          />
        </DrumLine>
      ))}
      <div className="actions">
        <Button type="button" variant="ghost" disabled={parts.length >= MOST_LINES} onClick={addLine}>
          Add a line
        </Button>
        <Button type="button" variant="ghost" disabled={areEven} onClick={lineUp}>
          Line up loops
        </Button>
      </div>
    </div>
  );
};

const Shape = () => {
  const { parts, chosen, forAll } = useValue(drums);
  const isUndoable = useValue(canUndo);
  useValue(swing);
  const name = labelOf(parts[chosen], chosen);
  return (
    <div className="card shape">
      <Toggle
        options={[
          { value: "one", label: name },
          { value: "all", label: "All lines" },
        ]}
        value={forAll ? "all" : "one"}
        onValueChange={(next) => shapeAll(next === "all")}
        ariaLabel="The knobs shape"
        uniformWidth
        fullWidth
      />
      <KnobGroup columns={3}>
        {KNOBS.map(({ id, label }) => (
          <Knob
            key={id}
            label={label}
            {...knobText(id)}
            value={valueOf(id)}
            start={startOf(id)}
            onChange={(value) => turn(id, value)}
          />
        ))}
      </KnobGroup>
      <div className="actions">
        <Button type="button" variant="ghost" onClick={newHits}>
          New hits
        </Button>
        <Button type="button" variant="ghost" onClick={clearHits}>
          Clear
        </Button>
        <Button type="button" variant="ghost" disabled={!isUndoable} onClick={undo}>
          Undo
        </Button>
      </div>
    </div>
  );
};

const BEATS = [
  { value: "0", label: "Beat A" },
  { value: "1", label: "Beat B" },
];

/** Two beats, and the knob that turns one into the other. */
const TwoBeats = () => {
  const { beats, all, morph } = useValue(drums);
  const count = differenceCount(beats, all);
  const [here, there] = sideNow() ? "BA" : "AB";
  return (
    <div className="card beats">
      <div>
        <Toggle
          options={BEATS}
          value={morph === 0 || morph === 1 ? String(morph) : ""}
          onValueChange={(next) => turn("morph", Number(next))}
          ariaLabel="Beat"
          uniformWidth
          fullWidth
        />
        <Button type="button" variant="ghost" disabled={!count} onClick={copyBeat}>
          Copy {here} to {there}
        </Button>
        <p className="notice">
          {count
            ? `Morph changes ${count} ${count === 1 ? "step" : "steps"}, one at a time.`
            : "Both beats are the same. Go to the other one and change it."}
        </p>
      </div>
      <Knob label="Morph" {...knobText("morph")} value={morph} start={0} onChange={(value) => turn("morph", value)} />
    </div>
  );
};
