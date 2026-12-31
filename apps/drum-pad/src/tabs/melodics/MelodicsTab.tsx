import { cellAt, lanesOf, type LineId, type Mode, NOTE_NAMES, STEPS } from "@connorjohnlind/midi";
import { Button, Select, type StepLevel, StepRow, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect } from "react";
import { BarsSelect, ChannelSelect, Choice, Lane, MuteButton } from "../../components.tsx";
import { useIsOn, useIsWide, useSongStep } from "../../hooks.ts";
import { harmony, swing } from "../../services.ts";
import { goToPage } from "../../surface.ts";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { LINE_NAMES, shownLine } from "./controls.ts";
import { melodics, melodicsPlayer, melodicsTake, startRow, takeBars } from "./melodics.ts";
import { NotesLane } from "./NotesLane.tsx";
import { keyboardChannel, openLine, songStepNow } from "./phrase.ts";
import { PhraseEditor, PhraseTools } from "./PhraseEditor.tsx";
import { WrittenNotes } from "./WrittenNotes.tsx";
import "./melodics.css";

const LANE_HEIGHT = { wide: 38, narrow: 24 };
const LINES = [
  { value: "0", label: "A" },
  { value: "1", label: "B" },
];
const MOVES = [
  { value: "step", label: "Every step" },
  { value: "hit", label: "Every hit" },
];
const OFF_ON = [
  { value: "off", label: "Off" },
  { value: "on", label: "On" },
];
const KEYBOARDS = [
  { value: 0, label: "Its own port" },
  ...Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: `Channel ${i + 1}` })),
];
const KEYS = (["minor", "major"] as Mode[]).flatMap((mode) =>
  NOTE_NAMES.map((name, root) => ({ value: `${root} ${mode}`, label: `${name} ${mode}` })),
);

export const MelodicsTab = () => {
  const id = useValue(shownLine);
  const { lines, linked, restart } = useValue(melodics.state);
  const key = useValue(harmony.key);
  const sharedSwing = useValue(swing);
  const isOn = useIsOn(melodicsPlayer);
  const { phase } = useValue(melodicsTake.state);
  const songStep = useSongStep(isOn || phase === "recording");
  const bars = useValue(takeBars);

  const { channel, muted, everyHit } = lines[id];
  const source = melodics.sourceOf(id);
  const isPhrase = source === "phrase";
  const written = source === "written" ? lines[id].written! : null;
  const keyboard = useValue(keyboardChannel);
  const row = melodics.rowOf(id);
  const knobs = { ...lines[id].knobs, swing: sharedSwing };
  const lanes = lanesOf(row, knobs);
  const step = songStep === null ? null : melodics.laneStep(songStep);
  const note = songStep === null || muted ? null : melodics.noteOf(id, songStep);
  // During rests the row waits in "every hit", so only a note shows its place.
  const cell = note?.cell ?? (step === null || everyHit ? null : cellAt(step, knobs));

  useEffect(() => {
    openLine.set(isPhrase ? id : null);
    return () => openLine.set(null);
  }, [id, isPhrase]);

  const laneHeight = useIsWide() ? LANE_HEIGHT.wide : LANE_HEIGHT.narrow;
  const lane = (name: string, steps: boolean[], level: StepLevel) => (
    <Lane name={name} text={`${steps.length} steps`}>
      <StepRow
        label={name}
        steps={steps.map((on) => (on ? level : null))}
        current={step === null ? null : step % steps.length}
        columns={STEPS}
        height={laneHeight}
      />
    </Lane>
  );
  const name = LINE_NAMES[id];

  return (
    <TabPage
      player={melodicsPlayer}
      take={melodicsTake}
      length={bars * STEPS}
      lengthMenu={<BarsSelect label="Record length" options={TAKE_BARS} value={bars} onValueChange={takeBars.set} />}
      head={
        <>
          <Toggle
            options={LINES}
            value={String(id)}
            onValueChange={(next) => shownLine.set(Number(next) as LineId)}
            ariaLabel="Line"
            uniformWidth
            fullWidth
          />
          <Toggle
            options={[
              { value: "given", label: lines[id].written ? "From link" : "Row" },
              { value: "own", label: "My notes" },
            ]}
            value={isPhrase ? "own" : "given"}
            onValueChange={(next) => {
              melodics.usePhrase(id, next === "own", songStepNow());
              // The knobs that make a row, or one for each note.
              goToPage(next === "own" ? "write" : "core");
            }}
            ariaLabel="What the line plays"
            uniformWidth
            fullWidth
          />
          <MuteButton name={name} muted={muted} onClick={() => melodics.change(id, { muted: !muted })} />
        </>
      }
      foot={
        isPhrase ? (
          <PhraseTools id={id} isLink={Boolean(lines[id].written)} />
        ) : (
          <>
            <Button type="button" variant="ghost" disabled={source !== "row"} onClick={() => startRow(id)}>
              New row
            </Button>
            <Button type="button" variant="ghost" disabled={!melodics.canGoBack(id)} onClick={() => melodics.back(id)}>
              Back
            </Button>
          </>
        )
      }
      settings={
        <>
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
            label={`${name} channel`}
            value={channel}
            onValueChange={(next) => melodics.change(id, { channel: next })}
          />
          {isPhrase && (
            <Select label="MIDI keyboard" options={KEYBOARDS} value={keyboard} onValueChange={keyboardChannel.set} />
          )}
          {isPhrase && (
            <Switch
              label="Chords move them"
              value={melodics.followsChords(id)}
              onValueChange={(next) => melodics.setFollows(id, next)}
            />
          )}
          {source === "row" && (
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
          )}
          {source !== "written" && (
            <Switch
              label="Restart every 8 bars"
              value={restart}
              onValueChange={(next) => melodics.state.set({ ...melodics.state.get(), restart: next })}
            />
          )}
          {!lines.some((line) => line.written) && (
            <Switch
              label="B plays A’s notes"
              value={linked}
              onValueChange={(next) => melodics.state.set({ ...melodics.state.get(), linked: next })}
            />
          )}
        </>
      }
    >
      {isPhrase ? (
        <PhraseEditor id={id} step={songStep} />
      ) : written ? (
        <WrittenNotes line={written} step={songStep} muted={muted} />
      ) : (
        <div className="lane-list" style={{ opacity: muted ? 0.5 : 1 }}>
          <Lane name="Notes" text={`${lanes.notes} steps`}>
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
        </div>
      )}
    </TabPage>
  );
};

type SwitchProps = { label: string; value: boolean; onValueChange: (value: boolean) => void };
const Switch = ({ label, value, onValueChange }: SwitchProps) => (
  <Choice label={label}>
    <Toggle
      options={OFF_ON}
      value={value ? "on" : "off"}
      onValueChange={(next) => onValueChange(next === "on")}
      ariaLabel={label}
      size="xs"
      uniformWidth
      fullWidth
    />
  </Choice>
);
