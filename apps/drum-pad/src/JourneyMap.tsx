import { JOURNEY_BARS, type JourneyShape, STEPS, strayAt } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { CSSProperties } from "react";
import { useSongStep } from "./hooks.ts";
import { barOf, changeJourney, heldBar, journey, newRoads } from "./journey.ts";
import "./journeyMap.css";
import { harmony } from "./services.ts";
import { knobsChanged } from "./surface.ts";
import { chooseTab, tab as shownTab, TAB_OPTIONS, type TabName } from "./tab.ts";
import { chordNameAt, keepBar as keepChordBar } from "./tabs/chords/chords.ts";
import { drumMarks, drums, keepBar as keepDrumBar } from "./tabs/drums/drums.ts";
import { keepBar as keepMelodicBar, melodicMarks, melodics } from "./tabs/melodics/melodics.ts";

const SHAPES: { value: JourneyShape; label: string }[] = [
  { value: "return", label: "Return" },
  { value: "leave", label: "Leave" },
  { value: "wander", label: "Wander" },
  { value: "turn", label: "Last bar" },
];
const BARS = Array.from({ length: JOURNEY_BARS }, (_, bar) => bar);

/** A hit or a note in a bar: its step, its height from 0 to 1, and how loud it is. */
export type Mark = { step: number; height: number; level: number };

/** All three parts over the 8 bars of the journey, and how far they go from home together. */
export const JourneyMap = () => {
  const { shape, distance } = useValue(journey);
  const held = useValue(heldBar);
  const step = useSongStep(true);
  const now = step === null ? null : barOf(step);
  return (
    <section className="card map" aria-label="Every part">
      {TAB_OPTIONS.map(({ value, label }) => (
        <Row key={value} name={value} label={label} now={now} />
      ))}
      <div className="road">
        <Toggle
          options={SHAPES}
          value={shape}
          onValueChange={(next) => changeJourney({ shape: next as JourneyShape })}
          ariaLabel="Shape of the journey"
          uniformWidth
          fullWidth
        />
        <label>
          Distance
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={distance}
            onChange={(event) => changeJourney({ distance: Number(event.target.value) })}
          />
        </label>
        <Button type="button" variant="ghost" disabled={!distance} onClick={newRoads}>
          New road
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={held === null}
          onClick={() => {
            keepChordBar(held!);
            keepDrumBar(held!);
            keepMelodicBar(held!);
            heldBar.set(null);
          }}
        >
          Keep bar
        </Button>
      </div>
    </section>
  );
};

const Row = ({ name, label, now }: { name: TabName; label: string; now: number | null }) => {
  const isOpen = useValue(shownTab) === name;
  const road = useValue(journey);
  const held = useValue(heldBar);
  useValue(knobsChanged);
  useValue(harmony.key);
  useValue(drums);
  useValue(melodics.state);
  return (
    <div className={isOpen ? "map-row open" : "map-row"} role="group" aria-label={label}>
      <button type="button" className="map-name" aria-pressed={isOpen} onClick={() => chooseTab(name)}>
        {label}
      </button>
      {BARS.map((bar) => (
        <button
          key={bar}
          type="button"
          className={`map-bar${now === bar ? " now" : ""}${held === bar ? " held" : ""}`}
          style={{ "--stray": name === "chords" ? strayAt(road, bar) : 0 } as CSSProperties}
          aria-label={`Repeat bar ${bar + 1}`}
          aria-pressed={held === bar}
          onClick={() => heldBar.set(held === bar ? null : bar)}
        >
          {name === "chords" ? (
            <ChordName {...chordNameAt(bar * STEPS)} />
          ) : (
            <Marks marks={name === "drums" ? drumMarks(bar) : melodicMarks(bar)} />
          )}
        </button>
      ))}
    </div>
  );
};

const ChordName = ({ name, rest }: { name: string; rest: string }) => (
  <span>
    {name}
    <small>{rest}</small>
  </span>
);

const Marks = ({ marks }: { marks: Mark[] }) => (
  <svg viewBox="-1 -1 18 22" preserveAspectRatio="none" aria-hidden="true">
    {marks.map(({ step, height, level }, i) => (
      <rect key={i} x={step} y={(1 - height) * 17} width={0.8} height={3} opacity={0.35 + 0.65 * level} />
    ))}
  </svg>
);
