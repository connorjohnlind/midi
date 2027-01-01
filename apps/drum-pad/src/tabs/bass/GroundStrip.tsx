import type { GroundNote } from "@connorjohnlind/midi";
import { ChordRow, ChordRowPlayhead } from "@connorjohnlind/ui";
import { useIsSmall } from "../../hooks.ts";
import { fullName } from "../../keyLayout.ts";
import { columnsOf, isTight } from "../chords/columns.ts";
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
  /** The one that plays now and how far into it the song is, or null. */
  now: { index: number; done: number } | null;
  onSelect: (index: number) => void;
};

/** The notes the bass rests on, each with the chords over it. A dashed one isn't in its chord. */
export const GroundStrip = ({ ground, met, selected, now, onSelect }: GroundStripProps) => {
  const isSmall = useIsSmall();
  const columns = columnsOf(ground);
  const column = now && columns[now.index];
  return (
    <ChordRow
      ariaLabel="Ground"
      selected={selected}
      onSelect={onSelect}
      isTight={isSmall && isTight(columns)}
      items={ground.map(({ note }, i) => {
        const [first, ...others] = met[i].chords;
        const stray = strayText(met[i]);
        return {
          name: fullName(note),
          detail: first && `${first.name}${others.length ? ` +${others.length}` : ""}`,
          label: [fullName(note), namesOf(met[i]), stray].filter(Boolean).join(", "),
          hint: stray || (others.length ? namesOf(met[i]) : undefined),
          ...{ share: columns[i].share, isMarked: Boolean(stray) },
        };
      })}
    >
      {column && <ChordRowPlayhead from={column.from} width={column.share * now.done} />}
    </ChordRow>
  );
};
