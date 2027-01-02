import { createValue } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Tracks } from "../../Tracks.tsx";
import { moveTo } from "./drums.ts";
import { chooseTrack, inOrder, kit } from "./state.ts";

type ChipsProps<T> = {
  label: string;
  options: { value: T; label: string; isOff?: boolean }[];
  value: T | null;
  onChoose: (value: T) => void;
  /** How many to a row, or as many as fit. */
  columns?: number;
  /** How many to a row where the card is wide. */
  wideColumns?: number;
  showsLabel?: boolean;
};
/** Every choice in view, one tap away. */
export function Chips<T extends string | number>({
  label,
  options,
  value,
  onChoose,
  columns,
  wideColumns = columns,
  showsLabel,
}: ChipsProps<T>) {
  return (
    <div className={showsLabel ? "chip-row" : undefined}>
      {showsLabel && <span aria-hidden="true">{label}</span>}
      <div
        className={columns ? "chips" : "chips free"}
        role="group"
        aria-label={label}
        style={{ "--columns": columns, "--wide-columns": wideColumns } as React.CSSProperties}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            disabled={option.isOff}
            onClick={() => onChoose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
/** Every line by the track it plays. */
export function useLineChoices() {
  const now = useValue(kit);
  return inOrder(now).map((value) => ({ value, label: String(now.parts[value].pad + 1) }));
}

/** Whether the next track that is tapped gets the open line. */
export const moving = createValue(false);

/** The 16 tracks of the box. The open one is the line that is open at the left, and an unused one adds a line there. */
export const DrumTracks = () => {
  const isMoving = useValue(moving);
  const { parts, chosen, beat } = useValue(kit);
  return (
    <Tracks
      label="Tracks"
      isMoving={isMoving}
      trackAt={(track) => {
        const line = parts.findIndex(({ pad }) => pad === track - 1);
        const isUsed = line >= 0;
        return {
          label: isUsed ? `Track ${track}` : `Add track ${track}`,
          isOpen: parts[chosen].pad === track - 1,
          isUsed,
          isSilent: isUsed && !beat.home[line].some(Boolean),
        };
      }}
      onChoose={(track) => {
        if (!isMoving) return chooseTrack(track - 1);
        moveTo(chosen, track - 1);
        moving.set(false);
      }}
    />
  );
};
