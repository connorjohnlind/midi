import { type GroundNote, scaleOf } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useMemo } from "react";
import { Keyboard } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { windowFor } from "../chords/keys.ts";
import { bass, clearChords, keepTrying, setBass, takeFromChords, tryGround } from "./bass.ts";
import { setTools, tools } from "./controls.ts";
import { chordName } from "./GroundStrip.tsx";
import { ideasOver, ideasOverAll, type OverIdea } from "./ideas.ts";

const HARMONY_LOW = 48;

/** Chords for the bass that is there. One tap plays one, and another keeps it. */
export const ChordsPage = () => {
  const { lead, ground, selected, trying } = useValue(bass);
  const key = useValue(harmony.key);
  const { scope, take } = useValue(tools);
  const roles = useMemo(
    () => (scope === "note" ? ideasOver(ground, selected, scaleOf(key), take) : []),
    [ground, selected, key, scope, take],
  );
  const wholes = useMemo(
    () => (scope === "all" ? ideasOverAll(ground, scaleOf(key), take) : []),
    [ground, key, scope, take],
  );
  if (lead === "chords")
    return (
      <div className="melody-page">
        <p>The chords lead now, and the bass follows them. Work on them in Chords, or let the bass lead again.</p>
        <Button type="button" onClick={takeFromChords}>
          Go on from these notes
        </Button>
      </div>
    );
  const tried = [...roles.flatMap(({ ideas }) => ideas), ...wholes].find(({ id }) => id === trying?.id);
  const open = ground[selected];
  return (
    <div className="ideas">
      <Toggle
        options={[
          { value: "note", label: `Over ${fullName(open.note)}` },
          { value: "all", label: "Over the whole bass" },
        ]}
        value={scope}
        onValueChange={(next) => {
          setBass({ trying: null });
          setTools({ scope: next as typeof scope, take: 0 });
        }}
        ariaLabel="What to put chords over"
        uniformWidth
        fullWidth
      />
      <header>
        <h2>
          {tried ? tried.name : "Tap to hear, again to keep"}
          {tried && <small>{tried.isStrange ? `${tried.why}, leaves the key` : tried.why}</small>}
        </h2>
        {tried ? (
          <>
            <button type="button" onClick={keepTrying}>
              Keep
            </button>
            <button type="button" onClick={() => setBass({ trying: null })}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setBass({ trying: null });
                setTools({ take: take + 1 });
              }}
            >
              Others
            </button>
            {ground.some(({ over }) => over) && (
              <button type="button" onClick={clearChords}>
                No chords
              </button>
            )}
          </>
        )}
      </header>
      {scope === "note" ? (
        <div className="roles scrolls" aria-label={`What ${fullName(open.note)} is in each chord`}>
          {roles.map(({ name, why, ideas }) => (
            <section key={name}>
              <h3>
                {name}
                <small>{why}</small>
              </h3>
              {ideas.map((idea) => (
                <Idea key={idea.id} idea={idea} isTrying={idea === tried}>
                  <Keys chord={idea.ground[selected]} />
                </Idea>
              ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="wholes scrolls">
          {wholes.map((idea) => (
            <Idea key={idea.id} idea={idea} isTrying={idea === tried}>
              <small>{idea.why}</small>
              <small className="names">{idea.names}</small>
              <Path ground={idea.ground} />
            </Idea>
          ))}
        </div>
      )}
    </div>
  );
};

type IdeaProps = { idea: OverIdea; isTrying: boolean; children: ReactNode };
const Idea = ({ idea: { id, name, why, isStrange, ground, index }, isTrying, children }: IdeaProps) => (
  <button
    type="button"
    className={isStrange ? "strange" : ""}
    title={isStrange ? `${why}, leaves the key` : why}
    aria-pressed={isTrying}
    onClick={() => (isTrying ? keepTrying() : tryGround(id, ground, index))}
  >
    <strong>{name}</strong>
    {children}
  </button>
);

/** The voices over the bass on 25 keys. */
const Keys = ({ chord }: { chord: GroundNote }) => {
  const over = chord.over ?? [];
  const low = windowFor(over, over, HARMONY_LOW);
  return (
    <Keyboard low={low} label={chordName(chord) ?? ""} marks={over.map((note) => ({ note, className: "on full" }))} />
  );
};

/** Every voice over the ground, as wide as the notes are long. The top one is the brightest. */
const Path = ({ ground }: { ground: GroundNote[] }) => {
  const overs = ground.map(({ over }) => over ?? []);
  const all = overs.flat();
  const low = Math.min(...all);
  const each = 22 / Math.max(1, Math.max(...all) - low);
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  let at = 0;
  return (
    <svg className="path" viewBox={`0 0 ${total} 26`} preserveAspectRatio="none" aria-hidden="true">
      {ground.flatMap(({ length }, i) => {
        const x = at;
        at += length;
        return overs[i].map((note, v) => (
          <rect
            key={`${i} ${v}`}
            className={v === overs[i].length - 1 ? "moves" : ""}
            x={x}
            width={length - total / 100}
            y={22 - (note - low) * each}
            height={3}
          />
        ));
      })}
    </svg>
  );
};
