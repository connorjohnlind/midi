import {
  chordIndexAt,
  type LoopChord,
  moveVoice,
  nameOf,
  nameParts,
  noteName,
  STEPS,
  VOICES,
} from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type PointerEvent, useEffect, useRef } from "react";
import { useIsOn, useSongStep } from "../../hooks.ts";
import {
  chordsPlayer,
  chordsTake,
  hearing,
  remember,
  selectChord,
  selectVoice,
  setNotes,
  togglePin,
} from "./chords.ts";

/** Sizes in the drawing's own units, which are pixels on a 393 px wide phone. */
const WIDTH = 335;
const HEAD = 36;
const UPPER = 206;
const BASS = 62;
const HEIGHT = HEAD + UPPER + BASS;
const NOTE = 14;
const GAP = 3;
const NARROWEST = 34;
const MOST_PER_SEMITONE = 10;
const HOLD_MS = 450;
/** Letter sizes in a chord's name, and how wide a letter is for its size. */
const LARGE = 14;
const SMALL = 11;
const LETTER = 0.62;

type Span = { x: number; width: number };
type Drag = { notes: number[]; y: number; perSemitone: number; moved: boolean; timer: ReturnType<typeof setTimeout> };

/** A chord's name, in the parts that are written large and small. */
function headOf(notes: number[]) {
  const { root, type, bass } = nameParts(notes);
  if (root.includes(" ")) return { large: "…", small: "" };
  const isMinor = /^m(?!aj)/.test(type);
  const rest = type.slice(isMinor ? 1 : 0);
  // Without its brackets, "m(maj7)" would read as "mmaj7".
  const small = rest === "(maj7)" ? rest : rest.replace(/[()]/g, "");
  return { large: root + (isMinor ? "m" : ""), small: small + bass };
}

type Head = ReturnType<typeof headOf>;
const headWidth = ({ large, small }: Head) => large.length * LARGE * LETTER + small.length * SMALL * LETTER + 8;

/** Column widths follow the chords' lengths, but leave room to tap and for the name. */
function columns(loop: LoopChord[]): Span[] {
  const total = loop.reduce((sum, { length }) => sum + length, 0);
  const wanted = loop.map(({ notes }) => Math.max(NARROWEST, headWidth(headOf(notes))));
  const needed = wanted.reduce((sum, width) => sum + width, 0);
  // When the names don't all fit, every column gives up the same share, and its name shrinks to match.
  const share = Math.min(1, WIDTH / needed);
  const spare = WIDTH - needed * share;
  let x = 0;
  return loop.map(({ length }, i) => {
    const width = wanted[i] * share + (spare * length) / total;
    x += width;
    return { x: x - width, width };
  });
}

/** Where notes sit: voices 1 to 4 share one scale, and the bass has its own below. */
function createScale(loop: LoopChord[]) {
  const fit = (notes: number[], top: number, height: number) => {
    const high = Math.max(...notes);
    const low = Math.min(...notes);
    const perSemitone = Math.min(MOST_PER_SEMITONE, (height - NOTE * 2) / Math.max(1, high - low));
    const middle = top + height / 2;
    return { perSemitone, y: (note: number) => middle + ((high + low) / 2 - note) * perSemitone };
  };
  const upper = fit(
    loop.flatMap(({ notes }) => notes.slice(1)),
    HEAD,
    UPPER,
  );
  const bass = fit(
    loop.map(({ notes }) => notes[0]),
    HEAD + UPPER,
    BASS,
  );
  return (voice: number) => (voice ? upper : bass);
}

/** `played` holds the chords that sound, with the lengths they have in the loop. */
type StrandsProps = { loop: LoopChord[]; played: LoopChord[]; selected: number; voice: number };

