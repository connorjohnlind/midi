import { buildLanes, type Macros, STEPS } from "@connorjohnlind/midi";
import { Button, Knob, Select, type StepLevel, StepRow, useValue } from "@connorjohnlind/ui";
import { BarsSelect, ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { TakeNotice } from "../../Notice.tsx";
import { useIsFromLink, useIsOn, useSongStep } from "../../hooks.ts";
import { swing } from "../../services.ts";
import { TakeButton } from "../../TakeButton.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { macrosFor, setMacro } from "./controls.ts";
import { changeDrums, drums, drumsPlayer, drumsTake, OWN_CHANNELS, padOf, takeBars } from "./drums.ts";
import { drumFor, type DrumPattern } from "./pattern.ts";

const COLUMNS = 16;
const LANE_HEIGHT = 24;
const PADS = Array.from({ length: 16 }, (_, i) => ({ value: i, label: `Pad ${i + 1}` }));
const PAD_NOTES = [
  { value: 0, label: "Tracks 1–16" },
  { value: OWN_CHANNELS, label: "Channels 1–16" },
  { value: 60, label: "Notes from middle C" },
];
export const DrumsTab = () => {
  const { channel, firstNote } = useValue(drums);
  return (
    <>
      <DrumSequencer />
      <section className="settings" aria-label="Drums output">
        {firstNote !== OWN_CHANNELS && (
          <ChannelSelect label="Channel" value={channel} onValueChange={(next) => changeDrums({ channel: next })} />
        )}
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
  const bars = useValue(takeBars);

  return (
    <>
      <div className="actions take-actions">
        <PlayButton player={drumsPlayer} />
        <TakeButton take={drumsTake} length={bars * STEPS} />
        <BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />
      </div>
      <TakeNotice player={drumsPlayer} take={drumsTake} length={bars * STEPS} />
      <div className="card lanes">
        {pattern ? <WrittenLanes pattern={pattern} /> : <GeneratedLanes macros={macros} />}
      </div>
      {!(pattern && isFromLink) && (
        <div className="actions">
          <Button
            type="button"
            variant="ghost"
            onClick={() => changeDrums({ seed: Math.floor(Math.random() * 2 ** 31), pattern: null })}
          >
            New pattern
          </Button>
        </div>
      )}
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
  const isOn = useIsOn(drumsPlayer);
  const { phase } = useValue(drumsTake.state);
  const step = useSongStep(isOn || phase === "recording");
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
