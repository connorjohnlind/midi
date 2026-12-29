import { buildLanes, type Macros } from "@connorjohnlind/midi";
import { Button, Knob, Select, type StepLevel, StepRow, Toggle, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { PlayNotice } from "../../Notice.tsx";
import { useIsFromLink, useCurrentStep } from "../../hooks.ts";
import { swing } from "../../services.ts";
import { macrosFor, setMacro } from "./controls.ts";
import { changeDrums, drums, drumsPlayer, padOf } from "./drums.ts";
import { PadGrid } from "./PadGrid.tsx";
import { drumFor, type DrumPattern } from "./pattern.ts";

const COLUMNS = 16;
const LANE_HEIGHT = 24;
const PADS = Array.from({ length: 16 }, (_, i) => ({ value: i, label: `Pad ${i + 1}` }));
const PAD_NOTES = [
  { value: 0, label: "Tracks 1–16" },
  { value: 60, label: "Notes from middle C" },
];
const VIEWS = [
  { value: "sequencer", label: "Sequencer" },
  { value: "pads", label: "Pads" },
];

export const DrumsTab = () => {
  const [view, setView] = useState("sequencer");
  const { channel, firstNote } = useValue(drums);
  return (
    <>
      <Toggle options={VIEWS} value={view} onValueChange={setView} ariaLabel="Drums view" uniformWidth fullWidth />
      {view === "pads" ? <PadGrid /> : <DrumSequencer />}
      <section className="settings" aria-label="Drums output">
        <ChannelSelect label="Channel" value={channel} onValueChange={(next) => changeDrums({ channel: next })} />
        <Select
          label="Pads play"
          options={PAD_NOTES}
          value={firstNote}
          onValueChange={(next) => changeDrums({ firstNote: next })}
        />
      </section>
    </>
  );
};

const DrumSequencer = () => {
  const { pattern, ...state } = useValue(drums);
  const macros = { ...state.macros, swing: useValue(swing) };
  const isFromLink = useIsFromLink("drums");

  return (
    <>
      <div className="actions">
        <PlayButton player={drumsPlayer} />
        {!(pattern && isFromLink) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => changeDrums({ seed: Math.floor(Math.random() * 2 ** 31), pattern: null })}
          >
            New pattern
          </Button>
        )}
      </div>
      <PlayNotice player={drumsPlayer} />
      <div className="card lanes">
        {pattern ? <WrittenLanes pattern={pattern} /> : <GeneratedLanes macros={macros} />}
      </div>
      <div className="card">
        <KnobGroup columns={3}>
          {macrosFor(pattern).map(({ id, label, start }) => (
            <Knob
              key={id}
              label={label}
              centerLabel={String(Math.round(macros[id] * 100))}
              value={macros[id]}
              start={start}
              onChange={(value) => setMacro(id, value)}
            />
          ))}
        </KnobGroup>
      </div>
    </>
  );
};

const GeneratedLanes = ({ macros }: { macros: Macros }) => {
  const { seed, voices } = useValue(drums);
  const change = (i: number, part: Partial<(typeof voices)[number]>) =>
    changeDrums({ voices: voices.map((voice, at) => (at === i ? { ...voice, ...part } : voice)) });
  return buildLanes(seed, macros).map(({ hits, pulses, steps, rotation }, i) => (
    <Lane
      key={i}
      name={`line ${i + 1}`}
      about={`${pulses} in ${steps}${rotation ? `, shifted ${rotation}` : ""}`}
      steps={hits.map((hit) => (hit ? "normal" : null))}
      {...voices[i]}
      onChange={(part) => change(i, part)}
    />
  ));
};

const WrittenLanes = ({ pattern }: { pattern: DrumPattern }) => {
  const { pads } = useValue(drums);
  return pattern.map(({ name, velocities, muted }, i) => (
    <Lane
      key={name}
      name={drumFor(name).label}
      about={drumFor(name).label}
      steps={velocities.map(levelOf)}
      pad={padOf(name)}
      muted={muted}
      onChange={({ pad, muted }) => {
        if (pad !== undefined) changeDrums({ pads: { ...pads, [name]: pad } });
        if (muted !== undefined) {
          changeDrums({ pattern: pattern.map((row, at) => (at === i ? { ...row, muted } : row)) });
        }
      }}
    />
  ));
};

const levelOf = (velocity: number): StepLevel | null =>
  velocity ? (velocity < 75 ? "soft" : velocity < 110 ? "normal" : "accent") : null;

type LaneProps = {
  name: string;
  about: string;
  steps: (StepLevel | null)[];
  pad: number;
  muted: boolean;
  onChange: (part: { pad?: number; muted?: boolean }) => void;
};

const Lane = ({ name, about, steps, pad, muted, onChange }: LaneProps) => {
  const step = useCurrentStep(drumsPlayer);
  return (
    <div>
      <div className="lane-head">
        <Select
          label={`Pad for ${name}`}
          hideLabel
          options={PADS}
          value={pad}
          onValueChange={(next) => onChange({ pad: next })}
          style={{ width: 92 }}
        />
        <span>{about}</span>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={muted}
          aria-label={`Mute ${name}`}
          onClick={() => onChange({ muted: !muted })}
        >
          {muted ? "Muted" : "Mute"}
        </Button>
      </div>
      <StepRow
        label={name[0].toUpperCase() + name.slice(1)}
        steps={steps}
        current={step === null ? null : step % steps.length}
        columns={COLUMNS}
        height={LANE_HEIGHT}
        muted={muted}
      />
    </div>
  );
};
