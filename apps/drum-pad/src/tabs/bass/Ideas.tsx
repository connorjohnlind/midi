import { type BassLane, type BassLine, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useDeferredValue, useMemo } from "react";
import { createLane, Ideas as IdeaLanes } from "../../Deep.tsx";
import { harmony } from "../../services.ts";
import { chords } from "../chords/chords.ts";
import { kit } from "../drums/state.ts";
import { bass, bassPlayer, dropIdea, keepIdea, kickAt, kickLine, type Line, tryIdea, trying } from "./bass.ts";
import { ideasFor, keyOf } from "./ideas.ts";

const LANES: Record<BassLane, string> = {
  kick: "Kick",
  rhythm: "Rhythm",
  ground: "Ground",
  notes: "Notes",
  touch: "Touch",
};
const lane = createLane<BassLane>("kick");

/** What a bass can do next, each worked out from the one that is there. */
export const Ideas = () => {
  const now = useValue(bass);
  const tried = useValue(trying);
  const key = useValue(harmony.key);
  const { loop } = useValue(chords);
  const { beat, parts } = useValue(kit);
  const open = useValue(lane);
  const { figure, ground, follows, isWritten } = tried?.before ?? now;
  const line = useMemo((): Line => ({ figure, ground, follows, isWritten }), [figure, ground, follows, isWritten]);
  // Found after whatever moves, so nothing waits for them.
  const from = useDeferredValue(line);
  const ideas = useMemo(() => ideasFor(from, open), [from, open, key, loop, beat.home, parts]);
  return (
    <IdeaLanes
      title="From this bass"
      lanes={LANES}
      lane={open}
      onLane={(next) => {
        keepIdea();
        lane.set(next);
      }}
      ideas={ideas.list}
      triedId={tried?.id}
      onTry={({ id, made }) => {
        const { figure, follows } = ideas.lineOf(made);
        // One that follows the chords still has its own notes, to go back to.
        tryIdea(id, { figure, follows, ...(made.ground !== ideas.from.ground && { ground: made.ground }) });
        if (!bassPlayer.on) bassPlayer.start();
      }}
      onKeep={keepIdea}
      onDrop={dropIdea}
      empty={open === "kick" && kickLine() < 0 ? "These need a kick on track 1 of Drums." : "Nothing to change here."}
      draw={(made) => <Drawing made={made} ideas={ideas} />}
    />
  );
};

const HEIGHT = 30;
const NOTE = 3.4;
/** Where the kicks are marked, under the notes. */
const FOOT = 4;
/** Half steps the drawing covers at least, so a small move looks small. */
const LEAST_SPAN = 12;

/** What the idea plays, over the kicks. What differs from the bass that is there is in the accent color. */
const Drawing = ({ made, ideas }: { made: BassLine; ideas: ReturnType<typeof ideasFor> }) => {
  const width = ideas.barsOf(made) * STEPS;
  const sounds = ideas.soundsOf(made).filter(({ step }) => step < width);
  const before = new Set(ideas.soundsOf(ideas.from).map(keyOf));
  const pitches = sounds.map(({ note }) => note);
  const low = Math.min(...pitches);
  const span = Math.max(LEAST_SPAN, Math.max(...pitches) - low);
  return (
    <svg viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: width }, (_, step) => step)
        .filter(kickAt)
        .map((step) => (
          <rect key={`kick ${step}`} className="kick" x={step + 0.1} y={HEIGHT - 2} width={0.8} height={2} />
        ))}
      {sounds.map((sound) => (
        <rect
          key={sound.step}
          className={before.has(keyOf(sound)) ? "" : "new"}
          x={sound.step + 0.1}
          y={(1 - (sound.note - low) / span) * (HEIGHT - FOOT - NOTE)}
          width={Math.max(0.7, Math.min(sound.length, width - sound.step) - 0.2)}
          height={NOTE}
        />
      ))}
    </svg>
  );
};
