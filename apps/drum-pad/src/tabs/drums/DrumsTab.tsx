import { buildLanes, MACROS } from "@connorjohnlind/midi/engine";
import { Button, Knob, Select, StepRow, Toggle, useValue } from "@connorjohnlind/midi/ui";
import { useState } from "react";
import { ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { useCurrentStep } from "../../hooks.ts";
import { swing } from "../../services.ts";
import { changeDrums, drums, drumsPlayer } from "./drums.ts";
import { PadGrid } from "./PadGrid.tsx";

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
  const { seed, voices, ...state } = useValue(drums);
  const macros = { ...state.macros, swing: useValue(swing) };
  const step = useCurrentStep(drumsPlayer);
  const change = (i: number, part: Partial<(typeof voices)[number]>) =>
    changeDrums({ voices: voices.map((voice, at) => (at === i ? { ...voice, ...part } : voice)) });

  return (
    <>
      <div className="actions">
        <PlayButton player={drumsPlayer} />
        <Button
          type="button"
          variant="ghost"
          onClick={() => changeDrums({ seed: Math.floor(Math.random() * 2 ** 31) })}
        >
          New pattern
        </Button>
      </div>
      <div className="card lanes">
        {buildLanes(seed, macros).map(({ hits, pulses, steps, rotation }, i) => {
          const { pad, muted } = voices[i];
          return (
            <div key={i}>
              <div className="lane-head">
                <Select
                  label={`Pad for line ${i + 1}`}
                  hideLabel
                  options={PADS}
                  value={pad}
                  onValueChange={(next) => change(i, { pad: next })}
                  style={{ width: 92 }}
                />
                <span>
                  {pulses} in {steps}
                  {rotation ? `, shifted ${rotation}` : ""}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={muted}
                  aria-label={`Mute line ${i + 1}`}
                  onClick={() => change(i, { muted: !muted })}
                >
                  {muted ? "Muted" : "Mute"}
                </Button>
              </div>
              <StepRow
                label={`Line ${i + 1}`}
                steps={hits.map((hit) => (hit ? "normal" : null))}
                current={step === null ? null : step % steps}
                columns={COLUMNS}
                height={LANE_HEIGHT}
                muted={muted}
              />
            </div>
          );
        })}
      </div>
      <div className="card">
        <KnobGroup columns={3}>
          {MACROS.map(({ id, label, start }) => (
            <Knob
              key={id}
              label={label}
              centerLabel={String(Math.round(macros[id] * 100))}
              value={macros[id]}
              start={start}
              onChange={(value) =>
                id === "swing" ? swing.set(value) : changeDrums({ macros: { ...drums.get().macros, [id]: value } })
              }
            />
          ))}
        </KnobGroup>
      </div>
    </>
  );
};
