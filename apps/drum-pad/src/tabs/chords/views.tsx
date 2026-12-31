import { type LoopChord, moveVoice, nameOf, nameParts, noteName, VOICES } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Fragment, type PointerEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIsOn, useSongStep } from "../../hooks.ts";
import {
  changeNotes,
  chords,
  chordsPlayer,
  chordsTake,
  dueAt,
  hearing,
  performanceAt,
  remember,
  selectChord,
  selectVoice,
  setLength,
  setNotes,
  togglePin,
  type View,
} from "./chords.ts";
import { harmony } from "../../services.ts";
import { beatsText } from "./knobs.ts";
import { strikesAround } from "./player.ts";
import { isBlack, type PianoKey, pianoKeys, voiceFor } from "./keys.ts";

const FIRST_WIDTH = 335;
const HOLD_MS = 450;
const NARROWEST = 34;
/** A share of the width too small for the usual type size on a phone. */
const TIGHT = 0.15;

type ViewProps = {
  loop: LoopChord[];
  /** The chords that sound, with the lengths they have in the loop. */
  played: LoopChord[];
  selected: number;
  voice: number;
  /** Whether the notes can be changed here. */
  canEdit: boolean;
};

/** The loop as a row of chord names, over a piano or a piano roll. */
export const LoopView = ({ view, ...props }: ViewProps & { view: View }) => {
  const { loop, played, selected } = props;
  const columns = columnsOf(loop.map((chord, i) => played[i] ?? chord));
  const Drawing = view === "piano" ? Piano : Roll;
  return (
    <div className={`loop-view ${view}`}>
      <div
        className={`chart${columns.some(({ share }) => share < TIGHT) ? " tight" : ""}`}
        style={{ gridTemplateColumns: columns.map(({ share }) => `${share}fr`).join(" ") }}
      >
        {loop.map(({ notes }, i) => (
          <ChartCell key={i} index={i} notes={notes} isSelected={i === selected} isPlayed={i < played.length} />
        ))}
        {props.canEdit && <LengthHandle columns={columns} played={played} selected={selected} />}
      </div>
      <Drawing {...props} columns={columns} />
      <Strikes columns={columns} />
      <Playhead columns={columns} />
    </div>
  );
};

