import { BASS_IDEA_GROUPS, type BassIdeaGroup, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { harmony } from "../../services.ts";
import { chords } from "../chords/chords.ts";
import { kit } from "../drums/state.ts";
import {
  bass,
  bassPlayer,
  dropIdea,
  keepIdea,
  kickAt,
  kickLine,
  type Line,
  soundsIn,
  tryIdea,
  trying,
} from "./bass.ts";
import { type HeardIdea, ideasFor, keyOf } from "./ideas.ts";

const GROUPS: Record<BassIdeaGroup, string> = {
  kick: "With the kick",
  room: "Room and time",
  ground: "Where it goes",
  notes: "Around its note",
  touch: "Touch",
};

/** What a bass can do next, each worked out from the one that is there. A tap plays one, and Keep goes on from it. */
export const Ideas = () => {
  const now = useValue(bass);
  const tried = useValue(trying);
  const key = useValue(harmony.key);
  const { loop } = useValue(chords);
  const { beat, parts } = useValue(kit);
  const [take, setTake] = useState(0);
  const { figure, ground, follows } = tried?.before ?? now;
  const line = useMemo((): Line => ({ figure, ground, follows }), [figure, ground, follows]);
  // Drawn after whatever moves, so nothing waits for them.
  const from = useDeferredValue(line);
  const all = useMemo(() => ideasFor(from, take), [from, take, key, loop, beat, parts]);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [from, take]);
  const idea = all.find(({ id }) => id === tried?.id);
  const press = (each: HeardIdea) => {
    const { id, figure, ground, follows } = each;
    // One that follows the chords still has its own notes, to go back to.
    tryIdea(id, { figure, follows, ...(each.group === "ground" && { ground }) });
    if (!bassPlayer.on) bassPlayer.start();
  };
  return (
    <div className="ideas">
      <header>
        <h2>{idea ? idea.name : "From this bass"}</h2>
        {idea ? (
          <>
            <button type="button" className="keep" onClick={keepIdea}>
              Keep
            </button>
            <button type="button" className="cancel" onClick={dropIdea}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <small>Tap to hear</small>
            <button type="button" title="The same ideas, done in another way" onClick={() => setTake(take + 1)}>
              Others
            </button>
          </>
        )}
      </header>
      <div className="idea-list scrolls" ref={list}>
        {BASS_IDEA_GROUPS.map((group) => {
          const ideas = all.filter((each) => each.group === group);
          return (
            <section key={group} aria-label={GROUPS[group]}>
              <h3>{GROUPS[group]}</h3>
              {ideas.map((each) => (
                <button
                  key={each.id}
                  type="button"
                  className="idea"
                  aria-pressed={each === idea}
                  onClick={() => press(each)}
                >
                  <strong>{each.name}</strong>
                  <small>{each.why}</small>
                  <Drawing idea={each} line={from} />
                </button>
              ))}
              {!ideas.length && (
                <p>
                  {group === "kick" && kickLine() < 0
                    ? "These need a kick on track 1 of Drums."
                    : "It does all of these."}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};

const HEIGHT = 30;
const NOTE = 3.4;
/** Where the kicks are marked, under the notes. */
const FOOT = 4;
/** Half steps the drawing covers at least, so a small move looks small. */
const LEAST_SPAN = 12;

/** What the idea plays, over the kicks. What differs from the bass that is there is in the accent color. */
const Drawing = ({ idea: { bars, sounds }, line }: { idea: HeardIdea; line: Line }) => {
  const width = bars * STEPS;
  const before = new Set(
    Array.from({ length: bars }, (_, bar) => soundsIn(bar, line)).flatMap((each) => each.map(keyOf)),
  );
  const pitches = sounds.map(({ note }) => note);
  const low = Math.min(...pitches);
  const span = Math.max(LEAST_SPAN, Math.max(...pitches) - low);
  return (
    <svg className="path bass-path" viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: width }, (_, step) => step)
        .filter(kickAt)
        .map((step) => (
          <rect key={`kick ${step}`} className="kick" x={step + 0.1} y={HEIGHT - 2} width={0.8} height={2} />
        ))}
      {sounds.map((sound) => (
        <rect
          key={sound.step}
          className={before.has(keyOf(sound)) ? "" : "moves"}
          x={sound.step + 0.1}
          y={(1 - (sound.note - low) / span) * (HEIGHT - FOOT - NOTE)}
          width={Math.max(0.7, Math.min(sound.length, width - sound.step) - 0.2)}
          height={NOTE}
        />
      ))}
    </svg>
  );
};