/** The loop as a small score: one colored strand for each voice. */
export const Strands = ({ loop, played, selected, voice }: StrandsProps) => {
  const spans = columns(loop.map((chord, i) => played[i] ?? chord));
  const drag = useRef<Drag | null>(null);
  // The scale stays put during a drag, so the note stays under the finger.
  const frozen = useRef<ReturnType<typeof createScale> | null>(null);
  const scale = frozen.current ?? createScale(loop);
  const { phase } = useValue(chordsTake.state);
  const isOn = useIsOn(chordsPlayer);
  const step = useSongStep(isOn || phase === "recording" || phase === "done");
  const heard = useValue(hearing);
  const drawing = useRef<SVGSVGElement>(null);

  // Chrome scrolls the page from a shape inside an SVG even with touch-action: none, so a touch on a note is taken here.
  useEffect(() => {
    const svg = drawing.current;
    const take = (event: TouchEvent) => {
      if ((event.target as Element).matches(".grip")) event.preventDefault();
    };
    svg?.addEventListener("touchstart", take, { passive: false });
    return () => svg?.removeEventListener("touchstart", take);
  }, []);
  const playing = step === null ? null : chordIndexAt(played, step);

  const press = (event: PointerEvent<SVGElement>, chord: number, index: number) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (chord !== selected) selectChord(chord);
    selectVoice(index);
    const shown = event.currentTarget.ownerSVGElement!.getBoundingClientRect().width / WIDTH;
    frozen.current = scale;
    const timer = setTimeout(() => {
      if (!drag.current || drag.current.moved) return;
      togglePin(index);
      release();
    }, HOLD_MS);
    drag.current = {
      notes: loop[chord].notes,
      y: event.clientY,
      perSemitone: scale(index).perSemitone * shown,
      moved: false,
      timer,
    };
  };
  const move = (event: PointerEvent, index: number) => {
    const now = drag.current;
    if (!now) return;
    const by = Math.round((now.y - event.clientY) / now.perSemitone);
    if (!now.moved) {
      if (!by) return;
      now.moved = true;
      clearTimeout(now.timer);
      remember();
    }
    setNotes(moveVoice(now.notes, index, by));
  };
  const release = () => {
    if (drag.current) clearTimeout(drag.current.timer);
    drag.current = null;
    frozen.current = null;
  };

  return (
    <svg
      ref={drawing}
      className="strands"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label="Chords in the loop"
      onContextMenu={(event) => event.preventDefault()}
    >
      {loop.map((chord, i) => (
        <Column
          key={i}
          index={i}
          chord={chord}
          span={spans[i]}
          isSelected={i === selected}
          isPlaying={i === (playing?.index ?? heard)}
        />
      ))}
      {barLines(played).map(({ index, done, bar }) => {
        const { x1 } = atStep(spans[index], done);
        return (
          <g key={bar} className="bar-line">
            <line x1={x1} x2={x1} y1={HEAD} y2={HEIGHT} />
            <text x={x1 + 3} y={HEAD + 9}>
              {bar}
            </text>
          </g>
        );
      })}
      <line className="strand-floor" x1={0} x2={WIDTH} y1={HEAD + UPPER} y2={HEAD + UPPER} />
      {Array.from({ length: VOICES }, (_, index) => (
        <g key={index} className={`voice-${index}`}>
          {loop.slice(1).map(({ notes }, i) => (
            <path
              key={i}
              className={notes[index] === loop[i].notes[index] ? "held" : "moving"}
              d={joint(
                spans[i].x + spans[i].width - GAP,
                scale(index).y(loop[i].notes[index]),
                spans[i + 1].x + GAP,
                scale(index).y(notes[index]),
              )}
            />
          ))}
          {loop.map(({ notes, pins }, i) => {
            const { x, width } = spans[i];
            const y = scale(index).y(notes[index]);
            const isEdited = i === selected && index === voice;
            return (
              <g key={i}>
                <rect
                  className={`note${isEdited ? " edited" : ""}`}
                  x={x + GAP}
                  y={y - NOTE / 2}
                  width={width - GAP * 2}
                  height={NOTE}
                  rx={NOTE / 2}
                />
                <text className="note-name" x={x + width / 2} y={y}>
                  {noteName(notes[index], notes)}
                </text>
                {pins[index] && <Pin x={x + GAP} y={y} />}
              </g>
            );
          })}
        </g>
      ))}
      {loop.map(({ notes }, i) =>
        notes.map((note, index) => {
          const isRub = index > 1 && note - notes[index - 1] === 1;
          const middle = (scale(index).y(note) + scale(index).y(notes[index - 1])) / 2;
          return (
            isRub && (
              <circle key={`${i}-${index}`} className="rub" cx={spans[i].x + spans[i].width - 9} cy={middle} r={4} />
            )
          );
        }),
      )}
      {played.length < loop.length && (
        <rect className="unplayed" x={spans[played.length].x} y={0} width={WIDTH} height={HEIGHT} />
      )}
      {playing && step !== null && (
        <line
          className="playhead"
          {...atStep(spans[playing.index], (step - playing.start) / (playing.end - playing.start))}
          y1={HEAD}
          y2={HEIGHT}
        />
      )}
      {loop.map(({ notes }, i) =>
        notes.map((note, index) => (
          <rect
            key={`${i}-${index}`}
            className="grip"
            data-grip={`${i}-${index}`}
            x={spans[i].x}
            width={spans[i].width}
            {...gripFor(notes, index, scale(index).y)}
            onPointerDown={(event) => press(event, i, index)}
            onPointerMove={(event) => move(event, index)}
            onPointerUp={release}
            onPointerCancel={release}
          />
        )),
      )}
    </svg>
  );
};

