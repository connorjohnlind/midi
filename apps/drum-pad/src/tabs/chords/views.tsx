import {
  chordAt,
  chordIndexAt,
  groundIndexAt,
  type LoopChord,
  moveVoice,
  nameOf,
  nameParts,
  noteName,
  withBass,
} from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Fragment, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import { FIRST_WIDTH, useIsOn, useIsWide, useSize, useSongStep, useWidth } from "../../hooks.ts";
import {
  heardLoop,
  writeHeard,
  changeNotes,
  chords,
  chordsPlayer,
  chordsTake,
  dueAt,
  hearing,
  performanceAt,
  remember,
  selectChord,
  holdVoice,
  moving,
  selectVoice,
  setLength,
  setNotes,
  togglePin,
  type View,
} from "./chords.ts";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { bass, bassPlayer, ownGround } from "../bass/bass.ts";
import { openGround } from "../bass/controls.ts";
import { beatsText } from "./knobs.ts";
import { aheadOf, strikesAround } from "./player.ts";
import { isBlack, voiceFor } from "./keys.ts";
import { Pianos } from "./Pianos.tsx";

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
  return (
    <div className={`loop-view ${view}`}>
      <div
        className={`chart${columns.some(({ share }) => share < TIGHT) ? " tight" : ""}`}
        style={{ gridTemplateColumns: columns.map(({ share }) => `${share}fr`).join(" ") }}
      >
        <Names loop={loop} played={played} selected={selected} />
        {props.canEdit && <LengthHandle columns={columns} played={played} selected={selected} />}
      </div>
      {view === "roll" ? <Roll {...props} columns={columns} /> : <Pianos {...props} columns={columns} />}
      <Strikes columns={columns} />
      <BassLane columns={columns} />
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

export type Column = { from: number; share: number };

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

/** Where the time round the loop that is heard starts, in steps of the song. */
function useRound(loop: LoopChord[]) {
  const isOn = useIsOn(chordsPlayer);
  const isBassOn = useIsOn(bassPlayer);
  const step = useSongStep(isOn || isBassOn) ?? 0;
  const ahead = aheadOf(performanceAt(step));
  const total = loop.reduce((sum, { length }) => sum + length, 0);
  return { from: Math.floor((step + ahead) / total) * total - ahead, total };
}

/** The chords by name, over the bass that is heard under them. */
const Names = ({ loop, played, selected }: Pick<ViewProps, "loop" | "played" | "selected">) => {
  useValue(bass);
  const { from } = useRound(played);
  const own = ownGround();
  let start = from;
  return loop.map(({ notes }, i) => {
    const heard =
      own && played[i] ? withBass(own[groundIndexAt(own, Math.ceil(start)).index].note, notes.slice(1)) : notes;
    start += played[i]?.length ?? 0;
    return <ChartCell key={i} index={i} notes={heard} isSelected={i === selected} isPlayed={i < played.length} />;
  });
};

/** The notes of the Bass tab where they meet the chords. A tap opens one there. */
const BassLane = ({ columns }: { columns: Column[] }) => {
  const { follows } = useValue(bass);
  useValue(chords);
  const played = performanceAt(0).loop;
  const { from, total } = useRound(played);
  const own = ownGround();
  if (!own || follows) return null;
  // A part for each note under each chord.
  const parts: { index: number; chord: ReturnType<typeof chordIndexAt>; at: number; until: number; note: number }[] =
    [];
  for (let at = from; at < from + total;) {
    const { index, end } = groundIndexAt(own, at);
    const chord = chordIndexAt(played, at - from);
    const until = Math.min(end, from + chord.end);
    parts.push({ index, chord, at, until, note: own[index].note });
    at = until;
  }
  return (
    <div className="bass-lane" role="group" aria-label="Notes of the Bass tab">
      {parts.map(({ index, chord, at, until, note }, i) => {
        const column = columns[chord.index];
        if (!column) return null;
        const share = column.share / (chord.end - chord.start);
        const { name, tones } = chordAt(played, at - from);
        const isIn = tones.includes(note % 12);
        const told = `${fullName(note)} under ${name}${isIn ? "" : ", which doesn’t have it"}`;
        return (
          <button
            key={at}
            type="button"
            className={isIn ? "" : "stray"}
            aria-label={told}
            title={`${told}. Open it in Bass`}
            style={{
              left: `${(column.from + (at - from - chord.start) * share) * 100}%`,
              width: `${(until - at) * share * 100}%`,
            }}
            onClick={() => openGround(index)}
          >
            {(i === 0 || parts[i - 1].index !== index) && fullName(note)}
          </button>
        );
      })}
    </div>
  );
};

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

type Drag = { notes: number[]; from: number; moved: boolean; timer: ReturnType<typeof setTimeout> };

/**
 * Editing notes by hand: tap to choose a voice, drag to move it, press and hold to
 * pin it. `stepsTo` turns a distance on the screen into semitones.
 */
function useNoteDrag(canEdit: boolean, stepsTo: (pixels: number) => number) {
  const drag = useRef<Drag | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const release = () => {
    if (drag.current) clearTimeout(drag.current.timer);
    drag.current = null;
    holdVoice(null);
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
        drag.current = { notes: loop[chord].notes, from: event.clientY, moved: false, timer };
        holdVoice(voice);
        setIsDragging(true);
      },
      onPointerMove(event: PointerEvent) {
        const now = drag.current;
        if (!now) return;
        const by = Math.round(stepsTo(event.clientY - now.from));
        if (!now.moved) {
          if (!by) return;
          now.moved = true;
          clearTimeout(now.timer);
          now.notes = writeHeard();
          remember();
        }
        setNotes(moveVoice(now.notes, voice, by));
      },
      onPointerUp: release,
      onPointerCancel: release,
    }),
  };
}

