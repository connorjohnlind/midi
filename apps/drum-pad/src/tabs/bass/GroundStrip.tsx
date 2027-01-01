import type { GroundNote } from "@connorjohnlind/midi";
import { fullName } from "../../keyLayout.ts";
import type { Meeting } from "./bass.ts";

/** What a note of the ground and the chords over it are called together. */
export const namesOf = ({ chords }: Meeting) => chords.map(({ name }) => name).join("\u2002");
/** What to say about a note that isn't in a chord over it, or nothing. */
export function strayText({ note, chords }: Meeting) {
  const strays = [...new Set(chords.filter(({ isIn }) => !isIn).map(({ over }) => over))];
  return strays.length ? `${fullName(note).replace(/-?\d+$/, "")} isn’t in ${strays.join(" or ")}` : "";
}

type GroundStripProps = {
  ground: GroundNote[];
  met: Meeting[];
  selected: number;
  /** The one that plays now, or null. */
  now: number | null;
  onSelect: (index: number) => void;
};

/** The notes the bass rests on, as wide as they are long, each with the chords over it. A dashed one isn't in its chord. */
export const GroundStrip = ({ ground, met, selected, now, onSelect }: GroundStripProps) => (
  <div className="ground-strip" role="group" aria-label="Ground">
    {ground.map(({ note, length }, i) => {
      const stray = strayText(met[i]);
      return (
        <button
          key={i}
          type="button"
          className={[now === i && "now", stray && "stray"].filter(Boolean).join(" ")}
          title={stray || undefined}
          aria-pressed={i === selected}
          style={{ flexGrow: length }}
          onClick={() => onSelect(i)}
        >
          <small>{namesOf(met[i])}</small>
          <strong>{fullName(note)}</strong>
        </button>
      );
    })}
  </div>
);
