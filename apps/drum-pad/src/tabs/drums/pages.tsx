import {
  type Chain,
  chainRound,
  createValue,
  GENRES,
  PATTERN_KINDS,
  PATTERN_PARTS,
  patternsOf,
  STEPS,
  WAYS,
} from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { Chips, useLineChoices } from "./Chips.tsx";
import { chaosKnobs, lineKnobs } from "./controls.ts";
import { labelOf, setMuted, setPad, takeBars } from "./drums.ts";
import { TogetherPage } from "./TogetherPage.tsx";
import {
  addChain,
  clear,
  COUNTS,
  kit,
  MOST_CHAINS,
  newBeat,
  newHits,
  PADS,
  pick,
  type Reach,
  reachNow,
  removeChain,
  removeLine,
  sendPart,
  setChain,
  setPart,
  setReach,
  setWay,
  surpriseChains,
  THENS,
  toggleKnobs,
  toggleLoop,
} from "./state.ts";

/** Everything about the line you tapped. */
const LinePage = () => {
  useValue(knobsChanged);
  const { parts, chosen } = useValue(kit);
  const part = parts[chosen];
  return (
    <div className="page">
      <div className="line-title">
        <input
          aria-label="Name of this line"
          placeholder="Name"
          value={part.name}
          maxLength={12}
          onChange={(event) => setPart(chosen, { name: event.target.value })}
        />
        <div className="line-track" role="group" aria-label="The track it plays">
          <button
            type="button"
            aria-label="Track before"
            disabled={!part.pad}
            onClick={() => setPad(chosen, part.pad - 1)}
          >
            −
          </button>
          <span>Track {part.pad + 1}</span>
          <button
            type="button"
            aria-label="Next track"
            disabled={part.pad === PADS - 1}
            onClick={() => setPad(chosen, part.pad + 1)}
          >
            +
          </button>
        </div>
        <Button type="button" variant="ghost" aria-pressed={part.muted} onClick={() => setMuted(chosen, !part.muted)}>
          {part.muted ? "Muted" : "Mute"}
        </Button>
      </div>
      <Places knobs={lineKnobs()} name={`line ${chosen}`} isLarge />
      <div className="page-row">
        <Button type="button" variant="ghost" onClick={() => newHits()}>
          New hits
        </Button>
        <Button type="button" variant="ghost" onClick={() => clear(chosen)}>
          Clear
        </Button>
        <Button type="button" variant="ghost" disabled={parts.length < 2} onClick={() => removeLine()}>
          Remove line
        </Button>
      </div>
    </div>
  );
};

