import {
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
import type { ReactNode } from "react";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { AnchorPage } from "./AnchorPage.tsx";
import { Chips, moving, Tracks, useLineChoices } from "./Chips.tsx";
import { chaosKnobs, lineKnobs, reactKnobs } from "./controls.ts";
import { labelOf, takeBars } from "./drums.ts";
import { PlayPage } from "./PlayPage.tsx";
import {
  chainsNow,
  clear,
  clearChains,
  kit,
  pick,
  type Reach,
  reachNow,
  removeLine,
  sendPart,
  setReach,
  setWay,
  surpriseChains,
  toggleKnobs,
  toggleLoop,
} from "./state.ts";

/** Everything about the open track, under 16 knobs that suggest nothing. */
const ShapePage = () => {
  useValue(knobsChanged);
  const { parts, chosen } = useValue(kit);
  const isMoving = useValue(moving);
  return (
    <div className="page">
      <Places knobs={lineKnobs()} name={`line ${chosen}`} />
      <div className="page-row">
        <Button type="button" variant="ghost" aria-pressed={isMoving} onClick={() => moving.set(!isMoving)}>
          {isMoving ? "Tap a track" : "Move to"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => clear(chosen)}>
          Clear
        </Button>
        <Button type="button" variant="ghost" disabled={parts.length < 2} onClick={() => removeLine()}>
          Remove
        </Button>
      </div>
    </div>
  );
};

/** Takes the whole kit apart while it plays. */
const ChaosPage = () => {
  useValue(knobsChanged);
  const { isPlain, isLoop, parts, chosen } = useValue(kit);
  const track = `track ${parts[chosen].pad + 1}`;
  return (
    <div className="page">
      <Chips
        label="Tracks the knobs reach"
        columns={3}
        options={[
          { value: "all", label: "Every track" },
          { value: "only", label: `Only ${track}`, isOff: parts.length < 2 },
          { value: "but", label: `All but ${track}`, isOff: parts.length < 2 },
        ]}
        value={reachNow()}
        onChoose={(reach) => setReach(reach as Reach)}
      />
      <Places knobs={chaosKnobs()} name="chaos" />
      <div className="page-row" role="group" aria-label="Places to start from">
        {WAYS.map(({ name }, way) => (
          <Button key={name} type="button" variant="ghost" onClick={() => setWay(way)}>
            {name}
          </Button>
        ))}
        <Button type="button" variant="ghost" aria-pressed={!isPlain} onClick={toggleKnobs}>
          {isPlain ? "Off" : "On"}
        </Button>
        <Button type="button" variant="ghost" aria-pressed={isLoop} onClick={toggleLoop}>
          Loop
        </Button>
      </div>
    </div>
  );
};

/** Lines that set each other off. It is for finding hits nobody would place, so it starts with a surprise. */
const ReactPage = () => {
  useValue(knobsChanged);
  const { parts } = useValue(kit);
  const isOn = chainsNow().some(({ every }) => every);
  return (
    <div className="page">
      <div className="page-row">
        <Button type="button" disabled={parts.length < 2} onClick={surpriseChains}>
          Surprise me
        </Button>
        <Button type="button" variant="ghost" disabled={!isOn} onClick={clearChains}>
          All off
        </Button>
      </div>
      <Places knobs={reactKnobs()} name="react" />
      <Rounds />
    </div>
  );
};

/** Where every reaction lands over the 8 bars its count lasts, and how much to record. */
const Rounds = () => {
  const { beat, first } = useValue(kit);
  const taken = useValue(takeBars);
  const rounds = chainsNow().map((chain) => (chain.every ? chainRound(beat, chain, first) : null));
  const bars = Math.max(0, ...rounds.map((round) => (round?.cues.length ? round.bars : 0)));
  return (
    <div className="round">
      <svg viewBox="0 0 128 32" preserveAspectRatio="none" aria-hidden="true">
        {rounds.flatMap((round, y) => [
          ...Array.from({ length: 8 }, (_, bar) => (
            <rect
              key={`${y} ${bar}`}
              className="bar"
              x={bar * STEPS + 0.25}
              y={y * 8 + 1}
              width={STEPS - 0.5}
              height={6}
            />
          )),
          ...(round?.cues ?? []).map((at) => (
            <rect key={`${y} at ${at}`} className="reacts" x={at + 1} y={y * 8 + 1} width={2.4} height={6} />
          )),
        ])}
      </svg>
      <p className="page-note">
        {!bars ? (
          "Each row is one reaction: when a track has hit so many times, another one does something."
        ) : taken < bars ? (
          <button type="button" onClick={() => takeBars.set(bars)}>
            Record {bars} bars to catch all of it
          </button>
        ) : (
          `Where each one lands in 8 bars. Recording ${taken} ${taken === 1 ? "bar catches" : "bars catches"} all of it.`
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
          Goes on <strong>{labelOf(parts[chosen])}</strong>, the one that is open.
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
      <div className="pattern-list scrolls">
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
  Shape: ShapePage,
  Play: PlayPage,
  Anchor: AnchorPage,
  Chaos: ChaosPage,
  React: ReactPage,
  Patterns: PatternsPage,
};
type PageName = keyof typeof PAGES;
/** The pages where it matters which track is open. The others work on all of them. */
const OF_ONE_TRACK: PageName[] = ["Shape", "Anchor", "Chaos", "Patterns"];
/** The page that is open. It stays when you look at another tab. */
const page = createValue<PageName>("Shape");

/** The right card: ways to paint on the lines at the left. Going from one to another changes nothing. */
export const DrumPages = () => {
  const name = useValue(page);
  const Page = PAGES[name];
  return (
    <section className="card half drum-controls" aria-label="Controls">
      <Toggle
        options={Object.keys(PAGES).map((value) => ({ value, label: value }))}
        value={name}
        onValueChange={(next) => {
          moving.set(false);
          page.set(next as PageName);
        }}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      {OF_ONE_TRACK.includes(name) && <Tracks />}
      <Page />
    </section>
  );
};
