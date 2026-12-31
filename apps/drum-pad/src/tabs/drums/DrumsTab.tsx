import { STEPS } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { BarsSelect, ChannelSelect, MuteButton } from "../../components.tsx";
import { useIsWide } from "../../hooks.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { addLine, type Level, MOST_LINES, removeLine, setMuted, setPad, shapeAll, turn } from "./actions.ts";
import "./controls.ts";
import { DrumLine, DrumSteps } from "./DrumLine.tsx";
import {
  changeDrums,
  drums,
  drumsPlayer,
  drumsTake,
  labelOf,
  lineUp,
  linesNow,
  OWN_CHANNELS,
  padOf,
  takeBars,
} from "./drums.ts";
import "./drums.css";

/** The room the lines share on a laptop. Fewer lines are taller. */
const LANES_HEIGHT = 340;
const LANE_GAP = 14;
const BEATS = [
  { value: "0", label: "A", ariaLabel: "Beat A" },
  { value: "1", label: "B", ariaLabel: "Beat B" },
];
const PADS = Array.from({ length: 16 }, (_, i) => ({ value: i, label: `Pad ${i + 1}` }));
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
  const { channel, firstNote, parts, chosen, forAll, morph } = useValue(drums);
  const bars = useValue(takeBars);
  const [pen, setPen] = useState<Level>("hit");
  const lines = linesNow();
  const rows = lines.reduce((sum, { cells }) => sum + Math.ceil(cells.length / STEPS), 0);
  const laneHeight = useIsWide() ? Math.max(24, Math.min(48, Math.floor(LANES_HEIGHT / rows) - LANE_GAP)) : 24;
  const areEven = lines.every(({ cells }) => cells.length === lines[0].cells.length);
  const name = labelOf(parts[chosen], chosen);
  const open = forAll ? parts : [parts[chosen]];
  const muted = open.every((part) => part.muted);
  return (
    <TabPage
      player={drumsPlayer}
      take={drumsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <>
          <Toggle
            options={BEATS}
            value={morph === 0 || morph === 1 ? String(morph) : ""}
            onValueChange={(next) => turn("morph", Number(next))}
            ariaLabel="Beat"
            uniformWidth
            fullWidth
          />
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
          <MuteButton
            name={forAll ? "all lines" : name}
            muted={muted}
            onClick={() => open.forEach((part) => setMuted(parts.indexOf(part), !muted))}
          />
        </>
      }
      foot={
        <>
          <Button type="button" variant="ghost" disabled={parts.length >= MOST_LINES} onClick={addLine}>
            Add line
          </Button>
          <Button type="button" variant="ghost" disabled={parts.length < 2} onClick={removeLine}>
            Remove
          </Button>
          <Button type="button" variant="ghost" disabled={areEven} onClick={lineUp}>
            Line up
          </Button>
        </>
      }
      settings={
        <>
          <ChannelSelect
            label="Channel"
            value={channel}
            disabled={firstNote === OWN_CHANNELS}
            onValueChange={(next) => changeDrums({ channel: next })}
          />
          <Select
            label="Pads play"
            options={PAD_NOTES}
            value={firstNote}
            onValueChange={(next) => changeDrums({ firstNote: next })}
          />
          <Select
            label={`${name} plays`}
            options={PADS}
            value={padOf(parts[chosen])}
            onValueChange={(next) => setPad(chosen, next)}
          />
        </>
      }
    >
      <div className="lane-list">
        {parts.map((part, i) => (
          <DrumLine key={i} index={i} part={part} cells={lines[i].cells} isChosen={i === chosen} height={laneHeight} />
        ))}
      </div>
      <div className="drum-editor">
        <DrumSteps index={chosen} part={parts[chosen]} cells={lines[chosen].cells} pen={pen} />
        <Toggle
          options={PENS}
          value={pen}
          onValueChange={(next) => setPen(next as Level)}
          ariaLabel="A tap writes"
          size="compact"
          uniformWidth
          fullWidth
        />
      </div>
    </TabPage>
  );
};
