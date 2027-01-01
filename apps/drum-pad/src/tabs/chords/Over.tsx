import { type LoopChord, scaleOf } from "@connorjohnlind/midi";
import { Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useMemo, useState } from "react";
import { Keyboard } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { useIsOn } from "../../hooks.ts";
import { harmony } from "../../services.ts";
import { bass, bassPlayer, ownGround } from "../bass/bass.ts";
import { chords, chordsPlayer, tryLoop } from "./chords.ts";
import { windowFor } from "./keys.ts";
import { bassesUnder, ideasOver, ideasOverAll, type OverIdea } from "./over.ts";
import { keepIdea, tools, tryIdea } from "./tools.ts";

const HARMONY_LOW = 48;
const SCOPES = [
  { value: "chord", label: "This chord" },
  { value: "loop", label: "Whole loop" },
];

/** Other chords over the bass that is there, which stays. A tap plays one, and Keep writes it. */
export const Over = () => {
  const { loop, selected } = useValue(chords);
  const key = useValue(harmony.key);
  const { idea: trying } = useValue(tools);
  useValue(bass);
  useIsOn(bassPlayer);
  const [scope, setScope] = useState("chord");
  const [take, setTake] = useState(0);
  const own = ownGround();
  const note = bassesUnder(loop, own)[selected];
  const roles = useMemo(
    () => (scope === "chord" ? ideasOver(loop, selected, note, scaleOf(key), take) : []),
    [loop, selected, note, key, scope, take],
  );
  const wholes = useMemo(
    () => (scope === "loop" ? ideasOverAll(loop, own, scaleOf(key), take) : []),
    [loop, own, key, scope, take],
  );
  const tried = [...roles.flatMap(({ ideas }) => ideas), ...wholes].find(({ id }) => id === trying);
  const whose = own ? "from Bass" : scope === "chord" ? "its own bass" : "their own basses";
  const press = (idea: OverIdea) => {
    // With a bass that plays, the chords are heard over it.
    if (bassPlayer.on && !chordsPlayer.on) chordsPlayer.start();
    tryIdea(idea);
  };
  return (
    <div className="ideas">
      <Toggle
        options={SCOPES}
        value={scope}
        onValueChange={(next) => {
          tryLoop(null);
          setScope(next);
          setTake(0);
        }}
        ariaLabel="What to put over the bass"
        uniformWidth
        fullWidth
      />
      <header>
        <h2>
          {tried ? tried.name : scope === "chord" ? `Over ${fullName(note)}` : "Over the whole bass"}
          <small>
            {(tried && [tried.why, tried.isStrange && "leaves the key"].filter(Boolean).join(", ")) || whose}
          </small>
        </h2>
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
          <button type="button" onClick={() => setTake(take + 1)}>
            Others
          </button>
        )}
      </header>
      {scope === "chord" ? (
        <div className="roles scrolls" aria-label={`What ${fullName(note)} is in each chord`}>
          {roles.map(({ name, why, ideas }) => (
            <section key={name}>
              <h3>
                {name}
                <small>{why}</small>
              </h3>
              {ideas.map((idea) => (
                <Choice key={idea.id} idea={idea} isTrying={idea === tried} onPress={press}>
                  <Keys notes={idea.loop[selected].notes.slice(1)} />
                </Choice>
              ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="wholes scrolls">
          {wholes.map((idea) => (
            <Choice key={idea.id} idea={idea} isTrying={idea === tried} onPress={press}>
              <small>{idea.why}</small>
              <small className="names">{idea.names}</small>
              <Voices loop={idea.loop} />
            </Choice>
          ))}
        </div>
      )}
    </div>
  );
};

type ChoiceProps = { idea: OverIdea; isTrying: boolean; onPress: (idea: OverIdea) => void; children: ReactNode };
const Choice = ({ idea, isTrying, onPress, children }: ChoiceProps) => (
  <button
    type="button"
    className={idea.isStrange ? "strange" : ""}
    title={idea.isStrange ? "Leaves the key" : undefined}
    aria-pressed={isTrying}
    onClick={() => onPress(idea)}
  >
    <strong>{idea.name}</strong>
    {children}
  </button>
);

/** The voices over the bass on 25 keys. */
const Keys = ({ notes }: { notes: number[] }) => (
  <Keyboard
    low={windowFor(notes, notes, HARMONY_LOW)}
    label=""
    marks={notes.map((note) => ({ note, className: "on full" }))}
  />
);

/** Every voice over the bass, as wide as the chords are long. The top one is the brightest. */
const Voices = ({ loop }: { loop: LoopChord[] }) => {
  const all = loop.flatMap(({ notes }) => notes.slice(1));
  const low = Math.min(...all);
  const each = 22 / Math.max(1, Math.max(...all) - low);
  const total = loop.reduce((sum, { length }) => sum + length, 0);
  let at = 0;
  return (
    <svg className="path" viewBox={`0 0 ${total} 26`} preserveAspectRatio="none" aria-hidden="true">
      {loop.flatMap(({ length, notes }, i) => {
        const x = at;
        at += length;
        return notes
          .slice(1)
          .map((note, v, { length: count }) => (
            <rect
              key={`${i} ${v}`}
              className={v === count - 1 ? "moves" : ""}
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
