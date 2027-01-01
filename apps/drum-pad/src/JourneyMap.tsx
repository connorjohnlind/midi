import { isAway, type Journey, type JourneyShape, ROAD_BARS, STEPS, strayAt } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import type { CSSProperties } from "react";
import { useSongStep } from "./hooks.ts";
import { barOf, barsApart, changeJourney, heldBar, journey, newRoads } from "./journey.ts";
import "./journeyMap.css";
import { harmony } from "./services.ts";
import { knobsChanged } from "./surface.ts";
import { barsText } from "./text.ts";
import { chooseTab, tab as shownTab, TAB_OPTIONS, type TabName } from "./tab.ts";
import { chordNameAt, keepBar as keepChordBar } from "./tabs/chords/chords.ts";
import { drumMarks, drums, keepBar as keepDrumBar } from "./tabs/drums/drums.ts";
import { keepBar as keepMelodicBar, melodicMarks, melodics } from "./tabs/melodics/melodics.ts";

const SHAPES: { value: JourneyShape; label: string }[] = [
  { value: "stay", label: "Stay" },
  { value: "leave", label: "Leave" },
  { value: "return", label: "Return" },
  { value: "wander", label: "Wander" },
  { value: "turn", label: "Ending" },
];
/** The first bar of every place on the map. */
const placesOf = (road: Journey) =>
  Array.from({ length: road.bars / barsApart(road) }, (_, place) => place * barsApart(road));

/** A hit or a note in a bar: its step, its height from 0 to 1, and how loud it is. */
export type Mark = { step: number; height: number; level: number };

const LENGTHS = ROAD_BARS.map((bars) => ({ value: bars, label: barsText(bars) }));

/** Every part along the road, and where they go together. */
export const JourneyMap = () => {
  const road = useValue(journey);
  const held = useValue(heldBar);
  const step = useSongStep(true, STEPS);
  const now = step === null ? null : barOf(step);
  const { shape, bars, distance } = road;
  const isLeading = shape !== "stay";
  return (
    <section className="card map" aria-label="Every part">
      {TAB_OPTIONS.map(({ value, label }) => (
        <Row key={value} name={value} label={label} now={now === null ? null : now - (now % barsApart(road))} />
      ))}
      <div className={isLeading ? "road" : "road stays"}>
        <Toggle
          options={SHAPES}
          value={shape}
          onValueChange={(next) => changeJourney({ shape: next as JourneyShape })}
          ariaLabel="How to get there"
          uniformWidth
          fullWidth
        />
        {isLeading && (
          <>
            <label>
              How far
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={distance}
                onChange={(event) => changeJourney({ distance: Number(event.target.value) })}
              />
            </label>
            <Select
              hideLabel
              label="Length of the road"
              options={LENGTHS}
              value={bars}
              onValueChange={(next) => changeJourney({ bars: next })}
            />
            <Button type="button" variant="ghost" disabled={!distance} onClick={newRoads}>
              Elsewhere
            </Button>
          </>
        )}
        {(isLeading || held !== null) && (
          <Button
            type="button"
            variant="ghost"
            disabled={held === null && !isAway(road)}
            title={held === null ? "Make the end the new home, and go on from it" : "Make what repeats the new home"}
            onClick={() => goOnFrom(held ?? bars - 1)}
          >
            {held === null ? "Go on" : "Keep this"}
          </Button>
        )}
      </div>
    </section>
  );
};

/** Makes a bar home for every part, and leads them to another place from there. */
function goOnFrom(bar: number) {
  keepChordBar(bar);
  keepDrumBar(bar);
  keepMelodicBar(bar);
  heldBar.set(null);
  newRoads();
}

const Row = ({ name, label, now }: { name: TabName; label: string; now: number | null }) => {
  const isOpen = useValue(shownTab) === name;
  const road = useValue(journey);
  const held = useValue(heldBar);
  useValue(knobsChanged);
  useValue(harmony.key);
  useValue(drums);
  useValue(melodics.state);
  return (
    <div
      className={isOpen ? "map-row open" : "map-row"}
      style={{ "--places": placesOf(road).length } as CSSProperties}
      role="group"
      aria-label={label}
    >
      <button type="button" className="map-name" aria-pressed={isOpen} onClick={() => chooseTab(name)}>
        {label}
      </button>
      {placesOf(road).map((bar) => (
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
