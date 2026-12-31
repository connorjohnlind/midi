import { identify, moveVoice, VOICES } from "@connorjohnlind/midi";
import { buildDegreeByPitchClass, Button, useValue } from "@connorjohnlind/ui";
import { useRef, useState } from "react";
import { useIsOn, useIsWide, useSongStep } from "../../hooks.ts";
import { Keyboard, type KeyMark } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { melodics, melodicsPlayer } from "../melodics/melodics.ts";
import { chords, chordsPlayer, dueAt, performanceAt, remember, selectVoice, setNotes, togglePin } from "./chords.ts";
import { isShown, shiftWindow, windowFor } from "./keys.ts";
import { soundingAt } from "./player.ts";
import { type DrawingProps, moveTo } from "./views.tsx";

const KEYS = 25;
/** How long a melody note stays lit, in 16ths. */
const LIT = 2;
const TOP_VOICE = VOICES - 1;

type Part = { name: string; usual: number; voices: number[] };
const HARMONY: Part = { name: "Harmony", usual: 48, voices: [1, 2, 3, 4] };
const BASS: Part = { name: "Bass", usual: 24, voices: [0] };
const MELODY_LOW = 48;

/**
 * Three 25-key pianos, for the melody, the harmony and the bass. On a phone one is open
 * and the others are strips; choosing a voice opens its piano.
 */
export const Pianos = (props: DrawingProps) => {
  const isWide = useIsWide();
  const [isMelody, setIsMelody] = useState(false);
  const isBass = props.voice === 0;
  const open = (voice: number) => {
    setIsMelody(false);
    if ((voice === 0) !== isBass) selectVoice(voice);
  };
  return (
    <div className="pianos">
      <Melody isOpen={isWide || isMelody} onOpen={() => setIsMelody(true)} />
      <ChordPiano {...props} part={HARMONY} isOpen={isWide || (!isMelody && !isBass)} onOpen={() => open(TOP_VOICE)} />
      <ChordPiano {...props} part={BASS} isOpen={isWide || (!isMelody && isBass)} onOpen={() => open(0)} />
    </div>
  );
};

type FrameProps = {
  name: string;
  low: number;
  isOpen: boolean;
  onOpen: () => void;
  onShift: (octaves: number) => void;
  /** Notes the 25 keys can't show, named beside the piano. */
  outside?: { below: string; above: string };
  above?: React.ReactNode;
  /** Draws the keys, closed or open. */
  children: React.ReactNode;
};

/** A piano's name, range and octave buttons, or only a strip to open it with. */
const Frame = ({ name, low, isOpen, onOpen, onShift, outside, above, children }: FrameProps) => {
  if (!isOpen) {
    return (
      <button
        type="button"
        className="piano-strip"
        aria-label={`Open the ${name.toLowerCase()} piano`}
        onClick={onOpen}
      >
        {name}
        {children}
      </button>
    );
  }
  return (
    <div className="piano-open">
      <div className="piano-head">
        <strong>{name}</strong>
        <span>
          {fullName(low)} to {fullName(low + KEYS - 1)}
        </span>
        {outside && (outside.below || outside.above) && (
          <span>
            {outside.below && `← ${outside.below} `}
            {outside.above && `${outside.above} →`}
          </span>
        )}
        {[-1, 1].map((by) => (
          <Button
            key={by}
            type="button"
            variant="ghost"
            aria-label={`Show the ${name.toLowerCase()} an octave ${by < 0 ? "lower" : "higher"}`}
            disabled={shiftWindow(low, by) === low}
            onClick={() => onShift(by)}
          >
            {by < 0 ? "−" : "+"}
          </Button>
        ))}
      </div>
      {above}
      {children}
    </div>
  );
};

/** The names of a chord's notes as `Piano` writes them, counted from its root. */
function degreesOf(notes: number[]) {
  const { root } = identify(notes);
  const has = (...steps: number[]) => notes.some((note) => steps.includes((note - root + 120) % 12));
  return buildDegreeByPitchClass(root % 12, has(10, 11), has(3) && !has(4), has(3, 4));
}

