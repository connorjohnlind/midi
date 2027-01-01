import { MOST_DRUM_LINES, STEPS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { BarsSelect, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import "./controls.ts";
import { DrumLine, WHYS } from "./DrumLine.tsx";
import { drumsPlayer, drumsTake, labelOf, setMuted, takeBars } from "./drums.ts";
import "./drums.css";
import { DrumPages } from "./pages.tsx";
import { addLine, canUndo, clear, inOrder, keepHeard, kit, ROUND_BARS, undo } from "./state.ts";

/** The lines on the left stay the same on every page. The pages on the right are ways to paint on them. */
export const DrumsTab = () => {
  const now = useValue(kit);
  const { parts, chosen, shown } = now;
  const bars = useValue(takeBars);
  const step = useSongStep(useIsOn(drumsPlayer));
  return (
    <TabPage
      player={drumsPlayer}
      take={drumsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <>
          <p className="bar-now">
            Bar {shown + 1}
            <small>of {ROUND_BARS}</small>
          </p>
          <div className="legend" aria-label="Why each hit is there">
            {Object.entries(WHYS).map(([why, { label }]) => (
              <span key={why}>
                <i className={why} />
                {label}
              </span>
            ))}
          </div>
          <MuteButton
            name={labelOf(parts[chosen])}
            muted={parts[chosen].muted}
            onClick={() => setMuted(chosen, !parts[chosen].muted)}
          />
        </>
      }
      foot={
        <>
          <Button type="button" variant="ghost" disabled={parts.length >= MOST_DRUM_LINES} onClick={() => addLine()}>
            Add track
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
      <div className="lane-list drum-lines scrolls">
        {inOrder(now).map((i) => (
          <DrumLine key={i} index={i} current={step === null ? null : step % STEPS} />
        ))}
      </div>
    </TabPage>
  );
};