/** Moves a voice of the selected chord, one of `among` if given, to a note that was tapped. Returns whether one could. */
export function moveTo(note: number, among?: number[]): boolean {
  const { selected, voice } = chords.get();
  const moved = voiceFor(heardLoop()[selected].notes, note, voice, among);
  if (moved === null) return false;
  const notes = writeHeard();
  selectVoice(moved);
  changeNotes(notes.with(moved, note));
  return true;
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

export type DrawingProps = ViewProps & { columns: Column[] };

const KEYS = 22;
/** What each part gets of the height. */
const UPPER = 0.76;
const BASS = 0.21;
/** The height on a phone, where the page scrolls. */
const ROOM = 284;
const ROLL_GAP = 8;
const MOST_ROOM = 420;
const ROW = { least: 4, most: 12, named: 8.5 };

type Region = { top: number; high: number; low: number; row: number };

/** Where notes sit: voices 1 to 4 share one part, and the bass has its own below. */
function regionsFor(loop: LoopChord[], room: number): [bass: Region, upper: Region] {
  const fit = (notes: number[], top: number, height: number, least: number): Region => {
    const middle = (Math.max(...notes) + Math.min(...notes)) / 2;
    const rows = Math.max(least, Math.max(...notes) - Math.min(...notes) + 3);
    const low = Math.floor(middle - rows / 2 + 0.5);
    return {
      top,
      low,
      high: low + rows - 1,
      row: Math.max(ROW.least, Math.min(ROW.most, height / rows)),
    };
  };
  const upper = fit(
    loop.flatMap(({ notes }) => notes.slice(1)),
    0,
    room * UPPER,
    18,
  );
  const bassTop = (upper.high - upper.low + 1) * upper.row + ROLL_GAP;
  return [
    fit(
      loop.map(({ notes }) => notes[0]),
      bassTop,
      room * BASS,
      7,
    ),
    upper,
  ];
}

const yOf = ({ top, high, row }: Region, note: number) => top + (high - note) * row;

/** The whole loop on a piano roll. A note that stays from one chord to the next is one bar. */
const Roll = ({ loop, played, selected, canEdit, columns }: DrawingProps) => {
  const shown = useValue(moving);
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(svg);
  const box = useRef<HTMLDivElement>(null);
  const room = useSize(box, "height", ROOM);
  const isWide = useIsWide();
  useHeldTouch(svg);
  const scale = useRef(1);
  const { grip, isDragging } = useNoteDrag(canEdit, (pixels) => -pixels / scale.current);
  const regions = useStill(regionsFor(loop, isWide ? Math.min(room, MOST_ROOM) : ROOM), isDragging);
  scale.current = regions[1].row;
  const [bass] = regions;
  const height = bass.top + (bass.high - bass.low + 1) * bass.row;
  const inner = width - KEYS;
  const spans = columns.map(({ from, share }) => ({ x: KEYS + from * inner, width: share * inner }));
  const sounding = loop[selected].notes;

  return (
    <div ref={box} className="roll-room">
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
                <rect
                  className={isBlack(note) ? "row black" : "row"}
                  x={KEYS}
                  y={y}
                  width={inner}
                  height={region.row}
                />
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
            moveTo(
              Math.max(region.low, Math.min(region.high, region.high - Math.floor((y - region.top) / region.row))),
            );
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
              isEdited={i === selected && v === shown}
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
          <rect
            className="past-end"
            x={spans[played.length].x}
            width={width - spans[played.length].x}
            height={height}
          />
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
    </div>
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
