import { cellAt, lanesOf, type LineId, STEPS } from "@connorjohnlind/midi";
import { Button, type StepLevel, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect } from "react";
import { BarsSelect, Lane, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { harmony, swing } from "../../services.ts";
import { goToPage } from "../../surface.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { TabPage } from "../../TabPage.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { LINE_NAMES, shownLine } from "./controls.ts";
import { melodics, melodicsPlayer, melodicsTake, startRow, takeBars } from "./melodics.ts";
import { NotesLane } from "./NotesLane.tsx";
import { openLine, songStepNow } from "./phrase.ts";
import { PhraseEditor, PhraseTools } from "./PhraseEditor.tsx";
import { WrittenNotes } from "./WrittenNotes.tsx";
import "./melodics.css";

const LINES = [
  { value: "0", label: "A" },
  { value: "1", label: "B" },
];
export const MelodicsTab = () => {
  const id = useValue(shownLine);
  const { lines } = useValue(melodics.state);
  useValue(harmony.key);
  const sharedSwing = useValue(swing);
  const isOn = useIsOn(melodicsPlayer);
  const { phase } = useValue(melodicsTake.state);
  const songStep = useSongStep(isOn || phase === "recording");
  const bars = useValue(takeBars);

  const { muted, everyHit } = lines[id];
  const source = melodics.sourceOf(id);
  const isPhrase = source === "phrase";
  const written = source === "written" ? lines[id].written! : null;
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

  const lane = (name: string, steps: boolean[], level: StepLevel) => (
    <Lane name={name} text={`${steps.length} steps`}>
      <StepGrid
        label={`${name}: ${steps.filter(Boolean).length} of ${steps.length} steps`}
        steps={steps.map((on) => ({ level: on ? level : undefined }))}
        current={step === null ? null : step % steps.length}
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
