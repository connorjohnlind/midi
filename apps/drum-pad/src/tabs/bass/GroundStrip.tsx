import { type GroundNote, nameOf } from "@connorjohnlind/midi";
import { fullName } from "../../keyLayout.ts";

/** What a note of the ground and its chord are called together. */
export const chordName = ({ note, over }: GroundNote) => over && nameOf([note, ...over]);

/** The most notes that leave room for words. */
const ROOMY = 5;

type GroundStripProps = {
  ground: GroundNote[];
  selected: number;
  /** The one that plays now, or null. */
  now: number | null;
  onSelect: (index: number) => void;
};

/** The notes the bass rests on, as wide as they are long, each with the chord over it. */
export const GroundStrip = ({ ground, selected, now, onSelect }: GroundStripProps) => (
  <div className="ground-strip" role="group" aria-label="Ground">
    {ground.map((each, i) => (
      <button
        key={i}
        type="button"
        className={now === i ? "now" : ""}
        aria-pressed={i === selected}
        style={{ flexGrow: each.length }}
        onClick={() => onSelect(i)}
      >
        <small>{chordName(each) ?? (ground.length > ROOMY ? "–" : "no chord")}</small>
        <strong>{fullName(each.note)}</strong>
      </button>
    ))}
  </div>
);
