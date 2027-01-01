import { STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { BarsSelect, Lane, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Half } from "../../Half.tsx";
import { Places } from "../../KnobPanel.tsx";
import { harmony } from "../../services.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { knobsChanged } from "../../surface.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { ChannelTracks } from "../../Tracks.tsx";
import { chords, chordsPlayer } from "../chords/chords.ts";
import { openOver } from "../chords/controls.ts";
import { kit } from "../drums/state.ts";
import {
  bass,
  bassPlayer,
  bassTake,
  canUndo,
  groundNow,
  kickAt,
  kickLine,
  meetings,
  past,
  placeAt,
  select,
  setBass,
  setFollows,
  setMuted,
  soundsIn,
  takeBars,
  takeSteps,
  undo,
} from "./bass.ts";
import { BassRoll } from "./BassRoll.tsx";
import { type BassPage, page, shapeKnobs, throwDice } from "./controls.ts";
import { GroundPage } from "./GroundPage.tsx";
import { GroundStrip, namesOf } from "./GroundStrip.tsx";
import { Ideas } from "./Ideas.tsx";
import { clearHand, hasHand, tapStep } from "./hand.ts";
import "../melodics/melodics.css";
import "./bass.css";

const SOURCES = [
  { value: "own", label: "Own notes" },
  { value: "chords", label: "Follow chords" },
];
const PAGES: { value: BassPage; label: string }[] = [
  { value: "shape", label: "Shape" },
  { value: "ground", label: "Ground" },
  { value: "ideas", label: "Ideas" },
];

/** The bass: a slow line of notes it rests on, and what it plays around them. It goes its own way, or with the chords. */
export const BassTab = () => {
  const { follows, muted, selected, figure, channel } = useValue(bass);
  const shownPage = useValue(page);
  useValue(chords);
  useValue(kit);
  useValue(past);
  useValue(harmony.key);
  const isOn = useIsOn(bassPlayer);
  const areChordsOn = useIsOn(chordsPlayer);
  const { phase } = useValue(bassTake.state);
  const step = useSongStep(isOn || areChordsOn || phase === "recording");
  const bars = useValue(takeBars);

  const ground = groundNow();
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  const open = Math.min(selected, ground.length - 1);
  // While nothing plays, the bar where the open note starts.
  const startOfOpen = ground.slice(0, open).reduce((sum, { length }) => sum + length, 0);
  const bar = Math.floor((step ?? startOfOpen) / STEPS);
  const from = bar * STEPS;
  const place = placeAt(step ?? startOfOpen);
  // The chords can loop at another length, so each time round can meet others.
  const round = place.start - ground.slice(0, place.index).reduce((sum, { length }) => sum + length, 0);
  const met = meetings(ground, round);
  const now = step === null ? null : place.index;
  const sounding =
    step === null ? null : { index: place.index, done: (step - place.start) / (place.end - place.start) };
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
      head={
        <>
          <p className="bar-now">
            Bar {(bar % Math.max(1, Math.ceil(total / STEPS))) + 1}
            <small>{namesOf(met[place.index])}</small>
          </p>
          <Toggle
            options={SOURCES}
            value={follows ? "chords" : "own"}
            onValueChange={(next) => setFollows(next === "chords")}
            ariaLabel="Where the notes it rests on come from"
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
          <Button type="button" variant="ghost" title="Look for chords over this bass" onClick={() => openOver()}>
            Find chords
          </Button>
        </>
      }
      controls={
        <Half label="Controls">
          <Toggle
            options={PAGES}
            value={shownPage}
            onValueChange={(next) => page.set(next as BassPage)}
            ariaLabel="Way to work"
            uniformWidth
            fullWidth
          />
          {shownPage === "ground" && <GroundPage met={met} from={round} now={now} />}
          {shownPage === "ideas" && <Ideas />}
          {shownPage === "shape" && <Shape />}
          <ChannelTracks name="bass" channel={channel} onChoose={(next) => setBass({ channel: next })} />
        </Half>
      }
    >
      <div className="melody-canvas">
        <GroundStrip ground={ground} met={met} selected={open} now={sounding} onSelect={select} />
        <BassRoll bar={bar} step={step} />
      </div>
      <div className="lane-list">
        <Lane name="Kick" text={hasKick ? "track 1" : "none"}>
          <StepGrid
            label="Kick"
            muted={!hasKick}
            current={step === null ? null : step - from}
            steps={grid((at) => (hasKick && kickAt(at) ? "normal" : undefined))}
          />
        </Lane>
        <Lane name="Bass" text={`${figure.steps} steps`}>
          <StepGrid
            label="Bass"
            muted={muted}
            current={step === null ? null : step - from}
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
