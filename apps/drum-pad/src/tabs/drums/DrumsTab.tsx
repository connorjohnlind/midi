import { livingBar, placeInLoop, STEPS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { BarsSelect } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import "./controls.ts";
import { DrumControls } from "./DrumControls.tsx";
import { drums, drumsPlayer, drumsTake, takeBars } from "./drums.ts";
import "./living/living.css";
import { LivingLine, WHYS } from "./living/LivingLine.tsx";
import { canUndoLiving, keepHeard, living, newBeat, toggleKnobs, toggleLoop, undoLiving } from "./living/state.ts";

export const DrumsTab = () => {
  const { muted } = useValue(drums);
  const { beat, first, shown, isLoop, isPlain } = useValue(living);
  const bars = useValue(takeBars);
  const undoable = useValue(canUndoLiving);
  const step = useSongStep(useIsOn(drumsPlayer));
  const number = first + shown;
  return (
    <TabPage
      player={drumsPlayer}
      take={drumsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <div className="actions living-head">
          <Button type="button" variant="ghost" aria-pressed={!isPlain} onClick={toggleKnobs}>
            {isPlain ? "Knobs off" : "Knobs on"}
          </Button>
          <Button type="button" variant="ghost" aria-pressed={isLoop} onClick={toggleLoop}>
            Loop
          </Button>
          <Button type="button" variant="ghost" onClick={keepHeard}>
            Keep bar
          </Button>
        </div>
      }
      foot={
        <>
          <Button type="button" variant="ghost" onClick={newBeat}>
            New beat
          </Button>
          <Button type="button" variant="ghost" disabled={!undoable} onClick={undoLiving}>
            Undo
          </Button>
        </>
      }
      controls={<DrumControls />}
    >
      <div className="living-body">
        <div className="lane-list">
          {livingBar(beat, number).map((hits, i) => (
            <LivingLine
              key={i}
              index={i}
              isMuted={muted[i]}
              hits={hits}
              taps={beat.taps[i]}
              place={placeInLoop(beat, i, number, 0)}
              length={beat.lengths[i]}
              current={step === null ? null : step % STEPS}
            />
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
      </div>
    </TabPage>
  );
};