/** Changes the selected chord's length by dragging its right edge, in 16ths. */
const LengthHandle = ({ columns, played, selected }: { columns: Column[]; played: LoopChord[]; selected: number }) => {
  const drag = useRef<{ from: number; length: number; perStep: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { loop, bars } = useValue(chords);
  // In a loop of a set length, the last chord holds to the end.
  if (selected >= played.length || (bars && selected === played.length - 1)) return null;
  const { from, share } = columns[selected];
  const { length } = loop[selected];
  const release = () => {
    drag.current = null;
    setIsDragging(false);
  };
  return (
    <div
      className="length-handle"
      style={{ left: `${(from + share) * 100}%` }}
      title="Drag to change the length"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const { width } = event.currentTarget.parentElement!.getBoundingClientRect();
        drag.current = { from: event.clientX, length, perStep: width * stepShare(played, loop.length) };
        setIsDragging(true);
      }}
      onPointerMove={({ clientX }) => {
        const now = drag.current;
        if (now) setLength(now.length + (clientX - now.from) / now.perStep);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {isDragging && (
        <output>
          {beatsText(length)} {length > 4 ? "beats" : "beat"}
        </output>
      )}
    </div>
  );
};

/** Every strike over the chords, and where each bar starts. It follows the loop, because hits can fall elsewhere each time round. */
const Strikes = ({ columns }: { columns: Column[] }) => {
  useValue(chords);
  useValue(harmony.key);
  const step = useSongStep(useIsOn(chordsPlayer)) ?? 0;
  const left = (index: number, done: number) => `${(columns[index].from + columns[index].share * done) * 100}%`;
  return (
    <div className="strikes" aria-hidden="true">
      {strikesAround(step, performanceAt(step)).map(
        ({ index, done, velocity, isBar }, i) =>
          columns[index] && (
            <Fragment key={i}>
              {isBar && i > 0 && <s style={{ left: left(index, done) }} />}
              {velocity > 0 && <b style={{ left: left(index, done), height: 3 + velocity / 16 }} />}
            </Fragment>
          ),
      )}
    </div>
  );
};

/** Shows where the loop is, or the chord that is heard by hand. It lies over the rest, so only it is drawn again for every frame. */
const Playhead = ({ columns }: { columns: Column[] }) => {
  const { phase } = useValue(chordsTake.state);
  const isOn = useIsOn(chordsPlayer);
  const step = useSongStep(isOn || phase === "recording" || phase === "done");
  const heard = useValue(hearing);
  const now = step === null ? null : dueAt(step);
  const column = columns[now?.index ?? heard ?? -1];
  if (!column) return null;
  const done = now ? now.done : 1;
  const percent = (share: number) => `${share * 100}%`;
  return (
    <div className="playhead" aria-hidden="true">
      <i style={{ left: percent(column.from), width: percent(column.share * done) }} />
      {now && <b style={{ left: percent(column.from + column.share * done) }} />}
    </div>
  );
};

type Column = { from: number; share: number };

const LEAST = NARROWEST / FIRST_WIDTH;
/** How much of the width a 16th adds to its chord. */
const stepShare = (loop: LoopChord[], count: number) =>
  (1 - LEAST * count) / loop.reduce((sum, { length }) => sum + length, 0);

/** Each chord's part of the width. It follows the length, but stays wide enough to tap on a phone. */
function columnsOf(loop: LoopChord[]): Column[] {
  const each = stepShare(loop, loop.length);
  let from = 0;
  return loop.map(({ length }) => {
    const share = LEAST + each * length;
    from += share;
    return { from: from - share, share };
  });
}

type ChartCellProps = {
  index: number;
  notes: number[];
  isSelected: boolean;
  isPlayed: boolean;
};

const ChartCell = ({ index, notes, isSelected, isPlayed }: ChartCellProps) => {
  const { root, type, bass } = nameParts(notes);
  const isMinor = /^m(?!aj)/.test(type);
  const isNamed = !root.includes(" ");
  return (
    <button
      type="button"
      className={`${isSelected ? "selected" : ""}${isPlayed ? "" : " unplayed"}`}
      aria-label={`Chord ${index + 1}, ${nameOf(notes)}${isPlayed ? "" : ", past the end of the loop"}`}
      aria-pressed={isSelected}
      onClick={() => selectChord(index)}
    >
      <strong>{isNamed ? root + (isMinor ? "m" : "") : "…"}</strong>
      <small>
        {type.slice(isMinor ? 1 : 0).replace(/[()]/g, "")}
        {bass && <wbr />}
        {bass}
      </small>
    </button>
  );
};

function useWidth(ref: RefObject<Element | null>) {
  const [width, setWidth] = useState(FIRST_WIDTH);
  useLayoutEffect(() => {
    const measure = () => setWidth(Math.round(ref.current!.getBoundingClientRect().width) || FIRST_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

type Drag = { notes: number[]; from: number; moved: boolean; timer: ReturnType<typeof setTimeout> };

/**
 * Editing notes by hand: tap to choose a voice, drag to move it, press and hold to
 * pin it. `stepsTo` turns a distance on the screen into semitones.
 */
function useNoteDrag(canEdit: boolean, axis: "clientX" | "clientY", stepsTo: (pixels: number) => number) {
  const drag = useRef<Drag | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const release = () => {
    if (drag.current) clearTimeout(drag.current.timer);
    drag.current = null;
    setIsDragging(false);
  };
  return {
    isDragging,
    grip: (chord: number, voice: number) => ({
      className: "grip",
      "data-grip": `${chord}-${voice}`,
      onPointerDown(event: PointerEvent<SVGElement>) {
        if (event.button !== 0) return;
        const { selected, loop } = chords.get();
        if (chord !== selected) selectChord(chord);
        selectVoice(voice);
        if (!canEdit) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const timer = setTimeout(() => {
          if (!drag.current || drag.current.moved) return;
          togglePin(voice);
          release();
        }, HOLD_MS);
        drag.current = { notes: loop[chord].notes, from: event[axis], moved: false, timer };
        setIsDragging(true);
      },
      onPointerMove(event: PointerEvent) {
        const now = drag.current;
        if (!now) return;
        const by = Math.round(stepsTo(event[axis] - now.from));
        if (!now.moved) {
          if (!by) return;
          now.moved = true;
          clearTimeout(now.timer);
          remember();
        }
        setNotes(moveVoice(now.notes, voice, by));
      },
      onPointerUp: release,
      onPointerCancel: release,
    }),
  };
}

/** Moves a voice of the selected chord to a note that was tapped. */
function moveTo(note: number) {
  const { loop, selected, voice } = chords.get();
  const { notes } = loop[selected];
  const moved = voiceFor(notes, note, voice);
  if (moved === null) return;
  selectVoice(moved);
  changeNotes(notes.with(moved, note));
}

/** Keeps a finger on a note from scrolling the page. Chrome does that inside an SVG even with touch-action: none. */
function useHeldTouch(ref: RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const svg = ref.current;
    const take = (event: TouchEvent) => {
      if ((event.target as Element).matches(".grip")) event.preventDefault();
    };
    svg?.addEventListener("touchstart", take, { passive: false });
    return () => svg?.removeEventListener("touchstart", take);
  }, [ref]);
}

/** Keeps what a drag measures against still until the finger lifts. */
function useStill<T>(value: T, isStill: boolean): T {
  const kept = useRef(value);
  if (!isStill) kept.current = value;
  return kept.current;
}

type DrawingProps = ViewProps & { columns: Column[] };

const ARCS = 34;
const PIANO = 112;
const SEMITONES_PER_WHITE = 12 / 7;

/** The selected chord on a piano, with an arrow for every voice that moves there from the chord before. */
const Piano = ({ loop, selected, voice, canEdit }: DrawingProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(svg);
  useHeldTouch(svg);
  const { notes, pins } = loop[selected];
  const before = loop[(selected - 1 + loop.length) % loop.length].notes;
  const all = loop.flatMap((chord) => chord.notes);
  const ends = `${Math.min(...all)} ${Math.max(...all)}`;
  const white = useRef(1);
  const { grip, isDragging } = useNoteDrag(
    canEdit,
    "clientX",
    (pixels) => (pixels / white.current) * SEMITONES_PER_WHITE,
  );
  const [low, high] = useStill(ends, isDragging).split(" ").map(Number);
  // A dragged note can pass the ends the piano had.
  const keys = pianoKeys(Math.min(low, notes[0]), Math.max(high, notes[VOICES - 1]), width);
  white.current = keys[0].width;
  const keyOf = (note: number) => keys.find((key) => key.note === note)!;
  const centerOf = (note: number) => keyOf(note).x + keyOf(note).width / 2;
  const height = (key: PianoKey) => (key.isBlack ? PIANO * 0.62 : PIANO);
  const nameSize = Math.min(11, keys[0].width * 0.55);

  return (
    <svg
      ref={svg}
      className="drawing"
      viewBox={`0 0 ${width} ${ARCS + PIANO}`}
      height={ARCS + PIANO}
      role="group"
      aria-label={`Chord ${selected + 1} on a piano`}
      onContextMenu={(event) => event.preventDefault()}
    >
      {keys.map((key) => {
        const on = notes.indexOf(key.note);
        return (
          <g key={key.note} className="key">
            <rect
              className={`${key.isBlack ? "black" : "white"}${on >= 0 ? " on" : ""}`}
              x={key.x + 0.5}
              y={ARCS}
              width={key.width - 1}
              height={height(key)}
              rx={2}
              onClick={canEdit && on < 0 ? () => moveTo(key.note) : undefined}
            />
            {on < 0 && before.includes(key.note) && loop.length > 1 && (
              <circle className="was" cx={key.x + key.width / 2} cy={ARCS + height(key) - 12} r={3.5} />
            )}
          </g>
        );
      })}
      {loop.length > 1 &&
        notes.map((note, i) => (
          <Arc key={i} from={centerOf(before[i])} to={centerOf(note)} isMoving={before[i] !== note} />
        ))}
      {notes.map((note, i) => {
        const key = keyOf(note);
        const y = ARCS + height(key) - 12;
        return (
          <g key={i}>
            {i === voice && (
              <rect
                className="edited"
                x={key.x + 1}
                // Below the black keys, which cover the rest of a white one.
                y={key.isBlack ? ARCS : ARCS + PIANO * 0.63}
                width={key.width - 2}
                height={key.isBlack ? height(key) : PIANO * 0.37 - 1}
                rx={2}
              />
            )}
            <text className="key-name" x={key.x + key.width / 2} y={y} fontSize={nameSize}>
              {noteName(note, notes)}
            </text>
            {pins[i] && <Pin x={key.x + key.width / 2} y={y - 18} />}
            <rect
              {...grip(selected, i)}
              x={key.x - (key.isBlack ? 3 : 0)}
              y={key.isBlack ? ARCS : ARCS + PIANO * 0.3}
              width={key.width + (key.isBlack ? 6 : 0)}
              height={key.isBlack ? height(key) : PIANO * 0.7}
            />
          </g>
        );
      })}
    </svg>
  );
};

const Arc = ({ from, to, isMoving }: { from: number; to: number; isMoving: boolean }) => {
  if (!isMoving) return <circle className="stays" cx={to} cy={ARCS - 8} r={3} />;
  const top = ARCS - 4 - Math.min(ARCS, 14 + Math.abs(to - from) * 0.16);
  return (
    <path
      className="arc"
      d={`M${from} ${ARCS - 4}C${from} ${top} ${to} ${top} ${to} ${ARCS - 5}M${to - 3.5} ${ARCS - 9}l3.5 5 3.5-5`}
    />
  );
};

const KEYS = 22;
const UPPER = 216;
const BASS = 60;
const ROLL_GAP = 8;
const ROW = { least: 6, most: 12, named: 8.5 };

type Region = { top: number; high: number; low: number; row: number };

/** Where notes sit: voices 1 to 4 share one part, and the bass has its own below. */
function regionsFor(loop: LoopChord[]): [bass: Region, upper: Region] {
  const fit = (notes: number[], top: number, height: number, least: number): Region => {
    const middle = (Math.max(...notes) + Math.min(...notes)) / 2;
    const rows = Math.max(least, Math.max(...notes) - Math.min(...notes) + 3);
    const low = Math.floor(middle - rows / 2 + 0.5);
    return { top, low, high: low + rows - 1, row: Math.max(ROW.least, Math.min(ROW.most, height / rows)) };
  };
  const upper = fit(
    loop.flatMap(({ notes }) => notes.slice(1)),
    0,
    UPPER,
    18,
  );
  const bassTop = (upper.high - upper.low + 1) * upper.row + ROLL_GAP;
  return [
    fit(
      loop.map(({ notes }) => notes[0]),
      bassTop,
      BASS,
      7,
    ),
    upper,
  ];
}

const yOf = ({ top, high, row }: Region, note: number) => top + (high - note) * row;

/** The whole loop on a piano roll. A note that stays from one chord to the next is one bar. */
const Roll = ({ loop, played, selected, voice, canEdit, columns }: DrawingProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(svg);
  useHeldTouch(svg);
  const scale = useRef(1);
  const { grip, isDragging } = useNoteDrag(canEdit, "clientY", (pixels) => -pixels / scale.current);
  const regions = useStill(regionsFor(loop), isDragging);
  scale.current = regions[1].row;
  const [bass] = regions;
  const height = bass.top + (bass.high - bass.low + 1) * bass.row;
  const inner = width - KEYS;
  const spans = columns.map(({ from, share }) => ({ x: KEYS + from * inner, width: share * inner }));
  const sounding = loop[selected].notes;

  return (
    <svg
      ref={svg}
      className="drawing"
      viewBox={`0 0 ${width} ${height}`}
      height={height}
      role="group"
      aria-label="The loop on a piano roll"
      onContextMenu={(event) => event.preventDefault()}
    >
      {regions.flatMap((region, i) =>
        Array.from({ length: region.high - region.low + 1 }, (_, down) => {
          const note = region.high - down;
          const y = yOf(region, note);
          const isOn = (i ? sounding.slice(1) : sounding.slice(0, 1)).includes(note);
          return (
            <g key={`${i}-${note}`}>
              <rect className={isBlack(note) ? "row black" : "row"} x={KEYS} y={y} width={inner} height={region.row} />
              <rect
                className={`side ${isBlack(note) ? "black" : "white"}${isOn ? " on" : ""}`}
                x={0}
                y={y + 0.4}
                width={isBlack(note) ? 13 : KEYS - 3}
                height={region.row - 0.8}
                rx={1}
              />
            </g>
          );
        }),
      )}
      <rect
        className="chosen"
        x={spans[selected].x}
        width={spans[selected].width}
        height={height}
        onClick={(event) => {
          if (!canEdit) return;
          const box = svg.current!.getBoundingClientRect();
          const y = event.clientY - box.top;
          const region = y >= bass.top - ROLL_GAP / 2 ? bass : regions[1];
          moveTo(Math.max(region.low, Math.min(region.high, region.high - Math.floor((y - region.top) / region.row))));
        }}
      />
      {spans.slice(1).map(({ x }) => (
        <line key={x} className="chord-line" x1={x} x2={x} y1={0} y2={height} />
      ))}
      {loop.flatMap((chord, i) =>
        chord.notes.map((note, v) => (
          <Bar
            key={`${i}-${v}`}
            loop={loop}
            index={i}
            voice={v}
            region={regions[v ? 1 : 0]}
            span={spans[i]}
            isSelected={i === selected}
            isEdited={i === selected && v === voice}
          >
            {chord.pins[v] && (
              <Pin
                x={spans[i].x + spans[i].width - 10}
                y={yOf(regions[v ? 1 : 0], note) + regions[v ? 1 : 0].row / 2}
              />
            )}
          </Bar>
        )),
      )}
      {played.length < loop.length && (
        <rect className="past-end" x={spans[played.length].x} width={width - spans[played.length].x} height={height} />
      )}
      {loop.flatMap(({ notes }, i) =>
        notes.map((note, v) => {
          const region = regions[v ? 1 : 0];
          const y = yOf(region, note) + region.row / 2;
          // Up to half way to the next note, so close notes don't cover each other.
          const reach = (other: number | undefined) =>
            other === undefined ? 12 : Math.min(12, (Math.abs(other - note) * region.row) / 2);
          const above = reach(v ? notes[v + 1] : undefined);
          const below = reach(v > 1 ? notes[v - 1] : undefined);
          return (
            <rect
              key={`${i}-${v}`}
              {...grip(i, v)}
              x={spans[i].x}
              width={spans[i].width}
              y={y - above}
              height={above + below}
            />
          );
        }),
      )}
    </svg>
  );
};

type BarProps = {
  loop: LoopChord[];
  index: number;
  voice: number;
  region: Region;
  span: { x: number; width: number };
  isSelected: boolean;
  isEdited: boolean;
  children: React.ReactNode;
};

/** One note of one chord. A voice that lingers starts late, and the note it stays on runs over. */
const Bar = ({ loop, index, voice, region, span, isSelected, isEdited, children }: BarProps) => {
  const { notes, linger, length } = loop[index];
  const note = notes[voice];
  const before = loop[index - 1]?.notes[voice];
  const isHeld = before === note;
  const goesOn = loop[index + 1]?.notes[voice] === note;
  const late = isHeld ? 0 : ((linger?.[voice] ?? 0) / length) * span.width;
  const x = span.x + (isHeld ? 0 : 1.5 + late);
  const end = span.x + span.width - (goesOn ? 0 : 1.5);
  const y = yOf(region, note) + 0.5;
  const height = region.row - 1;
  const state = `${isSelected ? " selected" : ""}${isEdited ? " edited" : ""}`;
  return (
    <g>
      {late > 0 && before !== undefined && (
        <path className="bar late" d={barPath(span.x, late, yOf(region, before) + 0.5, height, 0, 3)} />
      )}
      <path className={`bar${state}`} d={barPath(x, end - x, y, height, isHeld ? 0 : 3, goesOn ? 0 : 3)} />
      {(!isHeld || isSelected) && region.row >= ROW.named && (
        <text className="bar-name" x={x + 5} y={y + height / 2}>
          {noteName(note, notes)}
        </text>
      )}
      {children}
    </g>
  );
};

/** A bar with its own rounding at each end, so joined notes meet flat. */
const barPath = (x: number, width: number, y: number, height: number, left: number, right: number) =>
  `M${x + left} ${y}h${width - left - right}q${right} 0 ${right} ${right}v${height - right * 2}q0 ${right} ${-right} ${right}` +
  `h${-(width - left - right)}q${-left} 0 ${-left} ${-left}v${-(height - left * 2)}q0 ${-left} ${left} ${-left}z`;

const Pin = ({ x, y }: { x: number; y: number }) => (
  <g className="pin" transform={`translate(${x} ${y})`}>
    <circle r={6} />
    <path d="M-2.6 -3.4h5.2M-1.5 -3.4v3l-1.5 1.4h6l-1.5 -1.4v-3M0 1v3.4" />
  </g>
);

/** A small piano with a chord on it. */
export const MiniPiano = ({ notes, low, high }: { notes: number[]; low: number; high: number }) => (
  <svg className="mini-piano" viewBox="0 0 150 32" preserveAspectRatio="none" aria-hidden="true">
    {pianoKeys(low, high, 150).map(({ note, x, width, isBlack }) => (
      <rect
        key={note}
        className={`${isBlack ? "black" : "white"}${notes.includes(note) ? " on" : ""}`}
        x={x + 0.25}
        width={width - 0.5}
        height={isBlack ? 19 : 32}
      />
    ))}
  </svg>
);

/** How the four voices move between two chords. */
export const MoveGlyph = ({ from, to }: { from: number[]; to: number[] }) => {
  const all = [...from.slice(1), ...to.slice(1)];
  const high = Math.max(...all);
  const each = Math.min(2.2, 30 / Math.max(1, high - Math.min(...all)));
  const middle = 19 + ((high - Math.min(...all)) * each) / 2;
  const y = (note: number) => middle - (note - Math.min(...all)) * each;
  return (
    <svg width="52" height="38" aria-hidden="true">
      {to.slice(1).map((note, i) => (
        <path
          key={i}
          className={note === from[i + 1] ? "glyph holds" : "glyph"}
          d={`M2 ${y(from[i + 1])}H18C26 ${y(from[i + 1])} 26 ${y(note)} 34 ${y(note)}H50`}
        />
      ))}
    </svg>
  );
};
