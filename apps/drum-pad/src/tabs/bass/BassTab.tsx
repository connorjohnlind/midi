import { STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { ComponentType } from "react";
import { BarsSelect, Lane, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Places } from "../../KnobPanel.tsx";
import { harmony } from "../../services.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { knobsChanged } from "../../surface.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { kit } from "../drums/state.ts";
import {
  bass,
  bassPlayer,
  bassTake,
  canUndo,
  groundNow,
  kickAt,
  keepTrying,
  kickLine,
  type Lead,
  loopNow,
  overPlayer,
  past,
  placeAt,
  select,
  sendToChords,
  setLead,
  setMuted,
  soundsIn,
  takeBars,
  takeSteps,
  undo,
} from "./bass.ts";
import { BassRoll } from "./BassRoll.tsx";
import { chords } from "../chords/chords.ts";
import { ChordsPage } from "./ChordsPage.tsx";
import { type BassPage, setTools, shapeKnobs, throwDice, tools } from "./controls.ts";
import { GroundPage } from "./GroundPage.tsx";
import { chordName, GroundStrip } from "./GroundStrip.tsx";
import { clearHand, hasHand, tapStep } from "./hand.ts";
import "../melodics/melodics.css";
import "./bass.css";

const LEADS: { value: Lead; label: string }[] = [
  { value: "bass", label: "Bass leads" },
  { value: "chords", label: "Chords lead" },
];
const PAGES: { value: BassPage; label: string }[] = [
  { value: "shape", label: "Shape" },
  { value: "ground", label: "Ground" },
  { value: "chords", label: "Chords" },
];

/** The bass: a slow line of notes it rests on, and what it plays around them. Chords can come from it, or lead it. */
export const BassTab = () => {
  const { lead, muted, selected } = useValue(bass);
  useValue(chords);
  useValue(kit);
  useValue(past);
  useValue(harmony.key);
  const isOn = useIsOn(bassPlayer);
  const isOver = useIsOn(overPlayer);
  const { phase } = useValue(bassTake.state);
  const step = useSongStep(isOn || isOver || phase === "recording");
  const bars = useValue(takeBars);

  const ground = groundNow();
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  // While nothing plays, the bar where the open note starts.
  const startOf = (index: number) => ground.slice(0, index).reduce((sum, { length }) => sum + length, 0);
  const open = Math.min(selected, ground.length - 1);
  const bar = step === null ? Math.floor(startOf(open) / STEPS) : Math.floor(step / STEPS);
  const place = placeAt(step ?? bar * STEPS);
  const isHere = step !== null;
  const from = bar * STEPS;
  const sounds = soundsIn(bar);
  const hasKick = kickLine() >= 0;
  const grid = (levelAt: (at: number) => "accent" | "normal" | undefined) =>
    Array.from({ length: STEPS }, (_, i) => ({ level: levelAt(from + i), label: `Step ${i + 1}` }));

  return (
    <TabPage
      player={bassPlayer}
      take={bassTake}
      length={takeSteps()}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      along={lead === "bass" ? { chords: overPlayer } : undefined}
      head={
        <>
          <p className="bar-now">
            Bar {(bar % Math.max(1, Math.ceil(total / STEPS))) + 1}
            <small>{chordName(ground[place.index]) ?? "no chord"}</small>
          </p>
          <Toggle
            options={LEADS}
            value={lead}
            onValueChange={(next) => setLead(next as Lead)}
            ariaLabel="Who leads"
            uniformWidth
            fullWidth
          />
          <MuteButton name="bass" muted={muted} onClick={() => setMuted(!muted)} />
        </>
      }
      foot={
        <>
          <Button
            type="button"
            onClick={() => {
              throwDice();
              if (!bassPlayer.on) bassPlayer.start();
            }}
          >
            Dice
          </Button>
          <Button
            type="button"
            variant="ghost"
            title="Take out your own notes"
            disabled={!hasHand()}
            onClick={clearHand}
          >
            Clear
          </Button>
          <Button type="button" variant="ghost" disabled={!canUndo()} onClick={undo}>
            Undo
          </Button>
          <Button
            type="button"
            variant="ghost"
            title="Put these chords in the Chords tab. Undo there brings back the ones it had"
            disabled={lead === "chords" || !loopNow()}
            onClick={sendToChords}
          >
            To Chords
          </Button>
        </>
      }
      controls={<Controls step={step} />}
    >
      <div className="melody-canvas">
        <GroundStrip ground={ground} selected={open} now={isHere ? place.index : null} onSelect={select} />
        <BassRoll bar={bar} step={step} />
      </div>
      <div className="lane-list">
        <Lane name="Kick" text={hasKick ? "track 1" : "none"}>
          <StepGrid
            label="Kick"
            muted={!hasKick}
            current={isHere ? step - from : null}
            steps={grid((at) => (hasKick && kickAt(at) ? "normal" : undefined))}
          />
        </Lane>
        <Lane name="Bass" text={`${bass.get().figure.steps} steps`}>
          <StepGrid
            label="Bass"
            muted={muted}
            current={isHere ? step - from : null}
            steps={grid((at) => {
              const sound = sounds.find((each) => each.step === at);
              return sound && (sound.accent ? "accent" : "normal");
            })}
            onTap={(i) => tapStep(from + i)}
          />
        </Lane>
      </div>
    </TabPage>
  );
};

const Shape = () => {
  useValue(knobsChanged);
  return (
    <div className="melody-page">
      <Places name="bass" knobs={shapeKnobs()} />
    </div>
  );
};
const SHOWN: Record<BassPage, ComponentType<{ step: number | null }>> = {
  shape: Shape,
  ground: GroundPage,
  chords: ChordsPage,
};

const Controls = ({ step }: { step: number | null }) => {
  const { page } = useValue(tools);
  const Shown = SHOWN[page];
  return (
    <section className="card half" aria-label="Controls">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => {
          // What is being tried goes along to the next page.
          keepTrying();
          setTools({ page: next as BassPage });
        }}
        ariaLabel="Way to work"
        uniformWidth
        fullWidth
      />
      <Shown step={step} />
    </section>
  );
};
