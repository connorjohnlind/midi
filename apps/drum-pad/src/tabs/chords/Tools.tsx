import {
  basses,
  CHORD_TYPES,
  colors,
  describeMove,
  holdBass,
  identify,
  nameOf,
  NOTE_NAMES,
  noteName,
  shades,
  shift,
} from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { harmony } from "../../services.ts";
import {
  addChord,
  changeLoop,
  changeNotes,
  chords,
  keepTrying,
  selectVoice,
  setChord,
  togglePin,
  tryDoor,
  tryLoop,
} from "./chords.ts";
import {
  allDoors,
  bridgeRoom,
  doorAt,
  doorsInReach,
  REACHES,
  setReach,
  setTools,
  shadeHome,
  type Tool,
  TOOLS,
  tools,
  tryBridge,
  tryLine,
  turnShift,
  WALKS,
} from "./tools.ts";
import { MiniPiano, MoveGlyph } from "./views.tsx";

const PINNED = "No chord here holds your pinned notes. Unpin a voice.";
const NO_TYPE = { value: "none", label: "no name" };
const TYPE_OPTIONS = CHORD_TYPES.map(({ id, label }) => ({ value: id, label }));
const ROOTS = NOTE_NAMES.map((label, value) => ({ value, label }));
const TOOL_OPTIONS = TOOLS.map((tool) => ({
  value: tool,
  label: <span className="tool-name">{tool[0].toUpperCase() + tool.slice(1)}</span>,
  flex: "1 1 auto",
}));

/** The tools that are heard before they change the loop. */
const TRIED: Tool[] = ["doors", "line", "bridge"];

/** One tool at a time for the selected chord. */
export const Tools = () => {
  const { tool } = useValue(tools);
  // Everything a tool offers depends on the chords.
  useValue(chords);
  const Shown = SHOWN[tool];
  return (
    <section className="tools" aria-label="Tools">
      <Toggle
        options={TOOL_OPTIONS}
        value={tool}
        onValueChange={(next) => {
          tryLoop(null);
          setTools({ tool: next as Tool });
        }}
        ariaLabel="Tool"
        size="compact"
        fullWidth
      />
      <div className="tool">
        <Shown />
      </div>
      {TRIED.includes(tool) && (
        <div className="actions">
          <TryButtons />
        </div>
      )}
    </section>
  );
};

const NeedsTwo = () => (
  <>
    <p>This leads from one chord to another. Add a second chord to start.</p>
    <Button type="button" onClick={addChord}>
      Add chord
    </Button>
  </>
);

const Doors = () => {
  const { reach } = useValue(tools);
  const { view } = useValue(chords);
  const moves = allDoors();
  if (!moves) return <NeedsTwo />;
  const found = doorsInReach();
  const trying = doorAt();
  const before = moves.before.notes;
  const all = [...before, ...found.flatMap(({ notes }) => notes)];
  const ends = { low: Math.min(...all), high: Math.max(...all) };
  return (
    <>
      <Toggle
        options={REACHES.map(({ label }, i) => ({ value: String(i), label }))}
        value={String(reach)}
        onValueChange={(next) => setReach(Number(next))}
        ariaLabel={`How far the doors out of ${nameOf(before)} go`}
        uniformWidth
        fullWidth
      />
      <div className={`doors ${view}`}>
        {found.map(({ name, notes }, i) => (
          <button
            key={name + nameOf(notes)}
            type="button"
            className={i === trying ? "trying" : ""}
            aria-pressed={i === trying}
            title={describeMove(before, notes)}
            onClick={() => tryDoor(i === trying ? null : notes)}
          >
            {view === "roll" && <MoveGlyph from={before} to={notes} />}
            <strong>{nameOf(notes)}</strong>
            {view === "piano" && <MiniPiano notes={notes} {...ends} />}
            <small>{name}</small>
          </button>
        ))}
      </div>
      {!found.length && <p>{PINNED}</p>}
    </>
  );
};

/** Keeps or drops what is being tried. */
export const TryButtons = () => {
  const { trying } = useValue(chords);
  return (
    <>
      <Button type="button" disabled={!trying} onClick={keepTrying}>
        Keep
      </Button>
      <Button type="button" variant="ghost" disabled={!trying} onClick={() => tryLoop(null)}>
        Cancel
      </Button>
    </>
  );
};

type Option = { notes: number[]; note?: string };