/** Where each bar starts: in which chord, and how far through it. */
const barLines = (played: LoopChord[]) =>
  Array.from({ length: Math.ceil(played.reduce((sum, { length }) => sum + length, 0) / STEPS) }, (_, i) => {
    const { index, start, end } = chordIndexAt(played, i * STEPS);
    return { index, done: (i * STEPS - start) / (end - start), bar: i + 1 };
  });

const atStep = ({ x, width }: Span, done: number) => ({ x1: x + width * done, x2: x + width * done });

const joint = (x1: number, y1: number, x2: number, y2: number) =>
  `M${x1 - 4} ${y1}C${x1 + 6} ${y1} ${x2 - 6} ${y2} ${x2 + 4} ${y2}`;

/** The area that takes a finger: up to half way to the next note, so close notes don't cover each other. */
function gripFor(notes: number[], index: number, y: (note: number) => number) {
  const at = y(notes[index]);
  const half = (other: number | undefined) =>
    other === undefined ? NOTE : Math.min(NOTE, Math.abs(y(other) - at) / 2);
  const above = half(index ? notes[index + 1] : undefined);
  const below = half(index > 1 ? notes[index - 1] : undefined);
  return { y: at - above, height: above + below };
}

type ColumnProps = { index: number; chord: LoopChord; span: Span; isSelected: boolean; isPlaying: boolean };

const Column = ({ index, chord: { notes }, span: { x, width }, isSelected, isPlaying }: ColumnProps) => {
  const head = headOf(notes);
  const fit = Math.min(1, width / headWidth(head));
  return (
    <g
      className={`column${isSelected ? " selected" : ""}${isPlaying ? " playing" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`Chord ${index + 1}, ${nameOf(notes)}`}
      aria-pressed={isSelected}
      onClick={() => selectChord(index)}
      onKeyDown={(event) => {
        if (![" ", "Enter"].includes(event.key)) return;
        event.preventDefault();
        selectChord(index);
      }}
    >
      <rect x={x + 1} y={0} width={width - 2} height={HEIGHT} rx={8} />
      <text x={x + width / 2} y={17} fontSize={LARGE * fit}>
        {head.large}
        <tspan fontSize={SMALL * fit}>{head.small}</tspan>
      </text>
    </g>
  );
};

const Pin = ({ x, y }: { x: number; y: number }) => (
  <g className="pin" transform={`translate(${x + NOTE / 2} ${y})`}>
    <circle r={NOTE / 2 + 1} />
    <path d="M-3 -4h6M-1.8 -4v3.6l-1.7 1.6h7l-1.7 -1.6v-3.6M0 1.2v4" />
  </g>
);
