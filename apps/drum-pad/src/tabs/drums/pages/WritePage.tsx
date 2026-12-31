import { beatIdeas, type DrumIdea, lineIdeas, STEPS } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import {
  canMove,
  clearHits,
  dropIdea,
  hitsOf,
  ideaLines,
  keepAsOther,
  keepIdea,
  levelOfCell,
  moveHits,
  setLength,
  setPad,
  shapeAll,
  sideNow,
  solo,
  tryIdea,
  trying,
} from "../actions.ts";
import { drums, labelOf, linesNow, lineUp, padOf } from "../drums.ts";
import { roleFor } from "../pattern.ts";
import { Stepper, useChosenName } from "./shared.tsx";

const BARS = [1, 2, 3, 4].map((bars) => ({ value: String(bars * STEPS), label: bars === 1 ? "1 bar" : String(bars) }));
const PADS = Array.from({ length: 16 }, (_, pad) => ({ value: pad, label: `Pad ${pad + 1}` }));

/** Next moves from the beat there is, and what a line needs to be written by hand. */
export const WritePage = () => {
  const { parts, beats, all, morph, chosen, forAll } = useValue(drums);
  const idea = useValue(trying);
  const name = useChosenName();
  const before = idea?.before ?? { parts, beats, all, morph };
  const hits = hitsOf(before);
  const roles = parts.map((part, i) => roleFor(part.name, i));
  const ideas = forAll ? beatIdeas(hits, roles) : lineIdeas(hits, chosen, roles);
  return (
    <div className="page">
      <Toggle
        options={[
          { value: "all", label: "Whole beat" },
          { value: "one", label: name },
        ]}
        value={forAll ? "all" : "one"}
        onValueChange={(next) => shapeAll(next === "all")}
        ariaLabel="Ideas for"
        size="compact"
        uniformWidth
        fullWidth
      />
      <div className="ideas">
        {ideas.map((each) => (
          <button
            key={each.name}
            type="button"
            className="idea"
            aria-pressed={idea?.name === each.name}
            onClick={() => (idea?.name === each.name ? dropIdea() : tryIdea(each))}
          >
            <span>
              <strong>{each.name}</strong>
              <small>
                {forAll && each.line !== null && `${labelOf(parts[each.line], each.line)}: `}
                {each.why}
              </small>
            </span>
            <IdeaPicture idea={each} before={before} only={each.line} />
          </button>
        ))}
      </div>
      <div className="page-row three even">
        <Button type="button" disabled={!idea} onClick={keepIdea}>
          Keep
        </Button>
        <Button type="button" variant="ghost" disabled={!idea} onClick={keepAsOther}>
          Keep as {sideNow() ? "A" : "B"}
        </Button>
        <Button type="button" variant="ghost" disabled={!idea} onClick={dropIdea}>
          Cancel
        </Button>
      </div>
      {!forAll && <ByHand />}
    </div>
  );
};

type IdeaPictureProps = { idea: DrumIdea; before: Parameters<typeof ideaLines>[0]; only: number | null };
/** The hits an idea leaves. The ones that are new are bright. */
const IdeaPicture = ({ idea, before, only }: IdeaPictureProps) => {
  const old = hitsOf(before);
  return (
    <span className="idea-picture" aria-hidden="true">
      {ideaLines(before, idea).map(({ cells }, i) =>
        only !== null && i !== only ? null : (
          <span key={i}>
            {cells.map((cell, step) => {
              const isNew = cell.hit && !old[i][step % old[i].length];
              return <i key={step} className={`${levelOfCell(cell)}${isNew ? " new" : ""}`} />;
            })}
          </span>
        ),
      )}
    </span>
  );
};

/** The length, place and pad of the chosen line. */
const ByHand = () => {
  const { parts, chosen } = useValue(drums);
  const lines = linesNow();
  const { cells } = lines[chosen];
  const areEven = lines.every((line) => line.cells.length === cells.length);
  const isAlone = parts.length > 1 && parts.every(({ muted }, i) => muted === (i !== chosen));
  return (
    <>
      <div className="page-row two">
        <Stepper
          label="length"
          text={`${cells.length} steps`}
          less={{
            label: "One step shorter",
            sign: "−",
            isOff: cells.length < 2,
            onClick: () => setLength(cells.length - 1),
          }}
          more={{
            label: "One step longer",
            sign: "+",
            isOff: cells.length > 63,
            onClick: () => setLength(cells.length + 1),
          }}
        />
        <Toggle
          options={BARS}
          value={String(cells.length)}
          onValueChange={(next) => setLength(Number(next))}
          ariaLabel="Length in bars"
          uniformWidth
          fullWidth
        />
      </div>
      <div className="page-row hand">
        <Button
          type="button"
          variant="ghost"
          aria-label="Move hits earlier"
          disabled={!canMove(-1)}
          onClick={() => moveHits(-1)}
        >
          ←
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label="Move hits later"
          disabled={!canMove(1)}
          onClick={() => moveHits(1)}
        >
          →
        </Button>
        <Button type="button" variant="ghost" disabled={areEven} onClick={lineUp}>
          Line up
        </Button>
        <Button type="button" variant="ghost" onClick={clearHits}>
          Clear
        </Button>
        <Button type="button" variant="ghost" aria-pressed={isAlone} onClick={() => solo(chosen)}>
          Solo
        </Button>
        <Select
          hideLabel
          label="Pad"
          options={PADS}
          value={padOf(parts[chosen])}
          onValueChange={(pad) => setPad(chosen, pad)}
        />
      </div>
    </>
  );
};
