import { type LoopChord, nameOf, notesOf } from "@connorjohnlind/midi";
import { Toggle, useValue } from "@connorjohnlind/ui";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard } from "../../Keyboard.tsx";
import { KeepButtons } from "./KeepButtons.tsx";
import { harmony } from "../../services.ts";
import { chords, tryLoop } from "./chords.ts";
import { setScope, showPage } from "./controls.ts";
import { type Group, type Idea, loopIdeas } from "./ideas.ts";
import { type Lane, laneIdeas, LANES, type Place, placeFor, readLanes } from "./lanes.ts";
import { LoopSpeed } from "./LoopLength.tsx";
import { isShown, windowFor } from "./keys.ts";
import { setTools, tools, tryIdea } from "./tools.ts";

const randomSeed = () => 1 + Math.floor(Math.random() * 2 ** 30);
const HARMONY_LOW = 48;
const BASS_LOW = 24;

const PARTS = [
  { value: "change", label: "This chord" },
  { value: "next", label: "Next chord" },
  { value: "loop", label: "Whole loop" },
];

/**
 * One chord at a time, one decision at a time. Each lane changes one thing about the chord and leaves the others as
 * they are. A tap plays an option after the chord before, the lanes stack on what is being tried, and Keep writes it.
 */
export const Write = () => {
  const { loop, selected, trying: triedLoop } = useValue(chords);
  const home = useValue(harmony.key);
  const { idea: trying, part, lane, hasColor } = useValue(tools);
  const [seed, setSeed] = useState(0);
  const place = useMemo(
    () =>
      part === "loop"
        ? null
        : placeFor(part, loop, selected, home, trying !== null && triedLoop ? { loop: triedLoop, hasColor } : null),
    [part, loop, selected, home, trying, triedLoop, hasColor],
  );
  // The options stay as they are while they are tried one after another. Another lane, or Keep, goes on from the choice.
  const open = useRef<{ about: unknown[]; place: Place | null }>({ about: [], place });
  const about = [part, lane, loop, selected, home];
  if (trying === null || about.some((each, i) => each !== open.current.about[i])) open.current = { about, place };
  const from = open.current.place;
  const groups: Group[] = useMemo(
    () => (part === "loop" ? loopIdeas(loop, selected) : from ? laneIdeas(lane, from, seed) : []),
    [part, loop, selected, from, lane, seed],
  );
  const before = useMemo(() => notesOf(place?.before ?? loop[selected]), [place?.before, loop, selected]);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On a phone the whole page of ideas scrolls.
    for (const each of [list.current, list.current?.parentElement]) each?.scrollTo(0, 0);
  }, [part, lane, loop, selected, seed]);
  const isStart = groups.some(({ ideas }) => ideas[0].id.startsWith("root start"));
  const isTrying = trying !== null && triedLoop !== null;
  return (
    <div className="ideas">
      <Toggle
        options={PARTS}
        value={part}
        onValueChange={(value) => {
          tryLoop(null);
          setTools({ part: value as typeof part });
        }}
        ariaLabel="What to change"
        uniformWidth
        fullWidth
      />
      <header className="one-line">
        <h2>{place ? titleOf(place, part === "next" && !isTrying) : "Every chord"}</h2>
        {isStart && (
          <button type="button" className="cancel" onClick={() => setSeed(randomSeed())}>
            Others
          </button>
        )}
        {isTrying ? (
          <KeepButtons />
        ) : (
          part !== "loop" && (
            <button type="button" className="cancel" onClick={shapeThis}>
              Shape it
            </button>
          )
        )}
      </header>
      {place && <Lanes place={place} lane={lane} />}
      <div className="idea-list small scrolls" ref={list}>
        {part === "loop" && <LoopSpeed />}
        {groups.map(({ name, ideas }) => (
          <section key={name} aria-label={name}>
            <Heading name={name} all={groups} />
            {ideas.map((idea) => (
              <Row key={idea.id} idea={idea} from={before} isBass={lane === "bass"} isTrying={idea.id === trying} />
            ))}
          </section>
        ))}
        {!groups.length && (
          <p>
            {part === "loop"
              ? "Add a second chord to tie them together with one note."
              : "The loop has all the chords it can hold. Select an earlier one to try another path."}
          </p>
        )}
      </div>
    </div>
  );
};