/** What Melodics plays, over the notes of the chord that is due. */
const Melody = ({ isOpen, onOpen }: { isOpen: boolean; onOpen: () => void }) => {
  const { lines } = useValue(melodics.state);
  const { loop, selected } = useValue(chords);
  useValue(harmony.key);
  const [low, setLow] = useState(MELODY_LOW);
  const isOn = useIsOn(melodicsPlayer);
  const isChordsOn = useIsOn(chordsPlayer);
  const step = useSongStep(isOn || isChordsOn);
  const lit = new Set<number>();
  if (isOn && step !== null) {
    lines.forEach(({ muted }, i) => {
      const id = i as 0 | 1;
      for (let at = step; !muted && at > step - LIT && at >= 0; at--) {
        const note =
          melodics.sourceOf(id) === "written" ? melodics.writtenAt(id, at)?.note : melodics.noteOf(id, at)?.note;
        if (note === undefined) continue;
        lit.add(note);
        break;
      }
    });
  }
  const tones = step === null ? loop[selected].notes.map((note) => note % 12) : harmony.chordAt(step).tones;
  const degrees = degreesOf(loop[step === null ? selected : dueAt(step).index]?.notes ?? loop[0].notes);
  const marks: KeyMark[] = Array.from({ length: KEYS }, (_, i) => low + i).flatMap((note) => {
    const isTone = tones.includes(note % 12);
    if (!lit.has(note) && !isTone) return [];
    const className = lit.has(note) ? (isTone ? "on full" : "on") : "";
    return [{ note, className, label: isOpen ? degrees[note % 12] : undefined }];
  });
  const names = (notes: number[]) => notes.map(fullName).join(" ");
  return (
    <Frame
      name="Melody"
      low={low}
      isOpen={isOpen}
      onOpen={onOpen}
      onShift={(by) => setLow(shiftWindow(low, by))}
      outside={{
        below: names([...lit].filter((note) => note < low)),
        above: names([...lit].filter((note) => note >= low + KEYS)),
      }}
      above={<KeyDots low={low} />}
    >
      <Keyboard low={low} label="Melody: what Melodics plays, over the chord" marks={marks} />
    </Frame>
  );
};

type ChordPianoProps = DrawingProps & { part: Part; isOpen: boolean; onOpen: () => void };

/** The voices of one part, with an arrow for each one that moves there from the chord before. While the loop plays with the Play knobs open, it shows what sounds. */
const ChordPiano = ({ part, isOpen, onOpen, loop, selected, voice, canEdit }: ChordPianoProps) => {
  const { name, usual, voices } = part;
  const { trying } = useValue(chords);
  const isOn = useIsOn(chordsPlayer);
  // While a chord can be edited, or a new one is tried, the selected one stays in view.
  const step = useSongStep(isOn && !canEdit && !trying);
  const shown = step === null ? selected : dueAt(step).index;
  const sounding = step === null ? null : soundingAt(step, performanceAt(step));
  const { notes: written, pins } = loop[shown] ?? loop[0];
  const notes = sounding ?? written;
  const before = loop[(shown - 1 + loop.length) % loop.length].notes;

  const drag = useRef<{ voice: number; notes: number[]; from: number; moved: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  /** Where the octave buttons put it, until another chord is selected. */
  const [moved, setMoved] = useState<{ low: number; selected: number } | null>(null);
  const partOf = (chord: number[]) => voices.map((each) => chord[each]);
  const all = loop.flatMap((chord) => partOf(chord.notes));
  const fitted = windowFor(step === null ? partOf(written) : all, all, usual);
  const still = useRef(fitted);
  if (!isDragging) still.current = moved?.selected === selected ? moved.low : fitted;
  const low = still.current;

  const here = voices.flatMap((each) => {
    const note = notes[each];
    return note === null ? [] : [{ voice: each, note }];
  });
  const degrees = degreesOf(written);
  const marks: KeyMark[] = here.map(({ voice: each, note }) => ({
    note,
    className: `on${each === voice && canEdit ? " chosen" : ""}`,
    label: isOpen ? degrees[note % 12] : undefined,
    isPinned: pins[each] && isOpen,
  }));
  const names = (test: (note: number) => boolean) =>
    here
      .filter(({ note }) => test(note))
      .map(({ note }) => fullName(note))
      .join(" ");

  const voiceAt = (note: number) => here.find((each) => each.note === note)?.voice;
  const editing = canEdit && {
    onPress(note: number) {
      const pressed = voiceAt(note);
      if (pressed !== undefined) selectVoice(pressed);
      else if (!moveTo(note, voices)) return;
      const now = chords.get();
      drag.current = {
        voice: now.voice,
        notes: now.loop[now.selected].notes,
        from: note,
        // A tap that moved a voice is already one step of Undo, and the drag after it belongs to it.
        moved: pressed === undefined,
      };
      setIsDragging(true);
    },
    onDrag(_from: number, to: number) {
      const now = drag.current;
      if (!now) return;
      if (!now.moved) remember();
      now.moved = true;
      setNotes(moveVoice(now.notes, now.voice, to - now.from));
    },
    onRelease() {
      drag.current = null;
      setIsDragging(false);
    },
    onHold(note: number) {
      const pressed = voiceAt(note);
      if (pressed !== undefined) togglePin(pressed);
    },
  };

  return (
    <Frame
      name={name}
      low={low}
      isOpen={isOpen}
      onOpen={onOpen}
      onShift={(by) => setMoved({ low: shiftWindow(low, by), selected })}
      outside={{ below: names((note) => note < low), above: names((note) => note >= low + KEYS) }}
      above={
        <KeyDots
          low={low}
          notes={here.map(({ note }) => note)}
          moves={loop.length > 1 && !sounding ? voices.map((v) => [before[v], written[v]]) : []}
        />
      }
    >
      <Keyboard
        low={low}
        label={`${name}: chord ${shown + 1}`}
        marks={marks.filter(({ note }) => isShown(note, low))}
        {...(isOpen && editing)}
      />
    </Frame>
  );
};
