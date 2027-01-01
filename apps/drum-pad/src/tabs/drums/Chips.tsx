import { createValue } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { moveTo } from "./drums.ts";
import { chooseTrack, inOrder, kit, PADS } from "./state.ts";

type ChipsProps<T> = {
  label: string;
  options: { value: T; label: string; isOff?: boolean }[];
  value: T | null;
  onChoose: (value: T) => void;
  /** How many to a row, or as many as fit. */
  columns?: number;
  showsLabel?: boolean;
};
/** Every choice in view, one tap away. */
export function Chips<T extends string | number>({
  label,
  options,
  value,
  onChoose,
  columns,
  showsLabel,
}: ChipsProps<T>) {
  return (
    <div className={showsLabel ? "chip-row" : undefined}>
      {showsLabel && <span aria-hidden="true">{label}</span>}
      <div
        className={columns ? "chips" : "chips free"}
        role="group"
        aria-label={label}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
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

/**
 * The 16 tracks of the box, on every page. The open one is the line that is open at the left, and an unused one adds a
 * line there.
 */
export const Tracks = () => {
  const isMoving = useValue(moving);
  const { parts, chosen, beat } = useValue(kit);
  return (
    <div className={isMoving ? "tracks moving" : "tracks"} role="group" aria-label="Tracks">
      {Array.from({ length: PADS }, (_, pad) => {
        const line = parts.findIndex((part) => part.pad === pad);
        const isUsed = line >= 0;
        return (
          <button
            key={pad}
            type="button"
            className={isUsed ? (beat.home[line].some(Boolean) ? "used" : "used silent") : ""}
            aria-pressed={parts[chosen].pad === pad}
            aria-label={isUsed ? `Track ${pad + 1}` : `Add track ${pad + 1}`}
            onClick={() => {
              if (!isMoving) return chooseTrack(pad);
              moveTo(chosen, pad);
              moving.set(false);
            }}
          >
            {pad + 1}
          </button>
        );
      })}
    </div>
  );
};