/** Chords to swap the selected one for. */
const Options = ({ label, options, by }: { label: string; options: Option[]; by: string }) => {
  const { loop, selected } = chords.get();
  const { notes } = loop[selected];
  return (
    <div className="options" role="group" aria-label={label}>
      {options.map((option) => {
        const isNow = option.notes.every((note, i) => note === notes[i]);
        return (
          <button
            key={option.notes.join()}
            type="button"
            className={isNow ? "now" : ""}
            aria-pressed={isNow}
            onClick={() => changeNotes(option.notes, by)}
          >
            {nameOf(option.notes)}
            {option.note && <small>{option.note}</small>}
          </button>
        );
      })}
    </div>
  );
};

const selectedChord = () => chords.get().loop[chords.get().selected];

const Shade = () => {
  const { fromKey } = useValue(tools);
  const key = useValue(harmony.key);
  const chord = selectedChord();
  const { list } = shades(chord, shadeHome());
  return (
    <>
      <Toggle
        options={[
          { value: "root", label: `Around ${noteName(identify(chord.notes).root, chord.notes)}` },
          { value: "key", label: `In the key of ${NOTE_NAMES[key.root]}` },
        ]}
        value={fromKey ? "key" : "root"}
        onValueChange={(next) => setTools({ fromKey: next === "key" })}
        ariaLabel="Where the scales start"
        uniformWidth
        fullWidth
      />
      <Ends from="Dark" to="Bright">
        <Options label="Shades, from dark to bright" options={list.map((notes) => ({ notes }))} by="shade" />
      </Ends>
    </>
  );
};

const Ends = ({ from, to, children }: { from: string; to: string; children: ReactNode }) => (
  <div>
    {children}
    <div className="ends" aria-hidden="true">
      <span>{from}</span>
      <span>{to}</span>
    </div>
  </div>
);

const Color = () => {
  const chord = selectedChord();
  const [refused, setRefused] = useState<typeof chord | null>(null);
  const { root, type } = identify(chord.notes);
  const choose = (nextRoot: number, nextType: string) =>
    setRefused(setChord(nextRoot, nextType === NO_TYPE.value ? "" : nextType) ? null : chord);
  return (
    <>
      <div className="settings">
        <Select label="Root" options={ROOTS} value={root} onValueChange={(next) => choose(next, type?.id ?? "")} />
        <Select
          label="Type"
          options={type ? TYPE_OPTIONS : [NO_TYPE, ...TYPE_OPTIONS]}
          value={type?.id ?? NO_TYPE.value}
          onValueChange={(next) => choose(root, next)}
        />
      </div>
      {refused === chord && <p role="status">{PINNED}</p>}
      <Ends from="Bare" to="Clouded">
        <Options label="Colors" options={colors(chord).list.map((notes) => ({ notes }))} by="color" />
      </Ends>
    </>
  );
};

const Bass = () => {
  const { loop, selected } = chords.get();
  const chord = loop[selected];
  const before = loop.length > 1 ? loop[(selected - 1 + loop.length) % loop.length] : null;
  const held = holdBass(loop, selected);
  const isHeld = held.every(({ notes }, i) => notes[0] === loop[i].notes[0]);
  return (
    <>
      <Options
        label="Basses"
        options={basses(chord, before).map(({ kind, notes }) => ({ notes, note: kind }))}
        by="bass"
      />
      {loop.length > 1 && (
        <Button type="button" variant="ghost" disabled={isHeld} onClick={() => changeLoop(held)}>
          Hold {noteName(chord.notes[0], chord.notes)} through the loop
        </Button>
      )}
    </>
  );
};

const VOICE_OPTIONS = ["1", "2", "3", "4"].map((label) => ({ value: label, label, ariaLabel: `Voice ${label}` }));

const MOVES = [
  { value: "-1", label: "Down" },
  { value: "0", label: "Hold" },
  { value: "1", label: "Up" },
];
const STEPS = [
  { value: "semitones", label: "Semitones" },
  { value: "scale", label: "Scale" },
];
const walkFor = (by: number, inScale: boolean) =>
  WALKS.findIndex((walk) => walk.by === by && (!by || walk.inScale === inScale));

