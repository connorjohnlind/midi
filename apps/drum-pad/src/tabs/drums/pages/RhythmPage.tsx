import { drumVelocityAt, loopOf, placesOf, sideAt, STEPS, tickOf, TICKS_PER_STEP } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useRef } from "react";
import { swing } from "../../../services.ts";
import { newHits, setCount, shapeAll, spreadEvenly, startOf, turn, turnAll, valueOf } from "../actions.ts";
import { drums, labelOf, linesNow } from "../drums.ts";
import { Loudness } from "./Loudness.tsx";
import { dragOn, Slider, Stepper, useChosenName, useLoopStep } from "./shared.tsx";

const BAR_TICKS = STEPS * TICKS_PER_STEP;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const change = (value: number) =>
  value === 0.5 ? "as is" : `${value > 0.5 ? "+" : "−"}${Math.round(Math.abs(value - 0.5) * 200)}%`;

/** Where the hits fall, then how they are played. */
export const RhythmPage = () => {
  const { forAll } = useValue(drums);
  const name = useChosenName();
  return (
    <div className="page">
      <Toggle
        options={[
          { value: "all", label: "Whole beat" },
          { value: "one", label: name },
        ]}
        value={forAll ? "all" : "one"}
        onValueChange={(next) => shapeAll(next === "all")}
        ariaLabel="The controls change"
        size="compact"
        uniformWidth
        fullWidth
      />
      {forAll ? <AllDensity /> : <LineDensity />}
      <Feel />
    </div>
  );
};

const AllDensity = () => {
  const { all } = useValue(drums);
  return (
    <>
      <h2>Where the hits fall</h2>
      <Slider
        label="Density"
        text={change(all.density)}
        ends={["Fewer hits", "More hits"]}
        value={all.density}
        start={0.5}
        onChange={(value) => turnAll("density", Math.abs(value - 0.5) < 0.02 ? 0.5 : value)}
      />
      <Slider
        label="Shift"
        text={percent(all.shift)}
        ends={["In place", "Lines move apart"]}
        value={all.shift}
        start={0}
        onChange={(value) => turnAll("shift", value)}
      />
      <Slider
        label="Loops"
        text={percent(all.loops)}
        ends={["Same length", "Shorter, so they drift"]}
        value={all.loops}
        start={0}
        onChange={(value) => turnAll("loops", value)}
      />
    </>
  );
};

/** Drag the level, and see which hits come and go. */
const LineDensity = () => {
  const { beats, all, chosen, morph } = useValue(drums);
  const line = beats[sideAt(morph)][chosen];
  const { cells } = linesNow()[chosen];
  const places = placesOf(line, chosen, all);
  const steps = places.length;
  const count = Math.round(line.knobs.density * loopOf(line));
  const step = useLoopStep(steps);
  const drags = useRef(0);
  const written = cells.filter(({ written }) => written).length;
  return (
    <>
      <h2>Where the hits fall. Drag the line, tall steps play first</h2>
      <div
        className="order"
        role="slider"
        tabIndex={0}
        aria-label="Hits"
        aria-valuemin={0}
        aria-valuemax={steps}
        aria-valuenow={count}
        onKeyDown={(event) => {
          const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          setCount(count + by);
        }}
        {...dragOn(({ y, isFirst }) => {
          if (isFirst) drags.current++;
          const next = Math.round((1 - y) * steps);
          if (next !== count) setCount(next, `level ${drags.current}`);
        })}
      >
        {places.map((place, at) => (
          <div key={at} className={`order-step${at % 4 ? "" : " beat"}${at === step ? " now" : ""}`}>
            <i
              className={cells[at]?.written !== null ? (cells[at]?.written ? "on" : "") : cells[at].hit ? "on" : ""}
              style={{ height: `${(1 - place / steps) * 100}%` }}
            />
            {cells[at]?.written !== null && <b />}
          </div>
        ))}
        <span className="level" style={{ bottom: `${(1 - count / steps) * 100}%` }} />
      </div>
      <div className="page-row three">
        <Stepper
          label={written ? `+ ${written} written` : `in ${steps}`}
          text={`${count} ${count === 1 ? "hit" : "hits"}`}
          less={{ label: "One hit less", sign: "−", isOff: !count, onClick: () => setCount(count - 1) }}
          more={{ label: "One hit more", sign: "+", isOff: count >= steps, onClick: () => setCount(count + 1) }}
        />
        <Button type="button" variant="ghost" onClick={spreadEvenly}>
          Spread evenly
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            shapeAll(false);
            newHits();
          }}
        >
          New hits
        </Button>
      </div>
    </>
  );
};

/** Late, louder on the beat, or with some hits left out. */
const Feel = () => {
  const { beats, parts, chosen, forAll } = useValue(drums);
  const late = useValue(swing);
  const lines = linesNow();
  const shown = parts.map((_, i) => i);
  const step = useLoopStep(STEPS);
  const start = startOf("accent");
  return (
    <>
      <h2>{forAll ? "How they are played" : "How they are played. Drag up for louder, down to silence"}</h2>
      {forAll ? (
        <div className="feel" role="img" aria-label="Where each hit falls in a bar, and how loud it is">
          {shown.map((i) => (
            <div key={i} className={parts[i].muted ? "feel-row muted" : "feel-row"} title={labelOf(parts[i], i)}>
              {lines[i].cells.length > 0 &&
                Array.from({ length: STEPS }, (_, at) => {
                  const { hit } = lines[i].cells[at % lines[i].cells.length];
                  if (!hit) return null;
                  const kept = drumVelocityAt(
                    beats,
                    [...lines].map((line) => ({ ...line, drop: 0 })),
                    i,
                    at,
                  );
                  const isKept = drumVelocityAt(beats, lines, i, at) > 0;
                  return (
                    <i
                      key={at}
                      className={`${isKept ? "" : "out"}${at === step ? " now" : ""}`}
                      style={{ left: percentAt(tickOf(at, late)), height: `${(kept / 127) * 100}%` }}
                    />
                  );
                })}
            </div>
          ))}
        </div>
      ) : (
        <Loudness cells={lines[chosen].cells} />
      )}{" "}
      {forAll && (
        <Slider
          label="Swing"
          text={percent(late)}
          ends={["Straight", "Triplet"]}
          value={late}
          start={0}
          onChange={(value) => turnAll("swing", value)}
        />
      )}
      <Slider
        label="Accent"
        text={percent(valueOf("accent"))}
        ends={["All the same", "Strong beats louder"]}
        value={valueOf("accent")}
        start={start}
        onChange={(value) => turn("accent", value)}
      />
      <Slider
        label="Drop"
        text={percent(valueOf("drop"))}
        ends={["Every hit plays", "Weak hits left out"]}
        value={valueOf("drop")}
        start={0}
        onChange={(value) => turn("drop", value)}
      />
    </>
  );
};
const percentAt = (tick: number) => `${(tick / BAR_TICKS) * 100}%`;