/** Draws hits for the whole kit, and takes them apart while they play. */
const ChaosPage = () => {
  useValue(knobsChanged);
  const { isPlain, isLoop, parts, chosen } = useValue(kit);
  const name = labelOf(parts[chosen]);
  return (
    <div className="page">
      <div className="page-row">
        <Button type="button" variant="ghost" onClick={newBeat}>
          New beat
        </Button>
        <Button type="button" variant="ghost" aria-pressed={!isPlain} onClick={toggleKnobs}>
          {isPlain ? "Knobs off" : "Knobs on"}
        </Button>
        <Button type="button" variant="ghost" aria-pressed={isLoop} onClick={toggleLoop}>
          Loop
        </Button>
      </div>
      <Chips
        label="Lines the knobs reach"
        columns={3}
        options={[
          { value: "all", label: "Every line" },
          { value: "only", label: `Only ${name}`, isOff: parts.length < 2 },
          { value: "but", label: `All but ${name}`, isOff: parts.length < 2 },
        ]}
        value={reachNow()}
        onChoose={(reach) => setReach(reach as Reach)}
      />
      <Places knobs={chaosKnobs()} name="chaos" isLarge />
      <div className="page-row" role="group" aria-label="Places to start from">
        {WAYS.map(({ name }, way) => (
          <Button key={name} type="button" variant="ghost" onClick={() => setWay(way)}>
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
};

const THEN_WORDS: Record<Chain["then"], { label: string; words: string }> = {
  hit: { label: "Answers", words: "answers" },
  roll: { label: "Rolls", words: "rolls" },
  skip: { label: "Rests", words: "rests" },
  jump: { label: "Starts over", words: "starts over" },
};
/** Makes one line set off another. */
const ReactPage = () => {
  const { parts, beat, isPlain } = useValue(kit);
  const [open, setOpen] = useState(0);
  const lines = useLineChoices();
  const { chains } = beat;
  const at = Math.min(open, chains.length - 1);
  const chain = chains[at];
  const sentence = ({ line, every, target, then }: Chain) =>
    `${every === 1 ? "Every hit" : `Every ${every} hits`} of ${labelOf(parts[line])}, ${labelOf(parts[target])} ${THEN_WORDS[then].words}`;
  return (
    <div className="page">
      <div className="chain-list">
        {chains.map((each, i) => (
          <div key={i} className={isPlain ? "chain off" : "chain"}>
            <button type="button" aria-pressed={i === at} onClick={() => setOpen(i)}>
              {sentence(each)}
            </button>
            <button type="button" aria-label="Remove this reaction" onClick={() => removeChain(i)}>
              ×
            </button>
          </div>
        ))}
        {!chains.length && (
          <p className="page-note">One line counts the hits of another, and does something each time.</p>
        )}
        {chains.length > 0 && isPlain && <p className="page-note">The knobs are off, and reactions with them.</p>}
      </div>
      <div className="page-row">
        <Button
          type="button"
          variant="ghost"
          disabled={chains.length >= MOST_CHAINS || parts.length < 2}
          onClick={() => {
            addChain();
            setOpen(chains.length);
          }}
        >
          Add reaction
        </Button>
        <Button type="button" variant="ghost" disabled={parts.length < 2} onClick={surpriseChains}>
          Surprise me
        </Button>
      </div>
      {chain && <Round chain={chain} />}
      {chain && (
        <div className="chain-form">
          <Chips
            label="When"
            showsLabel
            options={lines}
            value={chain.line}
            onChoose={(line) => setChain(at, { line })}
          />
          <Chips
            label="Hits"
            showsLabel
            columns={5}
            options={COUNTS.map((value) => ({ value, label: String(value) }))}
            value={chain.every}
            onChoose={(every) => setChain(at, { every })}
          />
          <Chips
            label="Then"
            showsLabel
            options={lines}
            value={chain.target}
            onChoose={(target) => setChain(at, { target })}
          />
          <Chips
            label="It"
            showsLabel
            columns={2}
            options={THENS.map((value) => ({ value, label: THEN_WORDS[value].label }))}
            value={chain.then}
            onChoose={(then) => setChain(at, { then })}
          />
        </div>
      )}
    </div>
  );
};

/** One whole round of a reaction: the hits that are counted over the ones they set off, and how much to record. */
const Round = ({ chain }: { chain: Chain }) => {
  const { beat, first, parts } = useValue(kit);
  const taken = useValue(takeBars);
  const { hits, cues, bars } = chainRound(beat, chain, first);
  const sets = new Set(cues);
  if (!cues.length)
    return (
      <p className="page-note">
        {labelOf(parts[chain.line])} doesn’t hit {chain.every} times in 8 bars, so this never comes.
      </p>
    );
  return (
    <div className="round">
      <svg viewBox="0 0 128 18" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 8 }, (_, bar) => (
          <rect key={bar} className="bar" x={bar * STEPS + 0.25} width={STEPS - 0.5} height={18} />
        ))}
        {hits.map((at) => (
          <rect key={at} className={sets.has(at) ? "set" : ""} x={at + 0.1} y={2} width={0.9} height={6} />
        ))}
        {cues.map((at) => (
          <rect key={at} className="reacts" x={at + 1} y={10} width={2.4} height={6} />
        ))}
      </svg>
      <p className="page-note">
        {cues.length} {cues.length === 1 ? "time" : "times"} in 8 bars, then the count starts over.{" "}
        {taken < bars ? (
          <button type="button" onClick={() => takeBars.set(bars)}>
            Record {bars} bars to catch all of it
          </button>
        ) : (
          `Recording ${taken} ${taken === 1 ? "bar catches" : "bars catches"} all of it.`
        )}
      </p>
    </div>
  );
};

/** Which patterns are in view. It stays when you look at another page. */
const shelf = createValue({ genre: 0, kind: 0 });
/** Paints common figures onto the lines, one after the other. */
const PatternsPage = () => {
  const { genre, kind } = useValue(shelf);
  const { picks, goes, parts, chosen } = useValue(kit);
  const lines = useLineChoices();
  const patterns = patternsOf(GENRES[genre], kind);
  const picked = picks[kind]?.genre === genre ? picks[kind].at : null;
  const own = PATTERN_KINDS[kind].parts;
  return (
    <div className="page">
      <Chips
        label="Genre"
        columns={4}
        options={GENRES.map(({ name }, value) => ({ value, label: name }))}
        value={genre}
        onChoose={(next) => shelf.set({ genre: next, kind: patternsOf(GENRES[next], kind).length ? kind : 0 })}
      />
      <Chips
        label="What to paint"
        columns={4}
        options={PATTERN_KINDS.map(({ name }, value) => ({
          value,
          label: name,
          isOff: !patternsOf(GENRES[genre], value).length,
        }))}
        value={kind}
        onChoose={(next) => shelf.set({ genre, kind: next })}
      />
      {own.length === 1 ? (
        <p className="page-note">
          Goes on <strong>{labelOf(parts[chosen])}</strong>, the line that is open. Tap another name to change it.
        </p>
      ) : (
        <div className="sends">
          {own.map((part) => (
            <Chips
              key={part}
              label={PATTERN_PARTS[part]}
              showsLabel
              options={lines}
              value={goes[part]}
              onChoose={(line) => sendPart(part, line)}
            />
          ))}
        </div>
      )}
      <div className="pattern-list">
        {patterns.map((rows, at) => (
          <button
            key={at}
            type="button"
            aria-label={`${GENRES[genre].name} ${at + 1}`}
            aria-pressed={at === picked}
            onClick={() => pick(kind, genre, at)}
          >
            <Figures rows={rows} />
          </button>
        ))}
      </div>
      <Button type="button" variant="ghost" onClick={() => pick(kind, genre, picked === null ? 0 : picked + 1)}>
        Next
      </Button>
    </div>
  );
};
const Figures = ({ rows }: { rows: number[][] }): ReactNode => (
  <svg
    viewBox={`0 0 16 ${rows.length}`}
    preserveAspectRatio="none"
    aria-hidden="true"
    style={{ height: rows.length === 1 ? 14 : rows.length * 9 }}
  >
    {rows.flatMap((line, y) =>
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
);

const PAGES = {
  Line: LinePage,
  Chaos: ChaosPage,
  React: ReactPage,
  Patterns: PatternsPage,
  Together: TogetherPage,
};
type PageName = keyof typeof PAGES;
/** The page that is open. It stays when you look at another tab. */
const page = createValue<PageName>("Line");

/** The right card: ways to paint on the lines at the left. Going from one to another changes nothing. */
export const DrumPages = () => {
  const name = useValue(page);
  const Page = PAGES[name];
  return (
    <section className="card half drum-controls" aria-label="Controls">
      <Toggle
        options={Object.keys(PAGES).map((value) => ({ value, label: value }))}
        value={name}
        onValueChange={(next) => page.set(next as PageName)}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      <Page />
    </section>
  );
};