/** Where a group starts. It stays in sight while the group scrolls by, and a tap on it lists every group to go to. */
const Heading = ({ name, all }: { name: string; all: Group[] }) => {
  const line = useRef<HTMLHeadingElement>(null);
  if (all.length < 4) return <h3>{name}</h3>;
  const goTo = (to: string) => {
    const sections = [...(line.current?.closest(".idea-list")?.children ?? [])];
    sections.find((each) => each.getAttribute("aria-label") === to)?.scrollIntoView({ block: "start" });
  };
  return (
    <h3 ref={line} className="goes">
      {name}
      <select aria-label={`${name}. Go to another group`} value={name} onChange={({ target }) => goTo(target.value)}>
        {all.map((each) => (
          <option key={each.name} value={each.name}>
            {each.name} ({each.ideas.length})
          </option>
        ))}
      </select>
    </h3>
  );
};

/** The chord that is being made and the one it comes from. */
function titleOf({ chord, before }: Place, isOpen: boolean) {
  const from = before && `after ${nameOf(notesOf(before), before.built)}`;
  const name = nameOf(notesOf(chord), chord.built);
  return isOpen && from ? `Next, ${from}` : [name, from].filter(Boolean).join(" ");
}

const LANE_NAMES: Record<Lane, string> = {
  key: "Key",
  root: "Root",
  kind: "Kind",
  color: "Color",
  bass: "Bass",
  top: "Top",
  spread: "Spread",
};
/** One tab for each decision, with what it is now. A dim one is left to the app. */
const Lanes = ({ place, lane }: { place: Place; lane: Lane }) => {
  const now = readLanes(place);
  return (
    <div className="lanes" role="tablist" aria-label="Decisions about the chord">
      {LANES.map((each) => (
        <button
          key={each}
          type="button"
          role="tab"
          aria-selected={each === lane}
          className={now[each].isOpen ? "left-open" : ""}
          onClick={() => setTools({ lane: each })}
        >
          <small>{LANE_NAMES[each]}</small>
          <b>{now[each].text}</b>
        </button>
      ))}
    </div>
  );
};

function shapeThis() {
  setScope("chord");
  showPage("shape");
}

type RowProps = { idea: Idea; from: number[]; isBass: boolean; isTrying: boolean };
/** A small card. What the idea does is its tooltip. */
const Row = memo(({ idea, from, isBass, isTrying }: RowProps) => {
  const { word, why, theme, name, at, voice, loop } = idea;
  return (
    <button
      type="button"
      title={[why, theme].filter(Boolean).join(" ")}
      aria-pressed={isTrying}
      onClick={() => tryIdea(idea)}
    >
      <span>
        <b>{name}</b>
        <small>{word}</small>
      </span>
      {voice === undefined ? (
        <Keys from={from} to={notesOf(loop[at])} isBass={isBass} />
      ) : (
        <Path loop={loop} voice={voice} />
      )}
    </button>
  );
});

/** The chord on 25 keys, or only its bass, with the notes the chord before doesn't have the brightest. */
const Keys = ({ from, to, isBass }: { from: number[]; to: number[]; isBass: boolean }) => {
  const notes = isBass ? to.slice(0, 1) : to.slice(1);
  const low = windowFor(notes, notes, isBass ? BASS_LOW : HARMONY_LOW);
  const marks = notes
    .filter((note) => isShown(note, low))
    .map((note) => ({ note, className: from.includes(note) ? "on" : "on full" }));
  return <Keyboard low={low} label="" marks={marks} />;
};

/** Every voice over the whole loop, with the one that leads the brightest. */
const Path = ({ loop, voice }: { loop: LoopChord[]; voice: number }) => {
  const notes = loop.map((chord) => (voice ? chord.notes.slice(1) : chord.notes.slice(0, 1)));
  const all = notes.flat();
  const low = Math.min(...all);
  const each = 22 / Math.max(1, Math.max(...all) - low);
  const width = 100 / loop.length;
  return (
    <svg className="path" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
      {notes.flatMap((chord, i) =>
        chord.map((note, v) => (
          <rect
            key={`${i} ${v}`}
            className={v === chord.length - 1 ? "moves" : ""}
            x={i * width}
            width={width - 1}
            y={22 - (note - low) * each}
            height={3}
          />
        )),
      )}
    </svg>
  );
};
