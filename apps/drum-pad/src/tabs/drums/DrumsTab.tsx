import { STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { BarsSelect, MuteButton } from "../../components.tsx";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { addLine, type Level, MOST_LINES, removeLine, setMuted, shapeAll, turn } from "./actions.ts";
import "./controls.ts";
import { DrumLine } from "./DrumLine.tsx";
import { drums, drumsPlayer, drumsTake, labelOf, lineUp, linesNow, takeBars } from "./drums.ts";

const BEATS = [
  { value: "0", label: "A", ariaLabel: "Beat A" },
  { value: "1", label: "B", ariaLabel: "Beat B" },
];
const PENS: { value: Level; label: string }[] = [
  { value: "hit", label: "Hit" },
  { value: "accent", label: "Accent" },
  { value: "ghost", label: "Ghost" },
];

export const DrumsTab = () => {
  const { parts, chosen, forAll, morph } = useValue(drums);
  const bars = useValue(takeBars);
  const [pen, setPen] = useState<Level>("hit");
  const lines = linesNow();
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
    >
      <div className="lane-list">
        {parts.map((part, i) => (
          <DrumLine key={i} index={i} part={part} cells={lines[i].cells} isChosen={i === chosen} pen={pen} />
        ))}
      </div>
      <Toggle
        options={PENS}
        value={pen}
        onValueChange={(next) => setPen(next as Level)}
        ariaLabel="A tap writes"
        size="compact"
        uniformWidth
        fullWidth
      />
    </TabPage>
  );
};
