import { cellAt, lanesOf, type LineId, type Mode, NOTE_NAMES, START, STEPS } from "@connorjohnlind/midi";
import { Button, Knob, Select, type StepLevel, StepRow, Toggle, useValue } from "@connorjohnlind/ui";
import { Fragment, type ReactNode, useEffect } from "react";
import { BarsSelect, ChannelSelect, KnobGroup, PlayButton } from "../../components.tsx";
import { useIsFromLink, useIsOn, useSongStep } from "../../hooks.ts";
import { harmony, swing } from "../../services.ts";
import { TakeNotice } from "../../Notice.tsx";
import { TakeButton } from "../../TakeButton.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { setKnob, shownLine } from "./controls.ts";
import { hintOf, KNOB_ROWS, labelOf, PHRASE_KNOBS } from "./knobs.ts";
import { melodics, melodicsPlayer, melodicsTake, startRow, takeBars, WRITTEN_KNOBS } from "./melodics.ts";
import { NotesLane } from "./NotesLane.tsx";
import { keyboardChannel, openLine, page, songStepNow } from "./phrase.ts";
import { LineUp, LoopKnob, PhraseEditor, PhraseKnobs, PhrasePages, PhraseTools } from "./PhraseEditor.tsx";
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
  const phrasePage = useValue(page);
  const keyboard = useValue(keyboardChannel);
  const isFromLink = useIsFromLink("melodics");
  const hasWritten = lines.some((line) => line.written);
  const followsA = linked && id === 1;
  const row = melodics.rowOf(id);
  const knobs = { ...lines[id].knobs, swing: sharedSwing };
  const lanes = lanesOf(row, knobs);
  const chord = harmony.chordAt(songStep ?? 0);
  const step = songStep === null ? null : melodics.laneStep(songStep);
  const note = songStep === null || muted ? null : melodics.noteOf(id, songStep);
  // During rests the row waits in "every hit", so only a note shows its place.
  const cell = note?.cell ?? (step === null || everyHit ? null : cellAt(step, knobs));

  useEffect(() => {
    openLine.set(isPhrase ? id : null);
    return () => openLine.set(null);
  }, [id, isPhrase]);

  const knobRows = {
    row: KNOB_ROWS,
    written: [{ title: "", knobs: WRITTEN_KNOBS }],
    phrase: phrasePage === "shape" ? [{ title: "", knobs: PHRASE_KNOBS }] : [],
  }[source];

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
      <TakeNotice player={melodicsPlayer} take={melodicsTake} length={bars * STEPS} />
      <div className="halves">
        <div className="stack">
          <div className="card line-card">
            <div className="line-head">
              <Toggle
                options={LINES}
                value={String(id)}
                onValueChange={(next) => shownLine.set(Number(next) as LineId)}
                ariaLabel="Line"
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
            <Toggle
              options={[
                { value: "own", label: "My notes" },
                { value: "given", label: lines[id].written ? "From the link" : "Row" },
              ].reverse()}
              value={isPhrase ? "own" : "given"}
              onValueChange={(next) => melodics.usePhrase(id, next === "own", songStepNow())}
              ariaLabel="What the line plays"
              size="compact"
              uniformWidth
              fullWidth
            />
            {isPhrase ? (
              <PhraseEditor id={id} step={songStep} />
            ) : written ? (
              <WrittenNotes line={written} step={songStep} muted={muted} />
            ) : (
              <div className="lane-list" style={{ opacity: muted ? 0.5 : 1 }}>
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
              </div>
            )}
          </div>

          {!(written && isFromLink) && (
            <div className="actions">
              {isPhrase ? (
                <PhraseTools id={id} isLink={Boolean(lines[id].written)} />
              ) : (
                <Button type="button" variant="ghost" onClick={() => startRow(id)}>
                  New row
                </Button>
              )}
              {source === "row" && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!melodics.canGoBack(id)}
                  onClick={() => melodics.back(id)}
                >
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
        </div>
        <div className="card knob-rows">
          {isPhrase && <PhrasePages />}
          {isPhrase && phrasePage !== "shape" && <PhraseKnobs id={id} step={songStep} />}
          {knobRows.map(({ title, knobs: ids }) => (
            <KnobGroup key={title} title={title || undefined} columns={written ? 3 : 4}>
              {ids.map((knob) => (
                <Fragment key={knob}>
                  {isPhrase && knob === "drop" && <LoopKnob id={id} />}
                  <Knob
                    label={labelOf(knob)}
                    centerLabel={String(Math.round(knobs[knob] * 100))}
                    hint={hintOf(knob, knobs, chord, followsA, source)}
                    value={knobs[knob]}
                    start={START[knob]}
                    onChange={(value) => setKnob(id, knob, value)}
                  />
                </Fragment>
              ))}
            </KnobGroup>
          ))}
          {isPhrase && phrasePage === "shape" && <LineUp />}
        </div>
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
        {isPhrase && (
          <Select label="MIDI keyboard" options={KEYBOARDS} value={keyboard} onValueChange={keyboardChannel.set} />
        )}
        {isPhrase && (
          <Choice label="Chords move them">
            <Toggle
              options={OFF_ON}
              value={melodics.followsChords(id) ? "on" : "off"}
              onValueChange={(next) => melodics.setFollows(id, next === "on")}
              ariaLabel="Chords move your notes"
              size="xs"
              uniformWidth
              fullWidth
            />
          </Choice>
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
          <Choice label="Restart every 8 bars">
            <Toggle
              options={OFF_ON}
              value={restart ? "on" : "off"}
              onValueChange={(next) => melodics.state.set({ ...melodics.state.get(), restart: next === "on" })}
              ariaLabel="Restart every 8 bars"
              size="xs"
              uniformWidth
              fullWidth
            />
          </Choice>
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
