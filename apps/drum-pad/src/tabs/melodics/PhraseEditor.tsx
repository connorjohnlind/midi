import {
  isNote,
  KEYS_ABOVE,
  type LineId,
  lowestKey,
  MOST_PHRASE_STEPS,
  mod,
  shiftSteps,
  startsOf,
  stepsIn,
  STEPS,
} from "@connorjohnlind/midi";
import { buildScaleDegreeByPitchClass, Button, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { KeyDots } from "../../KeyDots.tsx";
import { Keyboard } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { barsText } from "../../text.ts";
import { stepsText } from "./knobs.ts";
import { melodics } from "./melodics.ts";
import {
  addNote,
  choose,
  chosen,
  clearNotes,
  copyLine,
  goBack,
  readPhrase,
  removeNote,
  toggleRest,
  togglePin,
  writeKey,
} from "./phrase.ts";
import { WrittenNotes } from "./WrittenNotes.tsx";

const OCTAVE = 12;

type PhraseProps = {
  id: LineId;
  /** The step of the song playing now, or null. */
  step: number | null;
};

/** The notes you wrote on a roll and on 25 keys, and the buttons for the chosen one. */
export const PhraseEditor = ({ id, step }: PhraseProps) => {
  const slot = useValue(chosen)[id];
  const { slots, played, knobs, muted, since, noteOf, sounding } = readPhrase(id, step)!;
  const total = stepsIn(slots);
  const loop = stepsIn(played);
  const { count, all } = melodics.loopOf(id);
  const starts = startsOf(slots);
  const now = slots[slot];
  const low = lowestKey(knobs);

  const degrees = buildScaleDegreeByPitchClass(harmony.key.get().root);
  const target = isNote(now) ? noteOf(now, slot) : null;
  const written = new Set(slots.flatMap((each, i) => (isNote(each) ? [noteOf(each, i)] : [])));
  if (sounding !== null) written.add(sounding);
  const marks = [...written].map((note) => ({
    note,
    label: degrees[note % OCTAVE],
    className: `${note === sounding ? "on full" : "on"}${note === target ? " chosen" : ""}`,
  }));

  return (
    <>
      {total ? (
        <WrittenNotes
          line={melodics.phraseLine(id, step ?? 0)!}
          step={step === null || !loop ? null : mod(since - shiftSteps(knobs), loop)}
          until={loop}
          muted={muted}
          chosen={now.length ? { step: starts[slot], length: now.length } : null}
          onChoose={(at) =>
            choose(
              id,
              starts.findLastIndex((start, i) => slots[i].length > 0 && start <= at),
            )
          }
        />
      ) : (
        <p className="phrase-empty">No notes yet. Press a key to write the first one.</p>
      )}
      <div className="phrase-keys">
        <div className="piano-head">
          <strong>Keys</strong>
          <span>
            {fullName(low)} to {fullName(low + KEYS_ABOVE)}
          </span>
        </div>
        <KeyDots low={low} />
        <Keyboard
          low={low}
          label={`Keys to write note ${slot + 1}`}
          marks={marks}
          onPress={(note) => writeKey(id, note)}
        />
      </div>
      <p className="phrase-info" role="status">
        <span>
          Note {slot + 1}: {!now.length ? "empty" : `${now.on ? fullName(target!) : "rest"}, ${stepsText(now.length)}`}
          {now.pinned ? ", pinned" : ""}
        </span>
        <span>
          {lengthText(loop)}
          {count < all ? `, ${count} of ${all} notes` : ""}
        </span>
      </p>
      <div className="actions phrase-actions">
        <Action onClick={() => toggleRest(id, slot)}>{isNote(now) ? "Rest" : "Note"}</Action>
        <Action onClick={() => togglePin(id, slot)}>{now.pinned ? "Unpin" : "Pin"}</Action>
        <Action off={!now.length || !slots.some(({ length }) => !length)} onClick={() => addNote(id)}>
          Add
        </Action>
        <Action off={!now.length} onClick={() => removeNote(id)}>
          Delete
        </Action>
      </div>
    </>
  );
};

const lengthText = (steps: number) => {
  const text = steps && steps % STEPS === 0 ? barsText(steps / STEPS) : stepsText(steps);
  return `Loop: ${text}${steps === MOST_PHRASE_STEPS ? ", the longest" : ""}`;
};

type ActionProps = { off?: boolean; onClick: () => void; children: ReactNode };
const Action = ({ off, onClick, children }: ActionProps) => (
  <Button type="button" variant="ghost" disabled={off} onClick={onClick}>
    {children}
  </Button>
);

/** Undo, start over, or copy what the row or the link plays. */
export const PhraseTools = ({ id, isLink }: { id: LineId; isLink: boolean }) => (
  <>
    <Action off={!melodics.canGoBack(id)} onClick={() => goBack(id)}>
      Back
    </Action>
    <Action off={!stepsIn(melodics.slotsOf(id)!)} onClick={() => clearNotes(id)}>
      Clear
    </Action>
    <Action onClick={() => copyLine(id)}>{isLink ? "Copy link" : "Copy row"}</Action>
    <Action onClick={melodics.lineUp}>Line up</Action>
  </>
);
