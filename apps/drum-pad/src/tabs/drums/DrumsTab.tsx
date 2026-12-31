import { livingBar, STEPS } from "@connorjohnlind/midi";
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
import { RoundMap } from "./living/RoundMap.tsx";
import {
  canUndoLiving,
  growFromHere,
  living,
  newBeat,
  ROUND,
  toggleLock,
  toggleLoop,
  undoLiving,
} from "./living/state.ts";

export const DrumsTab = () => {
  const { parts } = useValue(drums);
  const { beat, round, shown, isLoop } = useValue(living);
  const bars = useValue(takeBars);
  const undoable = useValue(canUndoLiving);
  const step = useSongStep(useIsOn(drumsPlayer));
  const number = round * ROUND + shown;
  const isLocked = Object.hasOwn(beat.locks, number);
  return (
    <TabPage
      player={drumsPlayer}
      take={drumsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <div className="actions living-head">
          <Button type="button" variant="ghost" aria-pressed={isLoop} onClick={toggleLoop}>
            {isLoop ? "Looping these 8" : "Loop these 8"}
          </Button>
          <Button type="button" variant="ghost" aria-pressed={isLocked} onClick={toggleLock}>
            {isLocked ? "Free this bar" : "Keep this bar"}
          </Button>
        </div>
      }
      foot={
        <>
          <Button type="button" variant="ghost" onClick={newBeat}>
            New beat
          </Button>
          <Button type="button" variant="ghost" onClick={growFromHere}>
            Grow from here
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
              part={parts[i]}
              hits={hits}
              taps={beat.taps[i]}
              current={step === null ? null : step % STEPS}
            />
          ))}
        </div>
        <RoundMap beat={beat} round={round} shown={shown} />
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
