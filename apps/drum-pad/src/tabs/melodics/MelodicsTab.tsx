import { cellAt, cycleBars, lanesOf, type LineId, type Mode, NOTE_NAMES, START, STEPS } from "@connorjohnlind/midi";
import { Button, Knob, Select, type StepLevel, StepRow, Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { BarsSelect, ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { useIsFromLink, useIsOn, useSongStep } from "../../hooks.ts";
import { harmony, swing } from "../../services.ts";
import { TakeButton, TakeWarning } from "../../TakeButton.tsx";
import { barsText } from "../../text.ts";
import { setKnob } from "./controls.ts";
import { hintOf, KNOB_ROWS, labelOf } from "./knobs.ts";
import { melodics, melodicsPlayer, melodicsTake, startRow, TAKE_BARS, takeBars, WRITTEN_KNOBS } from "./melodics.ts";
import { NotesLane } from "./NotesLane.tsx";
import { WrittenNotes } from "./WrittenNotes.tsx";
import "./melodics.css";

const LANE_HEIGHT = 18;
const LINES = [
  { value: "0", label: "A" },
  { value: "1", label: "B" },
];
const MOVES = [
  { value: "step", label: "Every step" },
  { value: "hit", label: "Every hit" },
];
const KEYS = (["minor", "major"] as Mode[]).flatMap((mode) =>
  NOTE_NAMES.map((name, root) => ({ value: `${root} ${mode}`, label: `${name} ${mode}` })),
);

export const MelodicsTab = () => {
  const [id, setId] = useState<LineId>(0);
  const { lines, linked, restart } = useValue(melodics.state);
  const key = useValue(harmony.key);
  const sharedSwing = useValue(swing);
  const isOn = useIsOn(melodicsPlayer);
  const { phase } = useValue(melodicsTake.state);
  const songStep = useSongStep(isOn || phase === "recording");
  const bars = useValue(takeBars);

  const { channel, muted, everyHit, written } = lines[id];
  const isFromLink = useIsFromLink("melodics");
  const hasWritten = lines.some((line) => line.written);
  const followsA = linked && id === 1;
  const row = melodics.rowOf(id);
  const canGoBack = lines[followsA ? 0 : id].past.length > 0;
  const knobs = { ...lines[id].knobs, swing: sharedSwing };
  const lanes = lanesOf(row, knobs);
  const chord = harmony.chordAt(songStep ?? 0);
  const step = songStep === null ? null : melodics.laneStep(songStep);
  const note = songStep === null || muted ? null : melodics.noteOf(id, songStep);
  // During rests the row waits in "every hit", so only a note shows its place.
  const cell = note?.cell ?? (step === null || everyHit ? null : cellAt(step, knobs));

  const lane = (name: string, steps: boolean[], level: StepLevel) => (
    <Lane name={name} length={steps.length}>
      <StepRow
        label={name}
        steps={steps.map((on) => (on ? level : null))}
        current={step === null ? null : step % steps.length}
        columns={STEPS}
        height={LANE_HEIGHT}
      />
    </Lane>
  );

  return (
    <>
      <div className="actions take-actions">
        <PlayButton player={melodicsPlayer} />
        <TakeButton take={melodicsTake} length={bars * STEPS} />
        <BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />
      </div>
      <TakeWarning take={melodicsTake} length={bars * STEPS} />
      <div className="actions">
        <Toggle
          options={LINES}
          value={String(id)}
          onValueChange={(next) => setId(Number(next) as LineId)}
          ariaLabel="Line"
          size="compact"
          uniformWidth
          fullWidth
        />
        <Button
          type="button"
          variant="ghost"
          aria-pressed={muted}
          onClick={() => melodics.change(id, { muted: !muted })}
        >
          {muted ? "Unmute" : "Mute"} {id ? "B" : "A"}
        </Button>
      </div>

      {written ? (
        <WrittenNotes line={written} step={songStep} muted={muted} />
      ) : (
        <div className="card lane-list" style={{ opacity: muted ? 0.5 : 1 }}>
          <Lane name="Notes" length={lanes.notes}>
            <NotesLane
              row={row}
              knobs={knobs}
              length={lanes.notes}
              current={cell}
              sounding={note !== null}
              onChange={(next, isMore) => melodics.setRow(id, next, !isMore)}
            />
          </Lane>
          {lane("Gate", lanes.gate, "normal")}
          {lane("Mask", lanes.mask, "soft")}
          {lane("Accent", lanes.accent, "normal")}
          {lane("Slide", lanes.slide, "normal")}
          {lane("Octave", lanes.octave, "normal")}
          <p className="lane-foot">
            <span>Repeats after {barsText(cycleBars(knobs))}</span>
            <span>
              Chord <b>{chord.name}</b>
            </span>
          </p>
        </div>
      )}

      {!(written && isFromLink) && (
        <div className="actions">
          <Button type="button" variant="ghost" onClick={() => startRow(id)}>
            New row
          </Button>
          {!written && (
            <Button type="button" variant="ghost" disabled={!canGoBack} onClick={() => melodics.back(id)}>
              Back
            </Button>
          )}
          {!hasWritten && (
            <Button
              type="button"
              variant="ghost"
              aria-pressed={linked}
              onClick={() => melodics.state.set({ ...melodics.state.get(), linked: !linked })}
            >
              {linked ? "Unlink B" : "Link B to A"}
            </Button>
          )}
        </div>
      )}

      <div className="card knob-rows">
        {(written ? [{ title: "", knobs: WRITTEN_KNOBS }] : KNOB_ROWS).map(({ title, knobs: ids }) => (
          <KnobGroup key={title} title={title || undefined} columns={written ? 3 : 4}>
            {ids.map((knob) => (
              <Knob
                key={knob}
                label={labelOf(knob)}
                centerLabel={String(Math.round(knobs[knob] * 100))}
                hint={hintOf(knob, knobs, chord, followsA)}
                value={knobs[knob]}
                start={START[knob]}
                onChange={(value) => setKnob(id, knob, value)}
              />
            ))}
          </KnobGroup>
        ))}
      </div>

      <section className="settings" aria-label="Melodics settings">
        <Select
          label="Key"
          options={KEYS}
          value={`${key.root} ${key.mode}`}
          onValueChange={(next) => {
            const [root, mode] = next.split(" ");
            harmony.key.set({ root: Number(root), mode: mode as Mode });
          }}
        />
        <ChannelSelect
          label={`Line ${id ? "B" : "A"} channel`}
          value={channel}
          onValueChange={(next) => melodics.change(id, { channel: next })}
        />
        {!written && (
          <>
            <Choice label="Notes move">
              <Toggle
                options={MOVES}
                value={everyHit ? "hit" : "step"}
                onValueChange={(next) => melodics.change(id, { everyHit: next === "hit" })}
                ariaLabel="Notes move"
                size="xs"
                uniformWidth
                fullWidth
              />
            </Choice>
            <Choice label="Restart every 8 bars">
              <Toggle
                options={[
                  { value: "off", label: "Off" },
                  { value: "on", label: "On" },
                ]}
                value={restart ? "on" : "off"}
                onValueChange={(next) => melodics.state.set({ ...melodics.state.get(), restart: next === "on" })}
                ariaLabel="Restart every 8 bars"
                size="xs"
                uniformWidth
                fullWidth
              />
            </Choice>
          </>
        )}
      </section>
    </>
  );
};

const Lane = ({ name, length, children }: { name: string; length: number; children: ReactNode }) => (
  <div className="lane">
    <span>
      {name}
      <small>{length} steps</small>
    </span>
    {children}
  </div>
);

const Choice = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="choice">
    <span>{label}</span>
    {children}
  </div>
);
