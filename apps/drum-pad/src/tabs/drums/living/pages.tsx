import { type Chain, GENRES, type Half, HALVES, LIVING_LINES, patternsOf, WAYS } from "@connorjohnlind/midi";
import { Button, Select, useValue } from "@connorjohnlind/ui";
import { useEffect, useRef, useState } from "react";
import { Places } from "../../../KnobPanel.tsx";
import { knobsChanged } from "../../../surface.ts";
import { chaosKnobs } from "../controls.ts";
import { living, newReactions, pick, setChain, setWay } from "./state.ts";

const GENRE_CHOICES = GENRES.map(({ name }, value) => ({ value, label: name }));
const HALF_NAMES: Record<Half, string> = { bottom: "Kick and snare", top: "On top" };

/** Tries patterns one after the other. The two halves come from any two genres. */
export const PatternsPage = () => (
  <div className="page patterns">
    <PatternList half="bottom" />
    <PatternList half="top" />
  </div>
);

const PatternList = ({ half }: { half: Half }) => {
  const picked = useValue(living).picks[half];
  const [genre, setGenre] = useState(picked?.genre ?? 0);
  const chosen = picked?.genre === genre ? picked.at : null;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Only the list scrolls, never the page.
    const box = list.current;
    const row = chosen === null ? null : (box?.children[chosen] as HTMLElement | undefined);
    if (!box || !row) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top - box.clientHeight / 3;
  }, [chosen, genre]);
  const name = HALF_NAMES[half];
  return (
    <section aria-label={name}>
      <h2>{name}</h2>
      <Select
        hideLabel
        label={`Genre of ${name.toLowerCase()}`}
        options={GENRE_CHOICES}
        value={genre}
        onValueChange={setGenre}
      />
      <Button type="button" variant="ghost" onClick={() => pick(half, genre, chosen === null ? 0 : chosen + 1)}>
        Next
      </Button>
      <div className="pattern-list" ref={list}>
        {patternsOf(GENRES[genre], half).map((lines, at) => (
          <button
            key={at}
            type="button"
            aria-label={`${GENRES[genre].name} ${at + 1}`}
            aria-pressed={at === chosen}
            onClick={() => pick(half, genre, at)}
          >
            <svg viewBox={`0 0 16 ${HALVES[half].length}`} preserveAspectRatio="none" aria-hidden="true">
              {lines.flatMap((line, y) =>
                line.map((velocity, x) => (
                  <rect
                    key={`${x} ${y}`}
                    x={x + 0.1}
                    y={y + 0.15}
                    width={0.8}
                    height={0.7}
                    className={velocity ? "" : x % 4 ? "rest" : "rest beat"}
                    opacity={velocity ? 0.3 + (0.7 * velocity) / 127 : 1}
                  />
                )),
              )}
            </svg>
          </button>
        ))}
      </div>
    </section>
  );
};

/** Takes the pattern apart while it plays. */
export const ChaosPage = () => {
  useValue(knobsChanged);
  return (
    <div className="page">
      <Places knobs={chaosKnobs()} name="chaos" isLarge />
      <div className="page-row three" role="group" aria-label="Ready settings">
        {WAYS.map(({ name }, way) => (
          <Button key={name} type="button" variant="ghost" onClick={() => setWay(way)}>
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
};

const LINE_CHOICES = LIVING_LINES.map((label, value) => ({ value, label }));
const THENS: { value: Chain["then"]; label: string }[] = [
  { value: "roll", label: "rolls" },
  { value: "skip", label: "goes quiet" },
  { value: "jump", label: "starts over" },
  { value: "hit", label: "answers" },
];
const NEVER = 0;
const MOST_COUNTED = 16;
const COUNTS = Array.from({ length: MOST_COUNTED + 1 }, (_, value) => ({
  value,
  label: value === NEVER ? "no hits" : value === 1 ? "1 hit" : `${value} hits`,
}));

/** One line counts another's hits, and does something each time it gets to a number. */
const ChainCard = ({ index }: { index: number }) => {
  const { line, every, target, then } = useValue(living).beat.chains[index];
  return (
    <div className="chain" role="group" aria-label={`Reaction ${index + 1}`}>
      <span>After</span>
      <Select
        hideLabel
        label="How many hits"
        options={COUNTS}
        value={every}
        onValueChange={(next) => setChain(index, { every: next })}
      />
      <span>of</span>
      <Select
        hideLabel
        label="Which line is counted"
        options={LINE_CHOICES.filter(({ value }) => value !== target)}
        value={line}
        onValueChange={(next) => setChain(index, { line: next })}
      />
      <span>the</span>
      <Select
        hideLabel
        label="Which line reacts"
        options={LINE_CHOICES.filter(({ value }) => value !== line)}
        value={target}
        onValueChange={(next) => setChain(index, { target: next })}
      />
      <span />
      <Select
        hideLabel
        label="What it does"
        options={THENS}
        value={then}
        onValueChange={(next) => setChain(index, { then: next })}
      />
    </div>
  );
};

const HOWS = { free: "", answer: "answers", avoid: "leaves room for", double: "doubles" };
/** Makes one line set off another. */
export const ReactPage = () => {
  const { beat } = useValue(living);
  const listening = beat.web.flatMap(({ how, to }, i) =>
    how === "free" || !LIVING_LINES[to] ? [] : [`${LIVING_LINES[i]} ${HOWS[how]} ${LIVING_LINES[to]}.`],
  );
  return (
    <div className="page">
      {beat.chains.map((_, i) => (
        <ChainCard key={i} index={i} />
      ))}
      {listening.length > 0 && (
        <p className="page-note">
          {beat.rules.grip ? "All the time: " : "With React up: "}
          {listening.join(" ")}
        </p>
      )}
      <Button type="button" variant="ghost" onClick={newReactions}>
        New reactions
      </Button>
    </div>
  );
};