const Line = () => {
  const { walk } = useValue(tools);
  const { loop, selected, voice } = chords.get();
  const last = loop.length - 1;
  const [through, setThrough] = useState(last);
  const [inScale, setInScale] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const to = Math.min(last, Math.max(selected + 1, through));
  const go = (next: number, until = to) => setIsStuck(!tryLine(next, until));
  return (
    <>
      <div className="line-voice">
        <Toggle
          options={[{ value: "0", label: "Bass" }, ...VOICE_OPTIONS]}
          value={String(voice)}
          onValueChange={(next) => {
            tryLoop(null);
            selectVoice(Number(next));
          }}
          ariaLabel="Voice"
          uniformWidth
          fullWidth
          size="compact"
        />
        <Button
          type="button"
          variant="ghost"
          aria-pressed={loop[selected].pins[voice]}
          onClick={() => togglePin(voice)}
        >
          {loop[selected].pins[voice] ? "Unpin" : "Pin"}
        </Button>
      </div>
      {selected === last ? (
        <p>A line walks on from the selected chord. Pick one that has chords after it.</p>
      ) : (
        <>
          <div className="line-move">
            <Toggle
              options={MOVES}
              value={walk === null ? "" : String(WALKS[walk].by)}
              onValueChange={(by) => go(walkFor(Number(by), inScale))}
              ariaLabel="Where the voice goes"
              uniformWidth
              fullWidth
              size="compact"
            />
            <Toggle
              options={STEPS}
              value={inScale ? "scale" : "semitones"}
              onValueChange={(next) => {
                const isScale = next === "scale";
                setInScale(isScale);
                if (walk !== null) go(walkFor(WALKS[walk].by, isScale));
              }}
              ariaLabel="How far each step goes"
              uniformWidth
              fullWidth
              size="compact"
            />
          </div>
          {last - selected > 1 && (
            <Select
              label="Through"
              hideLabel
              options={loop
                .map((chord, i) => ({ value: i, label: `Through chord ${i + 1}, ${nameOf(chord.notes)}` }))
                .slice(selected + 1)}
              value={to}
              onValueChange={(next) => {
                setThrough(next);
                if (walk !== null) go(walk, next);
              }}
            />
          )}
          {isStuck && (
            <p role="status">No chords fit that line. A pinned note or the end of the range is in the way.</p>
          )}
        </>
      )}
    </>
  );
};

const Bridge = () => {
  const { count } = useValue(tools);
  const { loop, selected } = chords.get();
  const [chosen, setChosen] = useState<number | null>(null);
  const [isStuck, setIsStuck] = useState(false);
  if (loop.length === 1) return <NeedsTwo />;
  const next = (selected + 1) % loop.length;
  const targets = loop.map((_, i) => i).filter((i) => i > selected || (i === 0 && selected > 0));
  const to = chosen !== null && targets.includes(chosen) ? chosen : next;
  const room = bridgeRoom(to);
  return (
    <>
      <Select
        label="To"
        hideLabel
        options={targets.map((i) => ({
          value: i,
          label: `From ${nameOf(loop[selected].notes)} to ${nameOf(loop[i].notes)}${i > selected ? `, chord ${i + 1}` : ", back at the start"}`,
        }))}
        value={to}
        onValueChange={(value) => {
          tryLoop(null);
          setChosen(value);
        }}
      />
      {room ? (
        <Toggle
          options={Array.from({ length: Math.min(room, 5) }, (_, i) => ({
            value: String(i + 1),
            label: String(i + 1),
            ariaLabel: `${i + 1} ${i ? "chords" : "chord"} between`,
          }))}
          value={String(count)}
          onValueChange={(value) => setIsStuck(!tryBridge(to, Number(value)))}
          ariaLabel="Chords between"
          uniformWidth
          fullWidth
        />
      ) : (
        <p>The loop is full. Delete a chord to make room.</p>
      )}
      {isStuck && count === null ? (
        <p role="status">There isn’t enough time for that many. Make this chord longer.</p>
      ) : (
        count === null && room > 0 && <p>How many chords to put between. They share the time of the first.</p>
      )}
    </>
  );
};

const Shift = () => {
  const { withBass } = useValue(tools);
  const chord = selectedChord();
  const step = (by: number, label: string, sign: string) => (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      disabled={!shift(chord, by, withBass)}
      onClick={() => turnShift(by)}
    >
      {sign}
    </Button>
  );
  return (
    <>
      <Toggle
        options={[
          { value: "all", label: "With the bass" },
          { value: "upper", label: "Voices only" },
        ]}
        value={withBass ? "all" : "upper"}
        onValueChange={(next) => setTools({ withBass: next === "all" })}
        ariaLabel="What moves"
        uniformWidth
        fullWidth
      />
      <div className="actions">
        {step(-12, "Down an octave", "−12")}
        {step(-1, "Down a semitone", "−1")}
        {step(1, "Up a semitone", "+1")}
        {step(12, "Up an octave", "+12")}
      </div>
    </>
  );
};

const SHOWN: Record<Tool, () => ReactNode> = {
  doors: Doors,
  shade: Shade,
  color: Color,
  bass: Bass,
  line: Line,
  bridge: Bridge,
  shift: Shift,
};
