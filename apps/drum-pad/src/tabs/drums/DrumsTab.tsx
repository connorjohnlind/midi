import { MOST_DRUM_LINES, STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { BarsSelect } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import "./controls.ts";
import { DrumLine, WHYS } from "./DrumLine.tsx";
import { drumsPlayer, drumsTake, takeBars } from "./drums.ts";
import "./drums.css";
import { DrumPages } from "./pages.tsx";
import { addLine, canUndo, clear, keepHeard, kit, type Pen, pen, undo } from "./state.ts";

const PENS: { value: Pen; label: string }[] = [
  { value: "hit", label: "Hit" },
  { value: "accent", label: "Accent" },
  { value: "ghost", label: "Ghost" },
];

/** The lines on the left stay the same on every page. The pages on the right are ways to paint on them. */
export const DrumsTab = () => {
  const { parts } = useValue(kit);
  const bars = useValue(takeBars);
  const step = useSongStep(useIsOn(drumsPlayer));
  return (
    <TabPage
      player={drumsPlayer}
      take={drumsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <div className="drum-pens">
          <Toggle
            options={PENS}
            value={useValue(pen)}
            onValueChange={(next) => pen.set(next as Pen)}
            ariaLabel="A tap writes"
            uniformWidth
            fullWidth
          />
        </div>
      }
      foot={
        <>
          <Button type="button" variant="ghost" disabled={parts.length >= MOST_DRUM_LINES} onClick={addLine}>
            Add line
          </Button>
          <Button type="button" variant="ghost" onClick={() => clear()}>
            Clear all
          </Button>
          <Button type="button" variant="ghost" onClick={keepHeard}>
            Keep bar
          </Button>
          <Button type="button" variant="ghost" disabled={!useValue(canUndo)} onClick={undo}>
            Undo
          </Button>
        </>
      }
      controls={<DrumPages />}
    >
      <div className="lane-list drum-lines">
        {parts.map((_, i) => (
          <DrumLine key={i} index={i} current={step === null ? null : step % STEPS} />
        ))}
      </div>
      <div className="legend" aria-label="Why each hit is there">
        {Object.entries(WHYS).map(([why, { label }]) => (
          <span key={why}>
            <i className={why} />
            {label}
          </span>
        ))}
      </div>
    </TabPage>
  );
};
