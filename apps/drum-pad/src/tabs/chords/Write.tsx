import { describeMove, type LoopChord, nameOf } from "@connorjohnlind/midi";
import { Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard } from "../../Keyboard.tsx";
import { harmony } from "../../services.ts";
import { chords, startOver, tryLoop } from "./chords.ts";
import { setScope, showPage } from "./controls.ts";
import { chordIdeas, type Idea, loopIdeas, nextIdeas, startIdeas } from "./ideas.ts";
import { LoopSpeed } from "./LoopLength.tsx";
import { isShown, windowFor } from "./keys.ts";
import { keepIdea, setTools, tools, tryIdea } from "./tools.ts";

const randomSeed = () => 1 + Math.floor(Math.random() * 2 ** 30);
const HARMONY_LOW = 48;
const BASS_LOW = 24;

const PARTS = [
  { value: "change", label: "This chord" },
  { value: "next", label: "Next chord" },
  { value: "loop", label: "Whole loop" },
];

/**
 * The adventure, one chord at a time: a first chord, rows of ideas for where to go from it, and then the loop as a
 * whole. A tap plays an idea, as often as you like, and Keep, over the list, goes on from there.
 */
export const Write = () => {
  const { loop, selected } = useValue(chords);
  const key = useValue(harmony.key);
  const { idea: trying, part } = useValue(tools);
  const [seed, setSeed] = useState(0);
  const groups = useMemo(
    () =>
      part === "next"
        ? nextIdeas(loop, selected, key)
        : part === "change"
          ? [...(loop.length > 1 ? [] : startIdeas(loop, key, seed)), ...chordIdeas(loop, selected)]
          : loopIdeas(loop, selected),
    [part, loop, selected, key, seed],
  );
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On a phone the whole page of ideas scrolls.
    for (const each of [list.current, list.current?.parentElement]) each?.scrollTo(0, 0);
  }, [groups]);
  const now = loop[selected].notes;
  const next = loop[selected + 1];
  const title = {
    next: `After ${nameOf(now)}${next ? `, in place of ${nameOf(next.notes)}` : ""}`,
    change: `Instead of ${nameOf(now)}`,
    loop: "Every chord changes at once",
  }[part];
  const tried = groups.flatMap(({ ideas }) => ideas).find(({ id }) => id === trying);
  const shown = tried?.loop ?? loop;
  const [first, last] = [shown[0], shown[shown.length - 1]];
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
      <header>
        <h2>{title}</h2>
        {tried ? (
          <>
            <button type="button" className="keep" onClick={keepIdea}>
              Keep
            </button>
            <button type="button" className="cancel" onClick={() => tryLoop(null)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <small>Tap to hear</small>
            {part !== "loop" && (
              <button type="button" onClick={() => shapeThis()}>
                Shape {nameOf(now)}
              </button>
            )}
          </>
        )}
      </header>
      {shown.length > 1 && (
        <p>
          Then back to {nameOf(first.notes)}: {lower(describeMove(last.notes, first.notes))}
        </p>
      )}
      <div className="idea-list scrolls" ref={list}>
        {part === "loop" && <LoopSpeed />}
        {groups.map(({ name, ideas }) => (
          <section key={name} aria-label={name}>
            <h3>
              {name}
              {ideas[0].id.startsWith("start") && (
                <button type="button" className="plain" onClick={() => setSeed(randomSeed())}>
                  Draw others
                </button>
              )}
            </h3>
            {ideas.map((idea) => (
              <Row key={idea.id} idea={idea} now={now} isTrying={idea.id === trying} />
            ))}
          </section>
        ))}
        {part === "change" && loop.length > 1 && (
          <button type="button" className="plain" onClick={startOver}>
            Start a new loop from one chord
          </button>
        )}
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

function shapeThis() {
  setScope("chord");
  showPage("shape");
}

const lower = (text: string) => text[0].toLowerCase() + text.slice(1);

const Row = ({ idea, now, isTrying }: { idea: Idea; now: number[]; isTrying: boolean }) => {
  const { word, why, theme, name, at, voice, loop } = idea;
  return (
    <button type="button" className="idea" aria-pressed={isTrying} onClick={() => tryIdea(idea)}>
      <span>
        <strong>{word}</strong>
        <b>{name}</b>
      </span>
      <span>
        <small>{why}</small>
        {theme && <small className={theme === "Breaks it" ? "breaks" : ""}>{theme}</small>}
      </span>
      {voice === undefined ? <Keys from={now} to={loop[at].notes} /> : <Path loop={loop} voice={voice} />}
    </button>
  );
};

/** The chord on 25 keys, with the notes that move the brightest. When only the bass moves, it shows the bass. */
const Keys = ({ from, to }: { from: number[]; to: number[] }) => {
  const isBass = to.slice(1).every((note, i) => note === from[i + 1]);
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
