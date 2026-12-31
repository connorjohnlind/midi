import { differenceCount, type LineCells, linesAt } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { copyBeat, levelOfCell, sideNow, turn } from "../actions.ts";
import { drums } from "../drums.ts";
import { PageTitle, Slider } from "./shared.tsx";

/** Make a second beat from the first, and move between them. */
export const VaryPage = () => {
  const { beats, all, morph } = useValue(drums);
  const both = [linesAt(beats, all, 0), linesAt(beats, all, 1)];
  const count = differenceCount(beats, all);
  const from = sideNow() ? "B" : "A";
  const to = sideNow() ? "A" : "B";
  return (
    <div className="page">
      <PageTitle name="Two beats">
        {count ? `${count} ${count === 1 ? "step is" : "steps are"} different` : "Both are the same"}
      </PageTitle>
      <div className="page-row two beats">
        {both.map((lines, side) => (
          <button
            key={side}
            type="button"
            className="beat-card"
            aria-pressed={morph === side}
            onClick={() => turn("morph", side)}
          >
            <strong>{side ? "B" : "A"}</strong>
            <span>
              {lines.map(({ cells }, i) => (
                <BeatRow key={i} cells={cells} other={both[1 - side][i].cells} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <Slider
        label="Morph"
        text={morph === 0 || morph === 1 ? "" : `${Math.round(morph * count)} of ${count}`}
        ends={["A", "B"]}
        value={morph}
        start={0}
        onChange={(value) => turn("morph", value)}
      />
      <p className="page-note">
        Morph changes one step at a time, weak steps first and strong beats last. The bright steps are the ones that
        change.
      </p>
      <Button type="button" variant="ghost" disabled={!count} onClick={copyBeat}>
        Copy {from} to {to}
      </Button>
    </div>
  );
};

/** A whole loop in one row. The steps the other beat has otherwise are bright. */
const BeatRow = ({ cells, other }: Record<"cells" | "other", LineCells["cells"]>) => (
  <span className="beat-row">
    {cells.map((cell, i) => {
      const level = levelOfCell(cell);
      const isOther = level !== levelOfCell(other[i % other.length]);
      return <i key={i} className={`${level}${isOther ? " differs" : ""}`} />;
    })}
  </span>
);
